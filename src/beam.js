import {
  AdditiveBlending, DoubleSide, InstancedBufferGeometry, MathUtils, Mesh,
  PlaneGeometry, PointLight, ShaderMaterial, Vector2, Vector3,
} from 'three'
import vertexShader from './shaders/beam.vert?raw'
import fragmentShader from './shaders/beam.frag?raw'

// Two ribbons, two charging flares, one impact flare and two travelling tips.
// The remaining instances are sparks drawn into the two emitters.
const FIXED = 7
const { smoothstep } = MathUtils

export class Beam {
  constructor(scene,small=false) {
    const sheet = new PlaneGeometry(2,2)
    const geometry = new InstancedBufferGeometry().copy(sheet)
    sheet.dispose()
    this.count = FIXED + (small ? 72 : 164)
    geometry.instanceCount = this.count
    this.uniforms = {
      emitters:{value:[new Vector3(),new Vector3()]}, aim:{value:new Vector2()},
      elapsed:{value:0}, charge:{value:0}, phase:{value:0}, motion:{value:1},
    }
    const material = new ShaderMaterial({
      vertexShader,fragmentShader,uniforms:this.uniforms,
      transparent:true,blending:AdditiveBlending,side:DoubleSide,forceSinglePass:true,
      depthTest:true,depthWrite:false,
    })
    this.mesh = new Mesh(geometry,material)
    this.mesh.frustumCulled = false
    this.mesh.renderOrder = 6
    this.mesh.visible = false
    // Retain the lights at zero intensity between pulses. Changing the number
    // of scene lights would force every body material to recompile on firing.
    this.lights = [new PointLight(0x54dcff,0,2.2),new PointLight(0x54dcff,0,2.2)]
    scene.add(this.mesh,...this.lights)
  }

  update(time,vehicle,camera,target,seed,reduced) {
    const active = time >= 0 && time < 2.65
    this.mesh.visible = active
    if (!active) {
      for (const light of this.lights) light.intensity = 0
      return
    }
    const u = this.uniforms
    const ramp = smoothstep(time,0,.85)
    const tail = 1-smoothstep(time,2.35,2.65)
    const burst = Math.exp(-(((time-.88)/.12)**2))
    const strength = (ramp*.78 + burst*.6)*tail
    u.elapsed.value = time
    u.charge.value = strength
    u.aim.value.copy(target)
    u.phase.value = (seed % 65521) * .001
    u.motion.value = reduced ? 0 : 1
    this.mesh.geometry.instanceCount = reduced ? FIXED : this.count
    const { body } = vehicle
    body.updateWorldMatrix(true,false)
    for (let i=0; i<2; ++i) {
      const light = this.lights[i]
      // Both sources stay in clear view beside the wing mirrors even when
      // the camera tracks the opposite rear quarter.
      light.position.set(i ? 1.08 : -1.08,.245,-.36).applyMatrix4(body.matrixWorld)
      light.intensity = strength*(reduced ? .59 : .94)
      u.emitters.value[i].copy(light.position).applyMatrix4(camera.matrixWorldInverse)
    }
  }
}
