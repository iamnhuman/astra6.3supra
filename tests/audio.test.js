import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import test from 'node:test'
import {runInNewContext} from 'node:vm'
import {FlightAudio} from '../src/audio.js'

// Keep the real sample buffers and scheduling, with no sound device.
function device() {
  const param=()=>({
    setTargetAtTime(value){this.value=value},
    cancelScheduledValues(time){this.cancelled=time},
    setValueAtTime(){},linearRampToValueAtTime(){},
  })
  const node=()=>({
    context:ctx, gain:param(), frequency:param(), Q:param(),
    playbackRate:param(),detune:param(),pan:param(),
    connect(){}, disconnect(){}, setPeriodicWave(){},
    start(time,offset){this.offset=offset}, stop(time){this.end=time},
  })
  const ctx={
    currentTime:0, sampleRate:24000, state:'running',
    async resume(){this.state='running'}, async suspend(){this.state='suspended'},
    createStereoPanner:node,
    createGain:node, createConvolver:node, createBiquadFilter:node,
    createOscillator:node, createBufferSource:node, createPeriodicWave(){},
    createBuffer(count,size,rate){
      const channels=Array.from({length:count},()=>new Float32Array(size))
      return {duration:size/rate,getChannelData:i=>channels[i],copyToChannel:(a,i)=>channels[i].set(a)}
    },
  }
  ctx.destination=node()
  return ctx
}

function sound() {
  const audio=new FlightAudio()
  audio.ctx=device()
  audio.build()
  return audio
}

function installDevice(t,ctx) {
  const original=Object.getOwnPropertyDescriptor(globalThis,'AudioContext')
  globalThis.AudioContext=class {constructor(){return ctx}}
  t.after(()=>{
    if (original) Object.defineProperty(globalThis,'AudioContext',original)
    else delete globalThis.AudioContext
  })
}

const cruise={thrust:.8,boost:0,speed:5,slip:0}

test('sound starts on launch when autoplay is allowed and reuses the same graph',t=>{
  const ctx=device(), audio=new FlightAudio()
  installDevice(t,ctx)
  assert.equal(audio.enabled,true)
  assert.equal(audio.start(),true)
  const {master}=audio
  assert.equal(audio.audible,true)
  assert.ok(master.gain.value>0)
  audio.update(cruise,false)
  assert.ok(audio.motor.gain.value>0 && audio.nextChange>0)
  audio.start()
  assert.equal(audio.master,master)
  assert.equal(audio.setEnabled(false),false)
  assert.equal(master.gain.value,0)
  assert.equal(audio.setEnabled(true),true)
  assert.equal(audio.master,master)
  assert.ok(master.gain.value>0)
})

test('blocked autoplay retries on a gesture without replaying earlier effects',async t=>{
  const ctx=device(), audio=new FlightAudio()
  installDevice(t,ctx)
  ctx.state='suspended'
  let attempts=0
  ctx.resume=async()=>{
    if (++attempts===1) throw new Error('autoplay blocked')
    ctx.state='running'
  }
  assert.equal(audio.start(),true)
  await Promise.resolve()
  assert.equal(audio.enabled,true)
  assert.equal(audio.audible,false)
  audio.update(cruise,false)
  audio.impact(14)
  audio.battle(-1,12,0,.1)
  audio.entry({burnTime:5,heat:1,breakup:1},0)
  assert.ok(!audio.nextChange && !audio.impactCue && !audio.beamCue && !audio.emberCue)
  audio.start()
  assert.equal(audio.audible,true)
  assert.equal(attempts,2)
  audio.impact(20)
  assert.ok(audio.impactCue)
})

test('muting wins over pending autoplay, later gestures and pause transitions',async t=>{
  const ctx=device(), audio=new FlightAudio()
  installDevice(t,ctx)
  audio.setPaused(true)
  audio.start()
  assert.ok(!audio.ctx)
  ctx.state='suspended'
  let release, attempts=0
  ctx.resume=()=>new Promise(resolve=>{
    attempts++
    release=()=>{ctx.state='running';resolve()}
  })
  audio.setPaused(false)
  assert.equal(attempts,1)
  assert.equal(audio.setEnabled(false),false)
  assert.equal(audio.master.gain.cancelled,0)
  release()
  await Promise.resolve()
  audio.setPaused(true)
  audio.setPaused(false)
  audio.start()
  assert.equal(attempts,1)
  assert.equal(audio.enabled,false)
  assert.equal(audio.master.gain.value,0)
  audio.impact(8)
  assert.ok(!audio.impactCue)
})

function peak(samples,start,end) {
  let max=0
  for (const x of samples.subarray(start*24000,end*24000)) max=Math.max(max,Math.abs(x))
  return max
}

test('the beam loops without a click, follows the contact and stops on pause',()=>{
  const audio=sound()
  audio.battle(-1,14,0,.03)
  const {source}=audio.beamCue
  assert.ok(source.loop && !audio.battleWorker)
  for (const channel of [0,1]) {
    const samples=source.buffer.getChannelData(channel)
    assert.ok(Math.abs(samples[0]-samples.at(-1))<.005)
    for (let i=0;i<4;i++) {
      const t=i*.24
      assert.ok(peak(samples,t,t+.035)>peak(samples,t+.15,t+.21))
    }
  }
  assert.equal(audio.contact.gain.value,0)
  audio.ctx.currentTime=.06
  audio.battle(-1,14,.08,.09)
  assert.ok(audio.contact.gain.value>0)
  assert.equal(audio.beamCue.source,source)
  audio.setPaused(true)
  audio.setPaused(false)
  assert.ok(source.end>audio.ctx.currentTime && !audio.beamCue)
  assert.equal(audio.contact.gain.value,0)
  audio.battle(-1,14,0,1.14)
  assert.ok(Math.abs(audio.beamCue.source.offset-.18)<1e-6)
  audio.battle(-1,14)
  assert.ok(!audio.beamCue && !audio.cue)
})

test('preparing a rupture does not play it and resetting stops both layers',()=>{
  const audio=sound(), requests=[]
  audio.battleWorker={postMessage:seed=>requests.push(seed)}
  audio.battle(-1,19,.26,.9)
  assert.deepEqual(requests,[19])
  audio.battleBuffer=audio.ctx.createBuffer(2,7.2*24000,24000)
  audio.battle(-1,19,.9,2.8)
  assert.ok(audio.beamCue && !audio.cue)
  audio.battle(.23,19,1,3.3)
  assert.equal(audio.cue.source.offset,.23)
  assert.deepEqual(requests,[19])
  audio.battle(-1,19,0,0)
  assert.ok(!audio.beamCue && !audio.cue)
  assert.equal(audio.contact.gain.value,0)
})

test('the last embers remain audible after breakup and clear on reset',()=>{
  const audio=sound()
  audio.entry({burnTime:6.45,heat:1,breakup:1},0)
  const {source}=audio.emberCue
  assert.ok(Math.abs(source.offset-1.8)<1e-6 && !source.loop)
  assert.ok(audio.hiss.gain.value>0)
  const samples=source.buffer.getChannelData(0)
  assert.ok(peak(samples,1.8,2.25)>0 && samples.at(-1)===0)
  audio.entry({},0)
  assert.ok(!audio.emberCue && Number.isFinite(source.end))
  assert.equal(audio.hiss.gain.value,0)
})

test('the stereo rupture peaks at separation, varies by seed and fades completely',()=>{
  const code=readFileSync(new URL('../src/battle-audio.js',import.meta.url),'utf8')
  const self={postMessage(data){this.output=data}}
  runInNewContext(code,{self})
  let previous
  for (const seed of [15,3851]) {
    self.onmessage({data:seed})
    const {left,right,rate}=self.output
    assert.equal(left.length/rate,7.2)
    assert.notEqual(left[1500],previous)
    previous=left[1500]
    for(const samples of [left,right]) {
      assert.ok(samples[0]===0 && samples.at(-1)===0)
      assert.ok(peak(samples,0,7.2)<.8)
      assert.ok(peak(samples,1.7,1.9)>3*peak(samples,1.55,1.7))
      assert.ok(peak(samples,6.5,7.2)<.012)
    }
  }
})
