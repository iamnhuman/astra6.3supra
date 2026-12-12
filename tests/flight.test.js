import assert from 'node:assert/strict'
import test from 'node:test'
import { Vector3 } from 'three'
import { Flight } from '../src/flight.js'

function near(actual, expected, epsilon = 1e-8) {
  assert.ok(Math.abs(actual - expected) < epsilon, `${actual} ≠ ${expected} ± ${epsilon}`)
}

test('coast carries the landscape past the car along the orbital arc', () => {
  const f = new Flight().update(60)
  near(f.altitude, 420)
  near(f.speed, 7.66)
  near(f.distance, f.speed * 60)
  const below = new Vector3(0, 1, 0).applyQuaternion(f.worldRotation)
  near(below.x, 0)
  near(below.z, Math.sin(f.distance / (6371 + f.altitude)))
})

test('right turn banks to the right, drifts left, then coasts on the new heading', () => {
  const f = new Flight().update(1, { turn: 1 })
  assert.ok(f.yaw < 0 && f.roll < 0 && f.slip < -1)
  assert.ok(new Vector3(0, 0, -1).applyQuaternion(f.rotation).x > 0.9)
  f.update(4)
  near(f.heading, 92, 0.01)
  near(f.roll, 0)
  near(f.slip, 0, 1e-5)
  assert.ok(f.velocity.x > 7.6)
})

test('manual bank does not steer, and releasing controls restores level flight', () => {
  const f = new Flight().update(2, { roll: -1 })
  assert.ok(f.roll > 1 && f.roll < Math.PI / 2)
  near(f.heading, 0)
  near(f.velocity.x, 0)
  f.update(4)
  near(f.roll, 0)
})

test('throttle sets coasting speed, boost is temporary, brake overrides boost', () => {
  const f = new Flight().update(3, { throttle: 1 })
  near(f.update(2).speed, 16, 1e-4)
  near(f.update(3, { boost: true }).speed, 30, 0.001)
  near(f.update(4).speed, 16, 0.001)
  f.update(5, { boost: true, throttle: -1 })
  near(f.speed, 0, 0.001)
  near(f.thrust, -1)
  near(f.boost, 0)
})

test('pitch moves the altimeter at 0.34 km/s and from rest, then restores coasting speed',()=>{
  for (const speed of [0,.34]) for (const pitch of [-1,1]) {
    const flight=new Flight().update((7.66-speed)/8,{throttle:-1}).update(4)
    flight.altitude=435
    near(flight.speed,speed,.001)
    flight.update(.5,{pitch})
    assert.ok((flight.altitude-435)*pitch>.1)
    flight.update(1.5,{pitch})
    assert.ok((flight.altitude-435)*pitch>3)
    assert.ok(flight.velocity.y*pitch>3)
    flight.update(4)
    near(flight.speed,speed,.001)
  }
})

test('braking overrides pitch assist and holding level does not move a stopped car',()=>{
  const flight=new Flight().update(5,{throttle:-1})
  const altitude=flight.altitude
  flight.update(2,{pitch:-1,throttle:-1}).update(2)
  near(flight.altitude,altitude,.0001)
  near(flight.speed,0,.0001)
})

test('stabilization restores cruise speed and levels the car without resetting the flight', () => {
  const controls = { turn: -1, roll: -1, pitch: 1, throttle: 1, boost: true }
  const f = new Flight().update(1, controls)
  assert.ok(f.altitude > 420 && f.velocity.y > 0)
  f.update(4, { ...controls, stabilize: true })
  near(f.speed, 7.66, 1e-5)
  near(f.velocity.y, 0, 1e-6)
  near(f.roll, 0)
  near(f.pitch, 0)
  assert.ok(f.heading > 260 && f.heading < 280 && f.altitude > 420)
})

test('the upper altitude limit levels the car and permits immediate descent', () => {
  const f = new Flight().update(180, { pitch: 1, throttle: 1, boost: true })
  assert.ok(f.altitude <= 2000)
  near(f.altitude, 2000, 0.1)
  near(f.pitch, 0, 1e-4)
  f.update(2, { pitch: -1 })
  assert.ok(f.altitude < 1990)
})

function descend(controls, hz = 60, f = new Flight()) {
  if (!controls) f.toggleDive()
  let previous
  for (let frame = 0; frame < hz * 50 && !f.entering; frame++) {
    previous = f.altitude
    f.update(1 / hz, controls)
  }
  assert.ok(f.entering && !f.diving)
  assert.ok(previous > 120 && f.altitude <= 120, 'entry must start on crossing 120 km')
  assert.ok(f.burnTime < 1 / hz)
  return f
}

test('holding nose down reaches the atmosphere, and boost shortens the descent', () => {
  const cruise = descend({ pitch: -1 })
  const boosted = descend({ pitch: -1, throttle: 1, boost: true })
  assert.ok(boosted.time < cruise.time && boosted.speed > cruise.speed)
  assert.ok(boosted.velocity.y < 0 && cruise.velocity.y < 0)
})

test('automatic dive can be cancelled before atmospheric entry', () => {
  for (const input of [null, { stabilize: true }, { pitch: 1 }, { throttle: -1 }]) {
    const f = new Flight()
    f.toggleDive()
    f.update(2)
    assert.ok(f.diving && f.altitude < 420 && f.boost > 0.9)
    if (input) f.update(1 / 60, input)
    else f.toggleDive()
    assert.equal(f.diving, false)
    f.update(20)
    assert.ok(!f.entering && f.altitude > 120 && f.heat === 0)
  }
})

function checkRestart(f) {
  const fresh = new Flight()
  for (const key of ['diving', 'entering', 'burnTime', 'heat', 'breakup', 'altitude', 'speed',
    'time', 'distance', 'pitch', 'roll', 'yaw', 'heading', 'slip', 'boost', 'thrust']) {
    assert.equal(f[key], fresh[key], key)
  }
  assert.deepEqual(f.velocity, fresh.velocity)
  near(f.rotation.angleTo(fresh.rotation), 0)
  near(f.worldRotation.angleTo(fresh.worldRotation), 0)
}

test('entry heats, slows and destroys the car before a fresh orbit at seven seconds', () => {
  const f = descend()
  const initialSpeed = f.speed
  f.update(2 - f.burnTime)
  assert.ok(f.heat > 0 && f.heat < 1 && f.speed < initialSpeed)
  const altitude = f.altitude
  f.update(2.5)
  near(f.heat, 1)
  near(f.breakup, 0)
  assert.ok(f.altitude < altitude)
  f.update(0.65)
  assert.ok(f.breakup > 0 && f.breakup < 1)
  f.update(0.65)
  near(f.breakup, 1)
  f.update(1.19)
  assert.ok(f.entering && f.altitude > 0)
  f.update(0.01)
  checkRestart(f)
  descend(undefined, 60, f)
  assert.ok(f.entering, 'the next dive should work after an automatic restart')
})

test('entry ignores flight inputs, freezes on pause and permits a manual reset', () => {
  const f = descend()
  const reference = descend()
  f.toggleDive()
  f.update(2, { turn: 1, throttle: 1, pitch: 1, boost: true, roll: -1 })
  f.update(3, { stabilize: true })
  reference.update(2).update(3)
  assert.deepEqual(f, reference)
  const paused = structuredClone(f)
  f.update(0, { pitch: -1 })
  assert.deepEqual(structuredClone(f), paused)
  checkRestart(f.reset())
})

test('entry timing and trajectory agree at 30 and 144 Hz', () => {
  function sample(hz) {
    const f = descend(undefined, hz)
    const crossing = f.time - f.burnTime
    for (let frame = 0; frame < 5 * hz; frame++) f.update(1 / hz)
    return { crossing, f }
  }
  const a = sample(30)
  const b = sample(144)
  near(a.crossing, b.crossing, 1 / 120)
  near(a.f.altitude, b.f.altitude, 0.2)
  near(a.f.speed, b.f.speed, 0.05)
  near(a.f.breakup, b.f.breakup, 0.04)
})

test('the same maneuver at 30 and 144 Hz yields comparable flight paths', () => {
  function maneuver(hz) {
    const f = new Flight()
    for (const keys of [{ turn: 1, pitch: 0.45, throttle: 1 }, { boost: true, turn: -0.5 }, {}]) {
      for (let i = 0; i < hz; i++) f.update(1 / hz, keys)
    }
    return f
  }
  const a = maneuver(30)
  const b = maneuver(144)
  near(a.distance, b.distance, 0.02)
  near(a.altitude, b.altitude, 0.02)
  near(a.heading, b.heading, 0.001)
  near(a.worldRotation.angleTo(b.worldRotation), 0, 1e-5)
  near(a.worldRotation.length(), 1)
})

test('reset restores the initial trajectory and keeps quaternion references valid', () => {
  const f = new Flight()
  const { rotation, worldRotation } = f
  f.update(5, { turn: 1, pitch: -1, boost: true }).reset()
  assert.equal(f.rotation, rotation)
  assert.equal(f.worldRotation, worldRotation)
  near(worldRotation.w, 1)
  near(rotation.w, 1)
  near(f.time, 0)
  near(f.distance, 0)
  near(f.update(1).distance, 7.66)
})

test('a satellite impact takes speed off the car and flight assist restores cruise',()=>{
  const f=new Flight()
  const cruise=f.speed
  f.impact(18)
  assert.ok(f.speed<cruise && f.speed>cruise*.7)
  assert.equal(f.velocity.length(),f.speed)
  assert.equal(f.impactTime,0)
  f.update(0)
  assert.equal(f.impactTime,0)
  f.update(2)
  assert.ok(Math.abs(f.speed-cruise)<.001)
  assert.equal(f.altitude,420)
  f.reset()
  assert.equal(f.impulse,0)
})
