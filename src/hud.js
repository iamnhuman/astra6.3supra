const tau = Math.PI*2
const cardinal = ['N','NE','E','SE','S','SW','W','NW']
function line(ctx,x,y,toX,toY,color,width) {
  ctx.strokeStyle = color
  ctx.lineWidth = width
  ctx.beginPath()
  ctx.moveTo(x,y)
  ctx.lineTo(toX,toY)
  ctx.stroke()
}
function compass(ctx,heading) {
  const {width:w,height:h} = ctx.canvas
  ctx.clearRect(0,0,w,h)
  ctx.textAlign='center'
  const start = Math.floor(heading/5)
  for(let i=start-16;i<=start+16;i++) {
    const x = w/2 + (5*i-heading)*w/146
    const d = ((i*5)%360+360)%360
    const labeled = d%15===0
    const letter = d%45===0
    line(ctx,x,h*.78,x,h*(letter ? .52 : labeled ? .59 : .68),labeled?'#ffffffea':'#ffffff99',labeled?3.4:2.2)
    if(!labeled) continue
    ctx.fillStyle = letter ? '#fff' : '#d4dfefce'
    ctx.font = letter ? 'bold 32px "Space Grotesk", sans-serif' : '500 25px "IBM Plex Mono", monospace'
    ctx.fillText(letter ? cardinal[d/45] : String(d),x,h*.37)
  }
}

function attitude(ctx,roll,pitch) {
  ctx.clearRect(0,0,300,300)
  ctx.save()
  ctx.translate(150,150)
  const frost = '#f2f7ff', warm = '#ff873f'
  ctx.strokeStyle = '#ffffff55'
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.arc(0,0,126,0,tau)
  ctx.stroke()
  ctx.save()
  ctx.rotate(roll)
  for(let i=0;i<60;i++) {
    line(ctx,0,-125,0,i%5===0?-108:-117,i%5===0?frost:'#ffffff85',i%5===0?3.4:2)
    ctx.rotate(tau/60)
  }
  ctx.beginPath()
  ctx.arc(0,0,99,0,tau)
  ctx.clip()
  const y = pitch*147
  const shade = ctx.createLinearGradient(0,-85,0,92)
  shade.addColorStop(0,'#73b7ff52')
  shade.addColorStop(.49,'#9ecbff48')
  shade.addColorStop(.5,'#0109164f')
  shade.addColorStop(1,'#04152a6b')
  ctx.translate(0,y)
  ctx.fillStyle=shade
  ctx.fillRect(-100,-400,200,800)
  line(ctx,-99,0,99,0,'#ecf6ffdb',3)
  for(let i=-12;i<=12;i++) {
    if(!i) continue
    const l = i%2===0 ? 32 : 18
    line(ctx,-l,i*25.65,l,i*25.65,'#ffffffa3',2)
  }
  ctx.restore()
  ctx.fillStyle=warm
  ctx.beginPath()
  ctx.moveTo(-11,-142)
  ctx.lineTo(11,-142)
  ctx.lineTo(0,-121)
  ctx.fill()
  ctx.beginPath()
  ctx.arc(0,0,6.5,0,tau)
  ctx.fill()
  ctx.lineCap = 'round'
  for (const i of [-1,1]) {
    line(ctx,19*i,12,32*i,0,warm,7)
    line(ctx,32*i,0,65*i,0,warm,7)
  }
  ctx.restore()
}

export class HUD {
  constructor() {
    this.compass = document.querySelector('#tape').getContext('2d')
    this.attitude = document.querySelector('#attitude').getContext('2d')
    this.speed = document.querySelector('#speed')
    this.alt = document.querySelector('#alt')
    this.trend = document.querySelector('#altTrend')
    const tach = document.querySelector('#tach')
    this.ticks = Array.from({length:33},()=>tach.appendChild(document.createElement('i')))
    this.last = ''
    document.fonts.ready.then(()=>this.last='')
  }
  update(f,bearing) {
    const speed = f.speed.toFixed(2)
    const alt = f.altitude.toFixed(1)
    const trend = f.velocity.y>.015 ? '↑' : f.velocity.y<-.015 ? '↓' : ''
    if(this.speed.textContent !== speed) this.speed.textContent = speed
    if(this.alt.textContent !== alt) this.alt.textContent = alt
    if(this.trend.textContent !== trend) this.trend.textContent = trend
    const level = Math.round(Math.min(f.speed,16)*1.5 + Math.max(f.speed-16,0)*9/14)
    if(this.level !== level) {
      this.ticks.forEach((tick,i)=>{
        tick.className = i>=level?'':i>=24||i>=level-2?'hot':'lit'
      })
      this.level = level
    }
    const current = [bearing.toFixed(1),f.roll.toFixed(3),f.pitch.toFixed(3)].join('/')
    if(this.last!==current) {
      compass(this.compass,bearing)
      attitude(this.attitude,f.roll,f.pitch)
      this.last = current
    }
  }
}
