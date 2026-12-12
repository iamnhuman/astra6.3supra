import {
  ClampToEdgeWrapping, DataTexture, LinearFilter, LinearMipmapLinearFilter, MathUtils,
  Matrix3, NoColorSpace, RedFormat, RepeatWrapping, TextureLoader,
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
    this.high=false
    this.uniforms={
      weatherFrame:{value:new Matrix3()},
      weatherRegion:{value:null},
      weatherMix:{value:0},
      cloudRelief:{value:null},
      reliefMix:{value:0},
    }
  }

  // One periodic height residual serves all routes. This optional request
  // starts after the first frame and never gates the loading screen.
  async loadRelief(get=fetch) {
    const {cloudRelief}=this.uniforms
    if (cloudRelief.value) return
    try {
      const response=await get('./public/earth/cloud-relief.bin')
      if (!response.ok) throw new Error('HTTP '+response.status)
      const data=new Uint8Array(await response.arrayBuffer())
      if (data.length!==1024*1024) throw new Error('Неполное поле высот')
      const map=new DataTexture(data,1024,1024,RedFormat)
      prepare(map,this.small)
      map.wrapS=map.wrapT=RepeatWrapping
      cloudRelief.value=map
    } catch (error) {
      console.warn('Недоступен мелкий рельеф облаков',error)
    }
  }

  choose(route) {
    this.route=route
    // Pending requests belong to this selection, even on a same-route retry.
    this.pending=new Map()
    this.loaded=null
    const {weatherFrame,weatherRegion,weatherMix}=this.uniforms
    orient(weatherFrame.value,route.start)
    weatherRegion.value?.dispose()
    weatherRegion.value=null
    weatherMix.value=this.elapsed=0
    return this.select()
  }

  setQuality(high) {
    if (!this.small) return
    this.high=high
    if (this.route) return this.select()
  }

  async select() {
    const pending=this.pending
    const compact=this.small && !this.high
    await this.request(compact)
    // High quality may already be selected on entering a new route.
    if (pending===this.pending && this.small && !compact && this.high && !this.loaded) {
      await this.request(true)
    }
  }

  request(compact) {
    const file=compact ? this.route.weatherSmall : this.route.weather
    if (!file || this.loaded===file) return
    const pending=this.pending
    if (!pending.has(file)) {
      pending.set(file,this.load(file,compact,pending).finally(()=>pending.delete(file)))
    }
    return pending.get(file)
  }

  async load(file,compact,pending) {
    let map
    try {
      map=await this.loader.loadAsync('./public/earth/'+file)
      // A pending 2K field can bridge an upgrade, but must never replace
      // a 4K field that has already arrived. Discard cancelled upgrades.
      if (pending!==this.pending || (compact && this.high && this.loaded) ||
        (!compact && this.small && !this.high)) return map.dispose()
      prepare(map,compact)
      const {weatherRegion}=this.uniforms
      weatherRegion.value?.dispose()
      weatherRegion.value=map
      this.loaded=file
    } catch (error) {
      map?.dispose()
      if (pending===this.pending) console.warn('Недоступна карта облаков',file,error)
    }
  }

  update(dt) {
    if (dt<=0) return
    const {weatherRegion,weatherMix,cloudRelief,reliefMix}=this.uniforms
    if (cloudRelief.value) reliefMix.value=Math.min(1,reliefMix.value+dt*1.8)
    if (!weatherRegion.value || weatherMix.value===1) return
    this.elapsed+=dt
    weatherMix.value=MathUtils.smoothstep(this.elapsed,0,.8)
  }
}
