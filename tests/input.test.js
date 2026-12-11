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
