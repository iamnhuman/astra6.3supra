import assert from 'node:assert/strict'
import test from 'node:test'
import { Group, PerspectiveCamera, Scene, Vector3 } from 'three'
import { Flight } from '../src/flight.js'
import { Rig } from '../src/camera.js'
import { Satellites } from '../src/satellites.js'

function setup(view=0,aspect=16/9,reduced=false) {
  const camera = new PerspectiveCamera(33,aspect,.024,200)
  const scene = new Scene(), flight = new Flight(), car = new Group()
  const previous = globalThis.matchMedia
  globalThis.matchMedia = ()=>({matches:reduced})
  const rig = new Rig(camera)
  if (previous) globalThis.matchMedia = previous
  else delete globalThis.matchMedia
  rig.select(view,true)
  const system = new Satellites(scene,aspect<1)
  function step(dt,controls) {
    flight.update(dt,controls)
    car.quaternion.copy(flight.rotation)
    rig.update(dt,flight,car,aspect)
    return system.update(dt,flight,car,rig)
  }
  step(0)
  return {system,scene,flight,car,rig,camera,step,first:system.fleet[0]}
}

test('opening pass stays in view from desktop and mobile orbit or chase cameras',()=>{
  for (const view of [0,1]) for (const aspect of [16/9,1,390/844]) {
    const {step,first,camera,flight,system} = setup(view,aspect)
    for (let i=0;i<90;i++) {
      const p = first.group.position.clone().project(camera)
      assert.ok(Math.abs(p.x)<.85 && Math.abs(p.y)<.85 && Math.abs(p.z)<1)
      if (i%30===0) {
        for (const sat of system.fleet.slice(0,3)) {
          for (const {mesh} of sat.parts) {
            if (!mesh.name.startsWith('wing')) continue
            const eye = camera.position.clone().sub(mesh.getWorldPosition(new Vector3())).normalize()
            assert.ok(eye.dot(mesh.getWorldDirection(new Vector3()))>.75)
          }
        }
      }
      assert.equal(step(1/30),null)
    }
    let event
    for (let i=0;i<30&&!event;i++) event=step(1/30)
    assert.equal(event.count,1)
    assert.ok(event.speed>=7)
    assert.ok(flight.time>3.5 && flight.time<3.9)
    assert.equal(first.broken,true)
  }
})

test('braking and steering avoid a pass, with no homing or teleporting',()=>{
  for (const input of [{throttle:-1},{pitch:1},{turn:1}]) {
    const {first,step,system} = setup()
    const velocity = first.velocity.clone()
    for (let i=0;i<240;i++) {
      assert.equal(step(1/60,input),null)
      assert.ok(first.velocity.equals(velocity))
    }
    assert.equal(system.count,0)
  }
})

test('boost closes the gap sooner and striking the same wreck cannot score twice',()=>{
  const {system,step,flight,first} = setup(1)
  const slots = [...system.fleet]
  let hit
  while (!hit && flight.time<3) hit=step(1/60,{boost:true})
  assert.equal(hit.count,1)
  assert.ok(hit.speed>18 && flight.time<2)
  assert.ok(system.sparks.lines.visible && system.sparks.flash.visible)
  const [part,wing] = [first.parts[0],first.parts.at(-1)]
  const initialSpin = wing.mesh.quaternion.clone()
  const initialDelta = part.mesh.position.clone().sub(wing.mesh.position)
  const initialAge = first.age
  for (let i=0;i<4;i++) assert.equal(step(0),null)
  assert.equal(first.age,initialAge)
  assert.ok(wing.mesh.quaternion.equals(initialSpin))
  for (let i=0;i<6;i++) assert.equal(step(1/60),null)
  assert.ok(initialSpin.angleTo(wing.mesh.quaternion)>.1)
  assert.ok(part.mesh.position.clone().sub(wing.mesh.position).distanceTo(initialDelta)>.01)
  for (let i=0;i<54;i++) assert.equal(step(1/60),null)
  assert.ok(!system.sparks.lines.visible && !system.sparks.flash.visible)
  for (let i=0;i<300;i++) step(1/30)
  assert.ok(system.next>4)
  assert.ok(slots.every((slot,i)=>slot===system.fleet[i]))
})

test('a thin wing can cross the whole car in one frame, a pass outside its tip misses',()=>{
  for (const [x,hit] of [[3.85,true],[4.55,false]]) {
    const {system,flight,car,rig,first} = setup(1,16/9,true)
    first.group.quaternion.identity()
    first.group.position.set(x,2.4,0)
    flight.velocity.set(0,30,0)
    const event = system.update(.1,flight,car,rig)
    assert.equal(Boolean(event),hit)
    assert.equal(first.broken,hit)
    assert.equal(system.sparks.lines.visible,false)
  }
})

test('summoning cycles through three leads, restores pivots and preserves the score until entry',()=>{
  const {system,step,flight,rig} = setup()
  for (let i=0;i<240;i++) step(1/60)
  assert.equal(system.count,1)
  rig.select(1,true)
  for (let i=1;i<=3;i++) {
    system.summon()
    step(0)
    assert.equal(system.count,i)
    const lead = system.fleet[i%3]
    assert.ok(!lead.broken && lead.group.visible)
    assert.ok(lead.parts.every(p=>p.mesh.position.equals(p.pivot) && p.mesh.quaternion.equals(p.attitude)))
    assert.ok(lead.group.position.distanceTo(new Vector3(0,.16,-48))<1e-6)
    for (let j=0;j<240;j++) step(1/60)
    assert.ok(lead.broken)
  }
  assert.equal(system.count,4)
  flight.toggleDive()
  step(.1)
  assert.ok(system.fleet.every(s=>!s.group.visible))
  flight.toggleDive()
  step(.1)
  assert.equal(system.count,4)
  flight.altitude=120.1
  flight.toggleDive()
  for(let i=0;i<10 && !flight.entering;i++) step(.1)
  assert.ok(flight.entering)
  assert.equal(system.count,0)
  assert.ok(system.fleet.every(s=>!s.group.visible))
  assert.ok(!system.sparks.lines.visible && !system.sparks.flash.visible)
  for (let i=0;i<75 && flight.entering;i++) step(.1)
  assert.ok(!flight.entering)
  assert.equal(system.count,0)
  assert.equal(system.fleet.filter(s=>s.group.visible).length,3)
})
