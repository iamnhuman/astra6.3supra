import { shots } from './camera.js'
import { paints } from './vehicle.js'
import { HUD } from './hud.js'
import { Input } from './input.js'
import { FlightAudio } from './audio.js'
import { BREAKUP_START, ENTRY_ALTITUDE } from './flight.js'

const $ = selector=>document.querySelector(selector)
const keys = [
  ['Тяга и торможение','W','S'],['Поворот','A','D'],['Нос вверх или вниз','↑','↓'],
  ['Крен','Q','E'],['Форсаж','Shift'],['Автоспуск в атмосферу','B'],['Стабилизация','Пробел'],['Смена камеры','C'],
  ['Supra A70, A80, A90','1','2','3'],
  ['Боевой режим','G'],['Огонь','L'],
  ['Обзор','Мышь'],['Масштаб','Колесо'],['Звук','M'],['Интерфейс','H'],
  ['Сброс полёта','R'],['Пауза','P'],['Подсказки','?'],
]

function mark(group,index) {
  Array.from(group.children).forEach((button,i)=>button.setAttribute('aria-pressed',String(i===index)))
}

function icon(button,id,name) {
  button.querySelector('use').setAttribute('href','#i-'+id)
  button.setAttribute('aria-label',name)
}

function addButton(container,title,click) {
  const button=document.createElement('button')
  button.textContent=title
  button.onclick = click
  container.appendChild(button)
  return button
}

export class Interface {
  constructor({surface,rig,garage,space,flight,battle,setQuality,redraw}) {
    this.hud = new HUD()
    this.audio = new FlightAudio()
    this.paused = false
    this.ready = false
    this.hidden = false
    this.entry = $('#entry')
    this.cameraButton = $('#camera')
    this.stage = $('#entryLabel')
    this.track = $('#heatTrack div')
    const menu = $('#cameraList'), panel = $('#panel')
    const closeCameras = ()=>{
      menu.hidden = true
      $('#camera').setAttribute('aria-expanded','false')
    }
    const camera = i=>{
      if(flight.entering || battle.active) return
      rig.select(i)
      mark(menu,i)
      closeCameras()
      if(!this.hidden) this.message(shots[i].name)
    }
    shots.forEach(({name},i)=>addButton(menu,name,()=>camera(i)))
    mark(menu,0)
    $('#camera').onclick=()=>{
      menu.hidden=!menu.hidden
      $('#camera').setAttribute('aria-expanded',String(!menu.hidden))
    }
    document.addEventListener('pointerdown',event=>{
      if(!event.target.closest('#camera,#cameraList')) closeCameras()
      if(this.hidden) this.reveal()
    })
    document.addEventListener('pointermove',()=>{if(this.hidden) this.reveal()})
    const sound = async ()=>{
      const want = !this.audio.enabled
      const enabled = await this.audio.setEnabled(want)
      icon($('#sound'),enabled?'volume':'mute',enabled?'Выключить звук':'Включить звук')
      $('#sound').setAttribute('aria-pressed',String(enabled))
      if(want&&!enabled) this.message('Звук недоступен')
    }
    const full = async ()=>{
      try {
        if(document.fullscreenElement) await document.exitFullscreen()
        else await document.documentElement.requestFullscreen()
      } catch { this.message('Полный экран недоступен') }
    }
    document.addEventListener('fullscreenchange',()=>{
      const expanded = Boolean(document.fullscreenElement)
      const title = expanded?'Выйти из полного экрана':'На весь экран'
      icon($('#full'),expanded?'exit':'full',title)
      $('#full').dataset.tip = title+' · F'
    })
    $('#full').hidden = !document.fullscreenEnabled
    $('#full').onclick = full
    $('#sound').onclick = sound

    const models = $('#models')
    const buttons = Array.from(models.children)
    const status = $('#modelStatus')
    const currentCar = $('#currentCar')
    const pause = page=>{
      closeCameras()
      $('#dive').hidden=flight.entering || battle.active
      $('#combatMode').hidden=flight.entering || flight.diving
      $('#combatMode span').textContent=battle.armed?'Выключить боевой режим':'Включить боевой режим'
      for (const button of buttons) button.disabled=flight.entering || battle.active
      if (flight.entering) status.textContent='После возврата на орбиту'
      else if (battle.active) status.textContent='После выстрела'
      else if (!models.querySelector('[aria-busy]')) status.textContent=currentCar.textContent
      $('#dive span').textContent=flight.diving?'Отменить спуск':'Войти в атмосферу'
      this.input.clear()
      this.paused = true
      this.audio.setPaused(true)
      for(const section of panel.querySelectorAll('section')) section.hidden = section.id!==page
      if(!panel.open) panel.showModal()
      panel.scrollTop = 0
      $('#close').focus({preventScroll:true})
    }
    const resume = ()=>{
      if(panel.open) panel.close()
      this.paused = false
      this.audio.setPaused(document.hidden)
    }
    panel.oncancel=e=>{e.preventDefault();resume()}
    panel.onclick=e=>{
      const r = panel.getBoundingClientRect()
      if(e.target===panel&&(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)) resume()
    }
    $('#pause').onclick=()=>pause('paused')
    $('#settings').onclick=()=>pause('options')
    $('#help').onclick=()=>pause('controls')
    $('#play').onclick=$('#close').onclick=$('#understood').onclick=resume
    for(const b of document.querySelectorAll('[data-open]')) b.onclick=()=>pause(b.dataset.open)
    const hide = ()=>{
      closeCameras()
      this.hidden=!this.hidden
      $('#hud').hidden=this.hidden
      $('#restore').hidden=!this.hidden
      if(this.hidden) {
        this.message(matchMedia('(pointer:coarse)').matches?'Коснитесь экрана, чтобы вернуть приборы':'H · Показать приборы')
        this.reveal()
      }
      resume()
    }
    $('#clean').onclick=$('#restore').onclick=hide
    this.resetView = ()=>{
      closeCameras()
      this.input.clear()
      rig.select(0,true)
      mark(menu,0)
    }
    const reset = ()=>{
      battle.reset()
      flight.reset()
      this.resetView()
      resume()
    }
    $('#reset').onclick=reset
    const dive = ()=>{
      if (flight.entering || battle.active) return
      battle.armed=false
      flight.toggleDive()
      resume()
      if (!flight.diving && !this.hidden) this.message('Автоспуск отключён')
    }
    $('#dive').onclick=dive
    this.entryView = ()=>{
      battle.armed=false
      closeCameras()
      rig.select(0)
      mark(menu,0)
    }
    const mode = $('#battle'), trigger = $('#fire'), phase = $('#phase')
    const combatHud = $('#weapon'), hud = $('#hud')
    let cockpitBeforeShot = false, lastBattleState = ''
    const toggleBattle = ()=>{
      if (flight.entering || flight.diving) return
      closeCameras()
      battle.armed = !battle.armed
      if (!battle.armed) battle.reset()
      this.updateBattle()
      redraw()
    }
    const fire = ()=>{
      if (!battle.armed) {
        if (!flight.entering && !flight.diving) this.message('Сначала включите боевой режим · G')
        return
      }
      if (battle.active || flight.entering || flight.diving) return
      this.input.clear()
      closeCameras()
      cockpitBeforeShot = rig.cockpit
      if (rig.cockpit) {
        rig.select(1,true)
        mark(menu,1)
      }
      battle.fire()
      this.updateBattle()
    }
    this.updateBattle = ()=>{
      const {time,armed,active} = battle
      const label = time<0?'':time<.85?'Заряд':time<1.2?'Выстрел':time<2.9?'Разлом':
        time<7.77?'Разрушение Земли':'Возврат на орбиту'
      const state = label+' '+armed+' '+flight.entering+' '+flight.diving+' '+battle.returning
      if (state===lastBattleState) return
      lastBattleState=state
      if (cockpitBeforeShot && (battle.returning || !active)) {
        cockpitBeforeShot=false
        if (rig.index===1) {
          rig.select(3,true)
          mark(menu,3)
        }
      }
      if (label!==phase.textContent) phase.textContent=label
      mode.disabled=flight.entering || flight.diving
      if (mode.getAttribute('aria-pressed')!==String(armed)) mode.setAttribute('aria-pressed',String(armed))
      combatHud.hidden=!armed
      trigger.hidden=active
      phase.hidden=!active
      hud.classList.toggle('firing',active)
      this.cameraButton.disabled=active || flight.entering
    }
    mode.onclick=toggleBattle
    trigger.onclick=fire
    $('#combatMode').onclick=()=>{toggleBattle();resume()}
    const chooseCar = async (index,fromPanel=false)=>{
      if (flight.entering || battle.active) return
      const button = buttons[index]
      const {model,name} = button.dataset
      for (const other of buttons) other.removeAttribute('aria-busy')
      button.setAttribute('aria-busy','true')
      if (model!=='a70' && model!==garage.current.vehicle.id) {
        status.textContent='Загрузка '+name+'…'
        if (!this.paused) this.message(status.textContent)
      }
      try {
        if (!await garage.select(model)) return
        mark(models,index)
        currentCar.textContent=status.textContent=name
        redraw()
        if (fromPanel && this.paused && !$('#options').hidden) resume()
        if (!this.paused && !this.hidden) this.message(name)
      } catch (error) {
        console.error(error)
        status.textContent='Ошибка загрузки. Выберите ещё раз'
        if (!this.paused) this.message(status.textContent)
      } finally {
        button.removeAttribute('aria-busy')
      }
    }
    buttons.forEach((button,index)=>button.onclick=()=>chooseCar(index,true))
    const selected = buttons.findIndex(b=>b.dataset.model===garage.current.vehicle.id)
    mark(models,selected)
    currentCar.textContent=status.textContent=buttons[selected].dataset.name
    const paint = i=>{
      garage.current.vehicle.paint(i)
      mark($('#paints'),i)
      $('#paintName').textContent=paints[i][0]
    }
    paints.forEach(([name,hex],i)=>{
      const button = addButton($('#paints'),'',()=>paint(i))
      button.setAttribute('aria-label',name)
      button.title=name
      button.style.setProperty('--paint','#'+hex.toString(16).padStart(6,'0'))
    })
    paint(0)
    for(const [i,b] of Array.from($('#places').children).entries()) b.onclick=()=>{
      space.choose(i)
      mark($('#places'),i)
      reset()
      this.message(b.firstChild.textContent)
    }
    mark($('#places'),0)
    for(const [i,b] of Array.from($('#quality').children).entries()) b.onclick=()=>{
      setQuality(i)
      mark($('#quality'),i)
    }
    mark($('#quality'),0)
    for(const [label,...buttons] of keys) {
      const row = document.createElement('div')
      row.textContent=label
      const list=row.appendChild(document.createElement('span'))
      for(const key of buttons) list.appendChild(document.createElement('kbd')).textContent=key
      $('#keys').appendChild(row)
    }
    const action = code=>{
      if(!this.ready) return
      if(code==='resume') return resume()
      if(!menu.hidden && code==='Escape') return closeCameras()
      closeCameras()
      switch(code) {
        case 'KeyG': toggleBattle(); break
        case 'KeyL': fire(); break
        case 'Digit1': case 'Digit2': case 'Digit3': chooseCar(Number(code.at(-1))-1); break
        case 'KeyC': camera((rig.index+1)%shots.length); break
        case 'KeyM': sound(); break
        case 'KeyF': full(); break
        case 'KeyH': hide(); break
        case 'KeyB': dive(); break
        case 'KeyR': reset(); this.message('Новый полёт'); break
        case 'KeyP': case 'Escape': pause('paused'); break
        case 'Slash': pause('controls'); break
      }
    }
    this.input = new Input({surface,rig,action,active:()=>this.ready&&!this.paused})
    document.addEventListener('visibilitychange',()=>{
      this.input.clear()
      this.audio.setPaused(this.paused||document.hidden)
    })
  }
  updateEntry(flight) {
    const approach = flight.diving || (flight.altitude < ENTRY_ALTITUDE+40 && flight.velocity.y < -.05)
    const active = flight.entering || approach
    if (this.entry.hidden === active) this.entry.hidden = !active
    if (!active) return
    const stage = flight.breakup >= 1 ? 'end' : flight.burnTime >= BREAKUP_START ? 'breakup'
      : flight.entering ? 'heat' : 'approach'
    if (stage !== this.entry.dataset.stage) {
      this.entry.dataset.stage = stage
      this.stage.textContent = {
        approach:'Снижение к Земле', heat:'Вход в атмосферу',
        breakup:'Разрушение кузова', end:'Supra сгорела. Возврат на орбиту…',
      }[stage]
    }
    this.track.style.transform = 'scaleX('+flight.heat+')'
  }
  message(text) {
    clearTimeout(this.timer)
    const el = $('#notice')
    el.textContent=text
    el.classList.add('show')
    this.timer=setTimeout(()=>el.classList.remove('show'),1700)
  }
  reveal() {
    clearTimeout(this.restoreTimer)
    const b = $('#restore')
    b.classList.add('reveal')
    this.restoreTimer=setTimeout(()=>b.classList.remove('reveal'),1800)
  }
  start() {
    this.ready = true
    $('#hud').hidden=false
    $('#loading').classList.add('fade')
    setTimeout(()=>$('#loading').hidden=true,500)
  }
}
