import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { Box3, Group, Matrix4, PerspectiveCamera, Triangle, Vector3 } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { Rig, shots } from '../src/camera.js'
import { Flight } from '../src/flight.js'

// Load the actual silhouette in Vehicle's local frame. Textures need no decoding.
const bytes = readFileSync(new URL('../public/supra.glb', import.meta.url))
const loader = new GLTFLoader().register(() => ({ name: 'geometry', loadTexture: async () => null }))
const { scene } = await loader.parseAsync(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length), '')
scene.rotation.y = Math.PI
scene.position.y = -0.65
scene.updateMatrixWorld(true)
const points = []
scene.traverse(mesh => {
  if (!mesh.isMesh) return
  const pos = mesh.geometry.getAttribute('position')
  for (let i = 0; i < pos.count; i++) {
    points.push(new Vector3().fromBufferAttribute(pos, i).applyMatrix4(mesh.matrixWorld))
  }
})
const bounds = new Box3().setFromPoints(points)
const exterior = [0, 1, 2, 4]
const screens = [[390, 844], [768, 1024], [1024, 1024], [1024, 768],
  [1440, 900], [1920, 1080], [844, 390], [2520, 1080]]

function setup(reduced = false) {
  const camera = new PerspectiveCamera(35, 1, 0.01, 100)
  const flight = new Flight()
  const body = new Group()
  const previous = globalThis.matchMedia
  let rig
  try {
    globalThis.matchMedia = () => ({ matches: reduced })
    rig = new Rig(camera)
  } finally {
    if (previous) globalThis.matchMedia = previous
    else delete globalThis.matchMedia
  }

  function update(dt = 0, aspect = 16 / 9, controls) {
    flight.update(dt, controls)
    body.quaternion.copy(flight.rotation)
    body.updateMatrixWorld()
    rig.update(dt, flight, body, aspect)
  }

  function projection() {
    const matrix = new Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
      .multiply(body.matrixWorld)
    const box = new Box3(), p = new Vector3()
    for (const point of points) box.expandByPoint(p.copy(point).applyMatrix4(matrix))
    return box
  }
  return { camera, flight, body, rig, update, projection }
}

const clip = new Box3(new Vector3(-1, -1, -1), new Vector3(1, 1, 1))

for (const mode of exterior) {
  test(`full-car framing on phones through ultrawide screens (${shots[mode].name})`, () => {
    const { rig, camera, update, projection } = setup()
    rig.select(mode, true)
    for (const [w, h] of screens) {
      update(0, w / h)
      const box = projection()
      const size = box.getSize(new Vector3())
      assert.ok(clip.containsBox(box), `${w}×${h} clips the model`)
      assert.ok(size.x > 0.4 && size.y > 0.2, `${w}×${h} car is too small`)
      assert.ok(camera.position.length() > 5 && camera.position.length() < 25)
      assert.ok(mode === 2 ? camera.position.z < 0 : camera.position.z > 0)
      if (mode === 1) assert.ok(Math.abs(camera.position.x) < 1e-6)
    }
  })
}

test('cinema completes a full orbit without clipping the nose or wing', () => {
  const { rig, update, projection } = setup()
  for (const [w, h] of [[390, 844], [768, 1024], [1920, 1080]]) {
    rig.select(4, true)
    const start = rig.azimuth
    for (let second = 1; second <= 32; second++) {
      for (let i = 0; i < 30; i++) update(1 / 30, w / h)
      assert.ok(clip.containsBox(projection()), `${w}×${h} at ${second}s`)
    }
    assert.ok(rig.azimuth - start > Math.PI * 2)
  }
})

test('steering, orbit gestures, close zoom and transitions keep the external camera clear', () => {
  const { rig, camera, body, update } = setup()
  for (const mode of exterior) {
    rig.select(mode)
    rig.drag(580, mode % 2 ? -1100 : 1100)
    rig.dolly(-10000)
    for (let i = 0; i < 120; i++) {
      update(1 / 60, 16 / 9, { turn: 1, pitch: 0.5, roll: -1, boost: true })
      const local = body.worldToLocal(camera.position.clone())
      assert.ok(bounds.distanceToPoint(local) > 1)
      const aim = new Vector3(0, mode === 1 ? 0.27 : -0.035, 0.2)
      body.localToWorld(aim).project(camera)
      assert.ok(Math.hypot(aim.x, aim.y) < 1e-6)
    }
  }
})

test('cockpit stays attached to the driver, including during motion and look-around', () => {
  const { rig, camera, body, update } = setup()
  rig.select(3)
  update()
  const seat = camera.position.clone()
  assert.ok(rig.cockpit && bounds.containsPoint(seat) && seat.x < 0 && seat.y > 0)
  const face = new Triangle(), closest = new Vector3()
  let clearance = Infinity
  scene.traverse(mesh => {
    if (!mesh.isMesh) return
    const { index, attributes } = mesh.geometry
    for (let i = 0; i < index.count; i += 3) {
      face.a.fromBufferAttribute(attributes.position, index.getX(i)).applyMatrix4(mesh.matrixWorld)
      face.b.fromBufferAttribute(attributes.position, index.getX(i + 1)).applyMatrix4(mesh.matrixWorld)
      face.c.fromBufferAttribute(attributes.position, index.getX(i + 2)).applyMatrix4(mesh.matrixWorld)
      face.closestPointToPoint(seat, closest)
      clearance = Math.min(clearance, closest.distanceTo(seat))
    }
  })
  assert.ok(clearance > 0.1, 'driver camera should be clear of seats, headliner and glass')
  rig.drag(5000, -5000)
  rig.dolly(10000)
  body.position.set(0.05, -0.03, 0)
  update(1, 390 / 844, { turn: 1, pitch: 1, roll: 1 })
  assert.ok(body.worldToLocal(camera.position.clone()).distanceTo(seat) < 1e-6)
  assert.ok(Math.abs(rig.azimuth) < Math.PI / 2 && camera.fov <= 100)
  rig.select(1)
  update()
  assert.ok(!rig.cockpit && camera.position.length() > 5)
})

test('reset restores framing after camera gestures and a boosted turn', () => {
  const { rig, flight, camera, update } = setup()
  update()
  const origin = camera.matrixWorld.clone(), lens = camera.projectionMatrix.clone()
  rig.select(4)
  rig.drag(100, -80)
  rig.dolly(400)
  update(1, 1, { turn: -1, boost: true })
  assert.ok(!camera.matrixWorld.equals(origin) && !camera.projectionMatrix.equals(lens))
  flight.reset()
  rig.select(0, true)
  update()
  assert.ok(camera.matrixWorld.equals(origin) && camera.projectionMatrix.equals(lens))
})

test('reduced motion suppresses camera drift and switches shots immediately', () => {
  const { rig, camera, update } = setup(true)
  update()
  const origin = camera.matrixWorld.clone()
  update(3)
  assert.ok(camera.matrixWorld.equals(origin))
  rig.select(2)
  update()
  assert.ok(camera.position.z < 0)
})
