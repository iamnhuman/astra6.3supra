import {
  DynamicDrawUsage, Euler, Frustum, InstancedBufferAttribute, InstancedMesh, MathUtils, Matrix4, Quaternion, Sphere, Vector3,
} from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { createSatellite } from './satellite-model.js'
import { satelliteLOD, satelliteSilhouette } from './satellite-lod.js'

const CELL = 33, SILHOUETTE = 240
const levels = [
  {stride:1,range:185,spread:0,fade:40},
  {stride:2,range:390,spread:50,fade:50},
  {stride:4,range:900,spread:200,fade:110},
]
const rotation = new Euler()
const view = new Matrix4(), instance = new Matrix4()
const bounds = new Sphere(new Vector3(),3.9)
const relative = bounds.center
const full = []

function station(id,variant,x,y,z,yaw,tilt,roll) {
  const anchor = new Vector3(x,y,z)
  const pose = new Quaternion().setFromEuler(rotation.set(tilt,yaw,roll,'YXZ'))
  return {id,variant,anchor,pose,range:levels[2].range,fade:levels[2].fade,batch:null,instanceIndex:-1}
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

// Each 2³ block chooses one permanent child. Each 4³ block chooses
// one of those eight winners. No station is replaced as the eye approaches.
function child(x,y,z,stride) {
  let h = Math.imul(x,0xd168aaad)^Math.imul(y,0xaf723597)^Math.imul(z,0x9e3779b1)^stride
  h = Math.imul(h^(h>>>16),0x7feb352d)
  return (h^(h>>>15))&7
}

function cellAt(id,x,y,z,level) {
  // Hash integer cells, never camera axes, flight speed or elapsed time.
  // At most 30% jitter leaves a gap between neighbouring seven-metre spans.
  let seed = Math.imul(x,73856093)^Math.imul(y,19349663)^Math.imul(z,83492791)^0x519ba37f
  function random() {
    seed=(seed+0x6d2b79f5)|0
    let h=Math.imul(seed^(seed>>>15),seed|1)
    h^=h+Math.imul(h^(h>>>7),h|61)
    return ((h^(h>>>14))>>>0)/4294967296
  }
  const item = station(id,Math.floor(random()*3),
    CELL*(x+.6*random()-.3), CELL*(y+.6*random()-.3), CELL*(z+.6*random()-.3),
    2.55*random()-.93, .91*random()-.48,1.58*random()-.79)
  if (item.anchor.lengthSq()<18**2 || landmarks.some(p=>p.anchor.distanceToSquared(item.anchor)<14**2)) return
  if (z===-1 && Math.abs(item.anchor.x)<5 && Math.abs(item.anchor.y)<3) return
  // Stagger fades across the horizon instead of revealing concentric rings.
  // Distances stay stable even after leaving and returning to this volume.
  item.range=level.range-level.spread*random()
  item.fade=level.fade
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
    shader.vertexShader = 'attribute float stationFade; varying float vStationFade;\n'+
      shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vStationFade = stationFade;')
    shader.fragmentShader = 'varying float vStationFade;\n'+
      shader.fragmentShader.replace('#include <opaque_fragment>', '#include <opaque_fragment>\n gl_FragColor.a *= vStationFade;')
  }
  function batch(geometry,finish,min,max) {
    // One station per disjoint block. If a station is in range, its whole
    // block lies within one block diagonal of that sphere, even in cockpit.
    let capacity = landmarks.length
    for (const {stride,range} of levels) if (range>min) {
      const radius = Math.min(range,max)/(CELL*stride)+Math.sqrt(3)
      capacity += Math.ceil(4*Math.PI*radius**3/3)
    }
    if (finish===distant) {
      geometry = geometry.clone()
      const opacity = new InstancedBufferAttribute(new Float32Array(capacity),1)
      geometry.setAttribute('stationFade',opacity.setUsage(DynamicDrawUsage))
    }
    const mesh = new InstancedMesh(geometry,finish,capacity)
    mesh.count=0
    mesh.frustumCulled=false
    mesh.instanceMatrix.setUsage(DynamicDrawUsage)
    scene.add(mesh)
    return mesh
  }
  const near = small ? 53 : 73
  return {body,threshold:near**2,
    close:batch(full[variant],material,0,near),
    far:batch(satelliteLOD(variant),distant,near,SILHOUETTE),
    silhouette:batch(satelliteSilhouette(variant),distant,SILHOUETTE,levels[2].range)}
}

function upload(attribute,count) {
  attribute.clearUpdateRanges()
  attribute.addUpdateRange(0,count*attribute.itemSize)
  attribute.needsUpdate=true
}

export class SatelliteField {
  constructor(scene,small) {
    this.types = [0,1,2].map(id=>batches(scene,id,small))
    this.batches = this.types.flatMap(t=>[t.close,t.far,t.silhouette])
    this.frustum = new Frustum()
    this.removed = new Set()
    this.sites = []
    this.visible = []
    this.landmarks = landmarks.map(s=>({...s}))
    this.grid = new Vector3(Infinity,Infinity,Infinity)
    this.populate(new Vector3())
  }

  // Reconstruct the same volume after a U-turn. A destroyed station stays
  // absent even after its cell has left the working set and been rebuilt.
  populate(origin) {
    const i=Math.round(origin.x/CELL), j=Math.round(origin.y/CELL), k=Math.round(origin.z/CELL)
    if (this.grid.x===i && this.grid.y===j && this.grid.z===k) return
    this.grid.set(i,j,k)
    const previous = new Map(this.sites.map(s=>[s.id,s]))
    this.sites=this.landmarks.slice()
    for (const level of levels) {
      const {stride,range}=level
      // Include the origin's motion to any corner of its current cell
      // and the per-axis station jitter before clipping whole blocks.
      const limit = range+CELL*Math.sqrt(3)/2
      const span = limit/CELL+.3
      for (let x=Math.floor((i-span)/stride);x<=Math.floor((i+span)/stride);x++)
        for (let y=Math.floor((j-span)/stride);y<=Math.floor((j+span)/stride);y++)
          for (let z=Math.floor((k-span)/stride);z<=Math.floor((k+span)/stride);z++) {
            // Leave the representative to its coarser level.
            const index=(x&1)+2*(y&1)+4*(z&1)
            if (stride<4 && index===child(x>>1,y>>1,z>>1,stride*2)) continue
            let a=x, b=y, c=z
            for (let n=stride;n>1;n/=2) {
              const selected=child(a,b,c,n)
              a=2*a+(selected&1)
              b=2*b+((selected>>1)&1)
              c=2*c+(selected>>2)
            }
            if ((a-i)**2+(b-j)**2+(c-k)**2>(limit/CELL+.3*Math.sqrt(3))**2) continue
            const id=a+':'+b+':'+c
            const s=previous.get(id) ?? cellAt(id,a,b,c,level)
            if (!s) continue
            const p=s.anchor
            if ((p.x-i*CELL)**2+(p.y-j*CELL)**2+(p.z-k*CELL)**2>limit**2) continue
            this.sites.push(s)
          }
    }
  }

  hide() {
    for (const s of this.visible) {
      s.batch=null
      s.instanceIndex=-1
    }
    this.visible.length=0
    for (const batch of this.batches) {
      batch.count=0
      batch.visible=false
    }
  }

  draw(origin,camera) {
    this.hide()
    this.frustum.setFromProjectionMatrix(view.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
    for (const s of this.sites) {
      if (this.removed.has(s.id)) continue
      relative.subVectors(s.anchor,origin)
      const dist=Math.max(relative.lengthSq(),relative.distanceToSquared(camera.position))
      const {fade=40,range=185}=s
      if (dist>=range**2 || !this.frustum.intersectsSphere(bounds)) continue
      const type=this.types[s.variant]
      const batch=dist<type.threshold ? type.close : dist<SILHOUETTE**2 ? type.far : type.silhouette
      instance.makeRotationFromQuaternion(s.pose).setPosition(relative)
      s.batch=batch
      s.instanceIndex=batch.count
      this.visible.push(s)
      const opacity=batch.geometry.attributes.stationFade
      if (opacity) opacity.setX(batch.count,1-MathUtils.smoothstep(Math.sqrt(dist),range-fade,range))
      batch.setMatrixAt(batch.count++,instance)
    }
    for (const batch of this.batches) {
      if (!batch.count) continue
      batch.visible=true
      upload(batch.instanceMatrix,batch.count)
      const opacity=batch.geometry.attributes.stationFade
      if (opacity) upload(opacity,batch.count)
    }
  }
}
