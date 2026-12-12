import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import * as modules from 'node:module'
import test from 'node:test'
import {
  Color, InstancedBufferAttribute, Matrix3, Mesh, MeshBasicMaterial, Scene, Triangle, Vector3, Vector4,
} from 'three'
import { SurfaceDamage } from '../src/damage.js'
import { Fracture, ROCK_END } from '../src/fracture.js'

function samples(model,count) {
  const make = () => new InstancedBufferAttribute(new Float32Array(count*4),4)
  const launch=make(), impulse=make()
  model.ejecta(launch,impulse)
  return {launch,impulse}
}

test('impact vents, rim chips and late showers keep their timing across quality levels and pause',()=>{
  const material=new MeshBasicMaterial()
  const mobile=new Fracture(797,material,true)
  const desktop=new Fracture(797,material,false)
  const {launch,impulse}=samples(desktop,1350)
  const compact=samples(mobile,450)
  assert.ok(launch.array.every(Number.isFinite) && impulse.array.every(Number.isFinite))
  const point=new Vector3()
  let sparks=0, late=0
  for (let i=0;i<launch.count;i++) {
    const time=launch.getW(i)
    const radius=impulse.getW(i)
    assert.ok(time>.1 && time<ROCK_END-1 && radius>0 && radius<.03)
    if (i<compact.launch.count) {
      assert.equal(compact.launch.getW(i),time)
      assert.equal(compact.impulse.getW(i),radius)
    }
    if (time<1.7) {
      point.fromBufferAttribute(launch,i)
      assert.ok(point.y>.96 && Math.abs(point.length()-1)<.002 && radius<.001)
      sparks++
    }
    if (time>3.1) late++
  }
  assert.ok(sparks>90 && late>120)
  desktop.update(3.1)
  const pose=desktop.parts.map(({mesh})=>mesh.position.clone())
  const repeated=samples(desktop,1350)
  assert.deepEqual(repeated.launch.array,launch.array)
  assert.deepEqual(repeated.impulse.array,impulse.array)
  assert.deepEqual(desktop.parts.map(({mesh})=>mesh.position),pose)
  mobile.dispose()
  desktop.dispose()
  material.dispose()
})

test('molten fountains release smaller, diverging droplets from the same moving vent',()=>{
  const material=new MeshBasicMaterial()
  const model=new Fracture(313,material,true)
  const {launch,impulse}=samples(model,450)
  const vent=new Vector4(), particle=new Vector4()
  const head=new Vector3(), spray=new Vector3()
  let early=0, late=0
  for(let i=0;i<launch.count-3;i++) {
    vent.fromBufferAttribute(launch,i)
    if(!vent.equals(particle.fromBufferAttribute(launch,i+3))) continue
    if(vent.w<2.2) early++
    if(vent.w>2.5) late++
    head.fromBufferAttribute(impulse,i)
    for(let j=i+1;j<=i+3;j++) {
      assert.ok(vent.equals(particle.fromBufferAttribute(launch,j)))
      assert.ok(impulse.getW(j)<.36*impulse.getW(i))
      const spread=spray.fromBufferAttribute(impulse,j).distanceTo(head)
      assert.ok(spread>.02 && spread<.4)
    }
  }
  assert.ok(early>=6 && late>=6)
  model.dispose()
  material.dispose()
})

// Look up a few births geometrically rather than repeating the sampler's
// selection logic. A random shell around Earth cannot satisfy this test.
test('ejecta start on the moving crust or exposed cut face at the instant of release',()=>{
  const material=new MeshBasicMaterial()
  const model=new Fracture(33,material,true)
  const {launch}=samples(model,450)
  const p=new Vector3(), local=new Vector3(), projected=new Vector3()
  const triangle=new Triangle()
  for (const i of [0,1,2,6,11,14,20,22,34,40,42,73]) {
    p.fromBufferAttribute(launch,i)
    model.update(launch.getW(i))
    model.root.updateMatrixWorld(true)
    const found=model.parts.some(({mesh})=>{
      mesh.worldToLocal(local.copy(p))
      const {position}=mesh.geometry.attributes
      const indices=mesh.geometry.index.array
      for (let j=0;j<indices.length;j+=3) {
        triangle.setFromAttributeAndIndices(position,indices[j],indices[j+1],indices[j+2])
        triangle.closestPointToPoint(local,projected)
        if (local.distanceToSquared(projected)<1e-11) return true
      }
      return false
    })
    assert.ok(found,'fragment '+i+' must start on its rotating parent')
  }
  model.dispose()
  material.dispose()
})

test('tails share their rocks’ data, skip reduced motion and reset cleanly', {
  skip: !modules.registerHooks && 'Node 22.15+ required for shader imports',
},async t=>{
  const hook=modules.registerHooks({
    load(url,context,next) {
      if (!url.endsWith('?raw')) return next(url,context)
      const source='export default '+JSON.stringify(readFileSync(new URL(url),'utf8'))
      return {format:'module',source,shortCircuit:true}
    },
  })
  t.after(()=>hook.deregister())
  const { Battle }=await import('../src/battle.js')
  const uniforms={
    earthBasis:{value:new Matrix3()}, impactBasis:{value:new Matrix3()}, heightKm:{value:420},
    splitTime:{value:-1}, splitMotion:{value:1}, splitSeed:{value:0},
  }
  const space={uniforms,dome:new Mesh(),damage:new SurfaceDamage(),rim:{color:new Color(),intensity:0}}
  const fx=new Battle(new Scene(),space,true)
  fx.point.set(.6,.8,0)
  fx.split()
  for (const name of ['launch','impulse']) {
    assert.equal(fx.debris.geometry.attributes[name],fx.trails.geometry.attributes[name])
  }
  const {launch}=fx.trails.geometry.attributes
  fx.update(1,null,{reduced:true},false)
  assert.ok(!fx.trails.visible && !fx.debris.visible && !launch.version)
  assert.equal(uniforms.splitMotion.value,.25)
  fx.update(.02,null,{reduced:false},false)
  assert.ok(fx.trails.visible && fx.debris.visible)
  assert.equal(launch.version,1)
  assert.equal(uniforms.splitMotion.value,1)
  assert.equal(uniforms.impactBasis,fx.trails.material.uniforms.impactBasis)
  assert.ok(new Vector3(0,1,0).applyMatrix3(uniforms.impactBasis.value).distanceTo(fx.point)<1e-6)
  fx.update(0,null,{reduced:false},false)
  assert.equal(launch.version,1)
  fx.reset()
  assert.ok(!fx.debris.visible && !fx.trails.visible && space.dome.visible)
})
