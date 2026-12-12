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
  return {flight,body,rig,update,u,surfaceHit,space}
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
  assert.ok(center.clone().multiply(screen).length()<.17,'planet stays just below the car in level flight')
  const radius=Math.sqrt(1-1/(height*height))
  const hit=new Vector3()
  for (let i=0;i<16;i++) {
    const a=i*Math.PI/8
    const edge=project(new Vector3(radius*Math.cos(a),1/height,radius*Math.sin(a)))
    assert.ok(Math.max(Math.abs(edge.x),Math.abs(edge.y))<.9,'clear margin around the limb')
    const size=edge.clone().sub(center).multiply(screen).length()
    assert.ok(size>=.66 && size<=.8,'fraction of short screen dimension: '+size)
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

test('the zoom wheel and shortcut pull straight back on every exterior shot', {skip},async t=>{
  const view=await setup(t)
  const {rig,body,flight,update,u,space}=view
  const reference=new Rig(new PerspectiveCamera())
  const pivot=new Vector3(), direction=new Vector3()
  for (const mode of [0,1,2,4]) for (const aspect of [390/844,16/9]) {
    flight.reset()
    rig.select(mode,true)
    reference.select(mode,true)
    rig.drag(114,32)
    reference.drag(114,32)
    const both=(dt)=>{
      update(dt,aspect)
      reference.update(dt,flight,body,aspect)
      const close=reference.camera, wide=rig.camera
      assert.equal(rig.index,mode)
      assert.ok(close.quaternion.angleTo(wide.quaternion)<1e-7)
      assert.equal(close.fov,wide.fov)
      pivot.set(0,mode===1 ? .27 : -.035,.20).applyQuaternion(body.quaternion).add(body.position)
      const center=pivot.clone().project(wide)
      assert.ok(Math.hypot(center.x,center.y)<1e-7)
      direction.subVectors(wide.position,pivot)
      assert.ok(direction.angleTo(close.position.clone().sub(pivot))<1e-7)
      // Pulling away from Earth produces parallax on the surface but no
      // relative rotation of distant stars, the sun or the vehicle.
      const toStar=new Vector3(0,0,-1).applyMatrix3(u.skyBasis.value).applyMatrix3(u.celestialBasis.value)
      const expected=new Vector3(0,0,-1).applyQuaternion(reference.sky)
        .applyQuaternion(flight.worldRotation.clone().invert()).applyAxisAngle(new Vector3(0,1,0),2.28)
      assert.ok(toStar.distanceTo(expected)<1e-7)
      const sun=u.sun.value.clone().applyMatrix3(u.skyBasis.value.clone().transpose())
      const local=space.solar.clone().applyQuaternion(flight.worldRotation).applyQuaternion(reference.sky.clone().invert())
      assert.ok(sun.distanceTo(local)<1e-7)
      return direction.length()/close.position.distanceTo(pivot)
    }
    both(0)
    rig.dolly(280)
    const wheel=rig.zoom
    both(2)
    rig.toggleGlobe()
    for(let i=0;i<240;i++) {
      flight.update(1/60,{throttle:1,turn:.74,roll:.3,pitch:i<90 ? -.42 : .7,boost:i>=30})
      const ratio=both(1/60)
      if (i>90) assert.ok(ratio>3.2)
    }
    assert.ok(flight.distance>35)
    rig.toggleGlobe()
    assert.equal(rig.zoom,wheel)
    both(2)
    rig.dolly(-280)
    assert.ok(Math.abs(both(2)-1)<1e-5)
  }
})

test('terrain, light and altitude keep following the same flight at all distances', {skip},async t=>{
  const view=await setup(t)
  const {rig,flight,update,u,space,surfaceHit}=view
  rig.reduced=true // Isolate motion due to flight from the idle camera sway.
  for(const zoom of [0,690,930,10000]) {
    flight.reset()
    rig.select(1,true)
    rig.dolly(zoom)
    update(2,16/9)
    const point=()=>{
      const p=new Vector3()
      assert.ok(surfaceHit(new Vector2(.12,-.37),u,p))
      return p.applyMatrix3(u.earthBasis.value)
    }
    const ground=point(), height=u.heightKm.value, key=space.key.position.clone()
    for(let i=0;i<180;i++) {
      flight.update(1/60,{throttle:1})
      update(1/60,16/9)
    }
    assert.ok(ground.distanceTo(point())>.001)
    const target=ground.applyQuaternion(space.frame.clone().invert())
      .applyQuaternion(flight.worldRotation.clone().invert()).applyQuaternion(space.frame)
    assert.ok(point().distanceTo(target)<1e-7)
    assert.ok(space.key.position.distanceTo(key)>.001)
    assert.equal(u.heightKm.value,height)
    const first=flight.altitude
    for(let i=0;i<100;i++) {
      flight.update(1/60,{pitch:1})
      update(1/60,16/9)
    }
    assert.ok(flight.altitude>first+5)
    assert.ok(u.heightKm.value>height+5)
    assert.ok(Math.abs(flight.pitch)>1)
  }
})

test('the zoom shortcut matches the wheel limit and preserves manual orbit, boost and bank', {skip},async t=>{
  const {rig,flight,body,update}=await setup(t)
  const wheel=new Rig(new PerspectiveCamera())
  rig.toggleGlobe()
  wheel.dolly(10000)
  for (let i=0;i<200;i++) {
    flight.update(1/60,{turn:-1,roll:1,pitch:-.2,boost:true})
    rig.drag(2,-1)
    wheel.drag(2,-1)
    update(1/60,1.5)
    wheel.update(1/60,flight,body,1.5)
    assert.ok(wheel.camera.matrixWorld.equals(rig.camera.matrixWorld))
    assert.ok(wheel.sky.equals(rig.sky))
    assert.equal(wheel.pullback,rig.pullback)
  }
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

test('an intermediate zoom crosses repeated full turns without flipping either camera', {skip}, async t=>{
  const view=await setup(t)
  const {flight,rig,update}=view
  rig.dolly(690)
  update(2,16/9)
  assert.ok(rig.pullback>0 && rig.pullback<1)
  for (let i=0;i<600;i++) {
    const sky=rig.sky.clone(), pose=rig.camera.quaternion.clone()
    rig.drag(4,0)
    flight.update(1/60,{turn:1})
    update(1/60,16/9)
    assert.ok(rig.sky.angleTo(sky)<.1 && rig.camera.quaternion.angleTo(pose)<.1)
  }
  rig.dolly(-10000)
  update(2,16/9)
  assert.equal(rig.pullback,0)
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
  assert.ok(u.heightKm.value>flight.altitude)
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
