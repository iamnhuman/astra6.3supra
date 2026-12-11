import {
  AdditiveBlending, BufferAttribute, BufferGeometry, DoubleSide, Float32BufferAttribute, Group,
  InstancedBufferAttribute, InstancedBufferGeometry, Int16BufferAttribute, MathUtils, Matrix4,
  Mesh, PlaneGeometry, ShaderMaterial, Vector3,
} from 'three'
import plasmaVert from './shaders/entry.vert?raw'
import plasmaFrag from './shaders/entry.frag?raw'
import sparkVert from './shaders/embers.vert?raw'
import sparkFrag from './shaders/embers.frag?raw'
import debris from './shaders/debris.glsl?raw'
import shardVert from './shaders/shard.vert?raw'
import shardFrag from './shaders/shard.frag?raw'
import ablation from './shaders/ablation.glsl?raw'
import { ReentryFire } from './fire.js'
import { FIRST_PANEL_RELEASE, BURNOUT } from './flight.js'

// Extend the existing paint, glass and trim programs.
function addHeat(material, uniforms) {
  const original = material.onBeforeCompile
  const oldKey = material.customProgramCacheKey()
  material.customProgramCacheKey = () => oldKey + ':ablation'
  material.onBeforeCompile = function(program, renderer) {
    original.call(this,program,renderer)
    program.uniforms.entryHeat = uniforms.heat
    program.uniforms.entryLoss = uniforms.loss
    program.uniforms.panelLoss = uniforms.panelLoss
    program.uniforms.flameTime = uniforms.flameTime
    program.vertexShader = 'attribute vec4 restPoint; varying vec4 hullPoint;\n' +
      program.vertexShader.replace('#include <project_vertex>',
        '#include <project_vertex>\n hullPoint = restPoint * vec4(3.,3.,3.,1.);')
    program.fragmentShader = 'uniform float entryHeat, entryLoss, panelLoss, flameTime; varying vec4 hullPoint;\n' +
      program.fragmentShader.replace('#include <opaque_fragment>',ablation+'\n#include <opaque_fragment>')
  }
}

// Store the undamaged shape once. The cracks then stay on the metal when
// individual panels tumble. The fourth component marks the detached panels.
function mapHull(vehicle,meshes,parts) {
  vehicle.body.updateWorldMatrix(true,true)
  const inverse=new Matrix4().copy(vehicle.body.matrixWorld).invert()
  const local=new Matrix4(), point=new Vector3()
  const scale=32767/3 // normalized signed shorts cover ±3 metres
  const sources=[], owners=new Map()
  for(const part of parts) part.group.traverse(node=>owners.set(node,part))
  for(const mesh of meshes) {
    const part=owners.get(mesh)
    const position=mesh.geometry.attributes.position
    const rest=new Int16BufferAttribute(4*position.count,4,true)
    local.multiplyMatrices(inverse,mesh.matrixWorld)
    for(let i=0;i<position.count;i++) {
      point.fromBufferAttribute(position,i).applyMatrix4(local)
      const {x,y,z}=point
      rest.array[4*i]=Math.round(x*scale)
      rest.array[4*i+1]=Math.round(y*scale)
      rest.array[4*i+2]=Math.round(z*scale)
      rest.array[4*i+3]=part ? 32767 : 0
      // Pick points on the actual skin, excluding the cabin and engine bay.
      if(i%43===0 && (Math.abs(x)>.72 || Math.abs(z)>1.9 || y>.4)) {
        sources.push({x,y,z,part})
      }
    }
    mesh.geometry.setAttribute('restPoint',rest)
  }
  return sources
}

function stream(geometry, vertexShader, fragmentShader, uniforms) {
  const mesh = new Mesh(geometry,new ShaderMaterial({
    uniforms, vertexShader, fragmentShader,
    side:DoubleSide, transparent:true, forceSinglePass:true,
    depthWrite:false, blending:AdditiveBlending,
  }))
  mesh.frustumCulled = false
  mesh.renderOrder = 4
  return mesh
}

function sparks(count) {
  const sheet = new PlaneGeometry(2,2)
  const geometry = new InstancedBufferGeometry().copy(sheet)
  const seeds = new Float32Array(4*count)
  for (let i=0; i<seeds.length; i++) seeds[i] = Math.random()
  geometry.setAttribute('seed', new InstancedBufferAttribute(seeds,4))
  geometry.instanceCount = count
  sheet.dispose()
  return geometry
}

// Closed, ragged sheet with separate front, back and cut edges. The vertex
// shader bends and stretches this blank differently for each instance.
function shardGeometry() {
  const outline=[[-1,-.23],[-.6,-.92],[.13,-.64],[.78,-.95],[.68,-.35],
    [1,.47],[.37,.92],[-.14,.62],[-.81,.84],[-.68,.15]]
  const n=outline.length+1, vertices=[],indices=[]
  for(const z of [1,-1]) {
    vertices.push(0,0,z)
    for(const [x,y] of outline) vertices.push(x,y,z)
  }
  for(let a=1;a<n;a++) {
    const b=a===n-1 ? 1 : a+1
    indices.push(0,a,b,n,n+b,n+a,a,n+a,n+b,a,n+b,b)
  }
  const geometry=new InstancedBufferGeometry()
  geometry.setAttribute('position',new Float32BufferAttribute(vertices,3))
  geometry.setIndex(indices)
  return geometry
}

function debrisCloud(sources,uniforms,small) {
  const count=small ? 22 : 42, trails=small ? 3 : 5
  const metal=shardGeometry(), wake=sparks(count*trails)
  const launch=[], impulse=[]
  const random=Math.random
  const v=new Vector3()
  for(let i=0;i<count;i++) {
    const {x,y,z,part}=sources[Math.floor(random()*sources.length)]
    // Loose flakes lift off the leading panels just before the fasteners let
    // go. The rest peel away progressively from the nose towards the tail.
    const release=part ? part.release-.13*random() : 5.28+.15*z+.47*random()
    launch.push(x,y,z,release)
    v.set(x+.9*(random()-.5),y*1.7+random()-.5,0).normalize()
    v.multiplyScalar(.8+random()*2.8)
    impulse.push(v.x,v.y,.13+random()*1.45,.67+random()*.77)
  }
  // Each group of trailing sparks shares its parent shard's trajectory.
  for(const [name,values] of [['launch',launch],['impulse',impulse]]) {
    const data=new Float32Array(values)
    metal.setAttribute(name,new InstancedBufferAttribute(data,4))
    wake.setAttribute(name,new InstancedBufferAttribute(data,4,false,trails))
  }
  metal.instanceCount=count
  const shards=new Mesh(metal,new ShaderMaterial({
    uniforms,vertexShader:debris+shardVert,fragmentShader:shardFrag,
  }))
  shards.frustumCulled=false
  const sparksBehind=stream(wake,debris+sparkVert,sparkFrag,uniforms)
  sparksBehind.material.defines.TRAIL=1
  return [shards,sparksBehind]
}

// Name, release time on the entry clock, fixture pivot (+Z forward), initial
// velocity and angular velocity. Keep the heavy wheels close to the wreck.
const panels = [
  ['hood_', FIRST_PANEL_RELEASE, [0,.78,1.4], [-.28,1.98,-1.15], [2.05,.72,-1.46]],
  ['bumper_F_', 4.21, [0,.42,1.94],   [.31,-1.69,-.83],  [-2.,-.8,.46]],
  ['fender_R_', 4.34, [-.82,.52,1.3], [-1.93,1.57,-.57], [.63,2.2,-.83]],
  ['fender_L_', 4.49, [.82,.52,1.3],  [1.65,-.97,-.79],  [-.8,-2.7,.57]],
  ['wing_',     4.56, [0,1.1,-1.93],  [.57,1.3,-.54],    [2.7,-1.66,-.75]],
  ['bumper_R_', 4.95, [0,.48,-1.98],  [-.31,-.8,-.52],   [-1.28,.93,1.61]],
  ['wheel_FR',  4.70, [-.74,.32,1.3], [-1.56,-.55,-.17], [5.4,.59,.53]],
  ['wheel_FL',  5.08, [.74,.32,1.3],  [1.28,.79,-.58],   [4.1,-.43,-.32]],
  ['wheel_RR',  5.23, [-.74,.32,-1.3],[-1.37,1.72,-.51], [5.1,-.73,.38]],
  ['wheel_RL',  5.43, [.74,.32,-1.3], [1.21,-1.53,-.17], [4.7,.67,-.62]],
  ['door_R_',   4.86, [-.8,.69,0],    [-1.76,-.27,-.94], [.25,1.23,-.94]],
  ['door_L_',   5.05, [.8,.69,0],     [1.74,1.17,-.63],  [-.83,-1.74,.62]],
  ['tailgate_', 5.18, [0,1.03,-1.48], [-.76,1.34,-.55],  [-1.27,.54,1.39]],
]

// Some source meshes batch both wheels or several body panels. Copy just the
// referenced vertices, including quantised positions, UVs and baked colours.
function subset(source,indices) {
  const geometry=new BufferGeometry()
  const ids=[], remap=new Int32Array(source.attributes.position.count).fill(-1)
  for(let i=0;i<indices.length;i++) {
    const id=indices[i]
    if(remap[id]<0) remap[id]=ids.push(id)-1
    indices[i]=remap[id]
  }
  geometry.setIndex(indices)
  for(const [name,attr] of Object.entries(source.attributes)) {
    const n=attr.itemSize, stride=attr.data?.stride ?? n, offset=attr.offset ?? 0
    const array=new attr.array.constructor(ids.length*n)
    for(let i=0;i<ids.length;i++) {
      const start=ids[i]*stride+offset
      for(let j=0;j<n;j++) array[i*n+j]=attr.array[start+j]
    }
    geometry.setAttribute(name,new BufferAttribute(array,n,attr.normalized))
  }
  return geometry
}

function partition(mesh,inverse,target) {
  const {attributes:{position},index}=mesh.geometry
  const local=new Matrix4().multiplyMatrices(inverse,mesh.matrixWorld)
  const point=new Vector3(), corner=new Vector3(), bins=new Map()
  for(let i=0;i<index.count;i+=3) {
    const a=index.getX(i), b=index.getX(i+1), c=index.getX(i+2)
    point.fromBufferAttribute(position,a).add(corner.fromBufferAttribute(position,b))
    point.add(corner.fromBufferAttribute(position,c)).multiplyScalar(1/3).applyMatrix4(local)
    const group=target(point,a) || mesh.parent
    if(!bins.has(group)) bins.set(group,[])
    bins.get(group).push(a,b,c)
  }
  for(const [group,indices] of bins) {
    if(bins.size===1) {
      if(group!==mesh.parent) group.attach(mesh)
      return
    }
    const piece=mesh.clone(false)
    piece.geometry=subset(mesh.geometry,indices)
    mesh.parent.add(piece)
    if(group!==mesh.parent) group.attach(piece)
  }
  mesh.removeFromParent()
}

function separateParts({fixture,id,runningGear}) {
  fixture.updateWorldMatrix(true,true)
  const inverse=fixture.matrixWorld.clone().invert()
  const parts=[]
  for(const [name,release,pivot,velocity,spin] of panels) {
    if(name==='tailgate_' && id!=='a80') continue
    const group=new Group(), start=new Vector3(...pivot)
    group.position.copy(start)
    fixture.add(group)
    parts.push({group,name,release,start,speed:new Vector3(...velocity),spin})
  }
  const byName=Object.fromEntries(parts.map(p=>[p.name,p]))
  const door=x=>byName[x<0?'door_R_':'door_L_'].group
  const wheel=(front,x)=>byName['wheel_'+(front?'F':'R')+(x<0?'R':'L')]
  // Retain the suspension/steering pivots, including rotating discs and
  // fixed calipers. The paired axles remain the source of wheel rotation.
  for(const part of parts.filter(p=>p.name.startsWith('wheel_'))) {
    const {group,start}=part
    const front=start.z>0, side=Math.sign(start.x)
    const hub=runningGear?.hubs.find(h=>h.front===front && h.side===side)?.steering
      || (id==='a70' && front && fixture.getObjectByName('knuckle_'+side))
    if(hub) {
      start.copy(hub.position)
      group.position.copy(start)
      group.attach(hub)
    } else {
      const axle=fixture.getObjectByName(id==='a70'?'rear_axle':front?'FrontAxle':'RearAxle')
      start.copy(axle.position)
      start.x=side*(id==='a70' ? .743 : front ? .74 : .75)
      group.position.copy(start)
      part.axle=axle
      part.spinPivot=new Group()
      group.add(part.spinPivot)
    }
  }
  for(const axle of new Set(parts.map(p=>p.axle).filter(Boolean))) {
    for(const mesh of [...axle.children]) {
      partition(mesh,inverse,p=>wheel(axle.position.z>0,p.x).spinPivot)
    }
  }
  if(id==='a70') {
    byName.fender_R_.group.attach(fixture.getObjectByName('pop_up_-1'))
    byName.fender_L_.group.attach(fixture.getObjectByName('pop_up_1'))
  }
  const meshes=[]
  fixture.traverse(mesh=>{if(mesh.isMesh && mesh.material.isMeshStandardMaterial) meshes.push(mesh)})
  for(const mesh of meshes) {
    const name=mesh.name.replace(/^esta80_/,'')
    const panel=parts.find(part=>name.startsWith(part.name) && !part.name.startsWith('wheel_'))
    if(panel) panel.group.attach(mesh)
    else if(id==='a80' && !name && mesh.parent===fixture) {
      // The rear number plate is mounted separately from the imported GLB.
      byName.bumper_R_.group.attach(mesh)
    } else if(id==='a80' && /^(doorglass|mirror)_[RL]_/.test(name)) {
      door(name.includes('_R_')?-1:1).attach(mesh)
    } else if(id==='a90' && name.startsWith('Chassis_Caliper_')) {
      partition(mesh,inverse,({x,z})=>wheel(z>0,x).group)
    } else if(id==='a90' && /^Chassis_(A90Paint_6[12]|PianoBlack_1[89]|Window_65|Signal_55|BrushedAlloy_56)$/.test(name)) {
      partition(mesh,inverse,({x,z})=>Math.abs(x)>.55 && z>-.91 && z<.5 && door(x))
    } else if(id==='a70' && name.startsWith('shell_')) {
      partition(mesh,inverse,({x,y,z},a)=>{
        // Rear calipers are stationary pieces of the original suspension.
        if(Math.abs(x)>.73 && z>-1.5 && z<-1.38 && y>.27 && y<.41) return wheel(false,x).group
        if(y<.2 || z<-.65 || z>.71) return
        if(Math.abs(x)>.805 || (mesh.material.transparent && Math.abs(mesh.geometry.attributes.normal.getX(a))>.7)) return door(x)
      })
    }
  }
  return parts
}

export class Reentry {
  constructor(vehicle, small) {
    this.vehicle = vehicle
    this.uniforms = {
      heat:{value:0}, elapsed:{value:0}, breakup:{value:0}, loss:{value:0}, panelLoss:{value:0}, motion:{value:1},
    }
    this.parts = separateParts(vehicle)
    this.pairedWheels = this.parts.filter(p=>p.axle)
    const materials = new Set()
    const meshes = []
    vehicle.fixture.traverse(mesh=>{
      if (!mesh.isMesh || !mesh.material.isMeshStandardMaterial) return
      materials.add(mesh.material)
      meshes.push(mesh)
    })
    for (const material of materials) addHeat(material,this.uniforms)
    const sources=mapHull(vehicle,meshes,this.parts)
    this.plasma = stream(new PlaneGeometry(1,1,small?40:72,small?48:88),plasmaVert,plasmaFrag,this.uniforms)
    this.embers = stream(sparks(small ? 320 : 750),sparkVert,sparkFrag,this.uniforms)
    this.debris = new Group()
    this.debris.add(...debrisCloud(sources,this.uniforms,small))
    this.debris.visible = false
    this.effects = new Group()
    this.effects.add(this.plasma,this.embers,this.debris)
    this.effects.visible = false
    vehicle.body.add(this.effects)
    this.fire = new ReentryFire(vehicle,this.parts,small)
    this.uniforms.flameTime = this.fire.mesh.material.uniforms.time
  }

  update(flight, reduced) {
    const { burnTime,heat,breakup,entering } = flight
    for(const {spinPivot,axle} of this.pairedWheels) spinPivot.quaternion.copy(axle.quaternion)
    if(!entering && !this.effects.visible) return
    const {fixture,lights} = this.vehicle
    this.effects.visible = entering
    this.plasma.visible = breakup < .75
    this.embers.visible = breakup < 1
    this.debris.visible = burnTime >= this.parts[0].release-.13
    this.uniforms.heat.value = heat
    this.uniforms.elapsed.value = burnTime
    this.uniforms.breakup.value = breakup
    this.uniforms.loss.value = MathUtils.smoothstep(burnTime,5.05,6.46)
    this.uniforms.panelLoss.value = MathUtils.smoothstep(burnTime,6.14,BURNOUT)
    this.uniforms.motion.value = reduced ? .3 : 1
    fixture.visible = burnTime < BURNOUT
    if (burnTime >= this.parts[0].release) for (const lamp of lights) lamp.mesh.visible = false
    for (const {group,start,speed,spin,release} of this.parts) {
      const t = Math.max(0,burnTime-release)*this.uniforms.motion.value
      // Integrated drag damps lateral velocity. Wind pressure then carries
      // the loose panels behind the car while the wheels retain their spin.
      const travel=Math.log1p(.63*t)/.63
      group.position.copy(start).addScaledVector(speed,travel)
      group.position.z-=.47*t*t
      group.position.y-=.16*t*t
      group.rotation.set(travel*spin[0],travel*spin[1],travel*spin[2])
    }
    this.fire.update(flight,reduced)
  }
}
