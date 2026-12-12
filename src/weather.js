import {
  ClampToEdgeWrapping, LinearFilter, LinearMipmapLinearFilter, MathUtils,
  Matrix3, NoColorSpace, TextureLoader,
} from 'three'

// Geographic XYZ uses Y for the pole and +Z for the prime meridian.
// Project onto a fixed east, north, up frame so flight never moves the map.
function orient(frame, start) {
  const [lat,lon] = start.map(MathUtils.degToRad)
  const x=Math.sin(lon), z=Math.cos(lon)
  const y=Math.sin(lat), r=Math.cos(lat)
  frame.set(
    z,    0, -x,
    -x*y, r, -z*y,
    x*r,  y,  z*r,
  )
}

function prepare(map,small) {
  // Preserve the VIIRS band values used by the optical depth calculation.
  map.colorSpace=NoColorSpace
  map.wrapS=map.wrapT=ClampToEdgeWrapping
  map.generateMipmaps=true
  map.magFilter=LinearFilter
  map.minFilter=LinearMipmapLinearFilter
  map.anisotropy=small ? 2 : 8
  map.needsUpdate=true
}

export class WeatherMaps {
  constructor(small,loader=new TextureLoader()) {
    this.small=small
    this.loader=loader
    this.generation=0
    this.uniforms={
      weatherFrame:{value:new Matrix3()},
      weatherRegion:{value:null},
      weatherMix:{value:0},
    }
  }

  async choose({start,weather,weatherSmall}) {
    const generation=++this.generation
    const {weatherFrame,weatherRegion,weatherMix}=this.uniforms
    orient(weatherFrame.value,start)
    weatherRegion.value?.dispose()
    weatherRegion.value=null
    weatherMix.value=this.elapsed=0
    const file=this.small ? weatherSmall : weather
    if (!file) return
    let map
    try {
      map=await this.loader.loadAsync('./public/earth/'+file)
      if (generation!==this.generation) return map.dispose()
      prepare(map,this.small)
      weatherRegion.value=map
    } catch (error) {
      map?.dispose()
      if (generation===this.generation) console.warn('Недоступна карта облаков',file,error)
    }
  }

  update(dt) {
    const {weatherRegion,weatherMix}=this.uniforms
    if (!weatherRegion.value || weatherMix.value===1 || dt<=0) return
    this.elapsed+=dt
    weatherMix.value=MathUtils.smoothstep(this.elapsed,0,.8)
  }
}
