import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import * as modules from 'node:module'
import { Group, Matrix3, Matrix4, Mesh, PerspectiveCamera, Scene, Vector2, Vector3 } from 'three'
import { TRAVEL } from '../src/beam-timing.js'
import { SurfaceDamage } from '../src/damage.js'

const skip = !modules.registerHooks && 'Node 22.15+ required for shader imports'
if (!skip) modules.registerHooks({
  load(url,context,next) {
    if (!url.endsWith('?raw')) return next(url,context)
    const source = 'export default '+JSON.stringify(readFileSync(new URL(url),'utf8'))
    return {format:'module',source,shortCircuit:true}
  },
})

async function setup(aspect=1.78) {
  const {Battle} = await import('../src/battle.js')
  const damage = new SurfaceDamage()
  const sky = new Matrix3().setFromMatrix4(new Matrix4().makeRotationX(-.63))
  const uniforms = {
    ...damage.uniforms,skyBasis:{value:sky},earthBasis:{value:new Matrix3()},
    extent:{value:new Vector2(.61*aspect,.61)},heightKm:{value:420},splitTime:{value:-1},
  }
  const fx = new Battle(new Scene(),{damage,dome:new Mesh(),uniforms},false)
  const vehicle = {body:new Group(),id:'a90'}
  vehicle.body.rotation.set(.24,.06,-.32)
  const camera = new PerspectiveCamera(37,aspect,.1,200)
  camera.position.set(4,3,8)
  camera.lookAt(0,0,0)
  camera.updateMatrixWorld()
  const rig = {camera,reduced:false}
  fx.armed=true
  fx.aim(.19,-.42)
  const hits=[]
  const satellites = {
    origin:new Vector3(40,-7,13),
    site:{id:'first'},
    pick(target,eye){
      if (!this.site) return null
      const p = eye.projectionMatrix.elements
      const point = new Vector3(target.x/p[0],target.y/p[5],-1).multiplyScalar(17).applyMatrix4(eye.matrixWorld)
      return {site:this.site,point}
    },
    strike({site,point}){
      assert.equal(site,this.site)
      hits.push({site,point:point.clone()})
      this.site=null
    },
  }
  const step=(dt,held=false)=>fx.update(dt,vehicle,rig,held,satellites)
  return {fx,vehicle,camera,rig,satellites,step,hits,damage}
}

test('both prisms and their projected ribbons converge on one moving panel at its real depth', {skip},async()=>{
  for (const aspect of [1.78,.46]) {
    const {fx,vehicle,camera,satellites,step,hits,damage} = await setup(aspect)
    step(.08)
    assert.ok(fx.onSatellite && !fx.onEarth && !fx.firing)
    const point = satellites.pick(fx.target,camera).point
    fx.fire()
    step(TRAVEL-.001)
    assert.equal(hits.length,0)
    step(0)
    assert.equal(hits.length,0)
    const travel = new Vector3(.13,.05,-.72)
    satellites.origin.add(travel)
    point.sub(travel)
    step(.002)
    assert.equal(hits.length,1)
    assert.ok(hits[0].point.distanceTo(point)<1e-10)
    assert.equal(damage.count,0)
    const beam=fx.beam, u=beam.uniforms
    assert.ok(beam.focus.distanceTo(point)<1e-10)
    assert.ok(Math.abs(u.contactTime.value-.001)<1e-8)
    assert.equal(u.localHit.value,1)
    const projected=point.clone().project(camera)
    assert.ok(u.aim.value.distanceTo(new Vector2(projected.x,projected.y))<1e-8)
    const depth = -point.clone().applyMatrix4(camera.matrixWorldInverse).z
    assert.ok(Math.abs(u.focusDepth.value-depth)<1e-8)
    for (let i=0;i<2;i++) {
      const direction = new Vector3(0,0,-1).applyQuaternion(beam.mounts.rotations[i])
        .applyQuaternion(vehicle.body.quaternion)
      assert.ok(direction.angleTo(point.clone().sub(beam.mounts.tips[i]))<1e-6)
    }
  }
})

test('short pulses stop at the wreck at any frame rate without heating the globe behind it', {skip},async()=>{
  for (const dt of [.1,.05,1/60,1/144]) {
    const {fx,step,hits,damage} = await setup()
    fx.fire()
    while (fx.pulse>0) {
      step(dt)
      assert.ok(fx.onSatellite && !fx.onEarth)
    }
    step(dt)
    assert.ok(!fx.onSatellite && fx.onEarth && !fx.firing)
    assert.equal(hits.length,1)
    assert.equal(damage.count,0)
    assert.equal(fx.beam.uniforms.localHit.value,0)
    assert.equal(fx.beam.uniforms.focusDepth.value,90)
  }
})

test('sustained contact cools the ground, follows map transformations and then releases the target', {skip},async()=>{
  const {fx,step,hits,damage,satellites,camera} = await setup()
  satellites.site=null
  step(.2,true)
  assert.equal(damage.count,1)
  const heat=damage.state[0].x, strain=damage.centres[0].w
  const rot = new Matrix4().makeRotationY(.23)
  const inverse = rot.clone().invert()
  satellites.toWorld = p=>p.applyMatrix4(rot).add(satellites.origin)
  satellites.toLocal = p=>p.sub(satellites.origin).applyMatrix4(inverse)
  satellites.site={id:'second'}
  const fixed=satellites.toWorld(satellites.pick(fx.target,camera).point)
  step(.02,true)
  assert.equal(hits.length,1)
  inverse.makeRotationY(-.29)
  step(.1,true)
  assert.ok(fx.beam.focus.distanceTo(satellites.toLocal(fixed))<1e-8)
  assert.ok(fx.onSatellite && !fx.onEarth)
  assert.ok(damage.state[0].x<heat)
  assert.equal(damage.centres[0].w,strain)
  step(.1,true)
  assert.ok(!fx.onEarth)
  step(.04,true)
  assert.ok(fx.onEarth && !fx.onSatellite)
  assert.ok(damage.centres[0].w>strain)
  assert.equal(hits.length,1)
})

test('cancelling a pulse before arrival drops the pending satellite contact', {skip},async()=>{
  const {fx,step,hits} = await setup()
  fx.fire()
  step(.027)
  fx.reset()
  step(.1,true)
  assert.equal(hits.length,0)
  assert.ok(!fx.onSatellite && !fx.firing && !fx.beam.mesh.visible)
})
