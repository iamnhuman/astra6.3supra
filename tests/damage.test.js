import assert from 'node:assert/strict'
import test from 'node:test'
import { Matrix3, Vector3 } from 'three'
import { SurfaceDamage } from '../src/damage.js'

const basis=new Matrix3()
const up=new Vector3(0,1,0)

test('equivalent exposure has the same effect across frame rates and less at the limb',()=>{
  function strike(steps,incidence) {
    const damage=new SurfaceDamage()
    const dt=2/steps
    for (let i=0;i<steps;i++) damage.update(dt,up,basis,dt,incidence,12)
    return damage.focus
  }
  const direct=strike(1,1)
  assert.ok(direct>0 && direct<1)
  for (const fps of [24,30,60,144]) {
    assert.ok(Math.abs(strike(fps*2,1)-direct)<1e-10)
  }
  assert.ok(strike(120,0)<direct)
})

test('a long sweep reuses the weakest scar and keeps a heavily damaged crater',()=>{
  const damage=new SurfaceDamage()
  damage.update(2,up,basis,2,1,27)
  const strain=damage.focus
  const limit=damage.centres.length
  for (let i=0;i<limit*2;i++) {
    const position=new Vector3(Math.cos(.07*i),0,Math.sin(.07*i))
    damage.update(.02,position,basis,.02,.9,i)
    assert.ok(damage.locate(position)>=0)
  }
  assert.equal(damage.count,limit)
  damage.update(.02,up,basis,0,1,0)
  assert.equal(damage.focus,strain)
  damage.clear()
  assert.equal(damage.locate(up),-1)
  assert.equal(damage.count,0)
})
