import {
  HalfFloatType, Matrix3, ShaderMaterial, UnsignedByteType, Vector2, Vector3, WebGLRenderTarget,
} from 'three'
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js'
import vertexShader from './shaders/screen.vert?raw'
import trace from './shaders/cloud-trace.frag?raw'
import resolve from './shaders/cloud-resolve.frag?raw'

// The expensive air samples and their reconstruction have separate budgets.
// A pixel in the history spans several frames of interleaved, offset rays.
export function cloudBudget(quality,small,width,height) {
  const preset = quality===0 && small ? 1 : quality
  const steps = [32,16,48,64][preset]
  const resolveScale = Math.min(1,Math.sqrt([2.3e6,.82e6,3.6e6,5.8e6][preset]/(width*height)))
  const scale = Math.min([.5,.5,.6,.75][preset],Math.sqrt([440000,180000,820000,1600000][preset]/(width*height)))
  const size = s=>[Math.max(1,Math.ceil(width*s)),Math.max(1,Math.ceil(height*s))]
  return {steps,trace:size(scale),history:size(resolveScale)}
}

const V = value=>({value})
const pass = (fragmentShader,uniforms)=>new ShaderMaterial({
  vertexShader,fragmentShader,uniforms,depthTest:false,depthWrite:false,
})

// Local coordinates at frame N -> geocentric coordinates -> previous view.
// A rotation of the Supra and a change of orbit altitude are independent.
class CloudCamera {
  constructor() {
    this.pose = new Matrix3()
    this.eye = new Vector3()
    this.extent = new Vector2()
    this.height = 0
    this.valid = false
  }

  begin(u, previous) {
    previous.oldView.value.multiplyMatrices(this.pose,u.earthBasis.value)
    previous.oldEye.value.copy(this.eye)
    previous.oldExtent.value.copy(this.extent)
    previous.reuse.value = this.valid && Math.abs(this.height-u.heightKm.value)<45 &&
      u.clockTime.value>=this.time && u.clockTime.value-this.time<=.15 &&
      u.weatherRegion.value===this.map && u.cloudRelief.value===this.relief &&
      u.clouds.value===this.atlas && u.cloudPhase.value===this.route
  }

  save(u) {
    const sky = u.skyBasis.value
    this.pose.multiplyMatrices(u.earthBasis.value,sky).transpose()
    const m = sky.elements
    this.eye.set(m[1],m[4],m[7]).multiplyScalar(1+u.heightKm.value/6371)
    this.extent.copy(u.extent.value)
    this.height = u.heightKm.value
    this.time = u.clockTime.value
    this.map = u.weatherRegion.value
    this.relief = u.cloudRelief.value
    this.atlas = u.clouds.value
    this.route = u.cloudPhase.value
    this.valid = true
  }
}

export class CloudPass {
  constructor(u,hdr,small) {
    this.u=u
    this.small=small
    this.camera=new CloudCamera()
    this.frame=0
    // All four channels are normalized. Compact devices can use RGBA8
    // for the intermediate light buffers even with HDR enabled on the car.
    const type=hdr && !small ? HalfFloatType : UnsignedByteType
    const target=()=>new WebGLRenderTarget(1,1,{type,depthBuffer:false})
    this.samples=target()
    this.read=target()
    this.write=target()
    const jitter=V(new Vector2())
    const {extent,heightKm,earthBasis,skyBasis,weatherFrame,weatherRegion,weatherMix,clouds,
      cloudPhase,vapor,surfaceSun,cloudRelief,reliefMix,clockTime}=u
    const camera={extent,heightKm,skyBasis,jitter}
    this.trace=pass(trace,{
      ...camera,earthBasis,weatherFrame,weatherRegion,weatherMix,clouds,cloudPhase,vapor,
      surfaceSun,cloudRelief,reliefMix,clockTime,sampleCount:V(32),phase:V(0),pixelScale:V(1),
    })
    this.resolve=pass(resolve,{
      ...camera,current:V(this.samples.texture),history:V(null),oldView:V(new Matrix3()),
      oldEye:V(new Vector3()),oldExtent:V(new Vector2()),reuse:V(false),
    })
    this.quad=new FullScreenQuad(this.trace)
  }

  resize(quality,width,height) {
    const budget=cloudBudget(quality,this.small,width,height)
    this.trace.uniforms.sampleCount.value=budget.steps
    this.trace.uniforms.pixelScale.value=budget.trace[1]/height
    this.samples.setSize(...budget.trace)
    this.read.setSize(...budget.history)
    this.write.setSize(...budget.history)
    this.invalidate()
  }

  invalidate() {
    this.camera.valid=false
    this.u.cloudFrame.value=null
    this.u.volumeReady.value=false
    this.frame=0
  }

  draw(renderer) {
    const u=this.u
    if (u.heightKm.value>=2800 || u.splitTime.value>=0) {
      this.invalidate()
      return
    }
    const uniforms=this.resolve.uniforms
    this.camera.begin(u,uniforms)
    // Low-discrepancy point set; the first sample after a cut is centred.
    const i=uniforms.reuse.value ? this.frame%32 : 0
    uniforms.jitter.value.set(((.5+.754877666*i)%1-.5)/this.samples.width,
      ((.5+.569840296*i)%1-.5)/this.samples.height)
    this.trace.uniforms.phase.value=(i*.618033989)%1
    uniforms.history.value=this.read.texture
    const target=renderer.getRenderTarget()
    this.quad.material=this.trace
    renderer.setRenderTarget(this.samples)
    this.quad.render(renderer)
    this.quad.material=this.resolve
    renderer.setRenderTarget(this.write)
    this.quad.render(renderer)
    renderer.setRenderTarget(target)
    const next=this.read
    this.read=this.write
    this.write=next
    this.camera.save(u)
    this.frame=i+1
    u.cloudFrame.value=this.read.texture
    u.volumeReady.value=true
  }
}
