import {
  AdditiveBlending, BufferAttribute, BufferGeometry, DataTexture, DynamicDrawUsage,
  Group, LineBasicMaterial, LineSegments, MathUtils, Mesh, PerspectiveCamera, Quaternion,
  Raycaster, Sprite, SpriteMaterial, Vector3,
} from 'three'
import { createSatellite } from './satellite-model.js'
import { SatelliteField } from './satellite-field.js'
import { ENTRY_ALTITUDE } from './flight.js'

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
const attitude = new Quaternion(), orientation = new Quaternion(), identity = new Quaternion()
const point = new Vector3(), offset = new Vector3(), forward = new Vector3()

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

function collision(site,model,body,position,travel,previous) {
  attitude.copy(previous).slerp(body.quaternion,.5)
  basis(carAxes,attitude)
  let first = Infinity
  for (const mesh of model.children) {
    const half = mesh.userData.hitBox
    orientation.multiplyQuaternions(site.pose,mesh.quaternion)
    basis(partAxes,orientation)
    centre.copy(mesh.position).applyQuaternion(site.pose).add(position)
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

function wreck(scene,variant) {
  const group = createSatellite(variant)
  const parts = group.children.map(mesh=>({
    mesh,
    pivot:mesh.position.clone(),attitude:mesh.quaternion.clone(),
    velocity:new Vector3(),spin:new Vector3(),
  }))
  scene.add(group)
  group.visible = false
  return {group,parts,variant}
}

function shatter(sat,site,position,relativeVelocity) {
  const {group,parts} = sat
  group.position.copy(position)
  group.visible = true
  sat.age = 0
  const kick = Math.min(12,relativeVelocity.length()*.35)
  // Give each intact section its own pivot and impulse only at contact.
  for (const part of parts) {
    const {mesh,pivot,attitude,velocity,spin}=part
    mesh.position.copy(pivot).applyQuaternion(site.pose)
    mesh.quaternion.multiplyQuaternions(site.pose,attitude)
    mesh.scale.setScalar(1)
    offset.copy(mesh.position).add(group.position).sub(point)
    const transfer = 1/(1+.32*offset.length())
    velocity.randomDirection().multiplyScalar(.8+Math.random()*2)
      .addScaledVector(offset.normalize(),2+kick*transfer)
      .addScaledVector(relativeVelocity,-transfer*(.35+.55*Math.random()))
    spin.randomDirection().multiplyScalar(1.7+Math.random()*5+kick*.25)
    part.life = 2.7+Math.random()*1.6
  }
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

  burst(location,relativeVelocity) {
    this.lines.position.copy(location)
    this.velocity.copy(relativeVelocity).multiplyScalar(-.44)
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
    this.scene = new Group()
    this.stations = new Group()
    this.scene.add(this.stations)
    scene.add(this.scene)
    this.field = new SatelliteField(this.stations,small)
    this.wrecks = []
    this.sparks = new Sparks(this.scene,small)
    this.fixedCamera = new PerspectiveCamera()
    this.fieldOrigin = new Vector3()
    this.prevPosition = new Vector3()
    this.inverse = new Quaternion()
    this.hull = new Group()
    this.picker = new Raycaster()
    this.proxy = new Mesh()
    this.intersections = []
    this.previous = new Quaternion()
    this.origin = new Vector3()
    this.destination = new Vector3()
    this.travel = new Vector3()
    this.impactVelocity = new Vector3()
    this.reset()
  }

  reset() {
    this.shotCount = this.count = this.lastTime = 0
    this.locked = false
    this.retained = 0
    this.prevPosition.set(0,0,0)
    this.fieldOrigin.set(0,0,0)
    this.stations.position.set(0,0,0)
    this.scene.quaternion.identity()
    this.inverse.identity()
    this.origin.set(0,0,0)
    this.field.removed.clear()
    this.field.populate(this.origin)
    this.hide()
  }

  hide() {
    this.target = null
    this.sparks.lines.visible = this.sparks.flash.visible = false
    for (const sat of this.wrecks) sat.group.visible = false
    this.field.hide()
  }

  // Pick an existing object along the current heading. A camera switch
  // never teleports a station or restores one the driver already hit.
  intercept(flight) {
    forward.set(0,0,-1).applyQuaternion(flight.rotation)
    this.target = null
    let best = Infinity
    for (const s of this.field.sites) {
      relative.subVectors(s.anchor,this.origin)
      const distance = relative.length()
      if (distance<22 || distance>145 || this.field.removed.has(s.id)) continue
      const altitude = flight.altitude+relative.y/LOCAL_RATE
      if (altitude<=ENTRY_ALTITUDE || altitude>2000) continue
      const cosine = relative.dot(forward)/distance
      if (cosine<.5) continue
      const score = 142*Math.acos(Math.min(1,cosine))+.61*Math.abs(distance-48)
      if (score<best) {
        best=score
        this.target=s
      }
    }
    return Boolean(this.target)
  }

  // T is an explicit approach assist. Thrust and boost stay manual, and any
  // steering, braking or stabilisation immediately releases the approach.
  guide(flight,controls) {
    if (!this.target) return controls
    if (flight.diving || flight.entering || controls.stabilize || controls.throttle<0 ||
        controls.turn || controls.roll || controls.pitch) {
      this.target=null
      return controls
    }
    if (flight.speed<.1) return controls
    relative.subVectors(this.target.anchor,this.origin)
    forward.set(0,0,-1).applyQuaternion(flight.rotation)
    if (relative.dot(forward)<0) {
      this.target=null
      return controls
    }
    const lead = Math.min(.19*LOCAL_RATE,.42*relative.length()/flight.speed)
    relative.addScaledVector(flight.velocity,-lead)
    const yaw = Math.atan2(-relative.x,-relative.z)-flight.yaw
    const pitch = Math.atan2(relative.y,Math.hypot(relative.x,relative.z))-flight.pitch
    return {...controls, turn:MathUtils.clamp(-2.1*Math.sin(yaw),-1,1),
      pitch:MathUtils.clamp(3.15*pitch,-1,1)}
  }

  // Visible instances are drawn in a frame that is fixed to the observer
  // in overview. The vehicle remains at the local renderer's origin. These
  // transforms are also used for shot contacts and separating fragments.
  toWorld(p) {return p.applyQuaternion(this.inverse).add(this.origin)}
  toLocal(p) {return p.sub(this.origin).applyQuaternion(this.scene.quaternion)}

  frame(flight,rig) {
    const cam = rig.camera
    const align = rig.mapLock ?? 0
    const locked = align===1
    const fixed = this.fixedCamera
    this.destination.subVectors(flight.displacement,this.prevPosition).multiplyScalar(LOCAL_RATE).add(this.origin)
    this.prevPosition.copy(flight.displacement)
    if (locked || this.retained>0) {
      // Return the constellation to the chase frame with the lens blend.
      // Reversing the zoom midway preserves the current orientation.
      if (!locked) this.inverse.slerp(identity,Math.max(0,1-align/this.retained))
      this.retained=align
    }
    if (!locked || !this.locked) {
      this.fieldOrigin.copy(this.destination)
      if (this.retained>0) {
        fixed.position.copy(cam.position).applyQuaternion(this.inverse)
        fixed.quaternion.multiplyQuaternions(this.inverse,cam.quaternion)
      }
    }
    if (locked) {
      // A fixed camera holds the whole constellation still. Invert the
      // vehicle camera's pose so turns, pitch and boost move only the car.
      this.inverse.copy(cam.quaternion).invert().premultiply(fixed.quaternion)
      this.destination.copy(cam.position).applyQuaternion(this.inverse).negate()
        .add(fixed.position).add(this.fieldOrigin)
    }
    if (this.retained>0) {
      this.scene.quaternion.copy(this.inverse).invert()
      fixed.projectionMatrix.copy(cam.projectionMatrix)
      fixed.projectionMatrixInverse.copy(cam.projectionMatrixInverse)
      fixed.updateMatrixWorld()
      this.view=fixed
    } else {
      this.inverse.identity()
      this.scene.quaternion.identity()
      this.view=cam
    }
    this.stations.position.subVectors(this.fieldOrigin,this.destination)
    this.locked=locked
  }

  // First reject the bounding sphere, then intersect the triangles of the
  // actual LOD on screen. Empty space around a panel is a genuine miss.
  pick(target,camera) {
    const ray=this.picker
    ray.setFromCamera(target,camera)
    ray.near=camera.near
    ray.far=camera.far
    this.toWorld(ray.ray.origin).sub(this.fieldOrigin)
    ray.ray.direction.applyQuaternion(this.inverse)
    let nearest=null
    for (const s of this.field.visible) {
      const {batch,instanceIndex}=s
      if (batch.geometry.attributes.stationFade?.getX(instanceIndex)<.12) continue
      relative.subVectors(s.anchor,this.fieldOrigin)
      if (ray.ray.distanceSqToPoint(relative)>4**2) continue
      this.proxy.geometry=batch.geometry
      this.proxy.material=batch.material
      batch.getMatrixAt(instanceIndex,this.proxy.matrixWorld)
      this.intersections.length=0
      this.proxy.raycast(ray,this.intersections)
      for (const hit of this.intersections) if (hit.distance<ray.far) {
        ray.far=hit.distance
        nearest={site:s,point:hit.point}
      }
    }
    if (nearest) this.toLocal(nearest.point.add(this.fieldOrigin))
    return nearest
  }

  breakApart(site,position,impact) {
    this.field.removed.add(site.id)
    if (this.target?.id===site.id) this.target=null
    let sat=this.wrecks.find(w=>w.variant===site.variant && !w.group.visible)
    if (!sat) {
      sat=wreck(this.scene,site.variant)
      this.wrecks.push(sat)
    }
    shatter(sat,site,position,impact)
    if (!this.reduced) this.sparks.burst(point,impact)
    return sat
  }

  strike(hit) {
    if (this.field.removed.has(hit.site.id)) return false
    point.copy(hit.point).applyQuaternion(this.inverse)
    relative.subVectors(hit.site.anchor,this.origin)
    const impulse=this.impactVelocity.subVectors(relative,point).normalize().multiplyScalar(-14)
    this.breakApart(hit.site,relative,impulse)
    if (!this.reduced) this.sparks.update(0,offset.set(0,0,0))
    this.shotCount++
    this.field.draw(this.fieldOrigin,this.view)
    return true
  }

  update(dt,flight,body,rig) {
    if (flight.time<this.lastTime) this.reset()
    this.lastTime = flight.time
    this.reduced = rig.reduced
    this.frame(flight,rig)
    const travel = this.travel.subVectors(this.destination,this.origin)
    if (flight.diving || flight.entering) {
      if (flight.entering) this.shotCount=this.count=0
      this.origin.copy(this.destination)
      this.hide()
      return null
    }

    this.hull.position.copy(body.position).applyQuaternion(this.inverse)
    this.hull.quaternion.multiplyQuaternions(this.inverse,body.quaternion)
    this.field.populate(this.fieldOrigin)
    let hit = null
    if (dt>0) {
      this.sparks.update(dt,travel)
      for (const sat of this.wrecks) if (sat.group.visible) {
        sat.group.position.sub(travel)
        fragments(sat,dt)
      }
      const range = (8+travel.length())**2
      const motion = forward.copy(travel).negate()
      for (const s of this.field.sites) {
        relative.subVectors(s.anchor,this.origin)
        if (relative.lengthSq()>range || this.field.removed.has(s.id)) continue
        const model = this.field.types[s.variant].body
        const t = collision(s,model,this.hull,relative,motion,this.previous)
        if (t>1) continue
        const impact = this.impactVelocity.copy(motion).multiplyScalar(1/dt)
        const sat=this.breakApart(s,relative.addScaledVector(motion,t),impact)
        this.target=null
        hit = {speed:impact.length()/LOCAL_RATE,count:++this.count}
        if (!rig.reduced) this.sparks.update(dt*(1-t),offset.copy(travel).multiplyScalar(1-t))
        sat.group.position.addScaledVector(motion,1-t)
        fragments(sat,dt*(1-t))
      }
    }
    this.previous.copy(this.hull.quaternion)
    this.origin.copy(this.destination)
    this.field.draw(this.fieldOrigin,this.view)
    return hit
  }
}
