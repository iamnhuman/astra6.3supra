import assert from 'node:assert/strict'
import test from 'node:test'
import { MeshBasicMaterial, Vector3 } from 'three'
import { Fracture } from '../src/fracture.js'

// Match edges by position, because the underside intentionally duplicates
// vertices at the discontinuity between rock normals and the curved crust.
function pair(edges,a,b) {
  const reverse=b+'>'+a
  if (!edges.delete(reverse)) {
    const key=a+'>'+b
    assert.ok(!edges.has(key))
    edges.add(key)
  }
}

test('the intact sphere has closed fragments and matching edges at every fault', ()=>{
  const model = new Fracture(237,new MeshBasicMaterial(),true)
  const seams = new Set()
  const a=new Vector3(), b=new Vector3(), c=new Vector3(), n=new Vector3()
  let area=0, north=0
  for (const {mesh} of model.parts) {
    const {index,attributes:{source,crust,edge,position,normal}}=mesh.geometry
    const edges=new Set()
    const vertices=[]
    let impact=false
    for (let i=0;i<position.count;i++) {
      a.fromBufferAttribute(position,i)
      assert.ok(a.equals(b.fromBufferAttribute(source,i)))
      assert.ok(Math.abs(n.fromBufferAttribute(normal,i).length()-1)<1e-5)
      if (crust.getX(i)) {
        assert.ok(Math.abs(a.length()-1)<1e-6)
        if (a.y===1 && edge.getX(i)===0) impact=true
      }
      vertices.push(a.toArray().join(','))
    }
    if (impact) north++
    for(let i=0;i<index.count;i+=3) {
      const [p,q,r]=index.array.subarray(i,i+3)
      for(const [j,k] of [[p,q],[q,r],[r,p]]) {
        pair(edges,vertices[j],vertices[k])
        if (crust.getX(j) && !edge.getX(j) && !edge.getX(k)) pair(seams,vertices[j],vertices[k])
      }
      if (!crust.getX(p)) continue
      a.fromBufferAttribute(position,p)
      b.fromBufferAttribute(position,q).sub(a)
      c.fromBufferAttribute(position,r).sub(a)
      assert.ok(n.crossVectors(b,c).dot(a)>0)
      area+=n.length()*.5
    }
    assert.equal(edges.size,0)
  }
  assert.ok(Math.abs(area-4*Math.PI)<.025)
  assert.equal(seams.size,0)
  assert.ok(north>=5)
  model.dispose()
})

test('the impact has small curved cells without tessellating the whole planet at that density', ()=>{
  const material = new MeshBasicMaterial()
  for (const small of [true,false]) {
    const model = new Fracture(73,material,small)
    let close=0, total=0, bytes=0, pieces=0, cuts=0
    const point=new Vector3(), sum=new Vector3()
    for (const {mesh} of model.parts) {
      const {attributes,index}=mesh.geometry
      const {position,crust,edge}=attributes
      for(const attr of new Set([index,...Object.values(attributes)])) bytes+=attr.array.byteLength
      total+=index.count/3
      let nearby=false
      for(let i=0;i<index.count;i+=3) {
        if(!crust.getX(index.getX(i))) continue
        sum.set(0,0,0)
        for(let j=i;j<i+3;j++) sum.add(point.fromBufferAttribute(position,index.getX(j)))
        sum.multiplyScalar(1/3)
        // At 420 km from the strike, keep the surface sag well below a km.
        if(sum.y>.99 && Math.hypot(sum.x,sum.z)<420/6371) {
          close++
          assert.ok((1-sum.length())*6371 < (small ? .55 : .19))
        }
      }
      for(let i=0;i<position.count;i++) {
        if(crust.getX(i) && !edge.getX(i) && position.getY(i)>.98) {
          cuts++
          nearby=true
        }
      }
      if(nearby) pieces++
    }
    assert.ok(pieces>=20 && cuts>(small ? 180 : 340))
    assert.ok(close>(small ? 600 : 2100))
    assert.ok(model.parts.length<=60)
    assert.ok(total<(small ? 42000 : 112000))
    assert.ok(bytes<(small ? 2e6 : 4.3e6))
    model.dispose()
  }
})

test('a wave from the strike opens hairline cracks before the staggered impulse', ()=>{
  const model = new Fracture(72,new MeshBasicMaterial(),true)
  const {parts} = model
  model.update(0)
  assert.ok(parts.every(({mesh})=>mesh.position.length()===0 && mesh.quaternion.w===1))
  model.update(.25)
  for (const {mesh} of parts) {
    const y = mesh.geometry.attributes.position.getY(0)
    if (y>.99) assert.ok(mesh.position.length()>0)
    if (y<.8) assert.equal(mesh.position.length(),0)
  }
  model.update(1.7)
  assert.ok(parts.every(({mesh})=>mesh.position.length()>0 && mesh.position.length()<.002))
  const rest=parts.map(({mesh})=>mesh.position.clone())
  model.update(1.70001)
  assert.ok(parts.every(({mesh},i)=>mesh.position.distanceTo(rest[i])<1e-8))
  model.update(1.92)
  assert.ok(parts.some(({mesh})=>mesh.position.length()>.02))
  assert.ok(parts.some(({mesh},i)=>mesh.position.equals(rest[i])))
  model.update(3.8)
  assert.ok(parts.every(({mesh})=>mesh.quaternion.w<.999))
  model.dispose()
})

test('each shrinking rock maintains its own outward trajectory in the rotating impact frame', ()=>{
  const model = new Fracture(91,new MeshBasicMaterial(),true)
  model.root.rotation.set(.39,.42,-.9)
  const centres=model.parts.map(({pivot})=>pivot.clone().applyQuaternion(model.root.quaternion))
  const previous=centres.map(p=>p.clone())
  const delta=new Vector3(), outward=new Vector3()
  let scale=1
  for(let i=0;i<=127;i++) {
    const t=i/20
    model.update(t)
    model.root.updateMatrixWorld(true)
    const next=model.parts[0].mesh.scale.x
    assert.ok(t<=4.25 ? next===1 : next<scale && scale-next<.04)
    assert.equal(model.root.visible,t<6.35)
    scale=next
    for(const [j,{mesh,pivot,direction}] of model.parts.entries()) {
      assert.ok(mesh.scale.x===scale && mesh.scale.y===scale && mesh.scale.z===scale)
      const centre=pivot.clone().applyMatrix4(mesh.matrixWorld)
      assert.ok(centre.distanceTo(previous[j])<.065)
      assert.ok(centre.length()+1e-10>=previous[j].length())
      delta.subVectors(centre,centres[j])
      outward.copy(direction).applyQuaternion(model.root.quaternion)
      assert.ok(delta.cross(outward).length()<1e-10)
      previous[j].copy(centre)
    }
  }
  assert.equal(scale,0)
  assert.ok(previous.every(v=>v.length()>2))
  model.dispose()
})

test('fracture pattern is reproducible per seed, motion depends on elapsed time only', ()=>{
  const material = new MeshBasicMaterial()
  const model = new Fracture(72,material,true)
  function pose(t,scene=model) {
    scene.update(t)
    scene.root.updateMatrixWorld()
    return scene.parts.map(({mesh})=>mesh.matrixWorld.toArray())
  }
  const rest=pose(0)
  const mid=pose(4)
  assert.notDeepEqual(mid,rest)
  pose(6.8)
  assert.deepEqual(pose(4),mid)
  assert.ok(model.root.visible)
  const repeat = new Fracture(72,material,true)
  assert.deepEqual(pose(4,repeat),mid)
  for (const [i,{mesh}] of repeat.parts.entries()) {
    assert.deepEqual(mesh.geometry.attributes.position.array,model.parts[i].mesh.geometry.attributes.position.array)
  }
  repeat.dispose()
  const next = new Fracture(73,material,true)
  assert.ok(!next.parts[0].pivot.equals(model.parts[0].pivot))
  next.dispose()
  let freed=0
  const count=model.parts.length
  for(const {mesh} of model.parts) mesh.geometry.addEventListener('dispose',()=>freed++)
  model.dispose()
  assert.equal(freed,count)
  assert.equal(model.root.children.length,0)
})
