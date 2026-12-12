import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import * as modules from 'node:module'
import { Euler, Matrix3, Matrix4, Vector2, Vector3 } from 'three'

const skip = !modules.registerHooks && 'Node 22.15+ required for shader imports'
if (!skip) modules.registerHooks({
  load(url,context,next) {
    if (!url.endsWith('?raw')) return next(url,context)
    const source='export default '+JSON.stringify(readFileSync(new URL(url),'utf8'))
    return {format:'module',source,shortCircuit:true}
  },
})

const basis = (x,y,z)=>new Matrix3().setFromMatrix4(new Matrix4().makeRotationFromEuler(new Euler(x,y,z)))
const value = v=>({value:v})

async function setup() {
  const {CloudPass}=await import('../src/cloud-pass.js')
  const u={
    skyBasis:value(basis(-1.28,.7,.19)),earthBasis:value(basis(.83,.55,1.71)),
    extent:value(new Vector2(1.1,.61)),heightKm:value(292.6),clockTime:value(1),
    splitTime:value(-1),cloudFrame:value(null),volumeReady:value(false),
    weatherRegion:value({}),cloudRelief:value({}),clouds:value({}),cloudPhase:value(0),
  }
  const pass=new CloudPass(u,true,false)
  pass.resize(0,1920,1080)
  const renderer={
    target:'scene',calls:0,
    getRenderTarget(){return this.target},
    setRenderTarget(t){this.target=t},
    render(quad){
      if (quad.material===pass.resolve) {
        assert.notEqual(this.target.texture,pass.resolve.uniforms.history.value)
        assert.equal(this.target,pass.write)
      } else assert.equal(this.target,pass.samples)
      this.calls++
    },
  }
  const draw=()=>pass.draw(renderer)
  return {pass,u,renderer,draw,history:pass.resolve.uniforms}
}

test('cloud work scales independently of the full-resolution scene', {skip}, async ()=>{
  const {cloudBudget}=await import('../src/cloud-pass.js')
  for (const [w,h] of [[390,844],[1920,1080],[3840,2160],[1,1]]) {
    for (const [q,samples] of [32,16,48,64].entries()) {
      const b=cloudBudget(q,false,w,h)
      assert.equal(b.steps,samples)
      for (const [i,size] of [w,h].entries()) {
        assert.ok(b.trace[i]>0 && b.trace[i]<=b.history[i] && b.history[i]<=size)
      }
      assert.ok(b.trace[0]*b.trace[1]<1.61e6)
    }
    assert.equal(cloudBudget(0,true,w,h).steps,16)
  }
})

test('a fixed cloud top reprojects to the same prior pixel during a bank, climb and turn', {skip}, async ()=>{
  const {u,draw,pass,renderer,history}=await setup()
  const ray=new Vector3(.15,-.24,-1).normalize().applyMatrix3(u.skyBasis.value)
  const height=1+u.heightKm.value/6371, shell=1+3.3/6371
  const d=-ray.y*height-Math.sqrt(shell**2-height**2*(1-ray.y**2))
  const geo=ray.multiplyScalar(d).add(new Vector3(0,height,0)).applyMatrix3(u.earthBasis.value)
  draw()
  assert.equal(history.reuse.value,false)
  const prior=u.cloudFrame.value
  u.skyBasis.value=basis(-1.12,.96,.27)
  u.earthBasis.value=basis(.835,.551,1.712)
  u.extent.value.set(1.18,.66)
  u.clockTime.value+=.02
  u.heightKm.value+=.47
  draw()
  assert.equal(history.reuse.value,true)
  assert.equal(history.history.value,prior)
  assert.notEqual(u.cloudFrame.value,prior)
  const prev=geo.applyMatrix3(u.earthBasis.value.clone().transpose())
    .applyMatrix3(history.oldView.value).sub(history.oldEye.value)
  assert.ok(Math.abs(-prev.x/prev.z-.15)<1e-10)
  assert.ok(Math.abs(-prev.y/prev.z+.24)<1e-10)
  assert.deepEqual(history.oldExtent.value.toArray(),[1.1,.61])
  assert.ok(history.jitter.value.length()>0)
  assert.equal(renderer.target,'scene')
  assert.equal(renderer.calls,4)
  assert.equal(pass.read.texture,u.cloudFrame.value)
})

test('no old clouds leak across map changes, zoom cuts, resets, breakup or quality switches', {skip}, async ()=>{
  const {u,draw,pass,history,renderer}=await setup()
  draw()
  for (const change of [
    ()=>{u.weatherRegion.value={}},()=>{u.cloudRelief.value={}},()=>{u.clouds.value={}},
    ()=>{u.cloudPhase.value=.7},()=>{u.heightKm.value+=90},()=>{u.clockTime.value=0},
    ()=>pass.resize(3,1440,900),
  ]) {
    draw()
    assert.ok(history.reuse.value)
    change()
    draw()
    assert.equal(history.reuse.value,false)
    assert.equal(history.jitter.value.length(),0)
  }
  assert.equal(pass.trace.uniforms.sampleCount.value,64)
  for (const [uniform,x] of [[u.heightKm,8000],[u.splitTime,0]]) {
    const previous=uniform.value, before=renderer.calls
    uniform.value=x
    draw()
    assert.equal(renderer.calls,before)
    assert.equal(u.cloudFrame.value,null)
    assert.equal(u.volumeReady.value,false)
    uniform.value=previous
    draw()
    assert.equal(history.reuse.value,false)
    assert.equal(u.volumeReady.value,true)
  }
})
