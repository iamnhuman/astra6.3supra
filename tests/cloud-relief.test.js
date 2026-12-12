import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

// Exercise the shipped scalar tile directly. Regeneration needs djpeg,
// serving it or running the tests does not.
const tile = readFileSync(new URL('../public/earth/cloud-relief.bin',import.meta.url))
const width = 1024, mask = width-1
const mean = tile.reduce((sum,v)=>sum+v,0)/tile.length
const variance = tile.reduce((sum,v)=>sum+(v-mean)**2,0)/tile.length

test('the full single-channel tile and individual cloud patches retain contrast',()=>{
  assert.equal(tile.length,width*width)
  assert.ok(Math.abs(mean/255-.5)<.002)
  assert.ok(Math.abs(Math.sqrt(variance)/255-.145)<.003)
  for (let y=0;y<width;y+=32) for (let x=0;x<width;x+=32) {
    let sum=0, squares=0
    for (let dy=0;dy<32;dy++) for (let dx=0;dx<32;dx++) {
      const v=tile[(y+dy)*width+x+dx]/255
      sum+=v
      squares+=v*v
    }
    const avg=sum/1024, sigma=Math.sqrt(squares/1024-avg*avg)
    assert.ok(Math.abs(avg-.5)<.1 && sigma>.08 && sigma<.21,'patch at '+x+','+y)
  }
})

for (const axis of ['x','y']) {
  test('cloud relief wraps smoothly and has no JPEG grid along '+axis,()=>{
    const stride=axis==='x'?1:width
    const phases=new Float64Array(16), lags=[1,4,40], products=new Float64Array(lags.length)
    let seam=0, total=0
    for (let i=0;i<tile.length;i++) {
      const t=Math.floor(i/stride)&mask
      const delta=Math.abs(tile[i]-tile[i+(t===0?mask:-1)*stride])
      total+=delta
      phases[t%16]+=delta
      if (!t) seam+=delta
      for (let k=0;k<lags.length;k++) {
        const j=i+(((t-lags[k])&mask)-t)*stride
        products[k]+=(tile[i]-mean)*(tile[j]-mean)
      }
    }
    assert.ok(Math.abs(seam*width/total-1)<.25,'no seam or duplicated border')
    assert.ok(phases.every(sum=>Math.abs(sum*16/total-1)<.04),'no 8/16 pixel blocking')
    const [near,mid,far]=products.map(s=>s/(variance*tile.length))
    assert.ok(near>.65 && near<.95 && mid>.1 && mid<.55,'structured short-range detail')
    assert.ok(Math.abs(far)<.07,'no broad fronts baked into repeating relief')
  })
}
