import {
  AdditiveBlending, DoubleSide, InstancedBufferGeometry, MathUtils, Mesh,
  PlaneGeometry, PointLight, ShaderMaterial, Vector2, Vector3, Vector4,
} from 'three'
import { Emitters } from './emitters.js'
import vertexShader from './shaders/beam.vert?raw'
import fragmentShader from './shaders/beam.frag?raw'

// Two ribbons, two prism glows, one point of contact and two travelling tips.
// Only the small fragments at the point of contact need extra instances.
const FIXED = 7
const DEPTH = 90
const { smoothstep } = MathUtils

export class Beam {
  constructor(scene,small=false) {
    this.mounts = new Emitters(scene)
    this.focus = new Vector3()
    const sheet = new PlaneGeometry(2,2)
    const geometry = new InstancedBufferGeometry().copy(sheet)
    sheet.dispose()
    this.count = FIXED + (small ? 12 : 24)
    geometry.instanceCount = this.count
    this.uniforms = {
      emitters:{value:[new Vector3(),new Vector3()]}, aim:{value:new Vector2()},
      viewport:{value:new Vector4(0,0,1,1)}, focusDepth:{value:DEPTH},
      elapsed:{value:0}, impact:{value:0}, charge:{value:0}, phase:{value:0}, motion:{value:1},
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
    for (const light of this.lights) light.intensity = 0
  }

  update(vehicle,camera,target,age,impact,seed,reduced,power=1) {
    const u = this.uniforms
    const strength = smoothstep(age,0,.046)*MathUtils.clamp(power,0,1)
    // Place the convergence point on the very same screen ray as beam.vert.
    const lens = camera.projectionMatrix.elements
    this.focus.set(DEPTH*target.x/lens[0],DEPTH*target.y/lens[5],-DEPTH).applyMatrix4(camera.matrixWorld)
    this.mounts.group.visible = true
    this.mounts.update(vehicle,this.focus,strength)
    this.mesh.visible = age > 0
    u.elapsed.value = age
    u.impact.value = impact ? 1 : 0
    u.charge.value = strength
    u.aim.value.copy(target)
    u.phase.value = (seed % 65521) * .001
    u.motion.value = reduced ? 0 : 1
    this.mesh.geometry.instanceCount = reduced || !impact ? FIXED : this.count
    for (let i=0; i<2; ++i) {
      const light = this.lights[i]
      light.position.copy(this.mounts.tips[i])
      light.intensity = .04+strength*(reduced ? .26 : .39)
      u.emitters.value[i].copy(light.position).applyMatrix4(camera.matrixWorldInverse)
    }
  }
}
