import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import * as modules from 'node:module'
import test from 'node:test'
import { Box3, PerspectiveCamera, Scene, Texture, Vector3 } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { Flight } from '../src/flight.js'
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
    const { Vehicle } = await import('../src/vehicle.js')
    const { Reentry } = await import('../src/reentry.js')
    const car = new Vehicle(await loadModel(file), id)
    const entry = new Reentry(car, false)
    assert.ok(entry.parts.every(part => part.group.children.length > 0), 'six detachable panels')
    function checkPose() {
      car.body.updateMatrixWorld(true)
      car.body.traverse(node => assert.ok(node.matrixWorld.elements.every(Number.isFinite), node.name))
    }
    checkPose()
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
    let split = false, destroyed = false
    for (let i = 0; i < 300; i++) {
      flight.update(.1)
      car.body.quaternion.copy(flight.rotation)
      car.update(.1, flight, camera, { turn: 0 }, { reduced: false, cockpit: false })
      entry.update(flight, false)
      if (flight.breakup > 0 && flight.breakup < 1 && entry.effects.visible) {
        checkPose()
        split = true
      }
      if (flight.breakup === 1 && !car.fixture.visible) destroyed = true
      if (destroyed && !flight.entering) break
    }
    assert.ok(split && destroyed && car.fixture.visible && !entry.effects.visible)
    assert.equal(flight.altitude, 420)
    assert.equal(car.color, 1)
    assert.deepEqual(painted.map(m => m.color.getHex()), finish)
    checkPose()
    for (const { group, start } of entry.parts) assert.ok(group.position.equals(start))
  })
}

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
