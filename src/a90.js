import {
  BoxGeometry, LinearFilter, MathUtils,
  Mesh, MeshStandardMaterial, PlaneGeometry, Vector3,
} from 'three'
import { circle, decal, rotor, sidewall, wheelUV } from './wheel-detail.js'

// The GLB stores the two axle pivots in metres. Tyres, machined spokes, hubs
// and discs rotate together, while the calipers stay on the suspension.
const column = new Vector3(0, -.31, .95).normalize()

function tailPlate(model) {
  const map = decal(1024,224,c=>{
    c.fillStyle='#090b0f'
    c.fillRect(0,0,1024,224)
    c.strokeStyle='#9da5ae'
    c.lineWidth=6
    c.beginPath()
    if (c.roundRect) c.roundRect(8,8,1008,208,17)
    else c.rect(8,8,1008,208)
    c.stroke()
    c.fillStyle='#da1522'
    c.fillRect(160,52,146,120)
    c.font='italic 900 100px Arial,sans-serif'
    c.fillStyle='#f5f8ff'
    c.fillText('GR',79,148,202)
    c.font='italic 900 144px Arial,sans-serif'
    c.letterSpacing='12px'
    c.fillText('SUPRA',346,164,578)
    for (const x of [46,978]) {
      circle(c,x,112,12,'#464a54')
      circle(c,x,110,8,'#adb5bf')
      circle(c,x,110,4,'#22242b')
    }
  })
  const frame = new Mesh(new BoxGeometry(.497,.111,.025),
    new MeshStandardMaterial({color:0x111218,roughness:.35}))
  frame.name='bumper_R_plate_frame'
  frame.position.set(0,.57,-2.13)
  frame.rotation.set(-Math.atan(.34),Math.PI,0,'YXZ')
  const plate = new Mesh(new PlaneGeometry(.492,.108),
    new MeshStandardMaterial({map,metalness:.19,roughness:.27,emissive:0xffffff,
      emissiveMap:map,emissiveIntensity:.56}))
  plate.name='bumper_R_plate'
  plate.quaternion.copy(frame.quaternion)
  plate.position.set(0,0,.013).applyQuaternion(frame.quaternion).add(frame.position)
  model.add(frame,plate)
}

// The original dash shares an atlas with the HVAC controls. A thin live
// display fits the instrument recess without changing that atlas.
function cluster(model) {
  const map = decal(384,144,()=>{})
  map.generateMipmaps = false
  map.minFilter = LinearFilter
  const face = new Mesh(new PlaneGeometry(.149,.056),new MeshStandardMaterial({
    color:0x020305,roughness:.54,emissive:0xffffff,emissiveMap:map,emissiveIntensity:1.15,
  }))
  face.name='A90_instruments'
  face.position.set(-.404,.871,.148)
  face.rotation.set(-.211,Math.PI,0,'YXZ')
  face.visible=false
  model.add(face)
  const c = map.image.getContext('2d')
  let last = ''
  return (flight,visible)=>{
    face.visible=visible
    if (!visible) return
    const speed=flight.speed.toFixed(2)
    const load=Math.round(26*MathUtils.clamp(flight.speed/30,0,1))
    const state=speed+' '+load
    if (state===last) return
    last=state
    c.fillStyle='#03070e'
    c.fillRect(0,0,384,144)
    for(let i=0;i<26;i++) {
      c.fillStyle=i>=load?'#263042':i>20?'#ff3731':'#99dfff'
      c.fillRect(11+i*14,9,11,18)
    }
    c.font='italic bold 87px sans-serif'
    c.fillStyle='#f7fcff'
    c.textAlign='center'
    c.fillText(speed,177,116,214)
    c.font='bold 25px sans-serif'
    c.fillStyle='#a3d8ff'
    c.fillText('KM/S',324,115,77)
    map.needsUpdate=true
  }
}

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
  // The high stop lamp shares its source material with the running lights.
  const stop = tail.clone()
  stop.name='A90Stop'
  stop.emissiveIntensity=0
  model.getObjectByName('Chassis_TailLED_29').material=stop
  // The left and right indicators were exported as amber and wheel alloy.
  // Split their materials so a turn only illuminates the corresponding side.
  const left = materials.get('Signal')
  left.color.setHex(0x959a9e)
  left.emissive.setHex(0xff5803)
  left.emissiveIntensity=0
  const right = left.clone()
  right.name='SignalRight'
  model.getObjectByName('Chassis_BrushedAlloy_56').material=right
  const brake = materials.get('BrakeDisc'), tyre = materials.get('Tire')
  let instruments
  if (typeof document!=='undefined') {
    brake.map=decal(512,512,rotor)
    brake.color.setHex(0xb8bec6)
    brake.roughness=.365
    tyre.map=decal(512,512,sidewall)
    tyre.color.setHex(0x27272b)
    tyre.roughness=.64
    for(const axle of [front,rear]) {
      for(const mesh of axle.children) {
        if (mesh.material===brake) wheelUV(mesh,.35)
        if (mesh.material===tyre) wheelUV(mesh,.704)
      }
    }
    tailPlate(model)
    instruments=cluster(model)
  }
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
      const light = (rig.reduced || flight.time % .78 < .41) ? 3.2 : 0
      left.emissiveIntensity=turn<-.32 ? light : 0
      right.emissiveIntensity=turn>.32 ? light : 0
      instruments?.(flight,rig.cockpit)
      window.opacity = rig.cockpit ? .025 : .613
      const braking = Math.max(0, -flight.thrust)
      tail.emissiveIntensity = 1.65 + 4.9 * braking
      stop.emissiveIntensity = 5.5 * braking
    },
  }
}
