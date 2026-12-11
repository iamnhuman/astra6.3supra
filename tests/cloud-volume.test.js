import assert from 'node:assert/strict'
import test from 'node:test'
import {
  Data3DTexture, LinearFilter, LinearMipmapLinearFilter, NoColorSpace,
  RepeatWrapping, RGBAFormat, UnsignedByteType,
} from 'three'
import { cloudVolume } from '../src/cloud-volume.js'

const texture=cloudVolume()
const {data,width,height,depth}=texture.image

test('cloud volume is a deterministic, repeating RGBA8 texture with mipmaps',()=>{
  assert.ok(texture instanceof Data3DTexture && data instanceof Uint8Array)
  assert.deepEqual([width,height,depth,data.length],[64,64,64,4*64**3])
  assert.equal(texture.type,UnsignedByteType)
  assert.equal(texture.format,RGBAFormat)
  assert.equal(texture.colorSpace,NoColorSpace)
  for(const wrap of [texture.wrapS,texture.wrapT,texture.wrapR]) assert.equal(wrap,RepeatWrapping)
  assert.equal(texture.magFilter,LinearFilter)
  assert.equal(texture.minFilter,LinearMipmapLinearFilter)
  assert.ok(texture.generateMipmaps && texture.version>0)
  assert.deepEqual(cloudVolume().image.data,data)
})

test('cloud channels have independent variation around half density',()=>{
  const count=data.length/4, means=[], deviations=[]
  for(let c=0;c<4;c++) {
    let sum=0, squares=0
    for(let i=c;i<data.length;i+=4) {
      const v=data[i]/255
      sum+=v
      squares+=v*v
    }
    const mean=sum/count, sigma=Math.sqrt(squares/count-mean*mean)
    assert.ok(Math.abs(mean-.5)<.03)
    assert.ok(sigma>(c===3 ? .13 : .17) && sigma<.20)
    means.push(mean)
    deviations.push(sigma)
    for(let b=0;b<c;b++) {
      let covariance=0
      for(let i=0;i<data.length;i+=4) {
        covariance+=(data[i+c]/255-mean)*(data[i+b]/255-means[b])
      }
      assert.ok(Math.abs(covariance/count/sigma/deviations[b])<.1)
    }
  }
})

test('all three seams continue the cubic lattice and the Worley gradient without duplicate slices',()=>{
  for(const stride of [4,4*width,4*width*height]) {
    const changed=[0,0,0,0]
    let error=0, peak=0
    for(let i=0;i<data.length;i+=4) {
      const seam=Math.floor(i/stride)%64===0
      const prev=i+(seam ? 63 : -1)*stride
      for(let c=0;c<4;c++) {
        const delta=Math.abs(data[i+c]-data[prev+c])
        peak=Math.max(peak,delta)
        if(!seam) continue
        if(delta) changed[c]++
        if(c===3) continue
        // The last voxel is 1/8 of a cell before the first. Allow one
        // byte of rounding for interpolation between quantized endpoints.
        const expected=data[i+c]+(data[i+56*stride+c]-data[i+c])*(3-2/8)/64
        error=Math.max(error,Math.abs(expected-data[prev+c]))
      }
    }
    assert.ok(peak<=48,'bounded steps including the wrap')
    assert.ok(error<=1,'continuous cubic interpolation')
    assert.ok(changed.every(n=>n>64*64/2),'distinct edge slices')
  }
})
