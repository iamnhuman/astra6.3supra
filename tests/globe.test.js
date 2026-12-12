import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import * as modules from 'node:module'
import test from 'node:test'
import { Group, PerspectiveCamera, Scene, Texture, TextureLoader, Vector2, Vector3 } from 'three'
import { Rig } from '../src/camera.js'
import { Flight } from '../src/flight.js'

const skip = !modules.registerHooks && 'Node 22.15+ required for shader imports'
if (!skip) {
  modules.registerHooks({
    load(url,context,next) {
      if (!url.endsWith('?raw')) return next(url,context)
      const source='export default '+JSON.stringify(readFileSync(new URL(url),'utf8'))
      return {format:'module',source,shortCircuit:true}
    },
  })
}

async function setup(t) {
  const { Space } = await import('../src/space.js')
  const { surfaceHit } = await import('../src/battle.js')
  t.mock.method(TextureLoader.prototype,'loadAsync',async()=>new Texture())
  const previous=globalThis.matchMedia
  globalThis.matchMedia=()=>({matches:false})
  t.after(()=>{
    if (previous) globalThis.matchMedia=previous
    else delete globalThis.matchMedia
  })
  const flight=new Flight(), body=new Group()
  const rig=new Rig(new PerspectiveCamera(33,1,.024,200))
  const space=new Space(new Scene(),null,{},false)
  const u=space.uniforms
  function update(dt,aspect) {
    body.quaternion.copy(flight.rotation)
    rig.update(dt,flight,body,aspect)
    space.update(flight,rig,aspect,dt)
  }
  return {flight,rig,update,u,surfaceHit}
}

// The limb of the unit sphere is the circle where the surface normal is
// perpendicular to the observer ray. Project it independently of surfaceHit.
function checkGlobe({u,surfaceHit},aspect) {
  const height=1+u.heightKm.value/6371
  const eye=new Vector3(0,height,0)
  const inverse=u.skyBasis.value.clone().transpose()
  const screen=new Vector2(Math.max(1,aspect),Math.max(1,1/aspect))
  function project(point) {
    const view=point.clone().sub(eye).applyMatrix3(inverse)
    assert.ok(view.z<0)
    return new Vector2(-view.x/view.z,-view.y/view.z).divide(u.extent.value)
  }
  const center=project(new Vector3())
  assert.ok(center.clone().multiply(screen).length()<.005,'planet should be centred')
  const radius=Math.sqrt(1-1/(height*height))
  const hit=new Vector3()
  for (let i=0;i<16;i++) {
    const a=i*Math.PI/8
    const edge=project(new Vector3(radius*Math.cos(a),1/height,radius*Math.sin(a)))
    assert.ok(Math.max(Math.abs(edge.x),Math.abs(edge.y))<.9,'clear margin around the limb')
    const size=edge.clone().sub(center).multiply(screen).length()
    assert.ok(size>=.7 && size<=.84,'fraction of short screen dimension: '+size)
    const inside=center.clone().lerp(edge,.98)
    const outside=center.clone().lerp(edge,1.02)
    assert.ok(surfaceHit(inside,u,hit))
    assert.ok(project(hit).distanceTo(inside)<1e-6)
    assert.equal(surfaceHit(outside,u,hit),false)
  }
}

test('full zoom frames the whole globe in portrait, landscape and square views', {skip}, async t=>{
  const view=await setup(t)
  const {rig,flight,update,u}=view
  for (const mode of [0,1,2,4]) {
    for (const aspect of [390/844,1,16/9,21/9]) {
      rig.select(mode,true)
      update(0,aspect)
      assert.equal(u.heightKm.value,flight.altitude)
      rig.dolly(10000)
      update(2,aspect)
      checkGlobe(view,aspect)
      assert.equal(flight.altitude,420)
      assert.ok(u.heightKm.value>flight.altitude)
      rig.dolly(-10000)
      update(2,aspect)
      assert.equal(u.heightKm.value,flight.altitude)
    }
  }
})

test('turning and resizing preserve the limb and aim without changing flight altitude', {skip}, async t=>{
  const view=await setup(t)
  const {rig,flight,update,u}=view
  flight.altitude=780
  rig.toggleGlobe()
  update(2,16/9)
  checkGlobe(view,16/9)
  rig.drag(320,-110)
  for (let i=0;i<120;i++) {
    flight.update(1/60,{turn:1,roll:.35,boost:true})
    update(1/60,390/844)
  }
  assert.ok(Math.abs(flight.yaw)>.1 && flight.distance>0)
  assert.equal(flight.altitude,780)
  checkGlobe(view,390/844)
  rig.toggleGlobe()
  update(2,390/844)
  assert.ok(Math.abs(u.heightKm.value-flight.altitude)<1)
})

test('cockpit zoom stays local and the overview button switches to an exterior camera', {skip}, async t=>{
  const view=await setup(t)
  const {rig,flight,update,u}=view
  rig.select(3,true)
  rig.dolly(10000)
  update(2,390/844)
  assert.ok(rig.cockpit && !rig.overview)
  assert.equal(u.heightKm.value,flight.altitude)
  rig.toggleGlobe()
  update(2,390/844)
  assert.ok(!rig.cockpit && rig.overview)
  checkGlobe(view,390/844)
})

test('instant reset restores the original orbit and projection after a globe view', {skip}, async t=>{
  const view=await setup(t)
  const {rig,flight,update,u}=view
  update(0,16/9)
  const initial=u.skyBasis.value.clone(), extent=u.extent.value.clone()
  rig.toggleGlobe()
  update(2,16/9)
  checkGlobe(view,16/9)
  rig.select(0,true)
  update(0,16/9)
  assert.equal(u.heightKm.value,flight.altitude)
  assert.ok(u.skyBasis.value.equals(initial))
  assert.ok(u.extent.value.equals(extent))
})
