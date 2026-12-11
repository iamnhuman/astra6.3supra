import {
  AdditiveBlending, DoubleSide, Float32BufferAttribute, Group, InstancedBufferAttribute,
  InstancedBufferGeometry, Int16BufferAttribute, Matrix4, Mesh, PlaneGeometry, ShaderMaterial, Vector3,
} from 'three'
import plasmaVert from './shaders/entry.vert?raw'
import plasmaFrag from './shaders/entry.frag?raw'
import sparkVert from './shaders/embers.vert?raw'
import sparkFrag from './shaders/embers.frag?raw'
import debris from './shaders/debris.glsl?raw'
import shardVert from './shaders/shard.vert?raw'
import shardFrag from './shaders/shard.frag?raw'
import ablation from './shaders/ablation.glsl?raw'
import { BREAKUP_START } from './flight.js'

// Extend the existing paint, glass and trim programs.
function addHeat(material, uniforms) {
  const original = material.onBeforeCompile
  const oldKey = material.customProgramCacheKey()
  material.customProgramCacheKey = () => oldKey + ':ablation'
  material.onBeforeCompile = function(program, renderer) {
    original.call(this,program,renderer)
    program.uniforms.entryHeat = uniforms.heat
    program.uniforms.entryLoss = uniforms.breakup
    program.vertexShader = 'attribute vec4 restPoint; varying vec4 hullPoint;\n' +
      program.vertexShader.replace('#include <project_vertex>',
        '#include <project_vertex>\n hullPoint = restPoint * vec4(3.,3.,3.,1.);')
    program.fragmentShader = 'uniform float entryHeat, entryLoss; varying vec4 hullPoint;\n' +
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
  const sources=[]
  for(const mesh of meshes) {
    const part=parts.find(p=>p.group===mesh.parent)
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
  const count=small ? 52 : 116, trails=small ? 3 : 6
  const metal=shardGeometry(), wake=sparks(count*trails)
  const launch=[], impulse=[]
  const random=Math.random
  const v=new Vector3()
  for(let i=0;i<count;i++) {
    const {x,y,z,part}=sources[Math.floor(random()*sources.length)]
    // Loose flakes lift off the leading panels just before the fasteners let
    // go. The rest peel away progressively from the nose towards the tail.
    const delay=part ? part.delay-.28*random() : .4+.13*z+.22*random()
    launch.push(x,y,z,BREAKUP_START+delay)
    v.set(x+.9*(random()-.5),y*1.7+random()-.5,0).normalize()
    v.multiplyScalar(1.1+random()*3.3)
    impulse.push(v.x,v.y,random()*1.5-.36,.89+random()*.87)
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

// Model pivots are in the original GLB's coordinate frame (+Z pointing forward).
const panels = [
  ['hood_',         [0,.78,1.4],    [-.53,2.4,-2.6], [4.1,.3,1.8],0],
  ['bumper_F_',     [0,.42,1.94],   [.26,-2.6,-1.9], [-2.3,1.1,.5],.03],
  ['fender_R_',     [-.82,.52,1.3], [-2.9,.31,-1.8], [.1,-3.,2.4],.08],
  ['fender_L_',     [.82,.52,1.3],  [2.1,.4,-1.65],  [-.8,4.,-.41],.12],
  ['wing_',         [0,1.1,-1.93],  [.38,1.6,-3.2],  [3.3,-.67,.85],.29],
  ['bumper_R_',     [0,.48,-1.98],  [-.5,-1.5,-2.6], [.53,1.8,1.6],.42],
]

export class Reentry {
  constructor(vehicle, small) {
    this.vehicle = vehicle
    this.uniforms = {
      heat:{value:0}, elapsed:{value:0}, breakup:{value:0}, motion:{value:1},
    }
    const materials = new Set()
    const meshes = []
    vehicle.fixture.traverse(mesh=>{
      if (!mesh.isMesh || !mesh.material.isMeshStandardMaterial) return
      materials.add(mesh.material)
      meshes.push(mesh)
    })
    for (const material of materials) addHeat(material,this.uniforms)
    this.parts = panels.map(([name,pivot,velocity,spin,delay])=>{
      const group = new Group()
      const start = new Vector3(...pivot)
      group.position.copy(start)
      vehicle.fixture.add(group)
      for(const mesh of meshes) {
        if(mesh.name.startsWith('esta80_'+name) || mesh.name.startsWith(name)) group.attach(mesh)
      }
      return {group,start,speed:new Vector3(...velocity),spin,delay}
    })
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
  }

  update(flight, reduced) {
    const { burnTime,heat,breakup,entering } = flight
    if(!entering && !this.effects.visible) return
    const {fixture,lights} = this.vehicle
    this.effects.visible = entering
    this.plasma.visible = breakup < .75
    this.embers.visible = breakup < 1
    this.debris.visible = burnTime >= BREAKUP_START-.28
    this.uniforms.heat.value = heat
    this.uniforms.elapsed.value = burnTime
    this.uniforms.breakup.value = breakup
    this.uniforms.motion.value = reduced ? .3 : 1
    fixture.visible = breakup < 1
    if (breakup > 0) for (const lamp of lights) lamp.mesh.visible = false
    for (const {group,start,speed,spin,delay} of this.parts) {
      const t = Math.max(0,burnTime - BREAKUP_START - delay)*this.uniforms.motion.value
      const travel=t/(1+.29*t)
      group.position.copy(start).addScaledVector(speed,travel)
      group.position.z-=1.45*t*t
      group.rotation.set(travel*spin[0],travel*spin[1],travel*spin[2])
    }
  }
}
