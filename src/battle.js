import {
  DoubleSide, IcosahedronGeometry, InstancedBufferGeometry, MathUtils, Matrix3, Matrix4,
  Mesh, Quaternion, Scene, ShaderMaterial, Vector2, Vector3,
} from 'three'
import { Beam } from './beam.js'
import { Fracture } from './fracture.js'
import crustVertex from './shaders/fracture.vert?raw'
import crustFragment from './shaders/orbit.frag?raw'
import chipVertex from './shaders/ejecta.vert?raw'
import chipFragment from './shaders/ejecta.frag?raw'

const UP = new Vector3(0,1,0)
const frame = new Matrix4()
const rotation = new Quaternion()
const END = 7.2
const TRAVEL = .085
const PULSE = .43

// Use the same lens, local tangent frame, and Earth radius as orbit.frag.
// A ray above the visible limb (or facing away from Earth) never strikes it.
export function surfaceHit(target, uniforms, point) {
  const {extent,skyBasis,heightKm} = uniforms
  const height = 1 + heightKm.value/6371
  point.set(target.x*extent.value.x,target.y*extent.value.y,-1)
    .normalize().applyMatrix3(skyBasis.value)
  const d = -height*point.y
  const disc = d*d-(height-1)*(height+1)
  if (d <= 0 || disc < 0) return false
  point.multiplyScalar(d-Math.sqrt(disc)).addScaledVector(UP,height).normalize()
  return true
}

export class Battle {
  constructor(scene, space, small) {
    this.armed = false
    this.time = -1
    this.seed = 0
    this.small = small
    this.space = space
    this.damage = space.damage
    this.beam = new Beam(scene,small)
    this.target = new Vector2(.22,-.46)
    this.point = new Vector3()
    this.strike = new Quaternion()
    this.onEarth = false
    this.pulse = this.duration = 0
    this.backdrop = new Scene()
    this.chunks = null
    const uniforms = {...space.uniforms, impactBasis:{value:new Matrix3()}}
    const background = new Mesh(space.dome.geometry,space.mat)
    background.frustumCulled = false
    background.renderOrder = -1000
    this.backdrop.add(background)
    this.material = new ShaderMaterial({
      uniforms, vertexShader:crustVertex, fragmentShader:crustFragment,
      defines:{FRACTURE:1}, side:DoubleSide,
    })
    const pebble = new IcosahedronGeometry(1)
    const geometry = new InstancedBufferGeometry().copy(pebble)
    pebble.dispose()
    geometry.instanceCount = small ? 450 : 1350
    this.debris = new Mesh(geometry,new ShaderMaterial({
      uniforms,vertexShader:chipVertex,fragmentShader:chipFragment,
    }))
    this.debris.frustumCulled = false
    this.backdrop.add(this.debris)
  }

  get active() { return this.time >= 0 }
  get background() { return this.active ? this.backdrop : null }
  get firing() { return this.duration > 0 }
  get soundTime() {
    if (this.active) return 1.2 + this.time
    return this.firing ? .85 + Math.min(this.duration,.33) : -1
  }

  aim(x,y) {
    this.target.set(MathUtils.clamp(x,-1,1),MathUtils.clamp(y,-1,1))
  }

  fire() {
    if (!this.armed) return false
    this.pulse = PULSE
    return true
  }

  cancelPulse() {
    this.pulse = this.duration = 0
  }

  split() {
    // Align the common vertex of the fracture cells with the exact strike.
    // Keep it anchored to that geographic location while flight continues.
    const u = this.space.uniforms
    this.strike.setFromUnitVectors(UP,this.point)
    rotation.setFromRotationMatrix(frame.setFromMatrix3(u.earthBasis.value))
    this.strike.premultiply(rotation)
    this.chunks = new Fracture(this.seed,this.material,this.small)
    for (const piece of this.chunks.root.children) piece.frustumCulled = false
    this.backdrop.add(this.chunks.root)
    this.time = 0
  }

  restore() {
    this.damage.clear()
    if (this.chunks) {
      this.backdrop.remove(this.chunks.root)
      this.chunks.dispose()
      this.chunks = null
    }
    this.time = -1
    this.space.dome.visible = true
    this.space.uniforms.splitTime.value = -1
  }

  reset() {
    this.restore()
    this.armed = this.onEarth = false
    this.cancelPulse()
    this.beam.hide()
  }

  update(dt,vehicle,rig,held) {
    const space = this.space, u = space.uniforms
    if (this.active) {
      this.time += dt
      if (this.time >= END) {
        this.restore()
        this.duration = 0
      }
    }
    if (!this.armed) this.cancelPulse()
    const shooting = this.armed && (held || this.pulse>0)
    if (shooting && !this.firing && !this.active) {
      const seed = crypto.getRandomValues(new Uint32Array(1))[0]
      this.seed = seed === this.seed ? (seed+1)>>>0 : seed
    }
    const live = held ? dt : Math.min(this.pulse,dt)
    this.pulse = Math.max(0,this.pulse-dt)
    this.duration = shooting ? this.duration+live : 0
    const exposure = Math.min(live,Math.max(0,this.duration-TRAVEL))
    this.onEarth = this.armed && this.time<1.7 && surfaceHit(this.target,u,this.point)
    const point = this.onEarth ? this.point : null
    const h=1+u.heightKm.value/6371
    const incidence=point ? MathUtils.clamp((point.y*h-1)/Math.sqrt(1+h*h-2*h*point.y),0,1) : 0
    const critical=this.damage.update(dt,point,u.earthBasis.value,exposure,incidence,this.seed)
    if (!this.active && critical) this.split()

    if (this.armed) {
      const power = held ? 1 : MathUtils.smoothstep(this.pulse,0,.08)
      this.beam.update(vehicle,rig.camera,this.target,this.duration,this.onEarth,this.seed,rig.reduced,power)
    } else this.beam.hide()

    if (!this.active) return
    const t = this.time
    space.dome.visible = false
    u.splitTime.value = t
    u.splitSeed.value = (this.seed%65521)*.01
    const root = this.chunks.root
    rotation.setFromRotationMatrix(frame.setFromMatrix3(u.earthBasis.value))
    root.quaternion.copy(rotation).invert().multiply(this.strike)
    this.material.uniforms.impactBasis.value.setFromMatrix4(frame.makeRotationFromQuaternion(root.quaternion))
    this.chunks.update(t)
    if (t>=5.6) this.damage.clear()
    this.debris.visible = t>1.65 && t<6.35 && !rig.reduced
    const flash = Math.exp(-Math.abs(t-1.82)*3.1)
    space.rim.color.setHex(0xff661c)
    space.rim.intensity += (rig.reduced ? 1 : 4.5)*flash
  }
}
