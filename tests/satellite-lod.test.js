import assert from 'node:assert/strict'
import test from 'node:test'
import { Box3, Euler, Matrix4, Mesh, PerspectiveCamera, Raycaster, Scene, Vector3 } from 'three'
import { SatelliteField } from '../src/satellite-field.js'
import { satelliteLOD, satelliteSilhouette } from '../src/satellite-lod.js'
import { createSatellite } from '../src/satellite-model.js'

function glass(mesh) {
  mesh.updateMatrix()
  const {position,uv} = mesh.geometry.attributes
  const corners = []
  for (let i=0;i<uv.count;i++) {
    if (uv.getX(i)>=.75) continue
    const p = new Vector3().fromBufferAttribute(position,i).applyMatrix4(mesh.matrix)
    corners.push({p,u:uv.getX(i),v:uv.getY(i)})
  }
  return corners
}

test('instanced satellites use one indexed low-poly model per design with matching photovoltaic surfaces',()=>{
  for (const id of [0,1,2]) {
    const detailed = createSatellite(id)
    const geometry = satelliteLOD(id)
    assert.equal(geometry,satelliteLOD(id))
    assert.ok(geometry.index.count<=3000 && !geometry.groups.length)
    for (const attribute of Object.values(geometry.attributes)) assert.ok(attribute.array.every(Number.isFinite))
    const box = new Box3().setFromObject(detailed,true)
    for (const edge of ['min','max']) assert.ok(geometry.boundingBox[edge].distanceTo(box[edge])<.065)

    // A LOD switch must not move or rescale the cell grid on either face.
    const near = detailed.children.flatMap(glass)
    const far = glass(new Mesh(geometry,detailed.children[0].material))
    assert.equal(near.length,id===1 ? 48 : 32)
    assert.equal(far.length,near.length)
    for (const [i,corner] of near.entries()) {
      assert.ok(far[i].p.distanceTo(corner.p)<1e-5)
      assert.equal(far[i].u,corner.u)
      assert.equal(far[i].v,corner.v)
    }
  }
})

test('no front-facing mount or duplicate dish surface competes at the focus of distant reflectors',()=>{
  for (const id of [0,2]) {
    const mesh = new Mesh(satelliteLOD(id),createSatellite(id).children[0].material)
    for (const side of id ? [-1,1] : [0]) {
      const tilt = new Euler(-.35,side ? side*.46 : .17,0,'YXZ')
      const centre = new Vector3(.415*side,side ? .06 : .27,.712)
      const axis = new Vector3(0,0,1).applyEuler(tilt)
      // Offset just enough to clear the feed horn while still over the mounting tube.
      const start = new Vector3(.2*(id ? .412 : .658),.011,100).applyEuler(tilt).add(centre)
      const hits = new Raycaster(start,axis.negate()).intersectObject(mesh)
      assert.ok(hits.length)
      assert.ok(Math.abs(hits[0].distance-(100-.08*(id ? .412 : .658)))<1e-5)
      assert.ok(hits.length===1 || hits[1].distance-hits[0].distance>.11)
    }
  }
})

test('far silhouettes retain both tilted wings without subpixel grid or overlapping panels',()=>{
  for (const id of [0,1,2]) {
    const g = satelliteSilhouette(id)
    assert.equal(satelliteSilhouette(id),g)
    assert.ok(g.index.count<=140*3 && g.groups.length===0)
    assert.ok(Number.isFinite(g.boundingSphere.radius))
    const mesh = new Mesh(g,createSatellite(id).children[0].material)
    const close = satelliteLOD(id).boundingBox
    for (const edge of ['min','max']) assert.ok(Math.abs(g.boundingBox[edge].x-close[edge].x)<.001)
    const tile = mesh.material.map.image
    const tilt = [.12,-.31,.22][id]
    for (const side of [-1,1]) for (const face of [-1,1]) {
      const ray = new Raycaster(new Vector3(side*2.25,.1,face*900),new Vector3(0,0,-face))
      const hits = ray.intersectObject(mesh)
      assert.equal(hits.length,1)
      const {uv,face:{normal,a,b,c}} = hits[0]
      assert.ok(Math.abs(normal.y+face*Math.sin(tilt))<1e-5)
      for (const i of [a,b,c]) {
        assert.ok(Math.abs(g.attributes.uv.getX(i)-uv.x)<1e-6)
        assert.ok(Math.abs(g.attributes.uv.getY(i)-uv.y)<1e-6)
      }
      const at = 4*(Math.floor(tile.width*uv.x)+tile.width*Math.floor(tile.height*uv.y))
      assert.ok(tile.data[at+2]>tile.data[at]+50,'panel remains blue on both sides')
    }
  }
})

test('the expanded field exposes the exact instanced pose for each visible satellite',()=>{
  const field = new SatelliteField(new Scene(),false)
  const camera = new PerspectiveCamera(31.5,16/9,.35,1100)
  camera.position.set(0,2,8)
  camera.lookAt(0,0,0)
  camera.updateMatrixWorld()
  const origin = new Vector3()
  field.draw(origin,camera)
  assert.equal(field.batches.length,9)
  assert.equal(new Set(field.sites.map(s=>s.id)).size,field.sites.length)
  assert.equal(field.batches.reduce((n,b)=>n+b.count,0),field.visible.length)
  assert.ok(field.visible.length>=75 && field.visible.length<=105)
  assert.ok(field.visible.filter(s=>s.anchor.length()>390).length>=24)
  assert.ok(field.visible.some(s=>s.anchor.length()>750))
  const matrix = new Matrix4()
  for (const s of field.visible) {
    assert.ok(s.batch.visible && s.instanceIndex<s.batch.count)
    assert.ok(s.batch.count<=s.batch.instanceMatrix.count)
    s.batch.getMatrixAt(s.instanceIndex,matrix)
    const expected = new Matrix4().makeRotationFromQuaternion(s.pose).setPosition(s.anchor)
    assert.ok(matrix.elements.every((v,i)=>Math.abs(v-expected.elements[i])<5e-5))
    const opacity = s.batch.geometry.attributes.stationFade?.getX(s.instanceIndex) ?? 1
    assert.ok(opacity>0 && opacity<=1)
  }
  const before = field.visible.slice()
  field.hide()
  assert.equal(field.visible.length,0)
  assert.ok(before.every(s=>s.batch===null && s.instanceIndex===-1))
})

test('a distant station keeps its identity through both LOD switches and stays destroyed across a return trip',()=>{
  const field = new SatelliteField(new Scene(),false)
  const camera = new PerspectiveCamera(33,16/9,.35,1100)
  const first = field.sites.find(s=>s.range>810 && s.anchor.length()>600 && s.anchor.length()<700)
  assert.ok(first)
  const {id,variant} = first
  const anchor = first.anchor.clone(), pose = first.pose.clone()
  const view = z=>{
    const origin = anchor.clone().add(new Vector3(0,0,z))
    field.populate(origin)
    field.draw(origin,camera)
    return field.visible.filter(s=>s.id===id)
  }
  for (const [d,key] of [[800,'silhouette'],[380,'silhouette'],[210,'far'],[65,'close'],[390,'silhouette']]) {
    const found = view(d)
    assert.equal(found.length,1)
    assert.equal(found[0].batch,field.types[variant][key])
    assert.ok(found[0].anchor.equals(anchor) && found[0].pose.equals(pose))
  }
  field.removed.add(id)
  assert.equal(view(2000).length,0)
  assert.ok(!field.sites.some(s=>s.id===id))
  for (const d of [800,210,65]) assert.equal(view(d).length,0)
  field.removed.clear()
  assert.ok(view(65)[0].anchor.equals(anchor))
})
