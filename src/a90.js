import { MathUtils, Vector3 } from 'three'

// The GLB stores the two axle pivots in metres. Tyres, machined spokes, hubs
// and discs rotate together, while the calipers stay on the suspension.
const column = new Vector3(0, -.31, .95).normalize()

export function buildA90(model) {
  const front = model.getObjectByName('FrontAxle')
  const rear = model.getObjectByName('RearAxle')
  const steering = model.getObjectByName('Steering')
  const materials = new Map()
  model.traverse(mesh => {
    if (!mesh.isMesh) return
    const mat = mesh.material
    mesh.castShadow = mesh.receiveShadow = !mat.transparent
    if (mat.transparent) {
      mat.depthWrite = false
      mat.forceSinglePass = true
    }
    if (mat.map) mat.map.anisotropy = 4
    materials.set(mat.name, mat)
  })
  const paintwork = materials.get('A90Paint')
  const window = materials.get('Window')
  const tail = materials.get('TailLED')
  materials.get('Projector').emissiveIntensity = 6.5
  materials.get('HeadLED').emissiveIntensity = 3.4
  const lamps = [], exhaust = []
  for (const side of [-1, 1]) {
    lamps.push(
      [.584*side, .600, 1.912, 0xc9e8ff, .37, 1],
      [.710*side, .595, 1.818, 0xb0ceff, .25, 1],
      [.412*side, .748, -2.10, 0xff0a02, .22, -1],
      [.615*side, .745, -2.05, 0xff0901, .29, -1],
    )
    exhaust.push([.509*side, .267, -2.14])
  }
  let turn = 0
  return {
    root: model, lamps, exhaust, seat: [.41, .40, .38],
    paint(hex, metal, rough) {
      paintwork.color.setHex(hex)
      paintwork.metalness = metal
      paintwork.roughness = rough
    },
    update(dt, flight, controls, rig) {
      if (!rig.reduced) {
        front.rotation.x += dt * .29 * flight.speed
        rear.rotation.x = front.rotation.x
      }
      turn = MathUtils.damp(turn, controls.turn * 1.3, 8, dt)
      steering.quaternion.setFromAxisAngle(column, turn)
      window.opacity = rig.cockpit ? .025 : .613
      tail.emissiveIntensity = 1.65 + 4.9 * Math.max(0, -flight.thrust)
    },
  }
}
