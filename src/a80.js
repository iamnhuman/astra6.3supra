import { BufferAttribute, BufferGeometry, Group, MathUtils, Mesh, Vector3 } from 'three'
import { decal, rotor, sidewall, wheelUV } from './wheel-detail.js'

// In the source GLB, left and right parts share a mesh. Keep all original
// vertices, normals, UVs and baked occlusion but give each side its own pivot.
function separate(mesh, fixture, add) {
  const {attributes,index} = mesh.geometry
  const local = fixture.matrixWorld.clone().invert().multiply(mesh.matrixWorld)
  const point = new Vector3()
  const sides = [[],[]]
  for (let i=0;i<index.count;i+=3) {
    point.fromBufferAttribute(attributes.position,index.getX(i)).applyMatrix4(local)
    sides[point.x>0 ? 1 : 0].push(index.getX(i),index.getX(i+1),index.getX(i+2))
  }
  for (const [i,triangles] of sides.entries()) {
    if (!triangles.length) continue
    const geometry = new BufferGeometry()
    const ids = [...new Set(triangles)]
    const remap = new Map(ids.map((id,j)=>[id,j]))
    geometry.setIndex(triangles.map(id=>remap.get(id)))
    for (const [name,attr] of Object.entries(attributes)) {
      const size = attr.itemSize
      const stride = attr.isInterleavedBufferAttribute ? attr.data.stride : size
      const offset = attr.isInterleavedBufferAttribute ? attr.offset : 0
      const array = new attr.array.constructor(ids.length*size)
      for (let j=0;j<ids.length;j++) {
        for (let k=0;k<size;k++) array[j*size+k]=attr.array[ids[j]*stride+offset+k]
      }
      geometry.setAttribute(name,new BufferAttribute(array,size,attr.normalized))
    }
    geometry.applyMatrix4(local)
    const part = new Mesh(geometry,mesh.material)
    part.name=mesh.name+(i?'_L':'_R')
    part.castShadow=mesh.castShadow
    part.receiveShadow=mesh.receiveShadow
    add(part,i?1:-1,point.z>0)
  }
  mesh.removeFromParent()
}

// The rims have five degrees of negative camber. Rotate the wheel inside the
// canted hub, with each caliper following steering but never spinning.
export function finishA80(fixture,meshes,materials) {
  const hubs = []
  for (const front of [true,false]) for (const side of [-1,1]) {
    const steering = new Group(), hub = new Group(), spin = new Group()
    steering.position.set(.739*side,.3706,front?1.3037:-1.2413)
    steering.name = (front?'front':'rear')+(side>0?'Left':'Right')
    hub.rotation.z = side*MathUtils.degToRad(5)
    fixture.add(steering)
    steering.add(hub)
    hub.add(spin)
    hubs.push({steering,hub,spin,front,side})
  }
  fixture.updateWorldMatrix(true,true)
  const tyre=materials.get('Scene_-_Root.004'), disc=materials.get('tormoz1.001')
  tyre.map=decal(512,512,sidewall)
  tyre.color.setHex(0x222328)
  tyre.roughness=.71
  disc.map=decal(512,512,rotor)
  disc.roughness=.32
  disc.color.setHex(0xbac4cd)
  const caliper=materials.get('tormoz2.001')
  caliper.color.setHex(0xd3210c)
  caliper.metalness=.38
  caliper.roughness=.255

  const amber=materials.get('esta80_blinker_l')
  const signals=[amber,amber.clone()]
  for(const lamp of signals) {
    lamp.color.setHex(0xa03b0c)
    lamp.emissive.setHex(0xff5201)
    lamp.emissiveIntensity=0
  }
  for(const mesh of meshes) {
    if (mesh.material===amber) {
      separate(mesh,fixture,(part,side)=>{
        part.material=signals[side>0?1:0]
        fixture.add(part)
      })
    } else if (mesh.name.startsWith('esta80_fender_') && mesh.material.name==='esta80_signal_R') {
      mesh.material=signals[mesh.name.includes('fender_L_')?1:0]
    } else if (/^(esta80_wheel_|wheel_pl|3_Wheel)/.test(mesh.name)) {
      separate(mesh,fixture,(part,side,front)=>{
        const {hub,spin}=hubs.find(item=>item.side===side && item.front===front)
        const fixed=['tormoz2.001','.023','glossBlack.001'].includes(part.material.name)
        const pivot=fixed?hub:spin
        fixture.add(part)
        pivot.attach(part)
        if (part.material===tyre) wheelUV(part,.818)
        if (part.material===disc) wheelUV(part,.425)
      })
    }
  }
  return {
    hubs,
    update(dt,flight,controls,rig) {
      for (const {front,steering,spin,side} of hubs) {
        if (!rig.reduced) spin.rotation.x += dt*.29*flight.speed
        if (front) {
          const limit = controls.turn*side < 0 ? .146 : .127
          steering.rotation.y = MathUtils.damp(steering.rotation.y,-controls.turn*limit,9,dt)
        }
      }
      const blink = rig.reduced || flight.time%.69 < .38
      signals[0].emissiveIntensity=controls.turn>.18 && blink ? 2.85 : 0
      signals[1].emissiveIntensity=controls.turn<-.18 && blink ? 2.85 : 0
    },
  }
}
