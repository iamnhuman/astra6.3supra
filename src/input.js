const flightKeys = new Set([
  'KeyW','KeyS','KeyA','KeyD','KeyQ','KeyE','ArrowUp','ArrowDown','ArrowLeft','ArrowRight',
  'Space','ShiftLeft','ShiftRight',
])

const clamp = x => Math.max(-1,Math.min(1,x))
const deadZone = v => Math.sign(v) * Math.max(0,Math.abs(v)-.13)/.87

// The standard mapping is common to Xbox and DualShock/DualSense controllers.
export function padState(pad) {
  if (!pad || pad.mapping !== 'standard' || !pad.connected) return null
  const button = i=>pad.buttons[i]?.value || 0
  const axis = i=>deadZone(pad.axes[i] || 0)
  return {
    turn:axis(0), pitch:-axis(1), roll:button(5)-button(4),
    throttle:button(7)-button(6), boost:button(0)>.5, stabilize:button(1)>.5,
    lookX:axis(2), lookY:axis(3), camera:button(2)>.5, fire:button(3)>.5, pause:button(9)>.5,
  }
}

export class Input {
  constructor({surface,rig,action,active,battle}) {
    this.rig = rig
    this.action = action
    this.active = active
    this.battle = battle
    this.padIndex = null
    this.pad = null
    this.padFiring = false
    window.addEventListener('gamepadconnected',({gamepad})=>{
      if(gamepad.mapping==='standard') this.padIndex=gamepad.index
    })
    window.addEventListener('gamepaddisconnected',({gamepad})=>{
      if(this.padIndex===gamepad.index) {
        this.padIndex=this.pad=null
        this.setPadFire(false)
      }
    })
    this.keys = new Set()
    this.fingers = new Map()
    this.stick = {x:0,y:0}
    this.indicators = document.querySelectorAll('[data-key], [data-hold]')
    const pointers = new Map()
    const stick = document.querySelector('#stick')
    const release = () => {
      this.keys.clear()
      pointers.clear()
      this.fingers.clear()
      battle?.cancelPulse()
      this.padFiring = false
      if(this.stickPointer != null && stick.hasPointerCapture(this.stickPointer)) {
        stick.releasePointerCapture(this.stickPointer)
      }
      this.waitForNeutral = Boolean(this.pad)
      this.stick = {x:0,y:0}
      stick.firstElementChild.style.transform = ''
      this.display()
    }
    this.clear = release
    window.addEventListener('blur',release)
    window.addEventListener('keydown',e=>{
      if(e.ctrlKey || e.metaKey || e.altKey) return
      if(!active()) {
        if((e.code === 'KeyP' || e.code === 'Escape') && !e.repeat) {
          e.preventDefault()
          action('resume')
        }
        return
      }
      if(flightKeys.has(e.code) || e.code==='KeyL') {
        if(e.code === 'Space' && e.target.matches('button:focus-visible')) return
        e.preventDefault()
        if(e.repeat || this.keys.has(e.code)) return
        this.keys.add(e.code)
        this.display()
        if(e.code==='KeyL') action(e.code)
      } else if (!e.repeat) action(e.code)
    })
    window.addEventListener('keyup',e=>{
      this.keys.delete(e.code)
      this.display()
    })
    window.addEventListener('pointerup',()=> {
      if(document.activeElement instanceof HTMLButtonElement) document.activeElement.blur()
    })
    const aim = e=>{
      const {left,top,width,height} = surface.getBoundingClientRect()
      if(width && height) battle.aim(2*(e.clientX-left)/width-1,1-2*(e.clientY-top)/height)
    }
    const hold = (id,code)=>{
      this.fingers.set(id,code)
      if(code==='KeyL') battle.fire()
      this.display()
    }
    const releasePointer = e=>{
      pointers.delete(e.pointerId)
      if (e.type!=='pointerup' && this.fingers.get(e.pointerId)==='KeyL') battle.cancelPulse()
      if(this.fingers.delete(e.pointerId)) this.display()
    }
    const endEvents = ['pointerup','pointercancel','lostpointercapture']
    surface.addEventListener('contextmenu',e=>e.preventDefault())
    surface.addEventListener('pointerdown',e=>{
      if(!active()) return
      surface.setPointerCapture(e.pointerId)
      pointers.set(e.pointerId,e)
      if(pointers.size>1) {
        // A pinch ends the one-finger shot, without releasing HUD buttons.
        for(const id of pointers.keys()) {
          if (this.fingers.delete(id)) battle.cancelPulse()
        }
        this.display()
      } else if(battle?.armed && e.button===0) {
        aim(e)
        hold(e.pointerId,'KeyL')
      }
    })
    surface.addEventListener('pointermove',e=>{
      if(!active()) return
      const p = pointers.get(e.pointerId)
      if(!p) {
        if(battle?.armed && e.pointerType==='mouse' && !e.buttons) aim(e)
        return
      }
      if(pointers.size===1) {
        if(battle?.armed && (this.fingers.has(e.pointerId) || e.pointerType==='touch')) aim(e)
        else rig.drag(e.clientX-p.clientX,e.clientY-p.clientY)
      } else {
        const other = Array.from(pointers.values()).find(ref=>ref.pointerId!==e.pointerId)
        const distance = point=>Math.hypot(point.clientX-other.clientX,point.clientY-other.clientY)
        rig.dolly((distance(p)-distance(e))*3.6)
      }
      pointers.set(e.pointerId,e)
    })
    for(const type of endEvents) surface.addEventListener(type,releasePointer)
    surface.addEventListener('wheel',e=>{
      if(!active()) return
      e.preventDefault()
      rig.dolly(e.deltaY*(e.deltaMode ? 16 : 1))
    },{passive:false})
    surface.addEventListener('dblclick',()=>{ if(active() && !battle?.armed) rig.select(rig.index) })
    for(const button of document.querySelectorAll('[data-hold]')) {
      button.addEventListener('pointerdown',e=>{
        if(!active() || e.button!==0 || (button.dataset.hold==='KeyL' && !battle?.armed)) return
        button.setPointerCapture(e.pointerId)
        hold(e.pointerId,button.dataset.hold)
      })
      for(const type of endEvents) button.addEventListener(type,releasePointer)
    }
    const move = e=>{
      if(!stick.hasPointerCapture(e.pointerId)) return
      const rect = stick.getBoundingClientRect()
      const radius = rect.width*.35
      const x = (e.clientX-rect.left-rect.width/2)/radius
      const y = (rect.top+rect.height/2-e.clientY)/radius
      const length = Math.max(1,Math.hypot(x,y))
      this.stick = {x:x/length,y:y/length}
      stick.firstElementChild.style.transform = 'translate('+radius*this.stick.x+'px,'+ -radius*this.stick.y+'px)'
    }
    stick.addEventListener('pointerdown',e=>{
      this.stickPointer = e.pointerId
      stick.setPointerCapture(e.pointerId)
      move(e)
    })
    stick.addEventListener('pointermove',move)
    stick.addEventListener('lostpointercapture',()=>{
      this.stickPointer = null
      this.stick = {x:0,y:0}
      stick.firstElementChild.style.transform=''
    })
  }

  held(code) {
    if(code==='KeyL' && this.padFiring) return true
    if(this.keys.has(code)) return true
    for(const key of this.fingers.values()) if(key===code) return true
    return false
  }
  display() {
    for(const elem of this.indicators) {
      const code = elem.dataset.hold || elem.dataset.key
      elem.classList.toggle('pressed',this.held(code)||(code==='ShiftLeft'&&this.held('ShiftRight')))
    }
  }
  setPadFire(pressed) {
    if(this.padFiring===pressed) return
    this.padFiring = pressed
    if(pressed) this.battle.fire()
    this.display()
  }
  pollPad(dt) {
    if(this.padIndex===null) return
    const previous = this.pad
    this.pad = padState(navigator.getGamepads()[this.padIndex])
    if(!this.pad?.fire || !this.battle?.armed) this.setPadFire(false)
    if(!this.pad) return
    if(this.pad.pause && !previous?.pause) this.action(this.active()?'KeyP':'resume')
    if(!this.active()) return
    if(this.pad.camera && !previous?.camera) this.action('KeyC')
    const {lookX,lookY,fire} = this.pad
    if(this.battle?.armed) {
      const {x,y} = this.battle.target
      if(lookX || lookY) this.battle.aim(x+lookX*dt*1.6,y-lookY*dt*1.6)
      if(fire && !previous?.fire) this.setPadFire(true)
    } else this.rig.drag(-lookX*dt*390,lookY*dt*340)
  }
  read() {
    const down = key=>this.held(key)
    if(this.waitForNeutral && (!this.pad || !(this.pad.pitch || this.pad.turn || this.pad.roll ||
      this.pad.throttle || this.pad.boost || this.pad.stabilize))) this.waitForNeutral=false
    const pad = this.waitForNeutral ? {} : this.pad || {}
    return {
      turn:clamp((down('KeyD')||down('ArrowRight'))-(down('KeyA')||down('ArrowLeft'))+this.stick.x+(pad.turn||0)),
      pitch:clamp(down('ArrowUp')-down('ArrowDown')+this.stick.y+(pad.pitch||0)),
      roll:clamp(down('KeyE')-down('KeyQ')+(pad.roll||0)),
      throttle:clamp(down('KeyW')-down('KeyS')+(pad.throttle||0)),
      boost:down('ShiftLeft')||down('ShiftRight')||Boolean(pad.boost),
      stabilize:down('Space')||Boolean(pad.stabilize),
    }
  }
}
