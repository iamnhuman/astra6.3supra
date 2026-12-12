import {
  AdditiveBlending, DoubleSide, IcosahedronGeometry, InstancedBufferAttribute,
  InstancedBufferGeometry, MathUtils, Matrix3, Matrix4, Mesh, PlaneGeometry,
  Quaternion, Scene, ShaderMaterial, Vector2, Vector3,
} from 'three'
import { Beam } from './beam.js'
import { TRAVEL } from './beam-timing.js'
import { Fracture, ROCK_END } from './fracture.js'
import crustVertex from './shaders/fracture.vert?raw'
import crustFragment from './shaders/orbit.frag?raw'
import chipVertex from './shaders/ejecta.vert?raw'
import chipFragment from './shaders/ejecta.frag?raw'

const UP = new Vector3(0,1,0)
const frame = new Matrix4()
const rotation = new Quaternion()
const END = 7.2
const PULSE = .43
const FLASH = .23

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
    this.onEarth = this.onSatellite = false
    this.contact = null
    this.anchor = new Vector3()
    this.local = new Vector3()
    this.pulse = this.duration = 0
    this.backdrop = new Scene()
    this.chunks = null
    const uniforms = {...space.uniforms, impactBasis:space.uniforms.impactBasis ?? {value:new Matrix3()}}
    const background = new Mesh(space.dome.geometry,space.mat)
    background.frustumCulled = false
    background.renderOrder = -1000
    this.backdrop.add(background)
    this.material = new ShaderMaterial({
      uniforms, vertexShader:crustVertex, fragmentShader:crustFragment,
      defines:{FRACTURE:1}, side:DoubleSide,
    })
    const pebble = new IcosahedronGeometry(1, small ? 0 : 1)
    const geometry = new InstancedBufferGeometry().copy(pebble)
    pebble.dispose()
    const strip = new PlaneGeometry(2,1,1,small ? 3 : 6)
    const trails = new InstancedBufferGeometry().copy(strip)
    strip.dispose()
    geometry.instanceCount = trails.instanceCount = small ? 450 : 1350
    for (const name of ['launch','impulse']) {
      const data = new InstancedBufferAttribute(new Float32Array(4*geometry.instanceCount),4)
      geometry.setAttribute(name,data)
      trails.setAttribute(name,data)
    }
    this.debris = new Mesh(geometry,new ShaderMaterial({
      uniforms,vertexShader:chipVertex,fragmentShader:chipFragment,
    }))
    this.trails = new Mesh(trails,new ShaderMaterial({
      uniforms,vertexShader:chipVertex,fragmentShader:chipFragment,defines:{TRAIL:1},
      transparent:true,depthWrite:false,side:DoubleSide,forceSinglePass:true,blending:AdditiveBlending,
    }))
    this.debris.frustumCulled = this.trails.frustumCulled = false
    this.debris.visible = this.trails.visible = false
    this.backdrop.add(this.debris,this.trails)
  }

  get active() { return this.time >= 0 }
  get background() { return this.active ? this.backdrop : null }
  get firing() { return this.duration > 0 }

  aim(x,y) {
    this.target.set(MathUtils.clamp(x,-1,1),MathUtils.clamp(y,-1,1))
  }

  fire() {
    if (!this.armed) return false
    if (this.contact?.struck) this.cancelPulse()
    this.pulse = PULSE
    return true
  }

  cancelPulse() {
    this.pulse = this.duration = 0
    this.contact = null
    this.onSatellite = false
  }

  // Store a shot in the fixed world frame. The car can travel several
  // metres between launch and contact, even at the local encounter scale.
  satellitePoint(satellites,camera,shooting,held,dt) {
    if (!this.armed || !satellites || satellites.enabled===false) {
      this.contact = null
      return null
    }
    if (!shooting || this.contact?.generation!==satellites.generation) this.contact = null
    const previous = this.contact
    if (!previous || (previous.struck && held && this.duration>=previous.until)) {
      const hit = satellites.pick(this.target,camera)
      if (!hit || !shooting) {
        this.contact = null
        return hit?.point ?? null
      }
      if (previous && hit.site===previous.site) return hit.point
      this.anchor.copy(hit.point)
      if (satellites.toWorld) satellites.toWorld(this.anchor)
      else if (satellites.origin) this.anchor.add(satellites.origin)
      this.contact = {site:hit.site,point:this.local,generation:hit.generation,struck:false}
    }
    const contact = this.contact
    this.local.copy(this.anchor)
    if (satellites.toLocal) satellites.toLocal(this.local)
    else if (satellites.origin) this.local.sub(satellites.origin)
    if (!contact.struck && dt>0 && this.duration>=TRAVEL) {
      // Let the pulse finish on the wreck. Never send its remaining energy
      // through the now-empty pixel to the surface behind the satellite.
      contact.struck = true
      contact.until = this.duration+Math.max(FLASH,this.pulse)
      satellites.strike(contact)
    }
    return this.local
  }

  split() {
    // Align the common vertex of the fracture cells with the exact strike.
    // Keep it anchored to that geographic location while flight continues.
    const u = this.space.uniforms
    this.strike.setFromUnitVectors(UP,this.point)
    rotation.setFromRotationMatrix(frame.setFromMatrix3(u.earthBasis.value))
    this.strike.premultiply(rotation)
    this.chunks = new Fracture(this.seed,this.material,this.small)
    this.ejectaReady = false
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
    this.debris.visible = this.trails.visible = false
    this.space.dome.visible = true
    this.space.uniforms.splitTime.value = -1
  }

  reset() {
    this.restore()
    this.armed = this.onEarth = false
    this.cancelPulse()
    this.beam.hide()
  }

  update(dt,vehicle,rig,held,satellites=null) {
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
    const satellite = this.satellitePoint(satellites,rig.camera,shooting,held,dt)
    this.onSatellite = Boolean(satellite)
    this.onEarth = this.armed && !satellite && this.time<1.7 && surfaceHit(this.target,u,this.point)
    const point = this.onEarth ? this.point : null
    const h=1+u.heightKm.value/6371
    const incidence=point ? MathUtils.clamp((point.y*h-1)/Math.sqrt(1+h*h-2*h*point.y),0,1) : 0
    const critical=this.damage.update(dt,point,u.earthBasis.value,satellite ? 0 : exposure,incidence,this.seed)
    if (!this.active && critical) this.split()

    if (this.armed) {
      const power = held ? 1 : MathUtils.smoothstep(this.pulse,0,.08)
      this.beam.update(vehicle,rig.camera,this.target,this.duration,this.onEarth || this.onSatellite,
        this.seed,rig.reduced,power,point,u.skyBasis.value,u.extent.value,satellite,this.contact)
    } else this.beam.hide()

    if (!this.active) return
    const t = this.time
    space.dome.visible = false
    u.splitTime.value = t
    u.splitSeed.value = (this.seed%65521)*.01
    if (u.splitMotion) u.splitMotion.value = rig.reduced ? .25 : 1
    const root = this.chunks.root
    rotation.setFromRotationMatrix(frame.setFromMatrix3(u.earthBasis.value))
    root.quaternion.copy(rotation).invert().multiply(this.strike)
    this.material.uniforms.impactBasis.value.setFromMatrix4(frame.makeRotationFromQuaternion(root.quaternion))
    this.chunks.update(t)
    if (t>=5.6) this.damage.clear()
    this.debris.visible = this.trails.visible = t>.1 && t<ROCK_END && !rig.reduced
    if (this.debris.visible && !this.ejectaReady) {
      const {launch,impulse} = this.debris.geometry.attributes
      this.chunks.ejecta(launch,impulse)
      this.ejectaReady = true
    }
    const flash = Math.exp(-Math.abs(t-1.82)*3.1)
    space.rim.color.setHex(0xff661c)
    space.rim.intensity += (rig.reduced ? 1 : 4.5)*flash
  }
}
