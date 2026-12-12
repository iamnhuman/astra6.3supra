import {
  AdditiveBlending, BufferAttribute, BufferGeometry, DataTexture, DynamicDrawUsage,
  Euler, LineBasicMaterial, LineSegments, MathUtils, Quaternion, Sprite, SpriteMaterial, Vector3,
} from 'three'
import { createSatellite } from './satellite-model.js'

// The orbit is measured in kilometres, but the local foreground uses metres.
// Compress relative travel to leave a few seconds to line up or dodge a pass.
const LOCAL_RATE = 1.6
const hull = [
  { offset:new Vector3(0,-.18,0), half:new Vector3(.88,.36,2.19) },
  { offset:new Vector3(0,.39,.24), half:new Vector3(.72,.22,.98) },
]
const axes = () => [new Vector3(),new Vector3(),new Vector3()]
const carAxes = axes(), partAxes = axes(), cross = new Vector3()
const centre = new Vector3(), separation = new Vector3(), relative = new Vector3()
const attitude = new Quaternion(), orientation = new Quaternion()
const point = new Vector3(), offset = new Vector3(), angle = new Euler()

function basis(vectors,q) {
  vectors[0].set(1,0,0).applyQuaternion(q)
  vectors[1].set(0,1,0).applyQuaternion(q)
  vectors[2].set(0,0,1).applyQuaternion(q)
}

function radius(axis,basis,half) {
  return Math.abs(axis.dot(basis[0]))*half.x + Math.abs(axis.dot(basis[1]))*half.y +
    Math.abs(axis.dot(basis[2]))*half.z
}

// Sweep two oriented boxes along the whole relative displacement. Intersect
// the overlap intervals on the 15 separating axes. Even one thin passing
// panel counts, but empty space between the wings and the bus does not.
function sweep(delta,travel,car,piece) {
  let enter = 0, exit = 1
  for (let i=0; i<15; i++) {
    const axis = i<3 ? carAxes[i] : i<6 ? partAxes[i-3] :
      cross.crossVectors(carAxes[Math.floor((i-6)/3)],partAxes[i%3])
    const extent = radius(axis,carAxes,car)+radius(axis,partAxes,piece)
    const gap = delta.dot(axis), speed = travel.dot(axis)
    if (Math.abs(speed)<1e-9) {
      if (Math.abs(gap)>extent+1e-9) return Infinity
      continue
    }
    const t = -gap/speed, span = extent/Math.abs(speed)
    enter = Math.max(enter,t-span)
    exit = Math.min(exit,t+span)
    if (enter>exit) return Infinity
  }
  return enter
}

function collision(sat,body,travel,previous) {
  // Reject distant passes before evaluating any of the detachable parts.
  const root = sat.group
  if (root.position.distanceTo(body.position)>8+travel.length()) return Infinity
  attitude.copy(previous).slerp(body.quaternion,.5)
  basis(carAxes,attitude)
  let first = Infinity
  for (const {mesh,half} of sat.parts) {
    orientation.multiplyQuaternions(root.quaternion,mesh.quaternion)
    basis(partAxes,orientation)
    centre.copy(mesh.position).applyQuaternion(root.quaternion).add(root.position)
    for (const box of hull) {
      separation.copy(box.offset).applyQuaternion(attitude).add(body.position)
      separation.subVectors(centre,separation)
      const t = sweep(separation,travel,box.half,half)
      if (t>=first) continue
      first = t
      // Closest point on the struck component, in the car's local world.
      point.copy(centre).addScaledVector(travel,t)
      separation.addScaledVector(travel,t).negate().applyQuaternion(orientation.invert())
      separation.clamp(offset.copy(half).negate(),half)
      point.add(separation.applyQuaternion(orientation.invert()))
    }
  }
  return first
}

function satellite(scene,variant) {
  const group = createSatellite(variant)
  const parts = group.children.map(mesh=>({
    mesh,half:mesh.userData.hitBox,
    pivot:mesh.position.clone(),attitude:mesh.quaternion.clone(),
    velocity:new Vector3(),spin:new Vector3(),
  }))
  scene.add(group)
  group.visible = false
  return {group,parts,velocity:new Vector3(),broken:false}
}

function launch(sat,flight,rig,index,immediate) {
  const {group,parts} = sat
  // Set inertial trajectories only once. A broad crossing is visible from
  // the starting three-quarter view. A chase pass comes straight ahead.
  const direct = index%4===0
  const side = index%2 ? 1 : -1
  const distance = index===0 ? 48 : index===1 ? 63 : 74
  const crossing = rig.index===0 && flight.speed>1
  const portrait = rig.camera.aspect<1
  const slope = !crossing ? 0 : direct ? (portrait ? 1.16 : .86) :
    side>0 ? (portrait ? 1.25 : .99) : 1.46
  const incline = !crossing || direct ? 0 : side>0 ? .39 : .11
  const miss = direct ? 0 : side*(5.2*Math.hypot(1,slope)+Math.random()*2.4)
  const lift = direct ? .16 : 2.8*Math.random()-1.4
  group.position.set(miss-distance*slope,lift-distance*incline,-distance).applyQuaternion(flight.rotation)
  sat.velocity.set(slope,incline,0).multiplyScalar(flight.speed*LOCAL_RATE)
  if (!crossing && !direct) sat.velocity.set(0,.12*side,.38*side)
  sat.velocity.applyQuaternion(flight.rotation)
  sat.rollRate = side*(.03+.016*(index%3))
  group.quaternion.copy(flight.rotation).multiply(orientation.setFromEuler(
    angle.set(.13*Math.cos(index),Math.atan(slope)+.13,side*(.18+.18*Math.sin(index*4)))
  ))
  for (const part of parts) {
    part.mesh.position.copy(part.pivot)
    part.mesh.quaternion.copy(part.attitude)
    part.mesh.scale.setScalar(1)
  }
  sat.broken = false
  sat.age = immediate ? 1 : 0
  group.scale.setScalar(immediate ? 1 : .01)
  group.visible = true
}

function shatter(sat,relativeVelocity) {
  const {group} = sat
  sat.broken = true
  sat.age = 0
  const kick = Math.min(12,relativeVelocity.length()*.35)
  // Bake the assembly orientation into the individual pivots. Fragments
  // retain the original orbital drift plus angular and translational impulse.
  for (const part of sat.parts) {
    const {mesh,velocity,spin} = part
    mesh.position.applyQuaternion(group.quaternion)
    mesh.quaternion.premultiply(group.quaternion)
    offset.copy(mesh.position).add(group.position).sub(point)
    const transfer = 1/(1+.32*offset.length())
    velocity.randomDirection().multiplyScalar(.8+Math.random()*2)
      .addScaledVector(offset.normalize(),2+kick*transfer)
      .addScaledVector(relativeVelocity,-transfer*(.35+.55*Math.random()))
    spin.randomDirection().multiplyScalar(1.7+Math.random()*5+kick*.25)
    part.life = 2.7+Math.random()*1.6
  }
  group.quaternion.identity()
}

function fragments(sat,dt) {
  sat.age += dt
  let live = false
  for (const {mesh,velocity,spin,life} of sat.parts) {
    const size = 1-MathUtils.smoothstep(sat.age,life-.94,life)
    mesh.scale.setScalar(size)
    if (!size) continue
    live = true
    mesh.position.addScaledVector(velocity,dt)
    mesh.rotateOnAxis(offset.copy(spin).normalize(),spin.length()*dt)
  }
  sat.group.visible = live
}

// A single pool for the short electrical flash and the streaks of hot metal.
// Vertex colours taper each streak from white-gold to a dim copper tail.
class Sparks {
  constructor(scene,small) {
    const count = small ? 32 : 76
    this.rays = Array.from({length:count},()=>({velocity:new Vector3()}))
    this.velocity = new Vector3()
    const geometry = new BufferGeometry()
    for (const key of ['position','color']) {
      geometry.setAttribute(key,new BufferAttribute(new Float32Array(count*6),3).setUsage(DynamicDrawUsage))
    }
    const style = {transparent:true,depthWrite:false,blending:AdditiveBlending}
    this.lines = new LineSegments(geometry,new LineBasicMaterial({...style,vertexColors:true}))
    this.lines.frustumCulled = false
    const glow = new Uint8Array(32*32*4)
    for (let i=0;i<1024;i++) {
      const d = Math.hypot(i%32-15.5,Math.floor(i/32)-15.5)/16
      glow.set([255,226,165,255*Math.max(0,1-d)**4],i*4)
    }
    const map = new DataTexture(glow,32,32)
    map.needsUpdate = true
    this.flash = new Sprite(new SpriteMaterial({...style,map}))
    this.flash.material.color.setRGB(6,4,2)
    this.lines.visible = this.flash.visible = false
    scene.add(this.lines,this.flash)
  }

  burst(location,drift,relativeVelocity) {
    this.lines.position.copy(location)
    this.velocity.copy(drift).addScaledVector(relativeVelocity,-.44)
    this.age = 0
    this.lines.visible = true
    for (const ray of this.rays) {
      ray.velocity.randomDirection().multiplyScalar(3+Math.random()*15)
      ray.life = .14+Math.random()*.65
    }
  }

  update(dt,travel) {
    if (!this.lines.visible) return
    this.age += dt
    this.lines.position.addScaledVector(this.velocity,dt).sub(travel)
    this.flash.position.copy(this.lines.position)
    this.flash.visible = this.age<.18
    this.flash.scale.setScalar(4+this.age*9)
    this.flash.material.opacity = (1-MathUtils.smoothstep(this.age,0,.18))**2
    this.lines.visible = this.age<.8
    const {position,color} = this.lines.geometry.attributes
    for (let i=0;i<this.rays.length;i++) {
      const {velocity,life} = this.rays[i]
      const light = Math.max(0,1-this.age/life)
      const t = Math.min(life,this.age)
      offset.copy(velocity).multiplyScalar(t)
      position.setXYZ(2*i,offset.x,offset.y,offset.z)
      offset.addScaledVector(velocity,-Math.min(t,.046*light))
      position.setXYZ(2*i+1,offset.x,offset.y,offset.z)
      color.setXYZ(2*i,6*light,3.8*light*light,1.9*light**3)
      color.setXYZ(2*i+1,.45*light,.08*light,0)
    }
    position.needsUpdate = color.needsUpdate = true
  }
}

export class Satellites {
  constructor(scene,small=false) {
    this.fleet = [0,1,2,0].map(variant=>satellite(scene,variant))
    this.sparks = new Sparks(scene,small)
    this.previous = new Quaternion()
    this.travel = new Vector3()
    this.reset()
  }

  reset() {
    this.count = this.lastTime = 0
    this.lead = 0
    this.hide()
  }

  hide() {
    this.pending = true
    this.sparks.lines.visible = this.sparks.flash.visible = false
    for (const sat of this.fleet) sat.group.visible = false
  }

  summon() {
    this.lead = (this.lead+1)%3
    this.pending = true
  }

  update(dt,flight,body,rig) {
    if (flight.time<this.lastTime || flight.entering) this.reset()
    if (flight.entering) return null
    this.lastTime = flight.time
    if (flight.diving) {
      this.hide()
      return null
    }
    if (this.pending) {
      this.pending = false
      this.next = 3
      this.remaining = 54
      this.previous.copy(body.quaternion)
      for (let i=0;i<3;i++) launch(this.fleet[(this.lead+i)%3],flight,rig,i,true)
      this.fleet[3].group.visible = false
    }
    if (!(dt>0)) return null
    const travel = this.travel.copy(flight.velocity).multiplyScalar(LOCAL_RATE*dt)
    this.sparks.update(dt,travel)
    this.remaining -= travel.length()
    let hit = null
    for (const sat of this.fleet) {
      const {group,velocity} = sat
      if (!group.visible) continue
      relative.copy(velocity).multiplyScalar(dt).sub(travel)
      if (sat.broken) {
        group.position.add(relative)
        fragments(sat,dt)
        continue
      }
      sat.age += dt
      if (!rig.reduced) group.rotateZ(sat.rollRate*dt)
      group.scale.setScalar(MathUtils.smoothstep(sat.age,0,.7))
      const t = collision(sat,body,relative,this.previous)
      if (t<=1) {
        group.position.addScaledVector(relative,t)
        const impact = relative.multiplyScalar(1/dt)
        shatter(sat,impact)
        hit = {speed:impact.length()/LOCAL_RATE,count:++this.count}
        if (!rig.reduced) {
          this.sparks.burst(point,velocity,impact)
          this.sparks.update(dt*(1-t),offset.copy(travel).multiplyScalar(1-t))
        }
        group.position.addScaledVector(impact,dt*(1-t))
        fragments(sat,dt*(1-t))
      } else {
        group.position.add(relative)
        if (group.position.lengthSq()>145**2) group.visible = false
      }
    }
    this.previous.copy(body.quaternion)
    if (this.remaining<=0) {
      const free = this.fleet.find(s=>!s.group.visible)
      if (free) {
        launch(free,flight,rig,this.next++,false)
        this.remaining = 42+Math.random()*32
      }
    }
    return hit
  }
}
