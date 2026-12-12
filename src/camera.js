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
const mapPose = new Euler(0,0,0,'ZXY')
const mapCamera = new Quaternion()
const pi2 = Math.PI * 2
const FULL_GLOBE = 3.65
const wrap = x => x - pi2 * Math.round(x / pi2)

// Compress the altitude range so low passes are easy to see and even the
// highest orbit fits on a phone.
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
    this.mapFrame = new Quaternion()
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
      this.globe = this.mapLock = 0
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

  // Anchor the distant view to the planet on entry. Only a deliberate orbit
  // gesture turns the map. Pan the car around the limb instead, exaggerating
  // its horizontal travel at map scale without accelerating the simulation.
  trackGlobe(flight, yaw, dt, speed, align) {
    if (!this.mapLock) {
      this.mapFrame.copy(flight.worldRotation)
      this.mapAltitude = flight.altitude
      this.mapDrag = this.horizontal
      this.mapAngle = this.skyOffset = this.orbitOffset = 0
      this.lastAzimuth = yaw
      this.lastYaw = flight.yaw
      this.lastTime = flight.time
    }
    // Blend angular *increments*. Interpolating absolute rotations snaps
    // through the opposite hemisphere during a turn at intermediate zoom.
    const drag = damp(this.mapDrag,this.horizontal,speed,dt)
    const elapsed = Math.max(0,flight.time-this.lastTime)
    const horizontal = Math.hypot(flight.velocity.x,flight.velocity.z)
    const steering = wrap(flight.yaw-this.lastYaw)*MathUtils.smoothstep(horizontal,0,1)
    const retain = align < this.mapLock ? align/this.mapLock : 1
    const turn = yaw-this.lastAzimuth
    this.skyOffset = wrap(this.skyOffset*retain + (drag-this.mapDrag-turn)*align)
    this.mapAngle = wrap(this.mapAngle*retain + (.52*steering-.011*horizontal*elapsed)*align)
    // Ease the local orbit angle out independently of steering. A mouse
    // drag or cinema orbit may complete many revolutions during the zoom.
    this.orbitOffset = wrap(this.orbitOffset*retain - (turn-(flight.yaw-this.lastYaw))*align)
    if (align>this.mapLock) {
      const blend=(align-this.mapLock)/(1-this.mapLock)
      this.orbitOffset -= wrap(yaw-flight.yaw+this.orbitOffset)*blend
    }
    this.mapDrag = drag
    this.lastAzimuth = yaw
    this.lastTime = flight.time
    this.lastYaw = flight.yaw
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

    const thrust = m*flight.boost*(1-MathUtils.smoothstep(this.globe,.08,.62))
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
      offset.copy(up).applyQuaternion(cam.quaternion)
      cam.quaternion.multiply(q.setFromEuler(angle.set(-down,yaw-flight.yaw,roll)))
      this.sky.copy(cam.quaternion).multiply(q.setFromEuler(angle.set(entry ? -.085 : -.172,0,0)))
      // Frame Earth and the car together before reaching the wheel stop.
      const align = MathUtils.smoothstep(this.globe,.08,.62)
      const altitude = altitudeOffset(flight.altitude)
      let radial = Math.atan2(1,aspect)
      if (align>0) {
        this.trackGlobe(flight,yaw,dt,speed,align)
        this.sky.slerp(q.setFromEuler(angle.set(-Math.PI/2,yaw,0)),align)
        this.sky.premultiply(q.setFromAxisAngle(up,this.skyOffset))
        // Project the car's -Z axis along the radius, then rotate the pose
        // and position together. The hood leads outwards during a climb.
        const side = .96+.22*Math.sin(this.azimuth)+.32*flight.roll
        const lift = .43+.17*this.elevation-.13*flight.pitch+.23*flight.roll
        const direction = 1-2*MathUtils.smoothstep(flight.pitch,.055,1.12)
        const tilt = Math.atan2(Math.sin(lift)*Math.cos(side),Math.sin(side))
        mapPose.set(lift,side*direction,tilt*direction-radial+.28*flight.roll)
        mapCamera.setFromEuler(mapPose).invert().premultiply(body.quaternion)
        cam.quaternion.premultiply(q.setFromAxisAngle(offset,flight.yaw-yaw))
        cam.quaternion.slerp(mapCamera,align)
        cam.quaternion.premultiply(q.setFromAxisAngle(offset,yaw-flight.yaw+this.orbitOffset))
        cam.rotateZ(this.mapAngle)
        radial += this.mapAngle
      }
      this.mapLock = align
      const framing = Math.min(.957,aspect*MathUtils.lerp(.89,.543,MathUtils.smoothstep(aspect,.8,1.62)))
      const fov = .55 + .088*thrust
      const lens = Math.tan(fov*.5)*Math.min(1,aspect)
      // Reserve enough room on every side for the entire body when the car
      // traverses the short axis of the display, including at high altitude.
      const limit = Math.max(0,.98-2.65/(lens*(cam.far-4)))
      const track = this.globe*Math.min(.699+.15*altitude,limit)
      const margin = 2.65/(lens*(.98-track))
      const d = Math.max(margin*align,clamp(4.65/(2*Math.tan(.275)*framing) * this.distance,4.15,64))
      const shift = d*lens*track
      cam.position.set(-Math.cos(radial)*shift,Math.sin(radial)*shift,d).applyQuaternion(cam.quaternion)
      // Follow the trailing pieces as they slow down in the airstream.
      const wake = entry ? m*MathUtils.smoothstep(flight.burnTime,4.55,6.58) : 0
      offset.set(0,(this.index === 1 ? .27 : -.035)-wake*.48,.20+wake*1.47).applyQuaternion(body.quaternion)
      cam.position.add(offset.lerp(body.position,align))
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
