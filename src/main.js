import {
  Euler, MathUtils, PCFShadowMap, PerspectiveCamera, Scene, WebGLRenderer,
} from 'three'
import { ModelLoader, firstAvailable } from './models.js'
import { Flight } from './flight.js'
import { Rig } from './camera.js'
import { Garage } from './garage.js'
import { Space, prepareMaps } from './space.js'
import { Optics } from './optics.js'
import { Interface } from './interface.js'
import { Motes } from './motes.js'
import { Battle } from './battle.js'
import { CloudPass } from './cloud-pass.js'
import { Satellites } from './satellites.js'

const $ = selector => document.querySelector(selector)
const surface = $('#space')
const params = new URLSearchParams(location.search)
const fastStart = params.has('lite')
const compact = matchMedia('(pointer:coarse)').matches || navigator.deviceMemory <= 4
let failed = false
function fail(err) {
  if (failed) return
  failed = true
  console.error(err)
  $('#loading').hidden=false
  $('#loading').classList.remove('fade')
  const status = $('#status')
  const reason = String(err?.message || err).trim().slice(0,180)
  status.textContent = err?.friendly || (status.textContent + ' — ' + reason)
  $('#reload').hidden=false
}

async function run() {
  $('#status').textContent='Запуск графики'
  $('.progress i').style.width='8%'
  const context = surface.getContext('webgl2', {
    powerPreference: fastStart ? 'default' : 'high-performance',
    alpha:false, antialias:false, depth:true, stencil:false,
  })
  if (!context) {
    $('#reload').textContent = 'Повторить запуск'
    fail({friendly:'Браузер не смог запустить WebGL 2. Проверьте, включено ли аппаратное ускорение.'})
    return
  }
  const renderer = new WebGLRenderer({canvas:surface, context})
  renderer.debug.onShaderError = (gl,program,vs,fs)=>{
    throw new Error([gl.getProgramInfoLog(program),gl.getShaderInfoLog(vs),gl.getShaderInfoLog(fs)].join('\n'))
  }
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = PCFShadowMap
  surface.addEventListener('webglcontextlost',e=>{
    e.preventDefault()
    fail({friendly:'Графический контекст потерян. Перезагрузите сцену.'})
  })
  const small = fastStart || compact || renderer.capabilities.maxTextureSize<8192
  const scene = new Scene()
  const cam = new PerspectiveCamera(33,1,.024,200)
  const rig = new Rig(cam)
  const flight = new Flight()
  const optics = new Optics(renderer,small)
  const motes = new Motes(scene)

  let loading = true, progress = 0, images = 0
  function showProgress() {
    if (!loading || failed) return
    $('.progress i').style.width = (10+images*5+progress*50)+'%'
    $('#status').textContent = fastStart ? 'Подготовка Supra A70' :
      progress<1 ? 'Загрузка Supra A80 · '+Math.round(progress*100)+'%' : 'Подготовка Земли'
  }
  showProgress()
  const loader = new ModelLoader()
  const car = fastStart ? null : loader.loadAsync('./public/supra.glb', fraction=>{
    progress=Math.max(progress,fraction)
    showProgress()
  })
  const { maps, ready, refine } = prepareMaps(small,()=>{images++;showProgress()})
  const [gltf] = await Promise.all([
    car && firstAvailable(car,6000),
    firstAvailable(ready,fastStart ? 300 : 2700),
  ])
  loading = false
  $('.progress i').style.width='81%'
  $('#status').textContent='Подготовка освещения'
  await new Promise(resolve=>requestAnimationFrame(resolve))
  const space = new Space(scene,renderer,maps,optics.hdr,small)
  const clouds = new CloudPass(space.uniforms,optics.hdr,small)
  const garage = new Garage(scene,rig,flight,small,gltf?.scene,loader,car)
  const battle = new Battle(scene,space,small)
  const satellites = new Satellites(scene,small)
  if (small) space.key.shadow.mapSize.setScalar(1024)

  let quality = !fastStart && params.get('quality')==='ultra' ? 3 : 0
  let scale = 1, aspect = 1
  let elapsed = 0, samples = 0, stable = 0
  function resize() {
    const w = Math.max(innerWidth,1), h = Math.max(innerHeight,1)
    const budget = [small?1.4e6:3.15e6,1.12e6,6.4e6,8.3e6][quality]
    const limit = [1.8,1,2.5,3][quality]
    const ratio = Math.min(Math.sqrt(budget/(w*h)),devicePixelRatio,limit)
    optics.resize(w,h,ratio*(quality===0 ? scale : 1))
    clouds.resize(quality,optics.scene.width,optics.scene.height)
    aspect = w/h
    elapsed = samples = stable = 0
  }
  let needsUpdate = false
  const ui = new Interface({
    surface,rig,garage,space,flight,battle,satellites,quality,
    redraw:()=>{ needsUpdate=true },
    setQuality:i=>{
      quality=i
      space.weather.setQuality(i>=2 && renderer.capabilities.maxTextureSize>=4096)
      space.uniforms.fineDetail.value = i >= 2 || (i === 0 && !small)
      scale=1
      resize()
    },
  })
  window.addEventListener('resize',resize)
  const nudge = new Euler()
  function step(dt) {
    const { vehicle,entry } = garage.current
    const body = vehicle.body
    const controls = satellites.guide(flight,ui.input.read())
    const entering = flight.entering
    flight.update(dt,controls)
    if(!entering && flight.entering) ui.entryView()
    if(entering && !flight.entering) {
      ui.resetView()
      if(!ui.hidden) ui.message('Новый полёт')
    }
    ui.updateEntry(flight)
    body.quaternion.copy(flight.rotation)
    const t = flight.time
    if(!rig.reduced) {
      const sway = MathUtils.smoothstep(flight.speed,.04,1)
      body.position.y = sway*Math.sin(t*.83)*.035
      nudge.set(sway*.018*Math.sin(t*.63),sway*.011*Math.sin(t*.44),sway*.034*Math.cos(t*.62))
      body.rotateX(nudge.x)
      body.rotateY(nudge.y)
      body.rotateZ(nudge.z)
      if (flight.impactTime<.58) {
        const age = flight.impactTime
        const kick = flight.impulse*Math.exp(-age*7)
        body.rotateX(.089*kick*Math.sin(age*29))
        body.rotateZ(-.14*kick*Math.sin(age*24))
      }
      if(flight.entering) {
        const shake = flight.heat * (1-flight.breakup)
        body.rotateX(.013*shake*Math.sin(34*t))
        body.rotateZ(.038*shake*Math.sin(23*t))
      }
    }
    rig.update(dt,flight,body,aspect)
    const impact = satellites.update(dt,flight,body,rig)
    if (impact) {
      flight.impact(impact.speed)
      ui.audio.impact(impact.speed)
      if (!ui.hidden) ui.message('Таран спутника · '+impact.count)
    }
    optics.entry(flight,dt)
    space.update(flight,rig,aspect,dt)
    const destroyed = satellites.shotCount
    battle.update(dt,vehicle,rig,ui.input.held('KeyL'),satellites)
    if (satellites.shotCount!==destroyed && !ui.hidden) ui.message('Спутник разрушен · '+satellites.shotCount)
    ui.updateBattle()
    vehicle.update(dt,flight,cam,controls,rig)
    entry.update(flight,rig.reduced)
    motes.lines.visible = !rig.reduced
    if(motes.lines.visible) motes.update(dt,flight,cam)
    if(!ui.hidden) ui.hud.update(flight,space.bearing)
    ui.audio.update(flight,rig.cockpit)
    ui.audio.battle(battle.time,battle.seed,battle.damage.focus,battle.duration)
  }

  step(0)
  $('#status').textContent='Подготовка первого кадра'
  $('.progress i').style.width='91%'
  renderer.setRenderTarget(optics.scene)
  await firstAvailable(renderer.compileAsync(scene,cam).catch(fail),5000)
  renderer.setRenderTarget(null)
  if (failed) return
  clouds.draw(renderer)
  optics.draw(scene,cam,0)
  $('.progress i').style.width='100%'
  ui.start()
  space.weather.loadRelief()
  if (!gltf && !fastStart) ui.message('Быстрый старт · Supra A70')
  setTimeout(refine,350)
  let last = 0, wasPaused = false
  function animate(time) {
    if(failed) return
    try {
      const raw = last ? (time-last)*.001 : 0
      last = time
      if(!document.hidden) ui.input.pollPad(Math.min(raw,.1))
      if(ui.paused && wasPaused && !needsUpdate) return
      const dt = ui.paused || wasPaused || document.hidden || raw>.45 ? 0 : Math.min(raw,.1)
      wasPaused=ui.paused
      needsUpdate=false
      step(dt)
      const streaks = rig.reduced || flight.diving || flight.entering ? 0 : flight.boost*(1-rig.globe)
      clouds.draw(renderer)
      optics.draw(scene,cam,streaks,battle.background)
      if(quality===0 && dt>0) {
        elapsed+=dt
        samples++
        if(elapsed>=2) {
          const fps = samples/elapsed
          if(fps<39 && scale>.65) {
            scale=Math.max(.65,scale-.13)
            resize()
          } else if(fps>57 && scale<1 && ++stable>=5) {
            scale=Math.min(1,scale+.1)
            resize()
          } else if(fps<55) stable=0
          elapsed=samples=0
        }
      }
    } catch (err) { fail(err) }
  }
  window.addEventListener('resize',()=>needsUpdate=true)
  $('#panel').addEventListener('click',()=>needsUpdate=true)
  renderer.setAnimationLoop(animate)
}

run().catch(fail)
