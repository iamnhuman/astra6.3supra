import { MathUtils, Vector2, Vector3, Vector4 } from 'three'

// Locations are unit vectors fixed in the planet's geographic frame.
// No UV seam, screen-space drift, or accumulation across unrelated targets.
const LIMIT = 20
const KM = 6371
const COOLING = .54
const HEATING = 4.2
const local = new Vector3()

export class SurfaceDamage {
  constructor() {
    this.centres = Array.from({length:LIMIT},()=>new Vector4(0,0,0,0))
    this.state = Array.from({length:LIMIT},()=>new Vector2())
    this.spot = new Vector4(0,0,0,0)
    this.uniforms = {
      scarCount:{value:0}, scarCentre:{value:this.centres},
      scarState:{value:this.state}, hotSpot:{value:this.spot},
    }
    this.clear()
  }

  clear() {
    this.uniforms.scarCount.value = 0
    this.spot.w = this.focus = 0
  }

  get count() { return this.uniforms.scarCount.value }

  // Nearby strikes reopen the same crater. Major basins can catch a moving
  // spot on their rim, but a sweep across the ocean leaves separate scars.
  locate(point) {
    let nearest=-1, best=Infinity
    for(let i=0;i<this.count;i++) {
      const p=this.centres[i]
      const d2=point.distanceToSquared(p)
      const catchment=(15+36*Math.sqrt(p.w))/KM
      if (d2<catchment*catchment && d2<best) {
        nearest=i
        best=d2
      }
    }
    return nearest
  }

  add(point,seed) {
    let index=this.count
    if (index<LIMIT) this.uniforms.scarCount.value++
    else {
      // Bound GPU cost even when the player paints a very long trail.
      let weakest=Infinity
      for(let i=0;i<LIMIT;i++) {
        const score=this.centres[i].w + this.state[i].x*.52
        if (score<weakest) { weakest=score; index=i }
      }
    }
    this.centres[index].set(point.x,point.y,point.z,0)
    this.state[index].set(0,((seed%65521)*.0317+index*.618034)%1)
    return index
  }

  update(dt,point,frame,exposure,incidence,seed) {
    if (dt<=0) return false
    if (point) local.copy(point).applyMatrix3(frame).normalize()
    let index=point ? this.locate(local) : -1
    this.spot.w=0
    if (point && exposure>0) {
      if (index<0) index=this.add(local,seed)
      this.spot.set(local.x,local.y,local.z,1)
    }
    const cooling=Math.exp(-COOLING*dt)
    for(let i=0;i<this.count;i++) {
      const state=this.state[i]
      if (i!==index || exposure<=0) { state.x*=cooling; continue }
      // Integrate heating and permanent strain separately. Cool rock takes
      // longer to crack, and grazing hits spread energy over a larger area.
      const loss=1-Math.exp(-HEATING*exposure)
      const initial=state.x*Math.exp(-COOLING*Math.max(0,dt-exposure))
      const integratedHeat=exposure-(1-initial)*loss/HEATING
      state.x=initial+(1-initial)*loss
      const deposited=(.23*exposure+.17*integratedHeat)*(.62+.38*incidence)
      const p=this.centres[i]
      p.w=MathUtils.clamp(p.w+deposited,0,1)
    }
    this.focus=index<0 ? 0 : this.centres[index].w
    return exposure>0 && this.focus>=1
  }
}
