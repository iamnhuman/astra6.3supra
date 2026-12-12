import assert from 'node:assert/strict'
import test from 'node:test'
import { Box3, Euler, Mesh, Raycaster, Vector3 } from 'three'
import { satelliteLOD } from '../src/satellite-lod.js'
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
