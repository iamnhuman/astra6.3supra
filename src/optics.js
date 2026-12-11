import {
  HalfFloatType, MathUtils, ShaderMaterial, UnsignedByteType, Vector2, WebGLRenderTarget,
} from 'three'
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js'
import vertexShader from './shaders/screen.vert?raw'
import down from './shaders/down.frag?raw'
import finish from './shaders/finish.frag?raw'
import { ENTRY_DURATION } from './flight.js'

function material(fragmentShader,values) {
  const uniforms = {}
  for (const [key,value] of Object.entries(values)) uniforms[key] = {value}
  return new ShaderMaterial({vertexShader,fragmentShader,uniforms,depthWrite:false,depthTest:false})
}

export class Optics {
  constructor(renderer, mobile) {
    this.renderer = renderer
    this.hdr = renderer.extensions.has('EXT_color_buffer_float')
    const type = this.hdr ? HalfFloatType : UnsignedByteType
    const gl = renderer.getContext()
    const samples = gl.getInternalformatParameter(gl.RENDERBUFFER,this.hdr ? gl.RGBA16F : gl.RGBA8,gl.SAMPLES)
    const aa = (mobile ? 0 : Array.from(samples || []).find(n => n <= 4)) || 0
    this.scene = new WebGLRenderTarget(1,1,{type,samples:aa})
    this.bloom = Array.from({length:4},()=>new WebGLRenderTarget(1,1,{type,depthBuffer:false}))
    this.down = material(down,{src:null,pixel:new Vector2(),threshold:true})
    this.finish = material(finish,{
      picture:this.scene.texture,hdr:this.hdr,boost:0,blackout:0,heat:0,
      halo1:this.bloom[0].texture,halo2:this.bloom[1].texture,
      halo3:this.bloom[2].texture,halo4:this.bloom[3].texture,
    })
    this.quad = new FullScreenQuad(this.finish)
  }

  entry(flight,dt) {
    const {heat,blackout} = this.finish.uniforms
    heat.value = flight.heat*(1-flight.breakup)
    blackout.value = flight.entering ?
      MathUtils.smoothstep(flight.burnTime,ENTRY_DURATION-.97,ENTRY_DURATION-.06) :
      Math.max(0,blackout.value-1.8*dt)
  }

  resize(w,h,ratio) {
    this.renderer.setPixelRatio(ratio)
    this.renderer.setSize(w,h,false)
    this.scene.setSize(Math.floor(w*ratio),Math.floor(h*ratio))
    let d = 2
    for (const target of this.bloom) {
      target.setSize(Math.max(1,Math.floor(w*ratio/d)),Math.max(1,Math.floor(h*ratio/d)))
      d *= 2
    }
  }

  draw(scene,camera,boost,background = null) {
    const renderer = this.renderer
    renderer.setRenderTarget(this.scene)
    if (background) {
      // The fragments use Earth radii, the car and its beams use metres.
      // Keep the HDR colour buffer and start a new depth range for the car.
      renderer.render(background,camera)
      renderer.clearDepth()
      renderer.autoClear = false
      try {
        renderer.render(scene,camera)
      } finally {
        renderer.autoClear = true
      }
    } else renderer.render(scene,camera)
    if (this.hdr) {
      let previous = this.scene
      this.quad.material = this.down
      for (const target of this.bloom) {
        this.down.uniforms.pixel.value.set(1/previous.width,1/previous.height)
        this.down.uniforms.src.value = previous.texture
        this.down.uniforms.threshold.value = previous === this.scene
        renderer.setRenderTarget(target)
        this.quad.render(renderer)
        previous = target
      }
    }
    this.finish.uniforms.boost.value = boost
    this.quad.material = this.finish
    renderer.setRenderTarget(null)
    this.quad.render(renderer)
  }
}
