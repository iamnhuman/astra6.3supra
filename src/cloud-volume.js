import { Data3DTexture, LinearFilter, LinearMipmapLinearFilter, RepeatWrapping } from 'three'

const size=64, mask=size-1
const mix=(a,b,t)=>a+(b-a)*t

// One 8³ periodic lattice holds three independent fields. Interpolate Y and
// Z once per row, then sample the resulting cubic curves along X.
function valueNoise(data,random) {
  const grid=new Float32Array(8*8*8*3)
  for(let i=0;i<grid.length;i++) grid[i]=255*random()
  const row=new Float32Array(8*3)
  const smooth=new Float32Array(8)
  for(let i=0;i<8;i++) {
    const t=i/8
    smooth[i]=t*t*(3-2*t)
  }
  let out=0
  for(let z=0;z<size;z++) {
    const z0=z>>3, z1=(z0+1)&7, tz=smooth[z&7]
    for(let y=0;y<size;y++) {
      const y0=y>>3, y1=(y0+1)&7, ty=smooth[y&7]
      for(let i=0;i<row.length;i++) {
        const a=mix(grid[(z0*8+y0)*24+i],grid[(z0*8+y1)*24+i],ty)
        const b=mix(grid[(z1*8+y0)*24+i],grid[(z1*8+y1)*24+i],ty)
        row[i]=mix(a,b,tz)
      }
      for(let x=0;x<size;x++) {
        const cell=x>>3, next=(cell+1)&7
        for(let c=0;c<3;c++) data[out+c]=Math.round(mix(row[cell*3+c],row[next*3+c],smooth[x&7]))
        out+=4
      }
    }
  }
}

// Inverted Worley F1. Each jittered centre contributes a sphere of influence
// to alpha, wrapping voxel addresses while measuring the unwrapped distance.
function worley(data,random) {
  const cells=11, step=size/cells, radius=step*1.02
  const centre=i=>(i+.1+.8*random())*step
  for(let k=0;k<cells;k++) for(let j=0;j<cells;j++) for(let i=0;i<cells;i++) {
    const cx=centre(i), cy=centre(j), cz=centre(k)
    for(let z=Math.ceil(cz-radius);z<=cz+radius;z++) {
      for(let y=Math.ceil(cy-radius);y<=cy+radius;y++) {
        const d2=(z-cz)**2+(y-cy)**2
        if(d2>=radius*radius) continue
        const span=Math.sqrt(radius*radius-d2)
        const row=((z&mask)*size+(y&mask))*size
        for(let x=Math.ceil(cx-span);x<=cx+span;x++) {
          const index=4*(row+(x&mask))+3
          const f=1-Math.sqrt(d2+(x-cx)**2)/radius
          data[index]=Math.max(data[index],Math.round(255*f))
        }
      }
    }
  }
}

export function cloudVolume() {
  let seed=0x9e3779fa
  const random=()=>{
    seed^=seed<<13
    seed^=seed>>>17
    seed^=seed<<5
    return (seed>>>0)/4294967296
  }
  const data=new Uint8Array(size**3*4)
  valueNoise(data,random)
  worley(data,random)
  const texture=new Data3DTexture(data,size,size,size)
  texture.wrapS=texture.wrapT=texture.wrapR=RepeatWrapping
  texture.magFilter=LinearFilter
  texture.minFilter=LinearMipmapLinearFilter
  texture.generateMipmaps=true
  texture.needsUpdate=true
  return texture
}

// Share one immutable field between atmospheric effects and the three cars.
let shared
export function flowVolume() {
  return shared ??= cloudVolume()
}
