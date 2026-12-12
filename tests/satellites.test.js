import assert from 'node:assert/strict'
import test from 'node:test'
import { Group, Matrix4, PerspectiveCamera, Quaternion, Scene, Vector2, Vector3 } from 'three'
import { Flight } from '../src/flight.js'
import { Rig } from '../src/camera.js'
import { Satellites } from '../src/satellites.js'

function setup(view=0,aspect=16/9,reduced=false,enabled=true) {
  const camera = new PerspectiveCamera(33,aspect,.024,200)
  const scene = new Scene(), flight = new Flight(), car = new Group()
  const previous = globalThis.matchMedia
  globalThis.matchMedia = ()=>({matches:reduced})
  const rig = new Rig(camera)
  if (previous) globalThis.matchMedia = previous
  else delete globalThis.matchMedia
  rig.select(view,true)
  const system = new Satellites(scene,aspect<1)
  if (enabled) system.setEnabled(true)
  function step(dt,controls={}) {
    flight.update(dt,system.guide(flight,controls))
    car.quaternion.copy(flight.rotation)
    rig.update(dt,flight,car,aspect)
    const hit = system.update(dt,flight,car,rig)
    if (hit) flight.impact(hit.speed)
    return hit
  }
  step(0)
  return {system,scene,flight,car,rig,camera,step,field:system.field}
}

// Read the transforms submitted for drawing, not just the station database.
function instances(field) {
  const matrices=[]
  for (const batch of field.batches) {
    if (!batch.visible) continue
    for (let i=0;i<batch.count;i++) {
      const m=new Matrix4()
      batch.getMatrixAt(i,m)
      matrices.push(m)
    }
  }
  return matrices
}

test('a new flight starts without stations, guidance, impacts or field allocation',()=>{
  const {system,scene,flight,step,camera}=setup(1,16/9,false,false)
  assert.equal(system.enabled,false)
  assert.equal(system.intercept(flight),false)
  const controls={throttle:0}
  assert.equal(system.guide(flight,controls),controls)
  assert.equal(system.pick(new Vector2(),camera),null)
  for (let i=0;i<60;i++) assert.equal(step(.1),null)
  assert.equal(system.count,0)
  assert.equal(system.shotCount,0)
  assert.equal(scene.children.length,0)
  assert.equal(system.field,null)
  assert.deepEqual(system.origin,flight.displacement.clone().multiplyScalar(1.6))
  // The relay has already passed. Enabling mid-flight must not sweep
  // the entire track since launch or replay that missed collision.
  system.setEnabled(true)
  const field=system.field
  assert.ok(field.visible.length>0)
  assert.equal(step(.01),null)
  assert.equal(field.removed.size,0)
})

test('enabled orbit and chase views contain a dense instanced field in both orientations',()=>{
  for (const view of [0,1]) for (const aspect of [16/9,1,390/844]) {
    const {field,camera,step,flight} = setup(view,aspect)
    const visible=instances(field).filter(m=>{
      const p=new Vector3().setFromMatrixPosition(m)
      if (p.distanceTo(camera.position)>165) return false
      p.project(camera)
      return Math.max(Math.abs(p.x),Math.abs(p.y),Math.abs(p.z))<1
    })
    assert.ok(visible.length>=(aspect>1?20:aspect===1?10:6))
    assert.equal(field.batches.length,9)
    assert.ok(field.visible.some(s=>s.anchor.distanceTo(camera.position)>390))
    let event
    for (let i=0;i<120&&!event;i++) event=step(1/30)
    assert.equal(event.count,1)
    assert.ok(event.speed>=7)
    assert.ok(flight.time>3.5 && flight.time<3.9)
    assert.ok(field.removed.has('relay'))
  }
})

function projections({system,field,camera}) {
  system.scene.updateMatrixWorld(true)
  const result=new Map()
  const matrix=new Matrix4()
  for(const s of field.visible) {
    s.batch.getMatrixAt(s.instanceIndex,matrix)
    const p=new Vector3().setFromMatrixPosition(matrix).applyMatrix4(s.batch.matrixWorld).project(camera)
    if (Math.max(Math.abs(p.x),Math.abs(p.y))<.93) result.set(s.id,p)
  }
  return result
}

test('disabling hides debris, drops assistance and invalidates pulses without restoring stations',()=>{
  const sim=setup(1)
  const {system,field,camera,flight,step}=sim
  const contacts=[]
  for (const [id,p] of projections(sim)) {
    const hit=system.pick(p,camera)
    if (hit?.site.id===id) contacts.push(hit)
    if (contacts.length===2) break
  }
  const [hit,delayed]=contacts
  assert.ok(hit && delayed)
  assert.ok(system.strike(hit))
  assert.ok(system.sparks.lines.visible && system.wrecks[0].group.visible)
  assert.ok(system.intercept(flight))
  system.setEnabled(false)
  assert.equal(system.target,null)
  assert.equal(system.intercept(flight),false)
  assert.equal(system.pick(new Vector2(),camera),null)
  assert.equal(field.visible.length,0)
  assert.ok(field.batches.every(b=>!b.visible && !b.count))
  assert.ok(!system.sparks.lines.visible && !system.sparks.flash.visible)
  assert.ok(!system.wrecks[0].group.visible)
  assert.equal(system.strike(delayed),false)

  system.setEnabled(true)
  assert.equal(system.strike(delayed),false)
  assert.equal(system.shotCount,1)
  assert.ok(field.removed.has(hit.site.id))
  assert.ok(!field.visible.includes(hit.site))
  assert.ok(field.visible.includes(delayed.site))
  const grid=field.grid.clone()
  system.setEnabled(false)
  for (let i=0;i<50;i++) assert.equal(step(.1),null)
  assert.deepEqual(field.grid,grid)
  assert.equal(field.visible.length,0)
  assert.deepEqual(system.origin,flight.displacement.clone().multiplyScalar(1.6))
  flight.reset()
  step(0)
  assert.equal(system.enabled,false)
  assert.equal(system.shotCount,0)
  assert.equal(field.removed.size,0)
  system.setEnabled(true)
  system.reset()
  step(0)
  assert.equal(system.enabled,true)
  assert.ok(field.visible.some(site=>site.id===hit.site.id))
})

test('zoom changes the projection while leaving satellite poses, ramming and flight in one world',()=>{
  for (const aspect of [16/9,390/844]) {
    const normal=setup(1,aspect), changing=setup(1,aspect)
    const {rig,system,field}=changing
    const m = new Matrix4(), expected = new Matrix4()
    let compared = 0
    for (const [frames,delta,controls] of [
      [120,10000,{}], [24,-640,{boost:true}], [30,500,{turn:1}],
      [24,10000,{pitch:1}], [45,-10000,{throttle:-1}],
    ]) {
      rig.dolly(delta)
      for (let i=0;i<frames;i++) {
        const hit=normal.step(1/30,controls)
        assert.deepEqual(changing.step(1/30,controls),hit)
        assert.deepEqual(system.origin,normal.system.origin)
        assert.deepEqual(field.removed,normal.field.removed)
      }
      assert.ok(field.removed.has('relay'))
      const base=projections(normal)
      const altered=projections(changing)
      for (const site of field.visible) {
        site.batch.getMatrixAt(site.instanceIndex,m)
        expected.makeRotationFromQuaternion(site.pose).setPosition(system.toLocal(site.anchor.clone()))
        assert.ok(m.elements.every((n,i)=>Math.abs(n-expected.elements[i])<5e-5))
        const p=altered.get(site.id), q=base.get(site.id)
        if (p && q && p.distanceTo(q)>.005) compared++
      }
      // The wreck follows the same integrated translation through zooms,
      // regardless of the random impulses applied to its individual panels.
      const wreck=system.wrecks[0], other=normal.system.wrecks[0]
      if (other.age<2.7) {
        assert.deepEqual(wreck.group.position,other.group.position)
        assert.equal(wreck.age,other.age)
        assert.ok(wreck.group.visible && other.group.visible)
      }
    }
    assert.ok(compared>3)
    assert.equal(system.intercept(changing.flight),normal.system.intercept(normal.flight))
    assert.equal(system.target?.id,normal.system.target?.id)
  }
})

test('near and distant laser contacts use the rendered triangles while zoomed in and out',()=>{
  for(const zoomed of [false,true]) {
    const sim=setup(1)
    const {system,rig,camera,field,step}=sim
    if(zoomed) {
      rig.dolly(10000)
      for(let i=0;i<60;i++) step(1/30,{turn:1})
    }
    for(const distant of [false,true]) {
      let hit
      for(const [id,p] of projections(sim)) {
        const s=field.visible.find(site=>site.id===id)
        const range=system.toLocal(s.anchor.clone()).distanceTo(camera.position)
        if(distant ? range<390 : range>100) continue
        const cursor=new Vector2(p.x,p.y)
        const contact=system.pick(cursor,camera)
        if(contact?.site!==s) continue
        const projected=contact.point.clone().project(camera)
        assert.ok(cursor.distanceTo(projected)<1e-6)
        hit=contact
        break
      }
      assert.ok(hit)
      const anchor=system.toWorld(hit.point.clone())
      assert.ok(anchor.distanceTo(hit.site.anchor)<4)
      assert.ok(system.strike(hit))
      assert.equal(system.strike(hit),false)
      assert.ok(field.removed.has(hit.site.id))
      assert.ok(!field.visible.includes(hit.site))
      assert.ok(system.sparks.flash.visible)
      step(1/30)
      assert.ok(system.wrecks.some(w=>w.group.visible && w.age>0))
    }
    assert.equal(system.shotCount,2)
    assert.equal(system.count,0)
    system.reset()
    assert.equal(system.shotCount,0)
  }
})

test('no autonomous drift, scaling or spin during a pass, full stop or camera change',()=>{
  const {system,field,flight,rig,step,camera}=setup()
  const scope=field.sites.find(s=>s.id==='scope')
  const expected=new Matrix4().makeRotationFromQuaternion(scope.pose).setPosition(scope.anchor)
  function verify() {
    const world=instances(field).map(m=>{
      const p=new Vector3().setFromMatrixPosition(m).add(system.origin)
      return m.setPosition(p)
    })
    assert.ok(world.some(m=>m.elements.every((v,i)=>Math.abs(v-expected.elements[i])<1e-5)))
  }
  verify()
  for (let i=0;i<8;i++) {step(.05);verify()}
  for (let i=0;i<80;i++) step(.1,{throttle:-1})
  assert.ok(flight.speed<1e-8)
  verify()
  const fixed=instances(field), eye=camera.matrixWorld.clone()
  for (let i=0;i<100;i++) step(.1)
  assert.deepEqual(instances(field),fixed)
  assert.ok(eye.elements.every((v,i)=>Math.abs(v-camera.matrixWorld.elements[i])<1e-8))
  rig.select(3,true)
  step(0)
  assert.equal(camera.near,.024)
  rig.select(0,true)
  step(0)
  assert.ok(camera.near>=.3)
  verify()
  assert.equal(system.count,0)
})

test('the same coordinates and orientations return after a U-turn, except for wrecks',()=>{
  const {field,flight,system,step}=setup(1)
  const start=field.sites.map(s=>[s.id,s.anchor.clone(),s.pose.clone()])
  for(let i=0;i<50;i++) step(.1)
  assert.ok(field.removed.has('relay'))
  flight.displacement.set(180,400,-890)
  step(0)
  assert.notEqual(field.grid.z,0)
  flight.displacement.set(0,0,0)
  step(0)
  assert.ok(system.origin.length()<1e-9)
  assert.deepEqual(field.sites.map(s=>[s.id,s.anchor,s.pose]),start)
  assert.ok(!instances(field).some(m=>Math.abs(m.elements[14]+48)<1e-5))
  system.reset()
  step(0)
  assert.ok(instances(field).some(m=>Math.abs(m.elements[14]+48)<1e-5))
})

test('braking and steering avoid the first station without moving the target',()=>{
  for (const input of [{throttle:-1},{pitch:1},{turn:1}]) {
    const {field,step,system}=setup()
    const relay=field.sites.find(s=>s.id==='relay')
    const anchor=relay.anchor.clone()
    system.intercept({rotation:new Quaternion(),altitude:420})
    for (let i=0;i<240;i++) step(1/60,input)
    assert.ok(relay.anchor.equals(anchor))
    assert.equal(system.target,null)
    assert.ok(!field.removed.has('relay'))
  }
})

test('boost closes the gap sooner and striking the same wreck cannot score twice',()=>{
  const {system,step,flight,field} = setup(1)
  let hit
  while (!hit && flight.time<3) hit=step(1/60,{boost:true})
  assert.equal(hit.count,1)
  assert.ok(hit.speed>18 && flight.time<2)
  assert.ok(system.sparks.lines.visible && system.sparks.flash.visible)
  const first=system.wrecks[0]
  const [part,wing]=[first.parts[0],first.parts.at(-1)]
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
  assert.ok(!first.group.visible)
  assert.ok(field.removed.has('relay'))
  assert.equal(system.count,field.removed.size)
})

test('a thin wing can cross the whole car in one frame, a pass outside its tip misses',()=>{
  for (const [x,hit] of [[3.85,true],[4.55,false]]) {
    const {system,flight,car,rig,field}=setup(1,16/9,true)
    field.sites=[{id:'panel',variant:0,pose:new Quaternion(),anchor:new Vector3(x,2.4,0)}]
    flight.displacement.set(0,3,0)
    const event=system.update(.1,flight,car,rig)
    assert.equal(Boolean(event),hit)
    assert.equal(field.removed.has('panel'),hit)
    assert.equal(system.sparks.lines.visible,false)
  }
})

test('T steers to existing stations, preserves the field and releases after contact',()=>{
  for (const dt of [.1,1/60]) {
    const {system,step,flight,field}=setup(1)
    for (let i=1;i<=5;i++) {
      const sites=field.sites.slice()
      assert.ok(system.intercept(flight))
      const target=system.target
      assert.ok(sites.includes(target))
      assert.deepEqual(sites,field.sites)
      const anchor=target.anchor.clone()
      for (let j=0;j<10/dt && system.count<i;j++) step(dt)
      assert.equal(system.count,i)
      assert.equal(system.target,null)
      assert.ok(target.anchor.equals(anchor))
      assert.ok(field.removed.has(target.id))
    }
  }
})

test('cancelling a dive keeps damage and score, re-entry resets the field and score',()=>{
  const {system,step,flight,field}=setup()
  for (let i=0;i<240;i++) step(1/60)
  assert.equal(system.count,1)
  flight.toggleDive()
  step(.1)
  assert.equal(instances(field).length,0)
  flight.toggleDive()
  step(.1)
  assert.equal(system.count,1)
  assert.ok(field.removed.has('relay'))
  flight.altitude=120.1
  flight.toggleDive()
  for(let i=0;i<10 && !flight.entering;i++) step(.1)
  assert.ok(flight.entering)
  assert.equal(system.count,0)
  assert.equal(instances(field).length,0)
  assert.ok(!system.sparks.lines.visible && !system.sparks.flash.visible)
  for (let i=0;i<75 && flight.entering;i++) step(.1)
  assert.ok(!flight.entering)
  assert.equal(system.count,0)
  assert.equal(field.removed.size,0)
  assert.ok(instances(field).length>20)
})
