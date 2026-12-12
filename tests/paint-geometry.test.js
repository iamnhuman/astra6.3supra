import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { BufferGeometry, Float32BufferAttribute, Mesh, Texture, Vector3 } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { refinePaintGeometry } from '../src/paint-geometry.js'

test('paint normals can meet along an export seam without rounding a hard fold or closing a gap',()=>{
  const geometry=new BufferGeometry()
  geometry.setAttribute('position',new Float32BufferAttribute([
    0,0,0, 1,0,0, 1,1,0,   0,0,0, 1,1,0, 0,1,0,
    0,0,0, 0,1,0, 0,0,1,   0,0,.0001, 1,0,.0001, 0,1,.0001,
  ],3))
  const normal=[]
  for (const n of [[.06,0,1],[-.06,0,1],[1,0,0],[0,.08,1]]) normal.push(...n,...n,...n)
  geometry.setAttribute('normal',new Float32BufferAttribute(normal,3))
  geometry.setIndex(Array.from({length:12},(_,i)=>i))
  refinePaintGeometry(new Mesh(geometry))
  const get=i=>new Vector3().fromBufferAttribute(geometry.attributes.normal,i)
  assert.ok(get(0).equals(get(3)) && get(2).equals(get(4)))
  assert.ok(Math.abs(get(0).x)<.01)
  assert.ok(get(6).x>.9999)
  assert.ok(get(0).y===0 && get(9).y>0)
})

// Compare normal directions to the local sheet on broad, gently curved
// bodywork. Exclude narrow bevels from the reference and skip sharp ridges.
function sheetSamples(geometry,scale) {
  const {position}=geometry.attributes
  const points=Array.from({length:position.count},(_,i)=>
    new Vector3().fromBufferAttribute(position,i).multiplyScalar(scale))
  const fans=points.map(()=>[])
  const ids=geometry.index.array
  for(let i=0;i<ids.length;i+=3) {
    const a=points[ids[i]], b=points[ids[i+1]], c=points[ids[i+2]]
    const n=b.clone().sub(a).cross(c.clone().sub(a))
    for(let j=0;j<3;j++) fans[ids[i+j]].push(n)
  }
  const samples=[]
  for(let i=0;i<fans.length;i++) {
    const faces=fans[i]
    if (faces.length<3) continue
    const largest=faces.reduce((a,b)=>a.lengthSq()>b.lengthSq()?a:b)
    if (largest.length()<.0016) continue
    const main=faces.filter(n=>n.length()>.1*largest.length())
    if (main.some(n=>largest.angleTo(n)>13*Math.PI/180)) continue
    const average=new Vector3()
    for(const n of main) average.add(n)
    samples.push({i,average})
  }
  return samples
}

function error90(samples,normal) {
  const n=new Vector3()
  const sorted=samples.map(({i,average})=>average.angleTo(n.fromBufferAttribute(normal,i))).sort((a,b)=>a-b)
  return sorted[Math.floor(.9*sorted.length)]
}

test('actual A90 body and hood highlights follow the sheet while retaining panel and breakup data',async()=>{
  const loader=new GLTFLoader().register(()=>({name:'mock',loadTexture:async()=>new Texture()}))
  const bytes=readFileSync(new URL('../public/supra-a90.glb',import.meta.url))
  const {scene}=await loader.parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'')
  let checked=0
  scene.traverse(mesh=>{
    if (mesh.material?.name!=='A90Paint') return
    const {geometry,material}=mesh
    const {position,normal,color}=geometry.attributes
    const index=geometry.index
    const broad=['Chassis_A90Paint_58','hood_A90Paint_63'].includes(mesh.name)
    const samples=broad && sheetSamples(geometry,mesh.scale.x)
    const before=broad && error90(samples,normal)
    refinePaintGeometry(mesh)
    assert.equal(mesh.material,material)
    assert.equal(geometry.attributes.position,position)
    assert.equal(geometry.attributes.color,color)
    assert.equal(geometry.index,index)
    const updated=geometry.attributes.normal
    assert.equal(updated.count,position.count)
    const n=new Vector3()
    for(let i=0;i<updated.count;i++) assert.ok(Math.abs(n.fromBufferAttribute(updated,i).length()-1)<1e-5)
    if (broad) {
      assert.ok(samples.length>500)
      assert.ok(error90(samples,updated)<before*.55,mesh.name)
      checked++
    }
  })
  assert.equal(checked,2)
})
