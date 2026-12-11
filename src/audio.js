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

export class FlightAudio {
  constructor() {
    this.enabled = false
    this.paused = false
    this.spool = 0
  }

  async setEnabled(enabled) {
    this.enabled = enabled
    clearTimeout(this.suspendTimer)
    if (!enabled) {
      this.stopBattle()
      if (this.ctx) this.fade(false)
      return false
    }
    try {
      if (!this.ctx) {
        this.ctx = new AudioContext()
        this.build()
      }
      await this.ctx.resume()
      this.fade(this.enabled && !this.paused)
      return this.enabled
    } catch {
      this.ctx?.close().catch(() => {})
      this.ctx = null
      this.enabled = false
      return false
    }
  }

  setPaused(paused) {
    if (this.paused === paused) return
    this.paused = paused
    if (paused) this.stopBattle()
    if (!this.enabled || !this.ctx) return
    if (!paused) this.ctx.resume().catch(() => {})
    this.fade(!paused)
  }

  fade(audible) {
    clearTimeout(this.suspendTimer)
    this.master.gain.setTargetAtTime(audible ? 0.78 : 0, this.ctx.currentTime, audible ? 0.16 : 0.045)
    if (!audible) {
      this.suspendTimer = setTimeout(() => this.ctx?.suspend().catch(() => {}), 400)
    }
  }

  build() {
    const ctx = this.ctx
    this.master = gain(ctx.destination, 0)
    this.battleBuffer = this.battleSeed = null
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
    this.impact = gain(this.cabin, 0)
    this.rush = filter(this.hiss, 'bandpass', 620, 1.1)
    noise.connect(filter(this.buffet, 'bandpass', 96, 0.82))
    noise.connect(this.rush)
    this.thump = ctx.createOscillator()
    this.thump.frequency.value = 122
    this.thump.connect(this.impact)
    this.thump.start()
    noise.start()
    this.crank.start()
  }

  stopBattle() {
    if (!this.cue) return
    const {source, envelope} = this.cue
    const now = this.ctx.currentTime
    envelope.gain.setTargetAtTime(0,now,.005)
    source.stop(now+.03)
    this.cue = null
  }

  // Synthesis runs outside the frame loop. Seek to the simulation clock
  // whenever sound is enabled mid-shot or a long frame causes clock drift.
  battle(time,seed,sustain=false) {
    if (!this.enabled || this.paused || !this.ctx) return
    if (time < 0 || time >= 8.45) return this.stopBattle()
    if (seed !== this.battleSeed) {
      this.stopBattle()
      this.battleSeed = seed
      this.battleBuffer = null
      if (!this.battleWorker) {
        try {
          this.battleWorker = new Worker(new URL('./battle-audio.js',import.meta.url),{type:'module'})
        } catch (error) {
          console.warn('Звук боевого режима недоступен',error)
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
    const ctx = this.ctx
    const now = ctx.currentTime
    if (!this.battleBuffer) return
    // A miss can be held indefinitely. Only a real hit may play the impact
    // and breakup, which begin at 1.2 seconds in the synthesized buffer.
    if (this.cue && this.cue.sustain===sustain &&
        (sustain || Math.abs(now-this.cue.start-time)<.12)) return
    this.stopBattle()
    const source = ctx.createBufferSource()
    const envelope = gain(this.master,0)
    source.buffer = this.battleBuffer
    if (sustain) {
      source.loop = true
      source.loopStart = 1.025
      source.loopEnd = 1.19
    }
    source.connect(envelope)
    source.onended = ()=>{
      source.disconnect()
      envelope.disconnect()
      if (this.cue?.source === source) this.cue = null
    }
    envelope.gain.setTargetAtTime(1,now,.005)
    source.start(now,time)
    this.cue = {source,envelope,start:now-time,sustain}
  }

  // Keep all envelopes on the simulation clock so pausing, resetting or
  // joining mid-descent never leaves a delayed impact queued in Web Audio.
  entry({ burnTime = 0, heat = 0, breakup = 0 }, now) {
    if (!burnTime && !this.entering) return
    if (!burnTime) {
      this.entering = false
      this.spool = 0
      for (const bus of [this.drive, this.pad]) bus.gain.setTargetAtTime(1, now, 0.16)
      for (const bus of [this.buffet, this.hiss, this.impact]) bus.gain.setTargetAtTime(0, now, 0.02)
      return
    }
    this.entering = true
    const flow = heat * (1 - breakup)
    const pulse = 0.84 + 0.11 * Math.sin(17 * burnTime) + 0.05 * Math.sin(39 * burnTime)
    const shock = burnTime < 4.5 ? 0 : Math.exp(-3.8 * (burnTime - 4.5))
    this.drive.gain.setTargetAtTime((1 - 0.85 * heat) * (1 - breakup), now, 0.08)
    this.pad.gain.setTargetAtTime((1 - 0.55 * heat) * (1 - breakup), now, 0.15)
    this.buffet.gain.setTargetAtTime(1.2 * flow * pulse + 0.38 * shock, now, 0.02)
    this.rush.frequency.setTargetAtTime(620 + 1660 * flow * pulse, now, 0.045)
    this.hiss.gain.setTargetAtTime(0.31 * flow ** 2 * pulse + 0.26 * shock, now, 0.012)
    this.thump.frequency.setTargetAtTime(burnTime < 4.5 ? 122 : 37 + 85 * shock ** 2, now, 0.015)
    this.impact.gain.setTargetAtTime(0.15 * shock, now, 0.01)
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
    if (!this.enabled || this.paused || !this.ctx) return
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
