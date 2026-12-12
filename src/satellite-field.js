import {
  DynamicDrawUsage, Euler, Frustum, InstancedMesh, Matrix4, Quaternion, Sphere, Vector3,
} from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { createSatellite } from './satellite-model.js'
import { satelliteLOD } from './satellite-lod.js'

const CELL = 33, RANGE = 185
const span = Math.ceil(RANGE/CELL)
const rotation = new Euler()
const view = new Matrix4(), instance = new Matrix4()
const bounds = new Sphere(new Vector3(),3.9)
const relative = bounds.center
const full = []

function station(id,variant,x,y,z,yaw,tilt,roll) {
  const anchor = new Vector3(x,y,z)
  const pose = new Quaternion().setFromEuler(rotation.set(tilt,yaw,roll,'YXZ'))
  return {id,variant,anchor,pose}
}

// The same landmarks are present whether the driver starts in orbit view,
// looks out of the cabin or switches to the chase camera.
const landmarks = [
  station('relay',0,0,.16,-48,.09,.1,-.14),
  station('scope',1,-23,-1.1,-21,.76,.05,.19),
  station('twins',2,-45,-14,-29,.85,-.1,-.34),
  station('dawn',2,8,-3.6,-29,-.35,.06,.29),
  station('titan',1,-9,1.6,-62,.18,.22,-.39),
  station('dusk',0,-28,-6.5,-52,.57,-.17,-.18),
  station('zenith',1,24,8,6,-1.97,.16,.44),
]

function cellAt(x,y,z) {
  // Hash integer cells, never camera axes, flight speed or elapsed time.
  // At most 30% jitter leaves a gap between neighbouring seven-metre spans.
  let seed = Math.imul(x,73856093)^Math.imul(y,19349663)^Math.imul(z,83492791)^0x519ba37f
  function random() {
    seed=(seed+0x6d2b79f5)|0
    let h=Math.imul(seed^(seed>>>15),seed|1)
    h^=h+Math.imul(h^(h>>>7),h|61)
    return ((h^(h>>>14))>>>0)/4294967296
  }
  const item = station(x+':'+y+':'+z,Math.floor(random()*3),
    CELL*(x+.6*random()-.3), CELL*(y+.6*random()-.3), CELL*(z+.6*random()-.3),
    2.55*random()-.93, .91*random()-.48,1.58*random()-.79)
  if (item.anchor.lengthSq()<18**2 || landmarks.some(p=>p.anchor.distanceToSquared(item.anchor)<14**2)) return
  if (z===-1 && Math.abs(item.anchor.x)<5 && Math.abs(item.anchor.y)<3) return
  return item
}

// Compact the intact satellites by model and distance. Only a wreck needs
// individual meshes with independent pivots and angular velocities.
function batches(scene,variant,small) {
  const body = createSatellite(variant)
  full[variant] ??= mergeGeometries(body.children.map(part=>{
    part.updateMatrix()
    return part.geometry.clone().applyMatrix4(part.matrix)
  }))
  const material = body.children[0].material
  const distant = material.clone()
  distant.transparent = true
  distant.onBeforeCompile = shader=>{
    shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>',`
      #include <opaque_fragment>
      float fromCar = length(mat3(viewMatrix)*cameraPosition-vViewPosition);
      gl_FragColor.a *= 1. - smoothstep(145.,${RANGE}.,max(fromCar,length(vViewPosition)));
    `)
  }
  function batch(geometry,finish) {
    // Also covers very wide cockpit views without reallocating GPU buffers.
    const mesh = new InstancedMesh(geometry,finish,(2*span+1)**3+landmarks.length)
    mesh.count=0
    mesh.frustumCulled=false
    mesh.instanceMatrix.setUsage(DynamicDrawUsage)
    scene.add(mesh)
    return mesh
  }
  return {body, close:batch(full[variant],material), far:batch(satelliteLOD(variant),distant),
    threshold:small ? 53**2 : 73**2}
}

export class SatelliteField {
  constructor(scene,small) {
    this.types = [0,1,2].map(id=>batches(scene,id,small))
    this.frustum = new Frustum()
    this.removed = new Set()
    this.sites = []
    this.grid = new Vector3(Infinity,Infinity,Infinity)
    this.populate(new Vector3())
  }

  // Reconstruct the same volume after a U-turn. A destroyed station stays
  // absent even after its cell has left the working set and been rebuilt.
  populate(origin) {
    const i=Math.round(origin.x/CELL), j=Math.round(origin.y/CELL), k=Math.round(origin.z/CELL)
    if (this.grid.x===i && this.grid.y===j && this.grid.z===k) return
    this.grid.set(i,j,k)
    this.sites=landmarks.slice()
    const limit=(RANGE+CELL*.87)**2
    for (let x=i-span;x<=i+span;x++)
      for (let y=j-span;y<=j+span;y++)
        for (let z=k-span;z<=k+span;z++) {
          const s=cellAt(x,y,z)
          if (!s) continue
          const p=s.anchor
          if ((p.x-i*CELL)**2+(p.y-j*CELL)**2+(p.z-k*CELL)**2<limit) this.sites.push(s)
        }
  }

  hide() {
    for (const {close,far} of this.types) {
      close.count=far.count=0
      close.visible=far.visible=false
    }
  }

  draw(origin,camera) {
    this.hide()
    this.frustum.setFromProjectionMatrix(view.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
    for (const s of this.sites) {
      if (this.removed.has(s.id)) continue
      relative.subVectors(s.anchor,origin)
      const dist=Math.max(relative.lengthSq(),relative.distanceToSquared(camera.position))
      if (dist>RANGE**2 || !this.frustum.intersectsSphere(bounds)) continue
      const type=this.types[s.variant]
      const batch=dist<type.threshold ? type.close : type.far
      instance.makeRotationFromQuaternion(s.pose).setPosition(relative)
      batch.setMatrixAt(batch.count++,instance)
    }
    for (const {close,far} of this.types) for (const batch of [close,far]) {
      if (!batch.count) continue
      batch.visible=true
      batch.instanceMatrix.clearUpdateRanges()
      batch.instanceMatrix.addUpdateRange(0,batch.count*16)
      batch.instanceMatrix.needsUpdate=true
    }
  }
}
