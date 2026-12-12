import {
  AdditiveBlending, DoubleSide, InstancedBufferGeometry, MathUtils, Matrix3, Mesh,
  PlaneGeometry, PointLight, ShaderMaterial, Vector2, Vector3, Vector4,
} from 'three'
import { Emitters } from './emitters.js'
import { PERIOD, TRAVEL } from './beam-timing.js'
import vertexShader from './shaders/beam.vert?raw'
import fragmentShader from './shaders/beam.frag?raw'

// Two ribbons, two prism glows, one point of contact and two travelling tips.
// Only the small fragments at the point of contact need extra instances.
const FIXED = 7
const DEPTH = 90
const { smoothstep } = MathUtils
const inverseSky = new Matrix3(), normal = new Vector3()

// A circular wave on the globe projects to an ellipse. Project the tangent
// plane with the local perspective Jacobian, then take the principal axes
// of the resulting 2x2 covariance. Preserve a thin arc right at the limb.
function surfaceEllipse(ellipse,point,skyBasis,x,y) {
  if (!point || !skyBasis) return ellipse.set(1,0,1)
  normal.copy(point).applyMatrix3(inverseSky.copy(skyBasis).transpose())
  const nx = normal.x+x*normal.z, ny = normal.y+y*normal.z
  const xx = 1+x*x-nx*nx, yy = 1+y*y-ny*ny, xy = x*y-nx*ny
  const d = Math.hypot(xx-yy,2*xy)
  const angle = .5*Math.atan2(2*xy,xx-yy)
  const c = Math.cos(angle), s = Math.sin(angle)
  const sign = c*ny-s*nx < 0 ? -1 : 1
  return ellipse.set(c*sign,s*sign,Math.sqrt(Math.max(.025,(xx+yy-d)/(xx+yy+d))))
}

export class Beam {
  constructor(scene,small=false) {
    this.mounts = new Emitters(scene)
    this.focus = new Vector3()
    this.projected = new Vector3()
    const sheet = new PlaneGeometry(2,2)
    const geometry = new InstancedBufferGeometry().copy(sheet)
    sheet.dispose()
    this.count = FIXED + (small ? 20 : 42)
    geometry.instanceCount = this.count
    this.uniforms = {
      emitters:{value:[new Vector3(),new Vector3()]}, aim:{value:new Vector2()},
      viewport:{value:new Vector4(0,0,1,1)}, focusDepth:{value:DEPTH},
      localHit:{value:0},
      elapsed:{value:0}, impact:{value:0}, charge:{value:0}, phase:{value:0}, motion:{value:1},
      surface:{value:new Vector3(1,0,1)}, contactTime:{value:0},
      arrival:{value:TRAVEL}, period:{value:PERIOD}, launchGlow:{value:0},
    }
    const material = new ShaderMaterial({
      vertexShader,fragmentShader,uniforms:this.uniforms,
      transparent:true,blending:AdditiveBlending,side:DoubleSide,forceSinglePass:true,
      depthTest:true,depthWrite:false,
    })
    this.mesh = new Mesh(geometry,material)
    // This may be a dynamically scaled HDR target, not the CSS canvas.
    this.mesh.onBeforeRender = renderer=>renderer.getCurrentViewport(this.uniforms.viewport.value)
    this.mesh.frustumCulled = false
    this.mesh.renderOrder = 6
    this.mesh.visible = false
    // Retain the lights at zero intensity between pulses. Changing the number
    // of scene lights would force every body material to recompile on firing.
    this.lights = [new PointLight(0x54dcff,0,2.2),new PointLight(0x54dcff,0,2.2)]
    scene.add(this.mesh,...this.lights)
  }

  hide() {
    this.mesh.visible = this.mounts.group.visible = false
    this.uniforms.impact.value = this.uniforms.contactTime.value = 0
    for (const light of this.lights) light.intensity = 0
  }

  update(vehicle,camera,target,age,impact,seed,reduced,power=1,point,skyBasis,extent,satellite=null,contact=null) {
    const u = this.uniforms
    const strength = smoothstep(age,0,.033)*MathUtils.clamp(power,0,1)
    const beat = age%PERIOD
    const glow = reduced ? 0 : smoothstep(beat,0,.024)*(1-smoothstep(beat,.024,.14))
    // Arm a fresh spray on contact, including when sweeping out of space
    // during a sustained shot. All timing comes from the simulation clock.
    if (seed!==this.seed || age<=0 || age<u.elapsed.value) this.contactStart = TRAVEL
    else if (impact && (!u.impact.value || contact!==this.contact)) this.contactStart = Math.max(TRAVEL,u.elapsed.value)
    this.contact = contact
    this.seed = seed
    u.contactTime.value = impact ? Math.max(0,age-this.contactStart) : 0
    u.launchGlow.value = glow
    // Place the convergence point on the very same screen ray as beam.vert.
    const lens = camera.projectionMatrix.elements
    const x = target.x/lens[0], y = target.y/lens[5]
    u.localHit.value = satellite ? 1 : 0
    let visible = true
    if (satellite) {
      // Both 3D prisms and the screen-space ribbons must end on the
      // actual struck panel. The Earth lens is unrelated to this camera.
      this.focus.copy(satellite)
      const view = this.projected.copy(satellite).applyMatrix4(camera.matrixWorldInverse)
      u.focusDepth.value = Math.max(camera.near,-view.z)
      visible = view.z<=-camera.near && view.z>=-camera.far
      if (visible) {
        view.applyMatrix4(camera.projectionMatrix)
        visible = Math.abs(view.x)<=1.001 && Math.abs(view.y)<=1.001
      }
      u.aim.value.copy(visible ? view : target)
    } else {
      this.focus.set(DEPTH*x,DEPTH*y,-DEPTH).applyMatrix4(camera.matrixWorld)
      u.focusDepth.value = DEPTH
      u.aim.value.copy(target)
    }
    // The planet and the car use different lenses, especially at full zoom.
    surfaceEllipse(u.surface.value,point,skyBasis,extent ? target.x*extent.x : x,extent ? target.y*extent.y : y)
    this.mounts.group.visible = true
    this.mounts.update(vehicle,this.focus,strength*(1+.23*glow))
    this.mesh.visible = age > 0 && visible
    u.elapsed.value = age
    u.impact.value = impact ? 1 : 0
    u.charge.value = strength
    u.phase.value = (seed % 65521) * .001
    u.motion.value = reduced ? 0 : 1
    this.mesh.geometry.instanceCount = reduced || !impact || !u.contactTime.value ? FIXED : this.count
    for (let i=0; i<2; ++i) {
      const light = this.lights[i]
      light.position.copy(this.mounts.tips[i])
      light.intensity = .04+strength*(reduced ? .26 : .39+.17*glow)
      u.emitters.value[i].copy(light.position).applyMatrix4(camera.matrixWorldInverse)
    }
  }
}
