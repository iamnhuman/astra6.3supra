import {
  DoubleSide, Euler, IcosahedronGeometry, InstancedBufferGeometry, MathUtils, Matrix4,
  Mesh, Quaternion, Scene, ShaderMaterial, Vector2, Vector3,
} from 'three'
import { Beam } from './beam.js'
import { Fracture } from './fracture.js'
import crustVertex from './shaders/fracture.vert?raw'
import crustFragment from './shaders/orbit.frag?raw'
import chipVertex from './shaders/ejecta.vert?raw'
import chipFragment from './shaders/ejecta.frag?raw'

const { smoothstep, lerp } = MathUtils
const IMPACT = 1.2, CUT = 8.42, END = 9.6
const euler = new Euler(0,0,0,'YXZ')
const cameraRotation = new Quaternion(), skyRotation = new Quaternion()
const basis = new Matrix4(), forward = new Vector3()

export class Battle {
  constructor(scene, space, small) {
    this.armed = false
    this.time = -1
    this.seed = 0
    this.small = small
    this.space = space
    this.beam = new Beam(scene,small)
    this.target = new Vector2()
    this.backdrop = new Scene()
    this.chunks = null
    const uniforms = space.uniforms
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
  get returning() { return this.time >= CUT }
  get background() { return this.time >= IMPACT && this.time < CUT ? this.backdrop : null }

  fire() {
    if (!this.armed || this.active) return false
    const seed = crypto.getRandomValues(new Uint32Array(1))[0]
    this.seed = seed===this.seed ? (seed+1)>>>0 : seed
    this.chunks = new Fracture(this.seed,this.material,this.small)
    for (const piece of this.chunks.root.children) piece.frustumCulled = false
    this.backdrop.add(this.chunks.root)
    this.time = 0
    return true
  }

  reset() {
    if (this.chunks) {
      this.backdrop.remove(this.chunks.root)
      this.chunks.dispose()
      this.chunks = null
    }
    this.time = -1
    this.space.dome.visible = true
    this.space.uniforms.splitTime.value = -1
    this.beam.update(-1)
  }

  advance(dt) {
    if (!this.active) return
    this.time += dt
    if (this.time >= END) this.reset()
  }

  // Move two cameras together: a metre-scale chase camera and a planet-scale
  // view whose centre maps to the beam's point of convergence on the screen.
  update(vehicle,rig,aspect,optics) {
    const t = this.time
    if (t < 0) return
    const space = this.space, u = space.uniforms
    const fade = smoothstep(t,7.77,CUT)*(1-smoothstep(t,CUT,9.5))
    optics.finish.uniforms.blackout.value = fade
    const split = this.background !== null
    space.dome.visible = !split
    u.splitTime.value = split ? t-IMPACT : -1
    if (t >= CUT) return

    const cam = rig.camera
    const motion = rig.reduced ? 0 : 1
    const start = rig.reduced ? 1 : smoothstep(t,0,.84)
    const orbit = smoothstep(t,2.5,7.8)*motion
    const side = this.seed%2 ? 1 : -1
    const az = side*(.18+.57*orbit)
    const impact = Math.exp(-Math.abs(t-3.02)*3.1)
    const roll = (.034*side+.016*impact*Math.sin(t*42))*motion
    cameraRotation.setFromEuler(euler.set(-.31-.12*orbit,az,roll)).premultiply(vehicle.body.quaternion)
    cam.quaternion.slerp(cameraRotation,start)
    const dist = lerp(cam.position.distanceTo(vehicle.body.position),Math.max(11.6,7.7/aspect)+orbit*1.6,start)
    cam.position.set(0,start*.156*dist,dist).applyQuaternion(cam.quaternion).add(vehicle.body.position)
    cam.fov = lerp(cam.fov,32,start)
    cam.updateProjectionMatrix()
    cam.updateMatrixWorld()

    const vf = .58
    const focus = .15
    const radius = (.56-.075*orbit)*Math.min(1,aspect)
    const height = Math.hypot(1,1/(vf*radius))
    const sway = .025*impact*motion*Math.sin(t*37)
    skyRotation.setFromEuler(euler.set(-Math.PI/2-Math.atan(vf*focus)+sway,
      .64+side*.32*orbit,.048*side*orbit))
    skyRotation.slerp(rig.sky,1-start)
    u.skyBasis.value.setFromMatrix4(basis.makeRotationFromQuaternion(skyRotation))
    u.extent.value.lerp(this.target.set(vf*aspect,vf),start)
    u.heightKm.value = lerp(u.heightKm.value,6371*(height-1),start)
    forward.set(0,-1,0).applyQuaternion(skyRotation.invert())
    this.target.set(-forward.x/(forward.z*u.extent.value.x),-forward.y/(forward.z*u.extent.value.y))
    if (t < .84) this.target.set(0,focus)
    this.beam.update(t,vehicle,cam,this.target,this.seed,rig.reduced)
    if (split) {
      u.splitSeed.value = (this.seed%65521)*.01
      this.chunks.update(t-IMPACT)
      this.debris.visible = t>2.85 && !rig.reduced
      space.rim.color.setHex(0xff661c)
      space.rim.intensity += 6.8*impact+1.4*smoothstep(t,2.8,3.8)
    }
  }
}
