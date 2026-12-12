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
    const rotation=flight.rotation.clone()
    rig.update(dt,flight,body,aspect)
    space.update(flight,rig,aspect,dt)
    assert.ok(flight.rotation.equals(rotation),'view changes must not steer the vehicle')
  }
  return {flight,body,rig,update,u,surfaceHit}
}

// Earth and the car have different projection matrices. Measure both in
// fractions of the shorter screen dimension so the heading is aspect-correct.
function projectedCar({body,rig,u},aspect) {
  const scale=new Vector2(aspect,1).multiplyScalar(.5/Math.min(aspect,1))
  const earth=new Vector3(0,-1,0).applyMatrix3(u.skyBasis.value.clone().transpose())
  const planet=new Vector2(-earth.x/earth.z,-earth.y/earth.z).divide(u.extent.value).multiply(scale)
  function project(z) {
    const point=body.localToWorld(new Vector3(0,0,z)).project(rig.camera)
    assert.ok(Math.max(Math.abs(point.x),Math.abs(point.y),Math.abs(point.z))<1,'car in frame')
    return new Vector2(point.x,point.y).multiply(scale)
  }
  const origin=project(0)
  const forward=project(-2).sub(origin)
  const inward=planet.sub(origin)
  return {origin,radius:inward.length(), alignment:forward.normalize().dot(inward.normalize())}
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

test('the nose points towards the planet in overview, including after a turn and drag', {skip}, async t=>{
  const view=await setup(t)
  const {flight,rig,update}=view
  for (const aspect of [390/844,16/9]) {
    flight.reset()
    rig.select(0,true)
    rig.dolly(10000)
    update(2,aspect)
    const start=projectedCar(view,aspect)
    assert.ok(start.alignment>.97,'initial alignment '+start.alignment)
    rig.drag(320,-110)
    for (let i=0;i<120;i++) {
      flight.update(1/60,{turn:1})
      update(1/60,aspect)
    }
    assert.ok(Math.abs(flight.yaw)>.1 && flight.pitch===0)
    const turned=projectedCar(view,aspect)
    assert.ok(turned.alignment>.97,'turn alignment '+turned.alignment)
    for (let i=0;i<120;i++) {
      flight.update(1/60,{pitch:-1})
      update(1/60,aspect)
    }
    const descending=projectedCar(view,aspect)
    assert.ok(descending.alignment>.97,'descent alignment '+descending.alignment)
  }
})

test('pitch moves the projected vehicle closer to or farther from Earth during flight', {skip}, async t=>{
  const view=await setup(t)
  const {flight,rig,update}=view
  for (const aspect of [390/844,16/9]) for (const pitch of [-1,1]) {
    flight.reset()
    rig.select(0,true)
    rig.toggleGlobe()
    update(2,aspect)
    const start=projectedCar(view,aspect)
    const altitude=flight.altitude
    for (let i=0;i<480;i++) {
      flight.update(1/60,{pitch})
      update(1/60,aspect)
    }
    const end=projectedCar(view,aspect)
    assert.ok((flight.altitude-altitude)*pitch>40)
    assert.ok((end.radius-start.radius)*pitch>.01,
      'pitch '+pitch+' at aspect '+aspect+' moved radius from '+start.radius+' to '+end.radius)
    if (pitch<0) assert.ok(end.alignment>.97,'descent alignment '+end.alignment)
    if (pitch>0) assert.ok(end.alignment<-.97,'climb alignment '+end.alignment)
  }
})

test('at an intermediate wheel zoom the car faces Earth and its distance changes at low speed', {skip}, async t=>{
  const view=await setup(t)
  const {flight,rig,update}=view
  const aspect=2510/1334
  flight.update(.915,{throttle:-1}).update(4)
  flight.altitude=435
  rig.dolly(930)
  rig.drag(210,-440)
  update(2,aspect)
  assert.ok(rig.globe<1 && !rig.overview)
  const start=projectedCar(view,aspect)
  assert.ok(start.alignment>.97)
  for(let i=0;i<300;i++){
    flight.update(1/60,{pitch:-1})
    update(1/60,aspect)
  }
  const end=projectedCar(view,aspect)
  assert.ok(end.alignment>.97 && end.radius<start.radius)
  assert.ok(flight.altitude<425)
})

for (const zoom of [930,10000]) {
  test('the car flies over a stable Earth and stops under braking at zoom '+zoom, {skip}, async t=>{
    const view=await setup(t)
    const {flight,rig,update,u,surfaceHit}=view
    for (const aspect of [390/844,16/9]) {
      flight.reset()
      rig.select(0,true)
      rig.dolly(zoom)
      update(2,aspect)
      const aim=new Vector2(.15,-.26)
      function groundPoint() {
        const hit=new Vector3()
        assert.ok(surfaceHit(aim,u,hit))
        return hit.applyMatrix3(u.earthBasis.value)
      }
      const ground=groundPoint(), sun=u.sun.value.clone()
      const advance=(seconds,controls)=>{
        for(let i=0;i<seconds*60;i++) {
          flight.update(1/60,controls)
          update(1/60,aspect)
          assert.ok(ground.distanceTo(groundPoint())<1e-8,'terrain remains under the cursor')
          assert.ok(sun.distanceTo(u.sun.value)<1e-8,'the terminator stays put')
        }
        return projectedCar(view,aspect).origin
      }
      const start=projectedCar(view,aspect).origin
      const coast=advance(2)
      const fast=advance(2,{boost:true})
      assert.ok(start.distanceTo(coast)>.035,'cruising should be visible')
      assert.ok(coast.distanceTo(fast)>2*start.distanceTo(coast),'boost increases map motion')
      const right=advance(1,{turn:1})
      const left=advance(1,{turn:-1})
      assert.ok(fast.cross(right)>.08*fast.length(),'turning right changes the projected position')
      assert.ok(right.cross(left)<-.05*right.length(),'turning left reverses the turn')
      advance(2,{pitch:-1})
      const stopped=advance(6,{throttle:-1})
      assert.ok(flight.speed<1e-6)
      const idle=advance(2)
      assert.ok(stopped.distanceTo(idle)<1e-7,'no motion from a timer at rest')
      assert.ok(flight.distance>50 && flight.worldRotation.angleTo(rig.mapFrame)>.001)
      rig.drag(200,0)
      update(2,aspect)
      assert.ok(ground.distanceTo(groundPoint())>.01,'manual inspection still rotates the globe')
      rig.dolly(-10000)
      update(2,aspect)
      assert.equal(rig.mapLock,0)
      assert.equal(u.heightKm.value,flight.altitude)
    }
  })
}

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

test('an intermediate zoom crosses repeated full turns without flipping either camera', {skip}, async t=>{
  const view=await setup(t)
  const {flight,rig,update}=view
  rig.dolly(690)
  update(2,16/9)
  assert.ok(rig.mapLock>0 && rig.mapLock<1)
  for (let i=0;i<600;i++) {
    const sky=rig.sky.clone(), pose=rig.camera.quaternion.clone()
    rig.drag(4,0)
    flight.update(1/60,{turn:1})
    update(1/60,16/9)
    assert.ok(rig.sky.angleTo(sky)<.1 && rig.camera.quaternion.angleTo(pose)<.1)
  }
  rig.dolly(-10000)
  update(2,16/9)
  assert.equal(rig.mapLock,0)
  assert.equal(rig.globe,0)
})

test('instant reset restores the original orbit and projection after a globe view', {skip}, async t=>{
  const view=await setup(t)
  const {rig,flight,body,update,u}=view
  flight.update(1,{turn:.55,pitch:-.2,roll:.3})
  update(0,16/9)
  const initial=u.skyBasis.value.clone(), extent=u.extent.value.clone()
  const pose=rig.camera.matrixWorld.clone(), lens=rig.camera.projectionMatrix.clone()
  const initialRotation=flight.rotation.clone()
  rig.toggleGlobe()
  rig.drag(-185,90)
  update(2,16/9)
  checkGlobe(view,16/9)
  rig.select(0,true)
  update(0,16/9)
  assert.ok(flight.rotation.equals(initialRotation))
  assert.ok(body.quaternion.equals(initialRotation))
  assert.ok(rig.camera.matrixWorld.equals(pose))
  assert.ok(rig.camera.projectionMatrix.equals(lens))
  assert.equal(u.heightKm.value,flight.altitude)
  assert.ok(u.skyBasis.value.equals(initial))
  assert.ok(u.extent.value.equals(extent))
})
