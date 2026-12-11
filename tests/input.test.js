import test from 'node:test'
import assert from 'node:assert/strict'
import { Input, padState } from '../src/input.js'
import { Flight } from '../src/flight.js'

const pad = {
  mapping:'standard', connected:true, axes:[.05,.07,.86,-.33],
  buttons:Array.from({length:17},()=>({value:0})),
}

function controls() {
  const input = Object.create(Input.prototype)
  input.stick = {x:0,y:0}
  input.keys = new Set()
  input.fingers = new Map()
  return input
}

test('a standard pad has a stick dead zone and analog triggers',()=>{
  assert.equal(padState({...pad,connected:false}),null)
  assert.equal(padState({...pad,mapping:''}),null)
  const state = padState(pad)
  assert.equal(Math.abs(state.turn)+Math.abs(state.pitch),0)
  assert.ok(state.lookX>0 && state.lookY<0)
  const input=controls()
  const buttons=pad.buttons.slice()
  for(const i of [0,2,4,9]) buttons[i]={value:1}
  buttons[7]={value:.6}
  buttons[6]={value:.1}
  input.pad=padState({...pad,axes:[1,-1],buttons})
  assert.deepEqual(input.read(),{turn:1,pitch:1,roll:-1,throttle:.5,boost:true,stabilize:false})
  assert.ok(input.pad.pause && input.pad.camera)
})

test('keyboard, multitouch and pad inputs combine without overshooting',()=>{
  const input=controls()
  input.stick={x:.54,y:-.41}
  input.fingers.set(1,'KeyW')
  input.fingers.set(2,'ShiftLeft')
  input.keys.add('KeyD')
  input.keys.add('KeyQ')
  assert.deepEqual(input.read(),{turn:1,pitch:-.41,roll:-1,throttle:1,boost:true,stabilize:false})
  input.fingers.clear()
  input.stick={x:0,y:0}
  input.keys.add('KeyA')
  input.keys.add('KeyE')
  input.keys.add('ShiftRight')
  assert.deepEqual(input.read(),{turn:0,pitch:0,roll:0,throttle:0,boost:true,stabilize:false})
})

test('stabilizing takes priority over acceleration and a held steering key',()=>{
  const input=controls()
  const flight=new Flight()
  for(const code of ['ArrowLeft','KeyW','ShiftLeft','ArrowUp']) input.keys.add(code)
  flight.update(.8,input.read())
  assert.ok(flight.altitude>420 && flight.heading>250)
  input.keys.add('Space')
  flight.update(5,input.read())
  assert.ok(Math.abs(flight.speed-7.66)<.001 && Math.abs(flight.roll)<.001)
})

// Off-centre canvas in CSS pixels. Multiple pointers can target independent
// controls, so the tests send each event to the element that captured it.
function setup(t) {
  function element(hold) {
    const listeners = {}, captured = new Set()
    return {
      dataset:{hold}, classList:{toggle(){}}, firstElementChild:{style:{}},
      addEventListener(type,fn) { listeners[type]=fn },
      send(type,data) {
        listeners[type]({type,preventDefault(){},pointerId:1,pointerType:'mouse',
          button:0,clientX:120,clientY:60,...data})
      },
      getBoundingClientRect:()=>({left:20,top:10,width:200,height:100}),
      setPointerCapture:id=>captured.add(id),
      hasPointerCapture:id=>captured.has(id),
      releasePointerCapture:id=>captured.delete(id),
    }
  }
  const surface=element(), stick=element(), fire=element('KeyL'), gas=element('KeyW')
  globalThis.window=element()
  globalThis.document={querySelector:()=>stick,querySelectorAll:()=>[fire,gas]}
  t.after(()=>{ delete globalThis.window; delete globalThis.document })
  const actions=[], drags=[], zoom=[], shots=[]
  const rig={drag:(x,y)=>drags.push([x,y]),dolly:z=>zoom.push(z),select:()=>actions.push('reset')}
  const battle={
    armed:true,target:{x:0,y:0},
    aim(x,y) { this.target={x,y} },
    fire() { shots.push(this.target); this.pulse=true },
    cancelPulse() { this.pulse=false },
  }
  const input=new Input({surface,rig,battle,active:()=>true,action:code=>actions.push(code)})
  return {input,surface,stick,fire,gas,battle,actions,drags,zoom,shots}
}

test('hover and primary press aim in canvas coordinates, other buttons orbit',t=>{
  const {input,surface,battle,actions,drags,zoom,shots}=setup(t)
  surface.send('pointermove',{clientX:70,clientY:35})
  assert.deepEqual(battle.target,{x:-.5,y:.5})
  assert.equal(shots.length,0)
  surface.send('pointerdown',{clientX:170,clientY:85})
  surface.send('pointermove',{clientX:20,clientY:10})
  assert.deepEqual(shots,[{x:.5,y:-.5}])
  assert.deepEqual(battle.target,{x:-1,y:1})
  assert.ok(input.held('KeyL'))
  surface.send('pointerup')
  assert.ok(!input.held('KeyL'))
  for(const button of [1,2]) {
    surface.send('pointerdown',{button})
    surface.send('pointermove',{clientX:130,clientY:55})
    surface.send('pointerup')
  }
  surface.send('wheel',{deltaY:2,deltaMode:1})
  surface.send('dblclick')
  assert.deepEqual(actions,[])
  assert.deepEqual(zoom,[32])
  assert.deepEqual(battle.target,{x:-1,y:1})
  battle.armed=false
  surface.send('pointerdown')
  surface.send('pointermove',{clientX:110})
  surface.send('dblclick')
  assert.deepEqual(drags,[[10,-5],[10,-5],[-10,0]])
  assert.deepEqual(actions,['reset'])
  assert.equal(shots.length,1)
})

test('pinch and cancelled shots preserve independent steering and throttle touches',t=>{
  const {input,surface,stick,gas,fire,shots,zoom,battle}=setup(t)
  const touch={pointerType:'touch'}
  stick.send('pointerdown',{...touch,pointerId:3,clientX:190})
  gas.send('pointerdown',{...touch,pointerId:4})
  surface.send('pointerdown',touch)
  assert.ok(input.held('KeyL'))
  surface.send('pointerdown',{...touch,pointerId:2,clientX:160})
  surface.send('pointermove',{...touch,pointerId:2,clientX:180})
  assert.equal(shots.length,1)
  assert.deepEqual(zoom,[-72])
  assert.equal(battle.pulse,false)
  assert.ok(!input.held('KeyL'))
  fire.send('pointerdown',{...touch,pointerId:5})
  assert.ok(input.held('KeyL'))
  fire.send('pointercancel',{pointerId:5})
  assert.equal(shots.length,2)
  assert.equal(battle.pulse,false)
  assert.ok(!input.held('KeyL'))
  assert.equal(input.read().turn,1)
  assert.equal(input.read().throttle,1)
})

test('keyboard, pen and HUD release independently and clear on blur',t=>{
  const {input,surface,fire,actions,shots}=setup(t)
  window.send('keydown',{code:'KeyG'})
  window.send('keydown',{code:'KeyL'})
  window.send('keydown',{code:'KeyL',repeat:true})
  assert.deepEqual(actions,['KeyG','KeyL'])
  assert.ok(input.held('KeyL'))
  surface.send('pointerdown',{pointerType:'pen'})
  window.send('keyup',{code:'KeyL'})
  assert.ok(input.held('KeyL'))
  surface.send('lostpointercapture')
  assert.ok(!input.held('KeyL'))
  fire.send('pointerdown')
  window.send('blur')
  assert.ok(!input.held('KeyL'))
  surface.send('pointerdown')
  input.clear()
  assert.ok(!input.held('KeyL'))
  assert.equal(shots.length,3)
})

test('right stick aims while armed and Y fires once per press without affecting flight',t=>{
  const {input,battle,shots,drags}=setup(t)
  const gamepad={...pad,index:0,axes:[1,-1,.8,-.4],buttons:pad.buttons.slice()}
  gamepad.buttons[3]={value:1}
  navigator.getGamepads=()=>[gamepad]
  t.after(()=>{ delete navigator.getGamepads })
  window.send('gamepadconnected',{gamepad})
  input.pollPad(.05)
  input.pollPad(.05)
  assert.equal(shots.length,1)
  assert.ok(input.held('KeyL'))
  assert.ok(battle.target.x>0 && battle.target.y>0)
  assert.equal(input.read().turn,1)
  assert.equal(input.read().pitch,1)
  assert.equal(drags.length,0)
  input.clear()
  input.pollPad(.05)
  assert.ok(!input.held('KeyL'))
  gamepad.buttons[3].value=0
  input.pollPad(.05)
  gamepad.buttons[3].value=1
  input.pollPad(.05)
  assert.equal(shots.length,2)
  battle.armed=false
  input.pollPad(.05)
  assert.ok(!input.held('KeyL'))
  assert.equal(drags.length,1)
  window.send('gamepaddisconnected',{gamepad})
  assert.equal(input.pad,null)
})
