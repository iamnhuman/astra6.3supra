// Seven seconds of stereo fracture, starting at the critical impact.
// The broad low end stays mono while hot fragments pass on either side.
function renderBattle(seed) {
  const rate = 24000, dt = 1/rate, rad = 2*Math.PI/rate
  const left = new Float32Array(Math.ceil(rate*7.2)), right = new Float32Array(left.length)
  let state = (seed ^ 0x526da87b) >>> 0
  const rand = () => {
    state = (Math.imul(1664525,state) + 1013904223) >>> 0
    return state / 4294967296
  }
  const size = .87 + rand()*.22
  const echo = .27+rand()*.37
  let center=0, low=0, deep=0, sub=0, lens=0
  let whine=0
  let sl=0, sr=0, ml=0, mr=0, edgeL=0, edgeR=0, pan=0, snap=0
  let crack = .02
  for (let i=0; i<left.length; i++) {
    const t = i*dt, burst = t-1.7
    const impact = Math.exp(-t*7)
    const boom = burst<0 ? 0 : Math.exp(-burst*1.6)
    const bounce = burst<echo ? 0 : Math.exp(-(burst-echo)*3.4)
    const tail = burst<0 ? 0 : Math.exp(-burst*.81)
    // Stagger the brittle high-frequency splinters and bias the crack
    // interval toward the final rupture. Each fragment gets its own azimuth.
    if (t>=crack && t<5.3) {
      pan = 2*rand()-1
      snap = (.045+rand()*.093)*(burst<0 ? .7+.3*t : tail)
      crack += .018+rand()*(burst<0 ? .22-.1*t : .075+.07*burst)
    }
    snap *= .997
    const nl=rand()*2-1, nr=rand()*2-1
    sl += .61*(nl-sl)
    sr += .61*(nr-sr)
    ml += .103*(sl-ml)
    mr += .103*(sr-mr)
    edgeL += .029*(ml-edgeL)
    edgeR += .029*(mr-edgeR)
    center += .032*(nl-center)
    low += .022*(center-low)
    deep += .006*(low-deep)
    const rush = .085*impact+.18*boom**3+.028*tail
    const fracture = burst<0 ? .08*t**2 : 0
    const roar = .29*impact+.30*boom+.14*bounce+.29*tail+fracture
    const l = (sl-ml)*(rush+snap*(.65-.55*pan))+(ml-edgeL)*roar
    const r = (sr-mr)*(rush+snap*(.65+.55*pan))+(mr-edgeR)*roar
    // Deep pitch drop and a high, slowly falling ring after the main shock.
    sub += rad*size*(38+91*impact**2+145*boom**6+18*bounce)
    whine += rad*(573+426*tail)
    lens += .041*(Math.sin(sub)-lens)
    const bass = (.12*impact+.25*boom+.046*bounce)*lens+(low-deep)*(.48*impact+1.39*tail+fracture)
    const ring = .009*tail*Math.sin(whine)
    left[i] = l+bass+ring
    right[i] = r+bass+ring
  }
  // Follow the flash with a few falling, inharmonic tones sweeping across
  // the listener. Larger, slower fragments stay audible for longer.
  for (let n=0; n<14; n++) {
    const start=Math.floor(rate*(1.78+.17*n+.13*rand()))
    const sign=rand()<.5 ? -1 : 1
    const speed=rand()
    const count=Math.round(rate*(.82-.47*speed))
    const hz=157+speed*600
    let phase=0
    for (let j=0;j<count;j++) {
      const u=j/count
      const pan=sign*(2*u-1)
      phase+=rad*hz*(1.42-.92*u)
      const wave=Math.sin(phase)+.38*Math.sin(2.37*phase)
      const signal=.019*wave*Math.sin(Math.PI*u)**4*(1-n/17)
      left[start+j]+=signal*(1-pan)
      right[start+j]+=signal*(1+pan)
    }
  }
  // Cross-fed early reflections carry the last debris across the stereo field.
  for (let i=7200; i<left.length; i++) {
    const end = Math.min(1,(left.length-1-i)/12000)
    left[i] += end*.143*right[i-4460]
    right[i] += end*.169*left[i-6342]
  }
  for (let i=0; i<left.length; i++) {
    const fade=Math.min(1,i/72,(left.length-1-i)/12000)
    left[i]*=fade
    right[i]*=fade
  }
  return {left,right,rate}
}

self.onmessage = ({data:seed})=>{
  const {left,right,rate} = renderBattle(seed)
  self.postMessage({seed,left,right,rate},[left.buffer,right.buffer])
}
