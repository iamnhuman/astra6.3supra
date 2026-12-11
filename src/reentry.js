import {
  AdditiveBlending, DoubleSide, Group, InstancedBufferAttribute, InstancedBufferGeometry,
  Matrix4, Mesh, PlaneGeometry, ShaderMaterial, Vector3,
} from 'three'
import plasmaVert from './shaders/entry.vert?raw'
import plasmaFrag from './shaders/entry.frag?raw'
import sparkVert from './shaders/embers.vert?raw'
import sparkFrag from './shaders/embers.frag?raw'
import ablation from './shaders/ablation.glsl?raw'
import { BREAKUP_START } from './flight.js'

// Extend the existing paint, glass and trim programs. Body space keeps the burn
// front fixed to the vehicle even when turning, rolling or switching cameras.
function addHeat(material, uniforms) {
  const original = material.onBeforeCompile
  const oldKey = material.customProgramCacheKey()
  material.customProgramCacheKey = () => oldKey + ':ablation'
  material.onBeforeCompile = function(program, renderer) {
    original.call(this,program,renderer)
    program.uniforms.worldToHull = uniforms.worldToHull
    program.uniforms.entryHeat = uniforms.heat
    program.uniforms.entryLoss = uniforms.breakup
    program.vertexShader = 'uniform mat4 worldToHull; varying vec3 hullPoint;\n' +
      program.vertexShader.replace('#include <project_vertex>',
        '#include <project_vertex>\n hullPoint = (worldToHull * modelMatrix * vec4(transformed,1.)).xyz;')
    program.fragmentShader = 'uniform float entryHeat, entryLoss; varying vec3 hullPoint;\n' +
      program.fragmentShader.replace('#include <opaque_fragment>',ablation+'\n#include <opaque_fragment>')
  }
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

function fragments(count) {
  const sheet = new PlaneGeometry(2,2)
  const geometry = new InstancedBufferGeometry().copy(sheet)
  const seeds = new Float32Array(4*count)
  for (let i=0; i<seeds.length; i++) seeds[i] = Math.random()
  geometry.setAttribute('seed', new InstancedBufferAttribute(seeds,4))
  geometry.instanceCount = count
  sheet.dispose()
  return geometry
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
      worldToHull:{value:new Matrix4()}, heat:{value:0}, elapsed:{value:0}, breakup:{value:0},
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
    const plasma = stream(new PlaneGeometry(1,1,80,100),plasmaVert,plasmaFrag,this.uniforms)
    const embers = stream(fragments(small ? 480 : 1100),sparkVert,sparkFrag,this.uniforms)
    this.effects = new Group()
    this.effects.add(plasma,embers)
    this.effects.visible = false
    vehicle.body.add(this.effects)
  }

  update(flight, reduced) {
    const { burnTime,heat,breakup,entering } = flight
    if(!entering && !this.effects.visible) return
    const {body,fixture,lights} = this.vehicle
    this.effects.visible = entering
    this.uniforms.heat.value = heat
    this.uniforms.elapsed.value = burnTime
    this.uniforms.breakup.value = breakup
    body.updateMatrix()
    this.uniforms.worldToHull.value.copy(body.matrix).invert()
    fixture.visible = breakup < 1
    if (breakup > 0) for (const lamp of lights) lamp.mesh.visible = false
    for (const {group,start,speed,spin,delay} of this.parts) {
      const t = Math.max(0,burnTime - BREAKUP_START - delay)*(reduced ? .3 : 1)
      group.position.copy(start).addScaledVector(speed,t)
      group.rotation.set(t*spin[0],t*spin[1],t*spin[2])
    }
  }
}
