import { Data3DTexture, LinearFilter, LinearMipmapLinearFilter, RepeatWrapping } from 'three'
import coating from './shaders/coating.glsl?raw'

// A small, shared volume lets the metallic base coat wrap over curved panels
// without UVs. Filtering converges to the mean grain at a distance.
let grain
function metallicGrain() {
  if (grain) return grain
  const size=32
  const data=new Uint8Array(size**3*4)
  let seed=0x75ea93c1
  for (let i=0;i<data.length;i++) {
    seed^=seed<<13
    seed^=seed>>>17
    seed^=seed<<5
    data[i]=seed>>>24
  }
  grain=new Data3DTexture(data,size,size,size)
  grain.wrapS=grain.wrapT=grain.wrapR=RepeatWrapping
  grain.magFilter=LinearFilter
  grain.minFilter=LinearMipmapLinearFilter
  grain.generateMipmaps=true
  grain.needsUpdate=true
  return grain
}

// Called once, before the re-entry effects wrap onBeforeCompile. The scale
// factors recover metres from the differently quantized GLB primitives.
export function lacquer(material) {
  material.ior=1.48
  material.clearcoat=.94
  material.onBeforeCompile=shader=>{
    shader.uniforms.metallicGrain={value:metallicGrain()}
    shader.vertexShader='varying vec3 paintPoint;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>',`#include <begin_vertex>
      paintPoint = position * vec3(length(modelMatrix[0].xyz),length(modelMatrix[1].xyz),length(modelMatrix[2].xyz));`)
    shader.fragmentShader='uniform highp sampler3D metallicGrain; varying vec3 paintPoint;\n'+
      shader.fragmentShader.replace('#include <lights_physical_fragment>',coating)
  }
  material.customProgramCacheKey=()=>'supra-lacquer'
  return material
}
