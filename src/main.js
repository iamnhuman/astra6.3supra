import {
  Euler, PCFShadowMap, PerspectiveCamera, Scene, WebGLRenderer,
} from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { Flight } from './flight.js'
import { Rig } from './camera.js'
import { Garage } from './garage.js'
import { Space, loadMaps } from './space.js'
import { Optics } from './optics.js'
import { Interface } from './interface.js'
import { Motes } from './motes.js'
import { Battle } from './battle.js'

const $ = selector => document.querySelector(selector)
const surface = $('#space')
const compact = matchMedia('(pointer:coarse)').matches || navigator.deviceMemory <= 4
let failed = false
function fail(err) {
  failed = true
  console.error(err)
  $('#loading').hidden=false
  $('#loading').classList.remove('fade')
  $('#status').textContent=err.friendly || 'Не удалось подготовить сцену. Проверьте поддержку WebGL 2 и перезагрузите страницу.'
  $('#reload').hidden=false
  $('#reload').onclick=()=>location.reload()
}

async function run() {
  const renderer = new WebGLRenderer({
    canvas:surface,powerPreference:'high-performance',alpha:false,antialias:false,
  })
  renderer.debug.onShaderError = (gl,program,vs,fs)=>{
    throw new Error([gl.getProgramInfoLog(program),gl.getShaderInfoLog(vs),gl.getShaderInfoLog(fs)].join('\n'))
  }
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = PCFShadowMap
  surface.addEventListener('webglcontextlost',e=>{
    e.preventDefault()
    fail({friendly:'Графический контекст потерян. Перезагрузите сцену.'})
  })
  const small = compact || renderer.capabilities.maxTextureSize<8192
  const scene = new Scene()
  const cam = new PerspectiveCamera(33,1,.024,200)
  const rig = new Rig(cam)
  const flight = new Flight()
  const optics = new Optics(renderer,small)
  const motes = new Motes(scene)

  let progress = 0
  const item = ()=>$('.progress i').style.width=5+(++progress*10)+'%'
  const [maps,gltf] = await Promise.all([
    loadMaps(small,item),
    new GLTFLoader().loadAsync('./public/supra.glb').then(model=>{item();return model}),
    document.fonts.ready,
  ])
  $('#status').textContent='Подготовка освещения'
  await new Promise(resolve=>requestAnimationFrame(resolve))
  const space = new Space(scene,renderer,maps,optics.hdr,small)
  const garage = new Garage(scene,rig,flight,small,gltf.scene)
  const battle = new Battle(scene,space,small)
  if (small) space.key.shadow.mapSize.setScalar(1024)

  let quality = 0, scale = 1, aspect = 1
  let elapsed = 0, samples = 0, stable = 0
  function resize() {
    const w = Math.max(innerWidth,1), h = Math.max(innerHeight,1)
    const budget = [small?1.4e6:3.15e6,1.12e6,6.4e6][quality]
    const limit = [1.8,1,2.5][quality]
    const ratio = Math.min(Math.sqrt(budget/(w*h)),devicePixelRatio,limit)
    optics.resize(w,h,ratio*(quality===0 ? scale : 1))
    aspect = w/h
    elapsed = samples = stable = 0
  }
  let needsUpdate = false
  const ui = new Interface({
    surface,rig,garage,space,flight,battle,
    redraw:()=>{ needsUpdate=true },
    setQuality:i=>{
      quality=i
      space.uniforms.fineDetail.value = i === 2 || (i === 0 && !small)
      scale=1
      resize()
    },
  })
  window.addEventListener('resize',resize)
  resize()
  const nudge = new Euler()
  function step(dt) {
    const { vehicle,entry } = garage.current
    const body = vehicle.body
    const controls = ui.input.read()
    const entering = flight.entering
    if (battle.active) battle.advance(dt)
    else flight.update(dt,controls)
    if(!entering && flight.entering) ui.entryView()
    if(entering && !flight.entering) {
      ui.resetView()
      if(!ui.hidden) ui.message('Новый полёт')
    }
    ui.updateEntry(flight)
    ui.updateBattle()
    body.quaternion.copy(flight.rotation)
    const t = flight.time
    if(!rig.reduced) {
      body.position.y = Math.sin(t*.83)*.035
      nudge.set(.018*Math.sin(t*.63),.011*Math.sin(t*.44),.034*Math.cos(t*.62))
      body.rotateX(nudge.x)
      body.rotateY(nudge.y)
      body.rotateZ(nudge.z)
      if(flight.entering) {
        const shake = flight.heat * (1-flight.breakup)
        body.rotateX(.013*shake*Math.sin(34*t))
        body.rotateZ(.038*shake*Math.sin(23*t))
      }
    }
    rig.update(dt,flight,body,aspect)
    optics.entry(flight,dt)
    space.update(flight,rig,aspect,dt)
    battle.update(vehicle,rig,aspect,optics)
    vehicle.update(dt,flight,cam,controls,rig)
    entry.update(flight,rig.reduced)
    motes.lines.visible = !rig.reduced && !battle.active
    if(motes.lines.visible) motes.update(dt,flight,cam)
    if(!ui.hidden) ui.hud.update(flight,space.bearing)
    ui.audio.update(flight,rig.cockpit)
    ui.audio.battle(battle.time,battle.seed)
  }

  step(0)
  renderer.setRenderTarget(optics.scene)
  await renderer.compileAsync(scene,cam)
  renderer.setRenderTarget(null)
  if (failed) return
  optics.draw(scene,cam,0)
  $('.progress i').style.width='100%'
  ui.start()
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
      optics.draw(scene,cam,rig.reduced || battle.active ? 0 : flight.boost,battle.background)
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
