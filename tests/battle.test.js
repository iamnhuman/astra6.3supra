import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import * as modules from 'node:module'
import {
  Color, Group, Matrix3, Mesh, Matrix4, PerspectiveCamera, Scene, Texture, TextureLoader, Vector2, Vector3,
} from 'three'
import { SurfaceDamage } from '../src/damage.js'
import { Rig } from '../src/camera.js'
import { Flight } from '../src/flight.js'

const skip = !modules.registerHooks && 'Node 22.15+ required for shader imports'
if (!skip) {
  modules.registerHooks({
    load(url,context,next) {
      if (!url.endsWith('?raw')) return next(url,context)
      const source = 'export default '+JSON.stringify(readFileSync(new URL(url),'utf8'))
      return {format:'module',source,shortCircuit:true}
    },
  })
}

async function orbit(aspect=1.78) {
  const { Battle } = await import('../src/battle.js')
  const scene = new Scene()
  const damage = new SurfaceDamage()
  const uniforms = {
    ...damage.uniforms,
    skyBasis:{value:new Matrix3()}, earthBasis:{value:new Matrix3()},
    extent:{value:new Vector2(.61*aspect,.61)}, heightKm:{value:420},
    splitTime:{value:-1}, splitSeed:{value:0},
  }
  uniforms.skyBasis.value.setFromMatrix4(new Matrix4().makeRotationX(-.36))
  const space = {damage,dome:new Mesh(),uniforms,rim:{color:new Color(),intensity:1}}
  const vehicle = {id:'a70',body:new Group()}
  const camera = new PerspectiveCamera(33,aspect,.024,200)
  camera.position.set(4,2,6)
  camera.lookAt(0,0,0)
  camera.updateMatrixWorld()
  const rig = {camera,reduced:false}
  const fx = new Battle(scene,space,true)
  const step = (dt,held=false)=>fx.update(dt,vehicle,rig,held)
  return {fx,space,damage,vehicle,step,camera,uniforms}
}

function project(point,u) {
  const eye = new Vector3(0,1+u.heightKm.value/6371,0)
  const view = point.clone().sub(eye).applyMatrix3(u.skyBasis.value.clone().transpose())
  return new Vector2(-view.x/view.z,-view.y/view.z).divide(u.extent.value)
}

function holdToSplit(fx,step) {
  assert.ok(fx.fire())
  for (let i=0;i<100 && !fx.active;i++) step(.05,true)
  assert.ok(fx.active && fx.duration>2, 'critical damage needs several seconds of contact')
}

test('aim follows the pointer in flight, missing Earth leaves it intact', {skip}, async ()=>{
  const {fx,vehicle,step,camera} = await orbit()
  assert.equal(fx.fire(),false)
  fx.armed=true
  fx.aim(2,1.1)
  assert.deepEqual(fx.target.toArray(),[1,1])
  step(.01)
  assert.ok(fx.beam.mounts.group.visible && !fx.beam.mesh.visible)
  assert.ok(fx.fire())
  for (const [i,id] of ['a70','a80','a90'].entries()) {
    vehicle.id=id
    vehicle.body.rotation.y=i*.9
    vehicle.body.position.y=.1*i
    fx.aim((i-1)*.76,.71)
    for (let frame=0;frame<12;frame++) step(.05,true)
    const beam=fx.beam
    assert.ok(beam.mesh.visible && !fx.onEarth && !fx.active)
    assert.equal(fx.damage.count,0)
    assert.ok(beam.uniforms.aim.value.equals(fx.target))
    const focus=beam.focus.clone().project(camera)
    assert.ok(Math.hypot(focus.x-fx.target.x,focus.y-fx.target.y)<1e-6)
    for (let i=0;i<2;i++) {
      const tip = beam.mounts.tips[i]
      assert.ok(tip.equals(beam.lights[i].position))
      assert.ok(tip.clone().applyMatrix4(camera.matrixWorldInverse).equals(beam.uniforms.emitters.value[i]))
    }
  }
  step(.05)
  assert.ok(!fx.firing && !fx.active && !fx.beam.mesh.visible)
  fx.reset()
  assert.ok(!fx.beam.mounts.group.visible && fx.beam.lights.every(l=>l.intensity===0))
})

test('one pulse heats the contact point after travel, pauses, then cools without erasing the crater', {skip}, async ()=>{
  const {fx,damage,space,step,uniforms:u} = await orbit()
  fx.armed=true
  fx.aim(.27,-.72)
  fx.fire()
  step(.084)
  assert.ok(fx.onEarth && fx.firing)
  assert.equal(damage.count,0)
  step(.002)
  assert.equal(u.scarCount.value,1)
  const crater=u.scarCentre.value[0], state=u.scarState.value[0], hot=u.hotSpot.value
  assert.ok(project(new Vector3().copy(crater),u).distanceTo(fx.target)<1e-6)
  assert.ok(hot.w>0 && new Vector3().copy(hot).distanceTo(crater)<1e-6)
  assert.ok(crater.w>0 && state.x>0)
  const initialHeat=state.x, initialStrain=crater.w
  const snapshot=()=>[fx.duration,fx.pulse,crater.w,state.x,hot.w]
  const paused=snapshot()
  step(0)
  assert.deepEqual(snapshot(),paused)
  for (let i=0;i<9;i++) step(.05)
  assert.ok(!fx.firing && !fx.active && space.dome.visible && !fx.background)
  assert.equal(hot.w,0)
  const heat=state.x, strain=crater.w
  assert.ok(strain>initialStrain && strain<1 && heat>initialHeat)
  for (let i=0;i<20;i++) step(.05)
  assert.ok(state.x>0 && state.x<heat)
  assert.equal(crater.w,strain)
  fx.reset()
  assert.equal(damage.count,0)
  assert.equal(damage.focus,0)
})

test('holding over a nearby spot reopens one crater, distant strikes cannot combine to split Earth', {skip}, async ()=>{
  const {fx,damage,step} = await orbit()
  fx.armed=true
  fx.aim(-.4,-.72)
  fx.fire()
  for (let i=0;i<18;i++) step(.05,true)
  const first=damage.centres[0].clone()
  fx.aim(-.39,-.72)
  for (let i=0;i<20;i++) step(.05,true)
  assert.equal(damage.count,1)
  const strain=damage.centres[0].w
  assert.ok(strain>first.w)
  assert.ok(new Vector3().copy(damage.spot).distanceTo(first)>1e-5)
  fx.aim(.54,-.54)
  for (let i=0;i<40;i++) step(.05,true)
  assert.ok(fx.firing && fx.duration>3.8 && !fx.active)
  assert.equal(damage.count,2)
  assert.equal(damage.centres[0].w,strain)
  assert.ok(damage.focus+strain>1 && damage.focus<1)
  assert.ok(damage.state[0].x<damage.state[1].x)
  fx.aim(-.4,-.72)
  for (let i=0;i<50 && !fx.active;i++) step(.05,true)
  assert.ok(fx.active && damage.centres[0].w===1)
})

test('a crater can be targeted again at its new screen position after Earth rotates', {skip}, async ()=>{
  const {fx,damage,step,uniforms:u} = await orbit()
  fx.armed=true
  fx.aim(.32,-.67)
  fx.fire()
  for (let i=0;i<10;i++) step(.05)
  const crater=damage.centres[0], strain=crater.w
  u.earthBasis.value.setFromMatrix4(new Matrix4().makeRotationY(.23))
  step(.05)
  assert.equal(damage.focus,0)
  const local = new Vector3().copy(crater).applyMatrix3(u.earthBasis.value.clone().transpose())
  const aim = project(local,u)
  assert.ok(aim.distanceTo(fx.target)>.05)
  fx.aim(aim.x,aim.y)
  fx.fire()
  for (let i=0;i<5;i++) step(.05)
  assert.equal(damage.count,1)
  assert.ok(damage.focus>strain)
  assert.ok(new Vector3().copy(damage.spot).distanceTo(crater)<1e-6)
})

test('a steady aim at cruise speed reaches critical damage on the default orbit', {skip}, async t=>{
  const { Space } = await import('../src/space.js')
  const { Battle } = await import('../src/battle.js')
  // Run the actual camera, geographic frame and flight integration without
  // loading geographic images or creating a WebGL context.
  t.mock.method(TextureLoader.prototype,'loadAsync',async()=>new Texture())
  const original = globalThis.matchMedia
  globalThis.matchMedia = ()=>({matches:false})
  t.after(()=>{
    if (original) globalThis.matchMedia=original
    else delete globalThis.matchMedia
  })
  for (const [aspect,fps] of [[1.78,60],[.46,30],[1,144]]) {
    const dt=1/fps
    const scene=new Scene(), flight=new Flight()
    const rig=new Rig(new PerspectiveCamera(33,aspect,.024,200))
    const vehicle={id:'a80',body:new Group()}
    const space=new Space(scene,null,{},false)
    const fx=new Battle(scene,space,true)
    fx.armed=true
    fx.fire()
    for (let i=0;i<fps*5 && !fx.active;i++) {
      flight.update(dt)
      vehicle.body.quaternion.copy(flight.rotation)
      rig.update(dt,flight,vehicle.body,aspect)
      space.update(flight,rig,aspect,dt)
      fx.update(dt,vehicle,rig,true)
      assert.ok(fx.onEarth)
    }
    assert.ok(fx.active && flight.distance>15, 'critical while cruising at '+fps+' fps')
    assert.equal(space.damage.count,1)
    fx.reset()
  }
})

test('fracture starts at the actual strike and follows the rotating Earth without changing camera or altitude', {skip}, async ()=>{
  for (const aspect of [1.78,.46,1]) {
    const {fx,space,step,camera,uniforms:u} = await orbit(aspect)
    const pose = camera.matrixWorld.clone()
    const sky = u.skyBasis.value.clone()
    fx.armed = true
    for (const x of [-.39,.48]) {
      const previousSeed=fx.seed
      fx.aim(x,-.66)
      holdToSplit(fx,step)
      assert.ok(fx.active && fx.background && !space.dome.visible)
      assert.notEqual(fx.seed,previousSeed)
      const point = new Vector3(0,1,0).applyMatrix3(fx.material.uniforms.impactBasis.value)
      assert.ok(project(point,u).distanceTo(fx.target)<1e-6)
      const geo=point.applyMatrix3(u.earthBasis.value)
      const paused = fx.time
      step(0)
      assert.equal(fx.time,paused)
      fx.aim(-x,.3)
      u.earthBasis.value.setFromMatrix4(new Matrix4().makeRotationY(x))
      step(.04,true)
      assert.ok(fx.beam.uniforms.aim.value.equals(fx.target))
      assert.ok(new Vector3(0,1,0).applyMatrix3(fx.material.uniforms.impactBasis.value)
        .applyMatrix3(u.earthBasis.value).distanceTo(geo)<1e-6)
      for(let i=0;i<30;i++) step(.1)
      assert.ok(fx.chunks.parts.some(p=>p.mesh.position.length()>.08))
      assert.ok(!fx.beam.mesh.visible)
      assert.ok(camera.matrixWorld.equals(pose) && u.skyBasis.value.equals(sky))
      assert.equal(u.heightKm.value,420)
      for(let i=0;i<44;i++) step(.1)
      assert.ok(fx.armed && !fx.active && space.dome.visible)
      assert.equal(fx.chunks,null)
      assert.equal(u.splitTime.value,-1)
      assert.equal(space.damage.count,0)
    }
  }
})

test('switching emitters off preserves the current fracture, resetting flight clears it', {skip}, async ()=>{
  const {fx,step,space} = await orbit()
  fx.armed=true
  fx.aim(.05,-.54)
  holdToSplit(fx,step)
  fx.armed=false
  step(.05,true)
  assert.ok(fx.active && !fx.beam.mounts.group.visible && !fx.firing)
  fx.reset()
  assert.ok(space.dome.visible && !fx.active && !fx.background && !fx.armed)
  assert.equal(space.damage.count,0)
  assert.equal(space.damage.spot.w,0)
})
