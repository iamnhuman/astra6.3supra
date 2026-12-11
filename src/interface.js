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
  constructor({surface,rig,vehicle,space,flight,setQuality}) {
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
      if(flight.entering) return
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

    const pause = page=>{
      closeCameras()
      $('#dive').hidden=flight.entering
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
      flight.reset()
      this.resetView()
      resume()
    }
    $('#reset').onclick=reset
    const dive = ()=>{
      if (flight.entering) return
      flight.toggleDive()
      resume()
      if (!flight.diving && !this.hidden) this.message('Автоспуск отключён')
    }
    $('#dive').onclick=dive
    this.entryView = ()=>{
      closeCameras()
      rig.select(0)
      mark(menu,0)
    }
    const paint = i=>{
      vehicle.paint(i)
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
    if (this.cameraButton.disabled !== flight.entering) this.cameraButton.disabled = flight.entering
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
