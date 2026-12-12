import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import * as modules from 'node:module'
import { Group, Matrix3, Matrix4, PerspectiveCamera, Scene, Vector2, Vector3 } from 'three'

const skip = !modules.registerHooks && 'Node 22.15+ required for shader imports'
if (!skip) {
  modules.registerHooks({
    load(url,context,next) {
      if (!url.endsWith('?raw')) return next(url,context)
      return { format:'module', source:'export default '+JSON.stringify(readFileSync(new URL(url),'utf8')), shortCircuit:true }
    },
  })
}

async function shot(small=false) {
  const { Beam } = await import('../src/beam.js')
  const beam = new Beam(new Scene(),small)
  const camera = new PerspectiveCamera(43,1.78,.024,200)
  camera.position.set(3,2,7)
  camera.lookAt(0,0,0)
  camera.updateMatrixWorld()
  const sky = new Matrix3().setFromMatrix4(new Matrix4().makeRotationX(-.42))
  const vehicle = { id:'a80', body:new Group() }
  const aim = new Vector2()
  const extent = new Vector2(1.13,.64)
  const point = new Vector3(0,0,1).applyMatrix3(sky)
  const tick = (age,hit=true,reduced=false,seed=32)=>
    beam.update(vehicle,camera,aim,age,hit,seed,reduced,1,hit ? point : null,sky,extent)
  return {beam,u:beam.uniforms,extent,sky,aim,point,tick}
}

test('incoming wave matches projected tangent axes at the centre, off-axis and near the limb', {skip}, async ()=>{
  const {u,extent,sky,point,aim,tick} = await shot()
  for (const [x,y,nx,ny,nz] of [[0,0,0,0,1],[.49,-.64,.72,.49,.9],[-.41,.31,.55,.52,.13],[0,0,.99,0,.01]]) {
    aim.set(x,y)
    const n = new Vector3(nx,ny,nz).normalize()
    point.copy(n).applyMatrix3(sky)
    tick(.18)
    const {x:c,y:s,z:ratio} = u.surface.value
    assert.ok(Math.abs(c*c+s*s-1)<1e-8)
    const tx = new Vector3(0,1,0).cross(n).normalize(), ty=n.clone().cross(tx)
    const project = v=>new Vector2(v.x+x*v.z*extent.x,v.y+y*v.z*extent.y)
    const dx=project(tx), dy=project(ty)
    const along = axis=>new Vector2(dx.dot(axis),dy.dot(axis))
    const major = along(new Vector2(c,s)), minor = along(new Vector2(-s,c))
    assert.ok(Math.abs(major.dot(minor))<1e-8)
    assert.ok(major.length()>=minor.length()-1e-8)
    assert.ok(Math.abs(Math.max(Math.sqrt(.025),minor.length()/major.length())-ratio)<1e-8)
  }
})

test('the local pulse is clocked to the shot, contact restarts on reacquisition and reduced motion skips the spray', {skip}, async ()=>{
  for (const small of [true,false]) {
    const {u,tick,beam} = await shot(small)
    tick(.035)
    const peak = beam.lights[0].intensity
    const fixed=beam.mesh.geometry.instanceCount
    assert.equal(u.contactTime.value,0)
    tick(.13)
    assert.ok(Math.abs(u.contactTime.value-.045)<1e-8)
    assert.ok(beam.mesh.geometry.instanceCount>fixed)
    tick(.24+.035)
    assert.ok(Math.abs(beam.lights[0].intensity-peak)<1e-8)
    const before = u.contactTime.value
    tick(.24+.035)
    assert.equal(u.contactTime.value,before)
    tick(.59,false)
    assert.equal(beam.mesh.geometry.instanceCount,fixed)
    assert.equal(u.contactTime.value,0)
    tick(.61)
    assert.ok(Math.abs(u.contactTime.value-.02)<1e-8)
    tick(.744,true,true)
    assert.equal(u.launchGlow.value,0)
    assert.equal(beam.mesh.geometry.instanceCount,fixed)
    tick(.05,true,false,48)
    assert.equal(u.contactTime.value,0)
    beam.hide()
    assert.equal(u.impact.value,0)
    assert.ok(beam.lights.every(l=>l.intensity===0))
  }
})
