import test from 'node:test'
import assert from 'node:assert/strict'
import { BoxGeometry, LinearMipmapLinearFilter, Raycaster, Vector3 } from 'three'
import { createSatellite, satelliteUV } from '../src/satellite-model.js'

const craft = [0,1,2].map(createSatellite)
const swatches = {}
for (const skin of ['alloy','rubber','lens','ceramic','titanium']) {
  const g = satelliteUV(new BoxGeometry(),skin)
  swatches[skin] = g.attributes.uv.getY(0)
  g.dispose()
}

// Cast in each part's local frame. Only front-facing triangles count, as in
// the opaque material. Two depth candidates within millimetres are enough
// for a distant panel to flicker even if the closer face is always correct.
function hits(part,x,y,side=1) {
  const ray = new Raycaster(new Vector3(x,y,side*2),new Vector3(0,0,-side))
  return ray.intersectObject(part,false)
}

test('the photovoltaic area has a single depth on either side, including at the bus bar',()=>{
  const material = craft[0].children[0].material
  assert.equal(material.map.minFilter,LinearMipmapLinearFilter)
  assert.equal(material.map.generateMipmaps,true)
  for (const model of craft) {
    const wings = model.children.filter(m=>m.name.startsWith('wing-'))
    assert.ok(wings.length>=4)
    for (const wing of wings) {
      const half = wing.userData.hitBox
      for (const x of [-.62,.09,.71]) for (const y of [-.49,0,.51]) {
        const surfaces = [1,-1].map(side=>{
          const candidates = hits(wing,x*half.x,y*half.y,side)
          assert.equal(candidates.length,1,model.name+' '+wing.name)
          assert.ok(candidates[0].uv.x<.75)
          return candidates[0].point.z
        })
        assert.ok(Math.abs(surfaces[0]-surfaces[1]-.058)<1e-6)
      }
    }
  }
})

test('reflector supports end behind the ceramic and the dark back faces outward',()=>{
  const dishes = craft.flatMap(g=>g.children.filter(m=>m.name.startsWith('reflector')))
  assert.equal(dishes.length,3)
  for (const m of dishes) {
    const r = m.userData.hitBox.x
    for (const x of [.15,.36,.76]) {
      const front = hits(m,x*r,.081*r)
      const back = hits(m,x*r,.081*r,-1)
      assert.equal(front.length,1)
      assert.equal(back.length,1)
      assert.ok(Math.abs(front[0].uv.y-swatches.ceramic)<1e-6)
      assert.ok(Math.abs(back[0].uv.y-swatches.titanium)<1e-6)
      assert.ok(front[0].point.z-back[0].point.z>.038)
    }
  }
})

test('telescope glass, bezel and rear vents clear the barrel ribs and body',()=>{
  const optics = craft[1].getObjectByName('optics')
  for (const [x,skin] of [[.27,'lens'],[.465,'rubber'],[.541,'alloy']]) {
    const candidates = hits(optics,x,.017)
    // The bezel projects over the six side ribs, all well behind the lip.
    if (skin==='alloy') assert.ok(candidates[1].distance-candidates[0].distance>.06)
    else assert.equal(candidates.length,1)
    assert.ok(Math.abs(candidates[0].uv.y-swatches[skin])<1e-6)
  }
  for (const group of craft) {
    const rack = group.getObjectByName('rack')
    for (const x of [-.429,.429]) for (const y of [-.316,.316]) {
      const [floor,body] = hits(rack,x+.019,y+.013,-1)
      assert.ok(Math.abs(floor.uv.y-swatches.rubber)<1e-6)
      assert.ok(body.distance-floor.distance>.09)
    }
  }
})

test('all breakup sections are indexed, batchable and centred inside their collision boxes',()=>{
  const material = craft[0].children[0].material
  for (const model of craft) for (const part of model.children) {
    assert.equal(part.material,material)
    const g = part.geometry
    assert.ok(g.index)
    assert.deepEqual(Object.keys(g.attributes).sort(),['normal','position','uv'])
    g.computeBoundingBox()
    assert.ok(g.boundingBox.max.distanceTo(part.userData.hitBox)<1e-6)
    assert.ok(g.boundingBox.min.clone().negate().distanceTo(part.userData.hitBox)<1e-6)
    const {normal} = g.attributes
    for (let i=0;i<normal.count;i++) {
      assert.ok(Math.abs(new Vector3().fromBufferAttribute(normal,i).length()-1)<1e-5)
    }
  }
})
