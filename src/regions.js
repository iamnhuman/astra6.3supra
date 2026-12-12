import { SRGBColorSpace, TextureLoader, Vector2 } from 'three'

// The GIBS layers span 32° by 24°. Coordinates are the south-west corner.
export const routes = [
  { start:[29.5,134], west:118, south:24, drift:298/360, day:'japan.jpg',
    weather:'weather-north.jpg', weatherSmall:'weather-north-2k.jpg' },
  { start:[35,13], west:-3, south:28, drift:.37, day:'italy.jpg', night:'italy-night.jpg',
    weather:'weather-trades.jpg', weatherSmall:'weather-trades-2k.jpg' },
  { start:[39,-74], west:-90, south:30, drift:0, night:'usa-night.jpg',
    weather:'weather-front.jpg', weatherSmall:'weather-front-2k.jpg' },
]

// Stream only the active route. Global maps stay visible during a load,
// including when a route is selected again before the first request finishes.
export class RegionMaps {
  constructor(small, loader = new TextureLoader()) {
    this.loader = loader
    this.small = small
    this.generation = 0
    this.uniforms = {
      regionSW:{value:new Vector2()}, regionMix:{value:new Vector2()},
      regionDay:{value:null}, regionNight:{value:null},
    }
  }

  choose(route) {
    const generation = ++this.generation
    const u = this.uniforms
    u.regionSW.value.set(route.west,route.south)
    u.regionMix.value.set(0,0)
    return Promise.all([u.regionDay,u.regionNight].map(async (slot,i)=>{
      slot.value?.dispose()
      slot.value = null
      const file = i ? route.night : route.day
      if (!file) return
      let map
      try {
        map = await this.loader.loadAsync('./public/earth/'+file)
        if (generation !== this.generation) return map.dispose()
        if (this.small && map.image.width > 2048) {
          const canvas = document.createElement('canvas')
          canvas.width = 2048
          canvas.height = 1536
          const ctx = canvas.getContext('2d')
          ctx.drawImage(map.image,0,0,canvas.width,canvas.height)
          map.image = canvas
        }
        map.colorSpace = SRGBColorSpace
        map.anisotropy = this.small ? 2 : 8
        slot.value = map
      } catch (error) {
        map?.dispose()
        console.warn('Недоступна региональная карта',file,error)
      }
    }))
  }

  update(dt) {
    const {regionDay,regionNight,regionMix} = this.uniforms
    if (regionDay.value) regionMix.value.x = Math.min(1,regionMix.value.x+dt*2)
    if (regionNight.value) regionMix.value.y = Math.min(1,regionMix.value.y+dt*2)
  }
}
