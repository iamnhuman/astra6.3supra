// A stereo score at 24 kHz. The broad low end stays mono while hot fragments
// and two independently detuned beams travel on either side of the car.
function renderBattle(seed) {
  const rate = 24000, dt = 1/rate, rad = 2*Math.PI/rate
  const left = new Float32Array(Math.ceil(rate*8.45)), right = new Float32Array(left.length)
  let state = (seed ^ 0x526da87b) >>> 0
  const rand = () => {
    state = (Math.imul(1664525,state) + 1013904223) >>> 0
    return state / 4294967296
  }
  const detune = .98 + rand()*.04
  const size = .87 + rand()*.22
  const echo = .27+rand()*.37
  let center=0, low=0, deep=0, sub=0, lens=0
  let pulse=0, phaseL=0, phaseR=0, whine=0
  let sl=0, sr=0, ml=0, mr=0, edgeL=0, edgeR=0, pan=0, snap=0
  let crack = 1.22
  for (let i=0; i<left.length; i++) {
    const t = i*dt, fire = t-.85, hit = t-1.2, burst = t-2.9
    const launch = fire<0 ? 0 : Math.exp(-fire*13)
    const impact = hit<0 ? 0 : Math.exp(-hit*7)
    const boom = burst<0 ? 0 : Math.exp(-burst*1.6)
    const bounce = burst<echo ? 0 : Math.exp(-(burst-echo)*3.4)
    const tail = burst<0 ? 0 : Math.exp(-burst*.81)*Math.min(1,(8.45-t)*2)
    let l=0, r=0
    if (t<2.65) {
      const charge = Math.min(1,t/.85)
      const beam = Math.min(1,(2.65-t)*2.4)
      pulse += rad*(8+37*charge)
      const buzz = Math.sin(pulse)
      const f = (fire<0 ? 80+630*charge**3 : 133+launch*1380+7*buzz)*detune
      phaseL += rad*f
      phaseR += rad*f*(1.022+.037*launch)
      const volume = (fire<0 ? .039*charge**2 : .034+.041*launch)*(.89+.11*buzz)*beam
      const a = Math.sin(phaseL+.54*Math.sin(phaseL*2.01))
      const b = Math.sin(phaseR+.57*Math.sin(phaseR*2.02))
      l = volume*(a+.22*b)
      r = volume*(b+.22*a)
    }
    // Stagger the brittle high-frequency splinters and bias the crack
    // interval toward the final rupture. Each fragment gets its own azimuth.
    if (t>=crack && t<6.5) {
      pan = 2*rand()-1
      snap = (.045+rand()*.093)*(burst<0 ? .7+.3*hit : tail)
      crack += .018+rand()*(burst<0 ? .22-.1*hit : .075+.07*burst)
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
    const rush = .106*launch+.085*impact+.18*boom**3+.028*tail
    const fracture = t>=1.2 && burst<0 ? .08*hit**2 : 0
    const roar = .29*impact+.30*boom+.14*bounce+.29*tail+fracture
    l += (sl-ml)*(rush+snap*(.65-.55*pan))+(ml-edgeL)*roar
    r += (sr-mr)*(rush+snap*(.65+.55*pan))+(mr-edgeR)*roar
    // Deep pitch drop and a high, slowly falling ring after the main shock.
    sub += rad*size*(38+91*impact**2+145*boom**6+18*bounce)
    whine += rad*(573+426*tail)
    lens += .041*(Math.sin(sub)-lens)
    const bass = (.12*impact+.25*boom+.046*bounce)*lens+(low-deep)*(.48*impact+1.39*tail+fracture)
    const ring = .009*tail*Math.sin(whine)
    left[i] = l+bass+ring
    right[i] = r+bass+ring
  }
  // Cross-fed early reflections carry the last debris across the stereo field.
  for (let i=7200; i<left.length; i++) {
    const end = Math.min(1,(left.length-1-i)/12000)
    left[i] += end*.143*right[i-4460]
    right[i] += end*.169*left[i-6342]
  }
  return {left,right,rate}
}

self.onmessage = ({data:seed})=>{
  const {left,right,rate} = renderBattle(seed)
  self.postMessage({seed,left,right,rate},[left.buffer,right.buffer])
}
