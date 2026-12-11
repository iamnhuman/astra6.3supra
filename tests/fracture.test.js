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
  assert.ok(north>=4)
  model.dispose()
})

test('fracture pattern changes per seed, while motion depends on elapsed time only', ()=>{
  const material = new MeshBasicMaterial()
  const model = new Fracture(72,material)
  function pose(t) {
    model.update(t)
    model.root.updateMatrixWorld()
    return model.parts.map(({mesh})=>mesh.matrixWorld.toArray())
  }
  const rest=pose(0)
  assert.deepEqual(pose(1.7),rest)
  const mid=pose(4)
  assert.notDeepEqual(mid,rest)
  pose(6.8)
  const centers=model.parts.map(({pivot,mesh})=>pivot.clone().normalize().applyMatrix4(mesh.matrixWorld))
  assert.ok(centers.every(v=>v.y<2.8))
  const radius=centers.reduce((sum,v)=>sum+v.length(),0)/centers.length
  assert.ok(radius>3.7 && radius<4.7)
  assert.deepEqual(pose(4),mid)
  const next = new Fracture(73,material)
  assert.ok(!next.parts[0].pivot.equals(model.parts[0].pivot))
  next.dispose()
  let freed=0
  const count=model.parts.length
  for(const {mesh} of model.parts) mesh.geometry.addEventListener('dispose',()=>freed++)
  model.dispose()
  assert.equal(freed,count)
  assert.equal(model.root.children.length,0)
})
