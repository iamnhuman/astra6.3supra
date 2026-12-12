import {
  DoubleSide, DynamicDrawUsage, Group, InstancedBufferAttribute, InstancedBufferGeometry,
  MathUtils, Mesh, PlaneGeometry, ShaderMaterial, Vector3,
} from 'three'
import { flowVolume } from './cloud-volume.js'
import { BURNOUT } from './flight.js'
import { CHASSIS_END, REDUCED_MOTION, panelPose } from './panel-motion.js'
import vertexShader from './shaders/fire.vert?raw'
import fragmentShader from './shaders/fire.frag?raw'

const {smoothstep} = MathUtils
const anchor = new Vector3()
const previous = new Vector3(), pose = new Group()

function sourceAt(out,site,time,transform,fixture) {
  const {part,start}=site
  out.copy(start)
  if (part) {
    if (part.lastHot) out.lerp(part.lastHot,smoothstep(time,part.burnEnd-.92,part.burnEnd-.06))
    out.applyQuaternion(transform.quaternion).add(transform.position)
  }
  return out.applyMatrix4(fixture.matrix)
}

// Burn sites in the fixture's original coordinates. Attach the source of each
// wake to the actual panel, so it leaves the chassis at the very same instant.
function sites(parts) {
  const points=[]
  const add = (part,x,y,z,radius,length,ignition) => {
    const local = new Vector3(x,y,z)
    if (part) local.sub(part.start)
    points.push({part,start:local,radius,length,ignition})
  }
  const {hood_,bumper_F_,fender_R_,fender_L_,wing_,bumper_R_} = Object.fromEntries(parts.map(p=>[p.name,p]))
  for (const side of [-1,1]) {
    add(bumper_F_,.72*side,.51,2.19,.235,3.3,1.04)
    add(bumper_F_,.26*side,.29,2.23,.21,2.4,1.78)
    add(hood_,.34*side,.78,1.48,.24,2.8,1.53)
    add(side<0?fender_R_:fender_L_,.86*side,.66,1.21,.26,3.7,1.89)
    add(null,.85*side,.21,.74,.18,3.45,2.16)
    add(null,.58*side,1.19,.05,.20,2.86,2.59)
    add(null,.74*side,.91,-.71,.31,3.35,3.06)
    add(wing_,.57*side,1.01,-1.99,.15,1.86,3.67)
    add(bumper_R_,.69*side,.47,-2.13,.27,2.7,3.35)
  }
  for (const part of parts) {
    if (!/^(wheel|door|tailgate)_/.test(part.name)) continue
    const wheel=part.name.startsWith('wheel')
    add(part,...part.start.toArray(),wheel ? .17 : .235,wheel ? 1.94 : 2.6,part.release-.36)
  }
  return points
}

export class ReentryFire {
  constructor(vehicle,parts,small) {
    this.fixture=vehicle.fixture
    this.sites=sites(parts)
    const count=this.sites.length
    const strip = new PlaneGeometry(2,1,1,small?9:16)
    const geometry = new InstancedBufferGeometry().copy(strip)
    strip.dispose()
    geometry.instanceCount=count
    this.source=new InstancedBufferAttribute(new Float32Array(count*4),4).setUsage(DynamicDrawUsage)
    geometry.setAttribute('originHeat',this.source)
    this.trail=new InstancedBufferAttribute(new Float32Array(count*3),3).setUsage(DynamicDrawUsage)
    geometry.setAttribute('pastOrigin',this.trail)
    const form = this.sites.flatMap(({radius,length,part},i)=>[radius,length,((i+1)*.618034)%1,part?.burnEnd ?? CHASSIS_END])
    geometry.setAttribute('form',new InstancedBufferAttribute(new Float32Array(form),4))
    const material = new ShaderMaterial({
      vertexShader,fragmentShader,transparent:true,depthWrite:false,
      side:DoubleSide,forceSinglePass:true,premultipliedAlpha:true,
      uniforms:{flow:{value:flowVolume()},time:{value:0},elapsed:{value:0}},
    })
    this.mesh=new Mesh(geometry,material)
    this.mesh.frustumCulled=false
    this.mesh.visible=false
    this.mesh.renderOrder=5
    vehicle.body.add(this.mesh)
  }

  update(flight,reduced) {
    const t=flight.burnTime
    this.mesh.visible=flight.entering && t>1 && t<BURNOUT+.32
    this.mesh.material.uniforms.elapsed.value=t
    this.mesh.material.uniforms.time.value=t*(reduced ? .34 : 1)
    if (!this.mesh.visible) return
    this.fixture.updateMatrix()
    this.sites.forEach((site,i)=>{
      const {part,ignition}=site
      sourceAt(anchor,site,t,part?.group,this.fixture)
      if (part) panelPose(part,t-.32,reduced ? REDUCED_MOTION : 1,pose)
      sourceAt(previous,site,t-.32,pose,this.fixture)
      this.trail.setXYZ(i,previous.x,previous.y,previous.z)
      const heat=smoothstep(t,ignition,ignition+.72)
      this.source.setXYZW(i,anchor.x,anchor.y,anchor.z,heat)
    })
    this.source.needsUpdate=this.trail.needsUpdate=true
  }
}
