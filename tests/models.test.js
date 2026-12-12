import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import * as modules from 'node:module'
import test from 'node:test'
import { Box3, MathUtils, PerspectiveCamera, Scene, Texture, Vector3 } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { Rig } from '../src/camera.js'
import { BREAKUP_START, BURNOUT, ENTRY_DURATION, Flight } from '../src/flight.js'
import { firstAvailable } from '../src/models.js'

// Give Node the same shader strings as Vite. The geometry and materials are real,
// but no GPU, DOM or image decoder is needed to exercise the models.
const skip = !modules.registerHooks && 'Node 22.15+ required for shader imports'
if (!skip) {
  modules.registerHooks({
    load(url, context, next) {
      if (!url.endsWith('?raw')) return next(url, context)
      const source = 'export default ' + JSON.stringify(readFileSync(new URL(url), 'utf8'))
      return { format: 'module', source, shortCircuit: true }
    },
  })
}

async function loadModel(file) {
  if (!file) return null
  const loader = new GLTFLoader().register(() => ({ name: 'mock', loadTexture: async () => new Texture() }))
  const bytes = readFileSync(new URL('../public/' + file, import.meta.url))
  const data = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length)
  return (await loader.parseAsync(data, '')).scene
}

const models = [['a70', null], ['a80', 'supra.glb'], ['a90', 'supra-a90.glb']]
for (const [id, file] of models) {
  test(id + ' fits the flight frame, takes paint and survives the reentry cycle', { skip }, async t => {
    const context = new Proxy({}, { get: () => () => context })
    globalThis.document = { createElement: () => ({ getContext: () => context }) }
    t.after(() => { delete globalThis.document })
    const { Vehicle, paints } = await import('../src/vehicle.js')
    const { Reentry } = await import('../src/reentry.js')
    const car = new Vehicle(await loadModel(file), id)
    function vehicleTriangles() {
      let triangles=0
      car.fixture.traverse(mesh=>{
        if(mesh.material?.isMeshStandardMaterial) {
          triangles+=(mesh.geometry.index?.count ?? mesh.geometry.attributes.position.count)/3
        }
      })
      return triangles
    }
    const intact=vehicleTriangles()
    const entry = new Reentry(car, false)
    assert.ok(car.paintwork.isMeshPhysicalMaterial)
    for (const [index, [,hex,metal,rough,coat]] of paints.entries()) {
      car.paint(index)
      const body = car.paintwork
      assert.deepEqual([body.color.getHex(),body.metalness,body.roughness,body.clearcoatRoughness],
        [hex,metal,rough,coat])
      assert.ok(body.clearcoat>0 && coat<rough)
    }
    car.paint(0)
    const program = {
      vertexShader:'#include <begin_vertex>\n#include <project_vertex>',
      fragmentShader:'#include <lights_physical_fragment>\n#include <opaque_fragment>',
      uniforms:{},
    }
    car.paintwork.onBeforeCompile(program)
    assert.match(program.fragmentShader,/texture\(metallicGrain,/)
    assert.ok(program.uniforms.metallicGrain.value.isData3DTexture)
    assert.equal(program.uniforms.entryHeat,entry.uniforms.heat)
    assert.equal(entry.fire.mesh.visible,false)
    assert.equal(entry.fire.mesh.geometry.instanceCount,entry.fire.sites.length)
    assert.ok(entry.parts.every(part=>entry.fire.sites.some(site=>site.part===part)))
    assert.equal(vehicleTriangles(),intact,'no triangles lost or duplicated during separation')
    const wheels = entry.parts.filter(p=>p.name.startsWith('wheel_'))
    assert.equal(wheels.length,4)
    assert.equal(entry.parts.filter(p=>p.name.startsWith('door_')).length,2)
    assert.ok(entry.parts.every(part => part.group.children.length > 0))
    const detached = new Map()
    for(const part of entry.parts) part.group.traverse(node=>detached.set(node,part))
    function checkPose() {
      car.body.updateMatrixWorld(true)
      car.body.traverse(node => assert.ok(node.matrixWorld.elements.every(Number.isFinite), node.name))
    }
    checkPose()
    // Each mesh needs its own resting coordinates, even when opposite
    // sides of a GLB were originally exported from one source shape.
    const sample = new Vector3(), decoded = new Vector3()
    car.fixture.traverse(mesh=>{
      if (!mesh.material?.isMeshStandardMaterial) return
      const {position,restPoint} = mesh.geometry.attributes
      assert.equal(restPoint.count,position.count)
      const panel = detached.get(mesh)
      for (const i of [0,Math.floor(position.count/2),position.count-1]) {
        sample.fromBufferAttribute(position,i).applyMatrix4(mesh.matrixWorld)
        decoded.fromBufferAttribute(restPoint,i).multiplyScalar(3)
        assert.ok(decoded.distanceTo(sample)<.0002,mesh.name)
        const burn=restPoint.getW(i)*8
        assert.ok(burn>(panel?.release ?? 4.9),mesh.name)
        assert.ok(burn<=(panel?.burnEnd ?? 6.2)-.119,mesh.name)
      }
    })
    if (id==='a80') {
      const {hubs} = car.runningGear
      assert.equal(hubs.length,4)
      car.runningGear.update(.1,{speed:12,time:.1},{turn:1},{reduced:false})
      for (const {front,steering,spin,hub} of hubs) {
        assert.equal(steering.rotation.y<0,front)
        assert.ok(spin.rotation.x>0)
        assert.ok(spin.children.some(p=>p.material.name==='Scene_-_Root.004'))
        assert.ok(hub.children.some(p=>p.material?.name==='tormoz2.001'))
      }
    }
    const bounds = new Box3()
    const colors = new Map()
    car.fixture.traverse(mesh => {
      if (!mesh.isMesh || !mesh.material.isMeshStandardMaterial) return
      bounds.expandByObject(mesh, true)
      colors.set(mesh.material, mesh.material.color.getHex())
    })
    const { x, y, z } = bounds.getSize(new Vector3())
    assert.ok(x > 1.5 && x < 2.6 && y > 1 && y < 1.8 && z > 4 && z < 5, `size ${x} × ${y} × ${z}`)
    assert.ok(bounds.containsPoint(new Vector3().fromArray(car.seat)), 'driver is inside the car')
    car.paint(1)
    const painted = [...colors.keys()].filter(m => m.color.getHex() !== colors.get(m))
    assert.ok(painted.length, 'paint changes the body material')
    const finish = painted.map(m => m.color.getHex())

    const camera = new PerspectiveCamera()
    camera.position.set(5, 2, 5)
    const flight = new Flight()
    flight.toggleDive()
    let heating = false, split = false, surviving = false, destroyed = false
    for (let i = 0; i < 300; i++) {
      flight.update(.1)
      car.body.quaternion.copy(flight.rotation)
      car.update(.1, flight, camera, { turn: 0 }, { reduced: false, cockpit: false })
      entry.update(flight, false)
      if (flight.heat > .1 && flight.heat < .7) {
        assert.equal(entry.uniforms.heat.value,flight.heat)
        assert.ok(entry.effects.visible && !entry.debris.visible)
        for(const {spinPivot,axle} of entry.pairedWheels) {
          assert.ok(spinPivot.quaternion.equals(axle.quaternion))
          assert.notEqual(spinPivot.quaternion.x,0)
        }
        heating = true
      }
      if (flight.breakup > 0 && flight.breakup < 1 && entry.effects.visible) {
        assert.ok(entry.debris.visible)
        checkPose()
        const {mesh,source,sites} = entry.fire
        assert.ok(mesh.visible && source.array.every(Number.isFinite))
        let burning=0
        for (const [i,{start,part}] of sites.entries()) {
          if (!part || flight.burnTime<=part.release) continue
          // The base must stay on the tumbling panel even during a bank.
          const f=MathUtils.smoothstep(flight.burnTime,part.burnEnd-.92,part.burnEnd-.06)
          const origin=part.group.localToWorld(start.clone().lerp(part.lastHot,f))
          const plume=mesh.localToWorld(new Vector3().fromBufferAttribute(source,i))
          assert.ok(plume.distanceTo(origin)<1e-5,part.name)
          if (source.getW(i)>0) burning++
        }
        assert.ok(burning>0)
        split = true
      }
      if (flight.burnTime>6.35 && flight.burnTime<6.56) {
        assert.ok(car.fixture.visible,'the actual panels outlive the chassis')
        const live=entry.parts.filter(part=>part.group.visible)
        assert.ok(live.length>0 && live.length<entry.parts.length)
        assert.ok(entry.fire.mesh.visible && entry.fire.sites.some(({part},i)=>
          part?.burnEnd>flight.burnTime && entry.fire.source.getW(i)>.1))
        for(const {group,start,burnEnd} of entry.parts) {
          assert.equal(group.visible,flight.burnTime<burnEnd)
          assert.ok(group.position.z<start.z)
          assert.ok(group.position.distanceTo(start)>.5)
          assert.equal(group.scale.x,1)
        }
        surviving = true
      }
      if (flight.breakup === 1 && !car.fixture.visible) {
        assert.ok(entry.parts.every(part=>!part.group.visible))
        assert.ok(entry.debris.visible)
        if(flight.burnTime<BURNOUT+.25) assert.ok(entry.fire.mesh.visible)
        destroyed = true
      }
      if (destroyed && !flight.entering) break
    }
    assert.ok(heating && split && surviving && destroyed && car.fixture.visible && !entry.effects.visible)
    assert.ok(!entry.debris.visible)
    assert.equal(entry.fire.mesh.visible,false)
    assert.equal(entry.uniforms.elapsed.value,0)
    assert.equal(entry.uniforms.heat.value,0)
    assert.equal(entry.uniforms.breakup.value,0)
    assert.ok(entry.parts.every(part=>part.group.visible))
    assert.equal(flight.altitude, 420)
    assert.equal(car.color, 1)
    assert.deepEqual(painted.map(m => m.color.getHex()), finish)
    checkPose()
    for (const { group, start } of entry.parts) assert.ok(group.position.equals(start))
  })
}

test('compact reentry uses closed shards, synchronized spark trails and reversible panel motion', {skip}, async t=>{
  const context = new Proxy({}, {get:()=>()=>context})
  globalThis.document = {createElement:()=>({getContext:()=>context})}
  t.after(()=>{ delete globalThis.document })
  const { Vehicle } = await import('../src/vehicle.js')
  const { Reentry } = await import('../src/reentry.js')
  const car = new Vehicle(null,'a70')
  const entry = new Reentry(car,true)
  const [shards,trails] = entry.debris.children
  const {geometry} = shards
  const {launch,impulse} = geometry.attributes
  assert.ok(!shards.material.transparent && shards.material.depthWrite)
  assert.ok(geometry.instanceCount>0 && geometry.instanceCount===launch.count)
  assert.equal(impulse.count,launch.count)
  for (const attr of [launch,impulse]) assert.ok(attr.array.every(Number.isFinite))
  for (const name of ['launch','slowLaunch','impulse']) {
    const attr=trails.geometry.attributes[name]
    assert.deepEqual(attr.array,geometry.attributes[name].array)
    assert.equal(attr.count*attr.meshPerAttribute,trails.geometry.instanceCount)
  }
  const slow=geometry.attributes.slowLaunch
  let hot=0, coasting=0
  for(let i=0;i<launch.count;i++) {
    const start=launch.getW(i), end=start+impulse.getW(i)
    if (start>5.7) {
      const offset=new Vector3().fromBufferAttribute(launch,i)
        .distanceTo(new Vector3().fromBufferAttribute(slow,i))
      if (offset>.25) hot++
      if (end>BURNOUT) coasting++
    }
    assert.ok(start<end && end<ENTRY_DURATION-.1)
  }
  assert.ok(hot>5,'late embers originate on the moving panels')
  assert.ok(coasting>0,'cinders carry on when the last metal is gone')
  // Every edge of the torn sheet, including its thickness, has two faces.
  const index=geometry.index.array, edges=new Map()
  for(let i=0;i<index.length;i+=3) for(let k=0;k<3;k++) {
    const a=index[i+k],b=index[i+(k+1)%3]
    const key=[Math.min(a,b),Math.max(a,b)].join(',')
    edges.set(key,(edges.get(key)||0)+1)
  }
  assert.ok(edges.size>0 && [...edges.values()].every(count=>count===2))
  const flight=new Flight()
  flight.entering=true
  flight.update(BREAKUP_START+.16)
  entry.update(flight,false)
  const hood=entry.parts[0], rear=entry.parts.find(p=>p.name==='wheel_RL')
  const distance=hood.group.position.distanceTo(hood.start)
  assert.ok(distance>0 && rear.group.position.equals(rear.start))
  entry.update(flight,true)
  assert.ok(hood.group.position.distanceTo(hood.start)<distance)
  hood.group.updateMatrix()
  const paused=hood.group.matrix.clone()
  entry.update(flight,true)
  hood.group.updateMatrix()
  assert.ok(hood.group.matrix.equals(paused))
  entry.update(flight.reset(),true)
  assert.ok(!entry.effects.visible && !entry.debris.visible)
  for(const {group,start} of entry.parts) {
    assert.ok(group.position.equals(start))
    assert.equal(group.quaternion.w,1)
  }
})

test('smoke follows the earlier position of each flame through the final second and pauses with it', {skip}, async t=>{
  const context = new Proxy({}, {get:()=>()=>context})
  globalThis.document = {createElement:()=>({getContext:()=>context})}
  t.after(()=>{ delete globalThis.document })
  const { Vehicle } = await import('../src/vehicle.js')
  const { Reentry } = await import('../src/reentry.js')
  const entry = new Reentry(new Vehicle(null,'a70'),true)
  const {fire}=entry
  for (const reduced of [false,true]) {
    const flight = new Flight()
    flight.entering=true
    flight.update(BURNOUT-.32)
    entry.update(flight,reduced)
    const anchors=fire.sites.map((_,i)=>new Vector3().fromBufferAttribute(fire.source,i))
    flight.update(.32)
    entry.update(flight,reduced)
    assert.ok(fire.mesh.visible)
    for (const [i,origin] of anchors.entries()) {
      const past=new Vector3().fromBufferAttribute(fire.trail,i)
      assert.ok(origin.distanceTo(past)<.0001)
    }
    const frozen=fire.trail.array.slice()
    entry.update(flight.update(0),reduced)
    assert.deepEqual(fire.trail.array,frozen)
    entry.update(flight.update(.35),reduced)
    assert.ok(!fire.mesh.visible && flight.entering)
    entry.update(flight.reset(),reduced)
    assert.ok(!entry.effects.visible && entry.vehicle.fixture.visible)
  }
})

test('entry camera keeps the last burning panels in frame from portrait to ultrawide', {skip}, async t=>{
  const context = new Proxy({}, {get:()=>()=>context})
  globalThis.document = {createElement:()=>({getContext:()=>context})}
  globalThis.matchMedia=()=>({matches:false})
  t.after(()=>{delete globalThis.document; delete globalThis.matchMedia})
  const { Vehicle } = await import('../src/vehicle.js')
  const { Reentry } = await import('../src/reentry.js')
  const car=new Vehicle(null,'a70')
  const entry=new Reentry(car,true)
  for(const aspect of [390/844,16/9,21/9]) {
    const flight=new Flight(), camera=new PerspectiveCamera(), rig=new Rig(camera)
    flight.entering=true
    for(let i=0;i<132;i++) {
      flight.update(.05)
      car.body.quaternion.copy(flight.rotation)
      rig.update(.05,flight,car.body,aspect)
      entry.update(flight,false)
      if (flight.burnTime<5.8) continue
      car.body.updateMatrixWorld(true)
      for (const {group,burnEnd,name} of entry.parts) {
        if (flight.burnTime>burnEnd-.1) continue
        const p=group.getWorldPosition(new Vector3()).project(camera)
        assert.ok(Math.abs(p.x)<.98 && Math.abs(p.y)<.98 && Math.abs(p.z)<1,
          name+' at '+aspect+' and '+flight.burnTime+'s '+p.toArray())
      }
    }
  }
})

test('switching keeps the pilot, paint and flight state even when an earlier selection loads late', { skip }, async t => {
  const context = new Proxy({}, { get: () => () => context })
  globalThis.document = { createElement: () => ({ getContext: () => context }) }
  t.after(() => { delete globalThis.document })
  const { Garage } = await import('../src/garage.js')
  const scene = new Scene(), rig = {seat:new Vector3()}, flight = new Flight()
  flight.update(.7,{turn:.3})
  const distance = flight.distance
  let finish, requests = 0
  const loader = {loadAsync(path) {
    assert.equal(path, './public/supra-a90.glb')
    requests++
    return new Promise(resolve=>{finish=resolve})
  }}
  const garage = new Garage(scene,rig,flight,false,await loadModel('supra.glb'),loader)
  garage.current.vehicle.paint(3)
  const pending = garage.select('a90')
  assert.ok(await garage.select('a70'))
  finish({scene:await loadModel('supra-a90.glb')})
  assert.equal(await pending,false)
  assert.equal(garage.current.vehicle.id,'a70')
  for (const id of ['a90','a80','a70','a90']) {
    assert.ok(await garage.select(id))
    const {vehicle} = garage.current
    assert.equal(vehicle.id,id)
    assert.equal(vehicle.color,3)
    assert.equal(scene.children.length,1)
    assert.equal(scene.children[0],vehicle.body)
    assert.deepEqual(rig.seat.toArray(),vehicle.seat)
    assert.equal(flight.distance,distance)
  }
  assert.equal(requests,1)
  flight.entering = true
  assert.equal(await garage.select('a80'),false)
  assert.equal(garage.current.vehicle.id,'a90')
})

test('a stalled or failed model never blocks first flight and a late A80 can still be selected', { skip }, async t=>{
  const context = new Proxy({}, {get:()=>()=>context})
  globalThis.document = {createElement:()=>({getContext:()=>context})}
  t.after(()=>{ delete globalThis.document })
  const { Garage } = await import('../src/garage.js')
  const scene = new Scene(), flight = new Flight()
  let finish
  const request = new Promise(resolve=>{finish=resolve})
  assert.equal(await firstAvailable(request,3),null)
  assert.equal(await firstAvailable(Promise.reject(new Error('offline')),3),null)
  const garage = new Garage(scene,{seat:new Vector3()},flight,true,null,null,request)
  assert.equal(garage.current.vehicle.id,'a70')
  garage.current.vehicle.paint(4)
  flight.update(.5)
  const distance=flight.distance
  finish({scene:await loadModel('supra.glb')})
  assert.ok(await garage.select('a80'))
  assert.equal(garage.current.vehicle.id,'a80')
  assert.equal(garage.current.vehicle.color,4)
  assert.equal(flight.distance,distance)
})
