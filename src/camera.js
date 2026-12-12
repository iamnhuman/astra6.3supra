import { Euler, MathUtils, Quaternion, Vector3 } from 'three'

const { clamp, damp, radToDeg } = MathUtils
export const shots = [
  { name:'Орбитальная', yaw:.94, down:.184, bank:-.183, scale:1 },
  { name:'Преследование', yaw:0, down:.218, bank:0, scale:.87 },
  { name:'Спереди', yaw:Math.PI+.86, down:.125, bank:.095, scale:.98 },
  { name:'Из салона', yaw:0, down:.09, bank:0, scale:1 },
  { name:'Кинооблёт', yaw:1.12, down:.182, bank:-.115, scale:1.07 },
]
const offset = new Vector3(), up = new Vector3(0,1,0), q = new Quaternion()
const angle = new Euler(0,0,0,'YXZ')
const pi2 = Math.PI * 2
const FULL_GLOBE = 3.65
const wrap = x => x - pi2 * Math.round(x / pi2)

export class Rig {
  constructor(camera) {
    this.camera = camera
    this.seat = new Vector3(-.347,.411,.275)
    this.sky = new Quaternion()
    this.parallax = new Quaternion()
    this.reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
    this.index = 0
    this.select(0, true)
  }

  get cockpit() { return this.index === 3 }
  get overview() { return !this.cockpit && this.zoom===FULL_GLOBE }
  toggleGlobe() {
    if (this.cockpit) this.select(0,true)
    if (this.overview) this.zoom = this.returnZoom
    else {
      this.returnZoom = this.zoom
      this.zoom = FULL_GLOBE
    }
  }
  select(i, instant = false) {
    const jump = instant || this.cockpit || i === 3 || this.reduced
    const { yaw, down, bank, scale } = shots[i]
    this.index = i
    this.orbitTime = this.horizontal = this.vertical = 0
    this.zoom = this.returnZoom = 1
    if (jump) {
      this.pullback = 0
      this.parallax.identity()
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
    const sway = m*MathUtils.smoothstep(flight.speed,.04,1)
    const drift = sway*(this.index === 0 ? .055*Math.sin(.21*t) : 0)
    const entry = flight.entering
    const azimuth = entry ? 1.10 + .48*flight.heat*m : shot.yaw + this.horizontal + drift + (cinema ? .205*a : 0)
    const level = shot.down + (cinema ? .19*Math.sin(.39*a) : 0)
    const elevation = entry ? .077 : clamp(level + this.vertical,-1.36,1.36)
    const bank = entry ? .08 : shot.bank + (cinema ? .17*Math.sin(.34*a) : 0)
    const scale = entry ? 1.06+.28*flight.heat+.22*flight.breakup :
      shot.scale*this.zoom*(cinema ? 1+MathUtils.lerp(.032,.14,MathUtils.smoothstep(aspect,1,1.3))*Math.sin(.31*a) : 1)
    const speed = this.reduced ? 40 : 7.5
    this.azimuth += damp(0,wrap(azimuth-this.azimuth),speed,dt)
    this.elevation = damp(this.elevation,elevation,speed,dt)
    this.cant = damp(this.cant,bank,speed,dt)
    this.distance = damp(this.distance,scale,8,dt)
    const pull = entry || view ? 0 : Math.max(0,(this.zoom-1)/(FULL_GLOBE-1))
    this.pullback = damp(this.pullback,pull,8,dt)
    if (Math.abs(this.pullback-pull)<1e-6) this.pullback=pull
    this.parallax.identity()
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
      const down = this.elevation + sway*.009*Math.sin(t*.43)
      const roll = this.cant + sway*.014*Math.sin(t*.24)
      const follow = this.index === 1 ? 1 : .75
      // Orbit the vehicle in its local frame, damping pitch and roll separately.
      cam.quaternion.setFromEuler(angle.set(flight.pitch*follow,flight.yaw,flight.roll*.38))
      cam.quaternion.multiply(q.setFromEuler(angle.set(-down,yaw-flight.yaw,roll)))
      this.sky.copy(cam.quaternion).multiply(q.setFromEuler(angle.set(entry ? -.085 : -.172,0,0)))
      // Keep the same pivot, orientation and lens throughout the dolly.
      // The planetary pass uses radii instead of metres. Its local vertical
      // follows the camera along the orbit, leaving the driver's pitch,
      // banking and vertical drag free to look away from the planet.
      if (this.pullback>0) {
        q.setFromEuler(angle.set(-level,yaw,roll))
        offset.set(0,Math.sin(.172),Math.cos(.172)).applyQuaternion(q)
        const arc = Math.acos(clamp(offset.y,-1,1))-.072*Math.min(1,aspect)
        this.parallax.setFromAxisAngle(offset.crossVectors(up,offset).normalize(),-this.pullback*arc)
      }
      const framing = Math.min(.957,aspect*MathUtils.lerp(.89,.543,MathUtils.smoothstep(aspect,.8,1.62)))
      const fov = .55 + .088*thrust
      const d = clamp(4.65/(2*Math.tan(.275)*framing)*this.distance,4.15,80)
      cam.position.set(0,0,d).applyQuaternion(cam.quaternion)
      // Follow the trailing pieces as they slow down in the airstream.
      const wake = entry ? m*MathUtils.smoothstep(flight.burnTime,4.55,6.58) : 0
      offset.set(0,(this.index === 1 ? .27 : -.035)-wake*.48,.20+wake*1.47).applyQuaternion(body.quaternion)
      cam.position.add(offset).add(body.position)
      cam.fov = radToDeg(fov)
    }
    // Reserve close clipping for the dashboard. With the exterior camera
    // the extra depth precision keeps distant antennae and panels stable.
    cam.near = view ? .024 : .35
    cam.far = 1100
    cam.aspect = aspect
    cam.updateProjectionMatrix()
    cam.updateMatrixWorld()
  }
}
