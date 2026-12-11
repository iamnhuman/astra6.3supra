import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import * as modules from 'node:module'
import { Color, Group, Matrix3, Mesh, PerspectiveCamera, Quaternion, Scene, Vector2, Vector3 } from 'three'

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

test('laser aim follows the projected impact in both orientations and resets after every shot', { skip }, async ()=>{
  const { Battle } = await import('../src/battle.js')
  const scene = new Scene()
  const uniforms = {
    skyBasis:{value:new Matrix3()}, extent:{value:new Vector2()}, heightKm:{value:420},
    splitTime:{value:-1}, splitSeed:{value:0},
  }
  const space = {dome:new Mesh(),uniforms,rim:{color:new Color(),intensity:1}}
  const vehicle = {body:new Group()}
  const optics = {finish:{uniforms:{blackout:{value:0}}}}
  const camera = new PerspectiveCamera(33,1,.024,200)
  const rig = {camera,sky:new Quaternion(),reduced:false}
  const fx = new Battle(scene,space,true)
  assert.equal(fx.fire(),false)
  fx.armed=true
  for (const aspect of [1.78,.46,1]) {
    const oldSeed = fx.seed
    assert.ok(fx.fire())
    assert.notEqual(fx.seed,oldSeed)
    assert.equal(fx.fire(),false)
    let hit = false, broken = false, back = false
    for (let frame=0;frame<101;frame++) {
      camera.aspect=aspect
      camera.position.set(0,2,8)
      camera.quaternion.identity()
      uniforms.extent.value.set(.61*aspect,.61)
      uniforms.heightKm.value=420
      fx.advance(.1)
      fx.update(vehicle,rig,aspect,optics)
      assert.ok(camera.matrixWorld.elements.every(Number.isFinite))
      if (fx.time > 1.2 && fx.time < 2.6) {
        const point = new Vector3(0,-1,0).applyMatrix3(uniforms.skyBasis.value.clone().transpose())
        const aim = fx.beam.uniforms.aim.value
        assert.ok(Math.abs(-point.x/point.z/uniforms.extent.value.x-aim.x)<1e-6)
        assert.ok(Math.abs(-point.y/point.z/uniforms.extent.value.y-aim.y)<1e-6)
        assert.ok(aim.length()<.3 && fx.beam.mesh.visible)
        hit = true
      }
      if (fx.time > 4 && fx.time < 6) {
        assert.ok(fx.background && !space.dome.visible)
        assert.ok(fx.chunks.parts.some(p=>p.mesh.position.length()>.08))
        assert.equal(fx.beam.mesh.visible,false)
        const prior=fx.time
        fx.advance(0)
        assert.equal(fx.time,prior)
        broken = true
      }
      if (fx.time>8.5 && space.dome.visible) back=true
    }
    assert.ok(hit && broken && back && !fx.active)
    assert.equal(fx.background,null)
    assert.equal(fx.chunks,null)
    assert.ok(fx.beam.lights.every(l=>l.intensity===0))
    assert.equal(uniforms.splitTime.value,-1)
  }
  fx.fire()
  fx.advance(2)
  fx.update(vehicle,rig,1,optics)
  fx.reset()
  assert.ok(!fx.active && !fx.background && space.dome.visible && !fx.beam.mesh.visible)
})
