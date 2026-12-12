import { Euler, MathUtils, Quaternion, Vector3 } from 'three'

const { clamp, damp, radToDeg } = MathUtils
export const shots = [
  { name:'Орбитальная', yaw:.94, down:.184, bank:-.183, scale:1 },
  { name:'Преследование', yaw:0, down:.218, bank:0, scale:.87 },
  { name:'Спереди', yaw:Math.PI+.86, down:.125, bank:.095, scale:.98 },
  { name:'Из салона', yaw:0, down:.09, bank:0, scale:1 },
  { name:'Кинооблёт', yaw:1.12, down:.182, bank:-.115, scale:1.07 },
]
const offset = new Vector3(), q = new Quaternion()
const angle = new Euler(0,0,0,'YXZ')
const mapPose = new Euler(0,0,0,'ZXY')
const mapCamera = new Quaternion()
const pi2 = Math.PI * 2
const FULL_GLOBE = 3.65
const wrap = x => x - pi2 * Math.round(x / pi2)

// Compress the altitude range so low passes are easy to see and even the
// highest orbit fits on a phone. Both projections share this scale.
function altitudeOffset(km) {
  const delta = (km-420)/240
  return delta/(1+.75*Math.abs(delta))
}

export class Rig {
  constructor(camera) {
    this.camera = camera
    this.seat = new Vector3(-.347,.411,.275)
    this.sky = new Quaternion()
    this.globeRadius = .76
    this.reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
    this.index = 0
    this.select(0, true)
  }

  get cockpit() { return this.index === 3 }
  get overview() { return !this.cockpit && this.zoom===FULL_GLOBE }
  toggleGlobe() {
    if (this.cockpit) this.select(0,true)
    this.zoom = this.overview ? 1 : FULL_GLOBE
  }
  select(i, instant = false) {
    const jump = instant || this.cockpit || i === 3 || this.reduced
    const { yaw, down, bank, scale } = shots[i]
    this.index = i
    this.orbitTime = this.horizontal = this.vertical = 0
    this.zoom = 1
    if (jump) {
      this.globe = 0
      this.azimuth = yaw
      this.elevation = down
      this.cant = bank
      this.distance = scale
    }
  }

  drag(dx, dy) {
    this.horizontal -= dx * .005
    if (this.cockpit) this.horizontal = clamp(this.horizontal,-1.33,1.33)
    const half = this.cockpit ? .48 : 1.395
    this.vertical = clamp(this.vertical + dy * .004, -half, half)
  }
  dolly(delta) {
    this.zoom = clamp(this.zoom*Math.exp(delta*.00114),this.cockpit ? .7 : .66,this.cockpit ? 1.95 : FULL_GLOBE)
  }

  update(dt, flight, body, aspect) {
    const cam = this.camera
    const shot = shots[this.index]
    const cinema = this.index === 4
    const view = this.cockpit
    const m = this.reduced ? 0 : 1
    const t = flight.time
    this.orbitTime += dt
    const a = this.orbitTime
    const drift = m*(this.index === 0 ? .055*Math.sin(.21*t) : 0)
    const entry = flight.entering
    const globe = entry || view ? 0 : MathUtils.smoothstep(this.zoom,1.32,FULL_GLOBE)
    this.globe = damp(this.globe,globe,this.reduced ? 40 : 6,dt)
    if (Math.abs(this.globe-globe)<.0001) this.globe=globe
    const azimuth = entry ? 1.10 + .48*flight.heat*m : shot.yaw + this.horizontal + drift + (cinema ? .205*a : 0)
    const elevation = entry ? .077 : clamp(shot.down + this.vertical + (cinema ? .19*Math.sin(.39*a) : 0),-1.36,1.36)
    const bank = entry ? .08 : shot.bank + (cinema ? .17*Math.sin(.34*a) : 0)
    const scale = entry ? 1.06+.28*flight.heat+.22*flight.breakup :
      shot.scale*this.zoom*(cinema ? 1+MathUtils.lerp(.032,.14,MathUtils.smoothstep(aspect,1,1.3))*Math.sin(.31*a) : 1)
    const speed = this.reduced ? 40 : 7.5
    this.azimuth += damp(0,wrap(azimuth-this.azimuth),speed,dt)
    this.elevation = damp(this.elevation,elevation,speed,dt)
    this.cant = damp(this.cant,bank,speed,dt)
    this.distance = damp(this.distance, scale, 8,dt)

    const thrust = m*flight.boost
    if (view) {
      cam.position.copy(this.seat).applyQuaternion(body.quaternion).add(body.position)
      cam.quaternion.copy(body.quaternion).multiply(q.setFromEuler(angle.set(
        -this.elevation,this.azimuth,0
      )))
      this.sky.copy(cam.quaternion)
      cam.fov = clamp((aspect < 1 ? 85 : 65)*this.distance + thrust*7,45,100)
    } else {
      const yaw = flight.yaw + this.azimuth + clamp(flight.slip*.043,-.27,.27)
      const down = this.elevation + m*.009*Math.sin(t*.43)
      const roll = this.cant + m*.014*Math.sin(t*.24)
      const follow = this.index === 1 ? 1 : .75
      // Orbit the vehicle in its local frame, damping pitch and roll separately.
      cam.quaternion.setFromEuler(angle.set(flight.pitch*follow,flight.yaw,flight.roll*.38))
      cam.quaternion.multiply(q.setFromEuler(angle.set(-down,yaw-flight.yaw,roll)))
      this.sky.copy(cam.quaternion).multiply(q.setFromEuler(angle.set(entry ? -.085 : -.172,0,0)))
      // Frame Earth and the car together before reaching the wheel stop.
      const align = MathUtils.smoothstep(this.globe,.08,.74)
      const altitude = altitudeOffset(flight.altitude)
      this.globeRadius = .76-.05*altitude
      const radial = Math.atan2(1,aspect)
      if (align>0) {
        this.sky.slerp(q.setFromEuler(angle.set(-Math.PI/2,yaw,0)),align)
        // In screen space the car sits to the lower right. Project its -Z
        // axis along that radius. Compensate for camera elevation so the
        // hood leads towards Earth in level flight and away on a climb.
        const side = .96+.22*Math.sin(this.azimuth)
        const lift = .43+.17*this.elevation-.13*flight.pitch+.09*flight.roll
        const direction = 1-2*MathUtils.smoothstep(flight.pitch,.055,1.12)
        const tilt = Math.atan2(Math.sin(lift)*Math.cos(side),Math.sin(side))
        mapPose.set(lift,side*direction,tilt*direction-radial)
        mapCamera.setFromEuler(mapPose).invert().premultiply(body.quaternion)
        cam.quaternion.slerp(mapCamera,align)
      }
      const framing = Math.min(.957,aspect*MathUtils.lerp(.89,.543,MathUtils.smoothstep(aspect,.8,1.62)))
      const fov = .55 + .088*thrust
      const d = clamp(4.65/(2*Math.tan(.275)*framing) * this.distance,4.15,64)
      const shift = d*Math.tan(fov*.5)*this.globe*Math.min(1,aspect)*(.893+.155*altitude)
      cam.position.set(-Math.cos(radial)*shift,Math.sin(radial)*shift,d).applyQuaternion(cam.quaternion)
      // Follow the trailing pieces as they slow down in the airstream.
      const wake = entry ? m*MathUtils.smoothstep(flight.burnTime,4.55,6.58) : 0
      offset.set(0,(this.index === 1 ? .27 : -.035)-wake*.48,.20+wake*1.47).applyQuaternion(body.quaternion)
      cam.position.add(offset.lerp(body.position,align))
      cam.fov = radToDeg(fov)
    }
    cam.aspect = aspect
    cam.updateProjectionMatrix()
    cam.updateMatrixWorld()
  }
}
