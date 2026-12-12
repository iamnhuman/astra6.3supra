import { Euler, MathUtils, Quaternion, Vector3 } from 'three'

const { clamp, damp, degToRad, smoothstep, radToDeg } = MathUtils
const RADIUS = 6371
export const ENTRY_ALTITUDE = 120
export const FIRST_PANEL_RELEASE = 3.95
export const BREAKUP_START = 4.5
export const BURNOUT = 6.60
export const ENTRY_DURATION = 7
const MAX_ALT = 2000
const CRUISE = 7.66
const MANEUVER_SPEED = 3.5
const MAX_SPEED = 16
const BOOST_SPEED = 14
const MAX_PITCH = degToRad(78)
const MAX_BANK = degToRad(74)
const TURN_RATE = degToRad(92)
const PITCH_RATE = degToRad(62)
const axis = value => clamp(value || 0, -1, 1)

// Assisted flight in a local tangent frame. Units are km, seconds and radians.
// The car stays at the origin. worldRotation moves the scenery past the pilot.
export class Flight {
  constructor() {
    this.rotation = new Quaternion()
    this.worldRotation = new Quaternion()
    this.velocity = new Vector3()
    this.displacement = new Vector3()
    this._angles = new Euler(0, 0, 0, 'YXZ')
    this._target = new Vector3()
    this._axis = new Vector3()
    this._stepRotation = new Quaternion()
    this.reset()
  }

  reset() {
    this.diving = this.entering = false
    this.burnTime = this.heat = this.breakup = 0
    this.impactTime = 1
    this.impulse = 0
    this.time = this.distance = 0
    this.altitude = 420
    this.speed = this._cruise = CRUISE
    this.pitch = this.roll = this.yaw = this.heading = 0
    this._yawSpeed = this._pitchSpeed = 0
    this.slip = this.boost = this.thrust = 0
    this.velocity.set(0, 0, -CRUISE)
    this.displacement.set(0,0,0)
    this.rotation.identity()
    this.worldRotation.identity()
    return this
  }

  toggleDive() {
    if (!this.entering) this.diving = !this.diving
  }

  // The local impact knocks speed off immediately. The existing flight
  // assist gradually restores the selected cruise velocity.
  impact(relativeSpeed) {
    this.impulse = clamp(relativeSpeed/15,0,1)
    this.impactTime = 0
    this.velocity.multiplyScalar(1-.23*this.impulse)
    this.speed = this.velocity.length()
  }

  // Once below the entry boundary, drag takes over. Keep the sequence on the
  // simulation clock so pause, manual reset and tab suspension all work.
  atmosphericStep(h) {
    this.burnTime += h
    const t = this.burnTime
    this.heat = smoothstep(t,0,BREAKUP_START)
    this.breakup = smoothstep(t,BREAKUP_START,5.8)
    this._yawSpeed = damp(this._yawSpeed,0,4,h)
    this.yaw += this._yawSpeed * h
    this.pitch = damp(this.pitch,-.48-.15*this.heat,1.65,h)
    this.roll = damp(this.roll,-.22+.17*Math.sin(3*t)*this.heat,3,h)
    this.rotation.setFromEuler(this._angles.set(this.pitch,this.yaw,this.roll))
    this.thrust = damp(this.thrust,0,8,h)
    this.boost = damp(this.boost,0,7,h)
    this._cruise *= Math.exp(-h*(.24+.48*this.heat))
    this._target.set(0,0,-1).applyQuaternion(this.rotation).multiplyScalar(this._cruise)
  }

  // Positive axes mean right turn, nose up, right bank and acceleration.
  update(dt, controls = {}) {
    if (!Number.isFinite(dt) || dt <= 0) return this
    this.impactTime += dt
    const level = Boolean(controls.stabilize)
    if (level || controls.pitch > 0 || controls.throttle < 0) this.diving = false
    const turn = level ? 0 : axis(controls.turn)
    const pitch = level ? 0 : axis(controls.pitch)
    const roll = level ? 0 : axis(controls.roll)
    const throttle = level ? 0 : axis(controls.throttle)
    const boost = !level && controls.boost && throttle >= 0 ? 1 : 0

    // Limit each integration step to keep steering and drift stable at low FPS.
    const steps = Math.ceil(dt * 120)
    const h = dt / steps
    for (let i = 0; i < steps; i++) {
      if (this.entering) {
        this.atmosphericStep(h)
        if (this.burnTime >= ENTRY_DURATION-1e-9) return this.reset()
      } else {
        this._yawSpeed = damp(this._yawSpeed, -TURN_RATE * turn, level ? 16 : 8, h)
        this._pitchSpeed = damp(this._pitchSpeed, PITCH_RATE * pitch, level ? 16 : 9, h)
        this.yaw += this._yawSpeed * h
        if (this.diving) {
          this.pitch = damp(this.pitch,-1.04,2.2,h)
          this._pitchSpeed = 0
        } else {
          this.pitch += this._pitchSpeed * h
          if (!pitch) this.pitch = damp(this.pitch, 0, level ? 5 : 0.52, h)
        }

        const up = smoothstep(MAX_ALT - this.altitude, 0, 35)
        this.pitch = clamp(this.pitch, -MAX_PITCH, MAX_PITCH * up)
        const bank = clamp(-roll * MAX_BANK - turn * degToRad(22), -MAX_BANK, MAX_BANK)
        this.roll = damp(this.roll, bank, level ? 9 : 5.5, h)
        this.rotation.setFromEuler(this._angles.set(this.pitch, this.yaw, this.roll))

        const gas = this.diving ? 1 : throttle
        const turbo = this.diving ? 1 : boost
        this._cruise = level
          ? damp(this._cruise, CRUISE, 4, h)
          : clamp(this._cruise + gas * (gas > 0 ? 5 : 8) * h, 0, MAX_SPEED)
        this.boost = damp(this.boost, turbo, turbo ? 6 : 4, h)
        this.thrust = damp(this.thrust, turbo || gas, 11, h)
        // Pitch input can start a climb or descent even after braking to
        // rest. Releasing it restores the selected coasting speed.
        const assist = gas < 0 || this.diving ? 0 : MANEUVER_SPEED*Math.abs(pitch)
        const speed = Math.max(assist,this._cruise + BOOST_SPEED*this.boost)
        this._target.set(0, 0, -1).applyQuaternion(this.rotation).multiplyScalar(speed)
      }

      // Velocity follows the nose with a delay, allowing sideways drift.
      const { x, y, z } = this.velocity
      this.velocity.lerp(this._target, 1 - Math.exp(-(level && !this.entering ? 7 : 4.2) * h))
      const dx = (x + this.velocity.x) * h / 2
      const dy = (y + this.velocity.y) * h / 2
      const dz = (z + this.velocity.z) * h / 2
      this.distance += Math.hypot(dx, dy, dz)
      const altitude = Math.min(this.altitude + dy, MAX_ALT)
      this.displacement.x += dx
      this.displacement.y += altitude-this.altitude
      this.displacement.z += dz
      this.altitude = altitude
      if (!this.entering && this.altitude <= ENTRY_ALTITUDE && dy < 0) {
        this.entering = true
        this.diving = false
        this._cruise = Math.max(4,this.velocity.length())
      }

      // A surface point below us travels opposite to our horizontal motion.
      // Rotate about displacement × local up, measured in the current frame.
      const travel = Math.hypot(dx, dz)
      if (travel > 0) {
        this._axis.set(-dz / travel, 0, dx / travel)
        this._stepRotation.setFromAxisAngle(this._axis, travel / (RADIUS + this.altitude))
        this.worldRotation.premultiply(this._stepRotation)
      }
    }
    this.worldRotation.normalize()
    this.time += dt
    this.speed = this.velocity.length()
    this.heading = ((-radToDeg(this.yaw) % 360) + 360) % 360
    this.slip = this.velocity.x * Math.cos(this.yaw) - this.velocity.z * Math.sin(this.yaw)
    return this
  }
}
