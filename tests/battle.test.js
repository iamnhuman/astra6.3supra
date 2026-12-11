import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import * as modules from 'node:module'
import { Color, Group, Matrix3, Mesh, Matrix4, PerspectiveCamera, Scene, Vector2, Vector3 } from 'three'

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
  const uniforms = {
    skyBasis:{value:new Matrix3()}, earthBasis:{value:new Matrix3()},
    extent:{value:new Vector2(.61*aspect,.61)}, heightKm:{value:420},
    splitTime:{value:-1}, splitSeed:{value:0},
  }
  uniforms.skyBasis.value.setFromMatrix4(new Matrix4().makeRotationX(-.36))
  const space = {dome:new Mesh(),uniforms,rim:{color:new Color(),intensity:1}}
  const vehicle = {id:'a70',body:new Group()}
  const camera = new PerspectiveCamera(33,aspect,.024,200)
  camera.position.set(4,2,6)
  camera.lookAt(0,0,0)
  camera.updateMatrixWorld()
  const rig = {camera,reduced:false}
  const fx = new Battle(scene,space,true)
  const step = (dt,held=false)=>fx.update(dt,vehicle,rig,held)
  return {fx,space,vehicle,step,camera,uniforms}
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

test('fracture starts at the actual strike and follows the rotating Earth without changing camera or altitude', {skip}, async ()=>{
  for (const aspect of [1.78,.46,1]) {
    const {fx,space,step,camera,uniforms:u} = await orbit(aspect)
    const pose = camera.matrixWorld.clone()
    const sky = u.skyBasis.value.clone()
    fx.armed = true
    for (const x of [-.39,.48]) {
      const previousSeed=fx.seed
      fx.aim(x,-.66)
      assert.ok(fx.fire())
      for (let i=0;i<8;i++) step(.05)
      assert.ok(fx.active && fx.background && !space.dome.visible)
      assert.notEqual(fx.seed,previousSeed)
      const point = new Vector3(0,1,0).applyMatrix3(fx.material.uniforms.impactBasis.value)
      const view = point.clone().sub(new Vector3(0,1+420/6371,0)).applyMatrix3(sky.clone().transpose())
      const projection = new Vector2(-view.x/view.z,-view.y/view.z).divide(u.extent.value)
      assert.ok(projection.distanceTo(fx.target)<1e-6)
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
    }
  }
})

test('switching emitters off preserves the current fracture, resetting flight clears it', {skip}, async ()=>{
  const {fx,step,space} = await orbit()
  fx.armed=true
  fx.aim(.05,-.54)
  fx.fire()
  for (let i=0;i<10;i++) step(.05)
  fx.armed=false
  step(.05,true)
  assert.ok(fx.active && !fx.beam.mounts.group.visible && !fx.firing)
  fx.reset()
  assert.ok(space.dome.visible && !fx.active && !fx.background && !fx.armed)
})
