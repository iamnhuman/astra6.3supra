import test from 'node:test'
import assert from 'node:assert/strict'
import { FlightAudio } from '../src/audio.js'

// Keep synthesis and scheduling real while replacing the audio device.
function sound() {
  const parameter=()=>({setTargetAtTime(value){ this.value=value }})
  const node=()=>({
    context:ctx,gain:parameter(),frequency:parameter(),Q:parameter(),playbackRate:parameter(),
    connect(){},disconnect(){},setPeriodicWave(){},start(){},stop(time){this.end=time},
  })
  const ctx={
    currentTime:0,sampleRate:24000,resume:async()=>{},
    createGain:node,createConvolver:node,createBiquadFilter:node,
    createOscillator:node,createBufferSource:node,createPeriodicWave(){},
    createBuffer(count,size,rate) {
      const data=Array.from({length:count},()=>new Float32Array(size))
      return {duration:size/rate,getChannelData:i=>data[i]}
    },
  }
  ctx.destination=node()
  const audio=new FlightAudio()
  audio.ctx=ctx
  audio.build()
  return audio
}

test('a satellite strike has a stereo debris tail, scales with speed and stops on pause',()=>{
  const audio=sound()
  audio.setEnabled(false)
  audio.impact(12)
  assert.ok(!audio.impactCue)
  audio.setEnabled(true)
  audio.impact(2)
  const first=audio.impactCue, soft=first.envelope.gain.value
  const left=first.source.buffer.getChannelData(0),right=first.source.buffer.getChannelData(1)
  for (const samples of [left,right]) {
    assert.ok(samples[0]===0 && samples.at(-1)===0)
    assert.ok(samples.every(x=>Math.abs(x)<.8))
    assert.ok(samples.subarray(0,1500).some(x=>Math.abs(x)>.13))
  }
  assert.ok(left.some((x,i)=>i>11000 && Math.abs(x-right[i])>.003))
  audio.ctx.currentTime=1
  audio.impact(30)
  const second=audio.impactCue
  assert.equal(first.source.buffer,second.source.buffer)
  assert.ok(soft>0 && second.envelope.gain.value>soft)
  assert.ok(second.source.playbackRate.value>first.source.playbackRate.value)
  first.source.onended()
  assert.equal(audio.impactCue,second)
  audio.setPaused(true)
  audio.impact(30)
  assert.ok(!audio.impactCue && second.source.end>1)
  audio.setPaused(false)
  assert.ok(!audio.impactCue)
})
