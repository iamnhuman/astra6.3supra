import { PERIOD, TRAVEL } from './beam-timing.js'

// The upper voices stay put across chord changes where possible. Durations
// vary so the harmony can breathe independently of the flight controls.
const score = [
  [13, 38, 57, 61, 64, 66], // Dmaj9
  [11, 42, 57, 61, 64, 71], // F#m11
  [15, 40, 56, 59, 66, 71], // Eadd9
  [12, 45, 56, 59, 64, 73], // Amaj9
  [16, 35, 57, 62, 64, 66], // Bm11
  [13, 45, 57, 61, 64, 66], // F#m7/A
  [10, 40, 56, 61, 66, 71], // E6/9
  [15, 40, 57, 59, 64, 69], // Asus2/E
]

function gain(output, level) {
  const node = output.context.createGain()
  node.gain.value = level
  node.connect(output)
  return node
}

function filter(output, type, frequency, q) {
  const node = output.context.createBiquadFilter()
  node.type = type
  node.frequency.value = frequency
  node.Q.value = q
  node.connect(output)
  return node
}

function wave(ctx, partials) {
  return ctx.createPeriodicWave(new Float32Array(partials.length), Float32Array.from(partials))
}

// A diffuse stereo tail, with a different reflection pattern in each ear.
function ambience(output) {
  const ctx = output.context
  const bus = gain(output, 1)
  const reverb = ctx.createConvolver()
  const impulse = ctx.createBuffer(2, Math.floor(ctx.sampleRate * 3.5), ctx.sampleRate)
  for (let ch = 0; ch < 2; ch++) {
    const samples = impulse.getChannelData(ch)
    for (let i = Math.floor(ctx.sampleRate * 0.045); i < samples.length; i++) {
      samples[i] = (2 * Math.random() - 1) * (1 - i / samples.length) ** 3
    }
  }
  reverb.buffer = impulse
  bus.connect(filter(reverb, 'highpass', 160, 0.65))
  reverb.connect(gain(output, 0.6))
  return bus
}

const RATE = 24000
const EMBERS = 4.65
const TAU = Math.PI*2

// Four pulses match the luminous waves leaving the car. The two sustained
// tones make whole cycles in the loop, and each chirp decays before the seam.
function beamLoop(ctx) {
  const period = Math.round(PERIOD*RATE)
  const buffer = ctx.createBuffer(2,period*4,RATE)
  const left = buffer.getChannelData(0), right = buffer.getChannelData(1)
  for (let i=0; i<left.length; i++) {
    const t = (i%period)/RATE, phase = TAU*i/left.length
    const flash = (1-Math.exp(-990*t))*Math.exp(-31*t)
    const bend = 24*(1-Math.exp(-42*t))
    const a = TAU*(171*t+bend), b = a*1.017
    const hum = .026+.008*Math.cos(phase*4)
    const f = 127*phase+.68*Math.sin(phase*8)
    const g = 131*phase+.71*Math.sin(phase*8)
    const pan = .22*Math.sin(phase)
    left[i] = hum*(Math.sin(f)+.33*Math.sin(2*f)+.27*Math.sin(g))
      + flash*(1+pan)*(.052*Math.sin(a)+.018*Math.sin(2*b))
    right[i] = hum*(Math.sin(g)+.33*Math.sin(2*g)+.27*Math.sin(f))
      + flash*(1-pan)*(.052*Math.sin(b)+.018*Math.sin(2*a))
  }
  return buffer
}

// Sparse, independently panned bursts. A short crack, a bending metallic
// overtone and a softer noise tail are baked once instead of spawning nodes.
function emberFall(ctx) {
  const buffer = ctx.createBuffer(2,Math.round((6.95-EMBERS)*RATE),RATE)
  const left = buffer.getChannelData(0), right = buffer.getChannelData(1)
  for (let offset=0; offset<left.length;) {
    const remaining = 1-offset/left.length
    const pan = Math.random()
    const l = Math.sqrt(1-pan), r = Math.sqrt(pan)
    const size = .3+Math.random()*.7, hz = 2850-1920*size
    const level = .067*size*Math.min(1,remaining*3)
    const count = Math.min(left.length-offset, Math.ceil(RATE*.18*size))
    let previous = 0
    for (let j=0; j<count; j++) {
      const t = j/RATE, noise = 2*Math.random()-1
      const life = (count-1-j)/count
      const ring = Math.sin(TAU*hz*t*(1-.98*t))
      const sample = level*Math.min(1,j/12)*life**4*
        ((noise-previous)*life**5 + .51*ring)
      previous = noise
      left[offset+j] += l*sample
      right[offset+j] += r*sample
    }
    offset += Math.round(RATE*(.011+.069*Math.random()))
  }
  return buffer
}

// The cabin carries the impact. Keep the initial chassis vibration centred,
// then spread the short, inharmonic rattles of loose panels between the ears.
function satelliteStrike(ctx) {
  const buffer = ctx.createBuffer(2, Math.round(.72*RATE), RATE)
  const left = buffer.getChannelData(0), right = buffer.getChannelData(1)
  let phase = 0, noise = 0
  for (let i=0; i<left.length; i++) {
    const t = i/RATE
    const fade = Math.min(1,i/18,(left.length-1-i)/800)
    phase += TAU*(51+114*Math.exp(-36*t))/RATE
    noise += .61*(Math.random()*2-1-noise)
    const body = .24*Math.sin(phase)*Math.exp(-13*t)
    const crack = (.22*noise+.09*Math.sin(TAU*829*t))*Math.exp(-64*t)
    const ring = .054*Math.exp(-15*t)
    left[i] = fade*(body+crack+ring*Math.sin(TAU*343*t))
    right[i] = fade*(body+crack+ring*Math.sin(TAU*349*t))
  }
  for (const [delay,hz,pan] of [[.037,708,.3],[.097,1497,-.71],[.191,966,.62],[.32,1900,-.44],[.48,1286,.74]]) {
    const start = Math.round(delay*RATE)
    const count = Math.round(.19*RATE)
    for (let j=0; j<count; j++) {
      const t = j/RATE, a = TAU*hz*t
      const metal = Math.sin(a)+.52*Math.sin(2.63*a)+(Math.random()-.5)*Math.exp(-138*t)
      const level = .039*Math.exp(-3.8*delay)*Math.min(1,j/24)*(1-j/count)**5
      left[start+j] += (1-pan)*level*metal
      right[start+j] += (1+pan)*level*metal
    }
  }
  return buffer
}

export class FlightAudio {
  constructor() {
    this.enabled = true
    this.paused = false
    this.output = false
    this.spool = 0
  }

  get audible() {
    return this.enabled && !this.paused && !!this.ctx &&
      (!this.ctx.state || this.ctx.state === 'running')
  }

  // Called at launch and synchronously in input handlers. A browser can
  // leave resume() pending until a gesture, so never wait on a prior try
  // or let its completion change the user's sound preference.
  start() {
    if (!this.enabled || this.paused || (this.output && this.audible)) return this.enabled
    try {
      if (!this.ctx) {
        const Context = globalThis.AudioContext || globalThis.webkitAudioContext
        this.ctx = new Context()
        this.build()
      }
      if (!this.output) this.fade(true)
      this.ctx.resume().catch(() => {})
    } catch (error) {
      if (error.name === 'NotAllowedError') return this.enabled
      this.ctx?.close?.().catch(() => {})
      this.ctx = null
      this.output = false
      this.enabled = false
    }
    return this.enabled
  }

  setEnabled(enabled) {
    this.enabled = enabled
    if (enabled) return this.start()
    this.stopEffects()
    if (this.ctx) this.fade(false)
    return false
  }

  setPaused(paused) {
    if (this.paused === paused) return
    this.paused = paused
    if (!paused) return this.start()
    this.stopEffects()
    if (this.ctx) this.fade(false)
  }

  fade(audible) {
    clearTimeout(this.suspendTimer)
    this.output = audible
    const ctx = this.ctx, volume = this.master.gain
    if (!audible && ctx.state && ctx.state !== 'running') {
      // The audio clock is frozen. Cancel the queued fade-in before a
      // pending unlock can make even the beginning of it audible.
      volume.cancelScheduledValues(0)
      volume.value = 0
    } else {
      volume.setTargetAtTime(audible ? 0.78 : 0, ctx.currentTime, audible ? 0.16 : 0.045)
    }
    if (!audible) {
      this.suspendTimer = setTimeout(() => {
        if (this.ctx === ctx && !this.output) ctx.suspend().catch(() => {})
      }, 400)
    }
  }

  build() {
    const ctx = this.ctx
    this.master = gain(ctx.destination, 0)
    this.battleBuffer = this.battleSeed = null
    this.beamBuffer = beamLoop(ctx)
    this.emberBuffer = emberFall(ctx)
    this.impactBuffer = satelliteStrike(ctx)
    this.pad = ambience(this.master)
    this.timbre = wave(ctx, [0, 1, 0.32, 0.18, 0.072, 0.048, 0.025, 0.01])
    this.bar = this.nextChange = 0
    this.lastUpdate = -1

    const noise = ctx.createBufferSource()
    noise.buffer = ctx.createBuffer(1, ctx.sampleRate * 4, ctx.sampleRate)
    const samples = noise.buffer.getChannelData(0)
    for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1
    noise.loop = true

    this.cabin = filter(this.master, 'lowpass', 3100, 0.65)
    this.drive = gain(this.cabin, 1)
    this.motor = gain(this.drive, 0)
    this.exhaust = filter(this.motor, 'lowpass', 360, 0.7)
    // One cycle per two crankshaft revolutions. The strongest partial is
    // the inline six's firing rate, with some half orders for roughness.
    this.crank = ctx.createOscillator()
    this.crank.setPeriodicWave(wave(ctx, [
      0, 0.025, 0.09, 0.48, 0.09, 0.055, 1, 0.045, 0.08, 0.21, 0.06, 0.06,
      0.58, 0.02, 0.04, 0.09, 0, 0.05, 0.26, 0, 0, 0, 0, 0, 0.16,
    ]))
    this.crank.frequency.value = 11
    this.crank.connect(this.exhaust)
    const jitter = ctx.createGain()
    jitter.gain.value = 420
    jitter.connect(this.crank.detune)
    noise.connect(filter(jitter, 'lowpass', 17, 0.6))

    this.rumble = gain(this.drive, 0)
    this.turbo = gain(this.drive, 0)
    this.vent = gain(this.drive, 0)
    this.turbine = filter(this.turbo, 'bandpass', 650, 14)
    this.valve = filter(this.vent, 'bandpass', 1050, 0.8)
    noise.connect(filter(this.rumble, 'bandpass', 195, 0.72))
    noise.connect(this.turbine)
    noise.connect(this.valve)

    this.buffet = gain(this.cabin, 0)
    this.hiss = gain(this.cabin, 0)
    this.entryImpact = gain(this.cabin, 0)
    this.rush = filter(this.hiss, 'bandpass', 620, 1.1)
    noise.connect(filter(this.buffet, 'bandpass', 96, 0.82))
    noise.connect(this.rush)
    this.contact = gain(this.cabin,0)
    this.grind = filter(this.contact,'bandpass',240,1.12)
    noise.connect(this.grind)
    this.thump = ctx.createOscillator()
    this.thump.frequency.value = 122
    this.thump.connect(this.entryImpact)
    this.thump.start()
    noise.start()
    this.crank.start()
  }

  stopCue(key, release=.005) {
    if (!this[key]) return
    const {source,envelope} = this[key]
    const now = this.ctx.currentTime
    envelope.gain.setTargetAtTime(0,now,release)
    source.stop(now+6*release)
    this[key] = null
  }

  stopEffects() {
    for (const key of ['cue','beamCue','emberCue','impactCue']) this.stopCue(key)
    if (this.ctx && this.contact) this.contact.gain.setTargetAtTime(0,this.ctx.currentTime,.01)
  }

  // Seek once when a sound starts or resumes. Long frames can cause the
  // audio and simulation clocks to drift apart, including on a held beam.
  playCue(key, buffer, elapsed, loop=false, level=1, rate=1) {
    const ctx=this.ctx, now=ctx.currentTime
    const cue=this[key]
    if (cue && cue.source.buffer===buffer && Math.abs(now-cue.start-elapsed)<.11) return
    this.stopCue(key)
    if (!buffer || elapsed<0 || (!loop && elapsed>=buffer.duration)) return
    const source=ctx.createBufferSource()
    const envelope=gain(this.master,0)
    source.buffer=buffer
    source.loop=loop
    if (rate!==1) source.playbackRate.value=rate
    source.connect(envelope)
    source.onended=()=>{
      source.disconnect()
      envelope.disconnect()
      if (this[key]?.source===source) this[key]=null
    }
    envelope.gain.setTargetAtTime(level,now,.003)
    source.start(now,elapsed%buffer.duration)
    this[key]={source,envelope,start:now-elapsed}
  }

  impact(speed) {
    if (!this.audible || !Number.isFinite(speed)) return
    const force = Math.sqrt(Math.min(1,Math.max(0,speed/30)))
    this.playCue('impactCue',this.impactBuffer,0,false,.28+.72*force,.89+.21*force)
  }

  // Render the long rupture only once a strike starts weakening the crust.
  // A miss or a quick tap still plays immediately without a worker round trip.
  prepareRupture(seed) {
    if (seed===this.battleSeed) return
    this.battleSeed=seed
    this.battleBuffer=null
    if (!this.battleWorker) {
      try {
        this.battleWorker = new Worker(new URL('./battle-audio.js',import.meta.url),{type:'module'})
      } catch (error) {
        console.warn('Звук разрушения Земли недоступен',error)
        return
      }
      this.battleWorker.onerror = ()=>{
        this.battleWorker.terminate()
        this.battleWorker = null
      }
      this.battleWorker.onmessage = ({data})=>{
        if (data.seed !== this.battleSeed || !this.ctx) return
        const buffer = this.ctx.createBuffer(2,data.left.length,data.rate)
        buffer.copyToChannel(data.left,0)
        buffer.copyToChannel(data.right,1)
        this.battleBuffer = buffer
      }
    }
    this.battleWorker.postMessage(seed)
  }

  battle(time,seed,focus=0,age=0) {
    if (!this.audible) return
    const now=this.ctx.currentTime
    if (age>0) {
      // Keep the first attack audible at low frame rates.
      this.playCue('beamCue',this.beamBuffer,age<.075 ? 0 : age,true)
      const arrival = age-TRAVEL
      const contact = arrival>=0 && focus>0
      const surge = Math.exp(-31*(Math.max(0,arrival)%PERIOD))
      this.grind.frequency.setTargetAtTime(232+870*focus+210*surge,now,.02)
      this.contact.gain.setTargetAtTime(contact ? .085+.24*focus+.21*surge : 0,now,.012)
    } else if (this.beamCue) {
      this.stopCue('beamCue',.024)
      this.contact.gain.setTargetAtTime(0,now,.024)
    }
    if (time<0) {
      this.stopCue('cue')
      if (age>0 && focus>.2) this.prepareRupture(seed)
      return
    }
    this.prepareRupture(seed)
    this.playCue('cue',this.battleBuffer,time)
  }

  // Keep all envelopes on the simulation clock so pausing, resetting or
  // joining mid-descent never leaves a delayed impact queued in Web Audio.
  entry({ burnTime = 0, heat = 0, breakup = 0 }, now) {
    if (!this.audible || (!burnTime && !this.entering)) return
    if (!burnTime) {
      this.entering = false
      this.spool = 0
      this.stopCue('emberCue')
      for (const bus of [this.drive, this.pad]) bus.gain.setTargetAtTime(1, now, 0.16)
      for (const bus of [this.buffet, this.hiss, this.entryImpact]) bus.gain.setTargetAtTime(0, now, 0.02)
      return
    }
    this.entering = true
    if (burnTime>=EMBERS) this.playCue('emberCue',this.emberBuffer,burnTime-EMBERS)
    const flow = heat * (1 - breakup)
    const wake = breakup*Math.min(1,Math.max(0,(6.92-burnTime)/1.22))
    const pulse = 0.84 + 0.11 * Math.sin(17 * burnTime) + 0.05 * Math.sin(39 * burnTime)
    const shock = burnTime < 4.5 ? 0 : Math.exp(-3.8 * (burnTime - 4.5))
    this.drive.gain.setTargetAtTime((1 - 0.85 * heat) * (1 - breakup), now, 0.08)
    this.pad.gain.setTargetAtTime((1 - 0.55 * heat) * (1 - breakup), now, 0.15)
    this.buffet.gain.setTargetAtTime(1.2 * flow * pulse + 0.38 * shock + .21*wake, now, 0.02)
    this.rush.frequency.setTargetAtTime(620 + 1660 * flow * pulse + 970*wake, now, 0.045)
    this.hiss.gain.setTargetAtTime(0.31 * flow ** 2 * pulse + 0.26 * shock + .11*wake*pulse, now, 0.012)
    this.thump.frequency.setTargetAtTime(burnTime < 4.5 ? 122 : 37 + 85 * shock ** 2, now, 0.015)
    this.entryImpact.gain.setTargetAtTime(0.15 * shock, now, 0.01)
  }

  chord(time) {
    const [duration, ...notes] = score[this.bar]
    const prev = score[(this.bar + score.length - 1) % score.length]
    notes.forEach((note, i) => {
      if (this.nextChange && prev[i + 1] === note) return
      let end = time + duration
      for (let j = 1; j < score.length; j++) {
        const next = score[(this.bar + j) % score.length]
        if (next[i + 1] !== note) break
        end += next[0]
      }
      const pan = this.ctx.createStereoPanner()
      pan.pan.value = [0, -0.42, 0.47, -0.65, 0.55][i]
      pan.connect(this.pad)
      const envelope = gain(pan, 0)
      const volume = [0.055, 0.039, 0.032, 0.026, 0.019][i]
      envelope.gain.setTargetAtTime(volume, time, this.nextChange ? 1.8 : 0.8)
      envelope.gain.setTargetAtTime(0, end, 1.65)
      const osc = this.ctx.createOscillator()
      osc.setPeriodicWave(this.timbre)
      osc.frequency.value = 440 * 2 ** ((note - 69) / 12)
      osc.detune.setValueAtTime(-4 * pan.pan.value, time)
      osc.detune.linearRampToValueAtTime(4 * pan.pan.value, end)
      osc.connect(envelope)
      osc.start(time)
      osc.stop(end + 10)
    })
    this.bar = (this.bar + 1) % score.length
    this.nextChange = time + duration
  }

  update(flight, cockpit) {
    if (!this.audible) return
    const now = this.ctx.currentTime
    const dt = now - this.lastUpdate
    if (dt < 0.02) return
    this.lastUpdate = now
    if (this.nextChange < now + 1) this.chord(Math.max(now + 0.01, this.nextChange))
    this.entry(flight, now)

    const { thrust, boost, speed, slip } = flight
    const gas = Math.max(0, thrust)
    const braking = Math.max(0, -thrust)
    const cruise = Math.min(1, speed / 16)
    const load = 0.67 * gas + 0.33 * boost
    this.spool += (load - this.spool) * (1 - Math.exp(-dt * (load > this.spool ? 4 : 2.8)))
    const release = Math.max(0, this.spool - load)
    const rpm = 980 + 770 * cruise + gas * (2270 + 1100 * cruise) + 2060 * boost
    this.crank.frequency.setTargetAtTime(rpm / 120, now, gas > 0.2 ? 0.16 : 0.27)
    this.exhaust.frequency.setTargetAtTime(330 + 1350 * load, now, 0.12)
    this.motor.gain.setTargetAtTime(0.039 + 0.105 * load + 0.025 * braking, now, 0.1)
    this.rumble.gain.setTargetAtTime(0.15 + 0.54 * load + 0.17 * braking, now, 0.12)
    this.turbine.frequency.setTargetAtTime(610 + 2120 * this.spool, now, 0.07)
    this.turbo.gain.setTargetAtTime(0.25 * this.spool, now, 0.06)
    this.valve.frequency.setTargetAtTime(680 + 1860 * this.spool, now, 0.06)
    this.vent.gain.setTargetAtTime(0.055 * load + 0.67 * release + 0.005 * Math.abs(slip), now, 0.03)
    this.cabin.frequency.setTargetAtTime(cockpit ? 1150 : 3800, now, 0.18)
  }
}
