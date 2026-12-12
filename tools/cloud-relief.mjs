// Run with node tools/cloud-relief.mjs and libjpeg-turbo's djpeg on PATH.
// VIIRS reflectance supplies variations in small-scale structure only.
// The resulting tile is a relative relief proxy, not an altitude measurement.
import { execFileSync } from 'node:child_process'
import { writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const earth = new URL('../public/earth/', import.meta.url)
const raw = execFileSync('djpeg', ['-rgb', fileURLToPath(new URL('weather-front.jpg',earth))],
  { maxBuffer: 52_000_000 })
const header = raw.subarray(0,64).toString('ascii').match(/^P6\s+4096\s+4096\s+255\s/)
if (!header || raw.length !== header[0].length+4096*4096*3) throw Error('Expected 4096² RGB PPM')
const bytes = raw.subarray(header[0].length)
const size = 1024, overlap = 128, margin = 64
const width = size+overlap+2*margin

function luma(i) {
  return .299*bytes[3*i]+.587*bytes[3*i+1]+.114*bytes[3*i+2]
}

// Rotate off both JPEG axes before filtering. Use the original luma rather
// than the subsampled chroma differences that identify the high cloud deck.
function patch(cx,cy,angle) {
  const out = new Float32Array(width*width)
  const c = Math.cos(angle), s = Math.sin(angle)
  const reach = width*(Math.abs(c)+Math.abs(s))/2
  if (Math.min(cx,cy,4095-cx,4095-cy)<reach) throw Error('VIIRS crop exceeds source bounds')
  for (let y=0;y<width;y++) for (let x=0;x<width;x++) {
    const u = cx+(x-width/2)*c-(y-width/2)*s
    const v = cy+(y-width/2)*c+(x-width/2)*s
    const i = Math.floor(v)*4096+Math.floor(u), a = u%1, b = v%1
    out[y*width+x] = (1-b)*((1-a)*luma(i)+a*luma(i+1))
      + b*((1-a)*luma(i+4096)+a*luma(i+4097))
  }
  return out
}

// Two separable boxes give a triangular kernel. The padded margin is wider
// than the combined filter support and is discarded before tiling.
function blur(data,radius) {
  const temp = new Float32Array(data.length), out = new Float32Array(data.length)
  function pass(src,dst,step) {
    const span = 2*radius+1
    for (let line=0;line<width;line++) {
      let p = line*(step===1 ? width : 1), sum = 0
      for (let i=0;i<span;i++) sum += src[p+i*step]
      for (let i=span;i<=width;i++,p+=step) {
        dst[p+radius*step] = sum/span
        if (i<width) sum += src[p+span*step]-src[p]
      }
    }
  }
  pass(data,temp,1)
  pass(temp,out,width)
  pass(out,temp,1)
  pass(temp,out,width)
  return out
}

function detail(cx,cy,angle) {
  const src = patch(cx,cy,angle)
  const coarse = blur(src,7)
  const band = src.map((v,i)=>v-coarse[i])
  const energy = blur(band.map(x=>x*x),12)
  return band.map((v,i)=>v/Math.sqrt(energy[i]+12**2))
}

// Two non-overlapping, textured areas of the South Pacific scene. The
// second contributes fine structure where the first contains open water.
const a = detail(820,3276,.29), b = detail(2240,960,-.56)
const signal = a.map((v,i)=>v+.65*b[i])
const energy = blur(signal.map(x=>x*x),8)
const field = signal.map((v,i)=>Math.tanh(.75*v/Math.sqrt(energy[i]+.08)))

// Equal-power blends join adjacent samples across both wraps without
// duplicating the first row/column or losing variance in the overlap.
function blend(a,b,t) {
  const r = (t+.5)*Math.PI/(2*overlap)
  return Math.sin(r)*a+Math.cos(r)*b
}
function row(x,y) {
  const i = (y+margin)*width+x+margin
  return x<overlap ? blend(field[i],field[i+size],x) : field[i]
}
const tile = new Float32Array(size*size)
let sum = 0, squares = 0
for (let y=0;y<size;y++) for (let x=0;x<size;x++) {
  const z = y<overlap ? blend(row(x,y),row(x,y+size),y) : row(x,y)
  tile[y*size+x] = z
  sum += z
  squares += z*z
}
const mean = sum/tile.length
const gain = .145/Math.sqrt(squares/tile.length-mean*mean)
if (!Number.isFinite(gain)) throw Error('Invalid relief variance')
const data = Uint8Array.from(tile,z=>Math.round(Math.max(0,Math.min(1,.5+gain*(z-mean)))*255))
writeFileSync(new URL('cloud-relief.bin',earth),data)
