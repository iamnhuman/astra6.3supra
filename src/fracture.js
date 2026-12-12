import { BufferAttribute, BufferGeometry, Group, MathUtils, Mesh, Object3D, Vector3 } from 'three'

const TAU = Math.PI*2
const up = new Vector3(0,1,0)
const burst = 1.7
export const ROCK_END = 6.35

function randomSource(seed) {
  let state = seed >>> 0
  return ()=>{
    state = (state+0x6d2b79f5) >>> 0
    let n = Math.imul(state ^ (state >>> 15), state | 1)
    n ^= n + Math.imul(n ^ (n >>> 7), n | 61)
    return ((n ^ (n >>> 14)) >>> 0)/4294967296
  }
}

// The first ring guarantees a junction exactly at the impact. Two staggered
// belts fill the nearby cap, then a sparse spiral covers the rest of Earth.
function cells(random) {
  const distant = 25+Math.floor(9*random())
  const ring = random()<.5 ? 5 : 6
  const phase = TAU*random()
  const sites = []
  function belt(n,angle,scatter,offset) {
    for(let i=0;i<n;i++) {
      const theta = angle+scatter*(random()-.5)
      const phi = phase+offset+TAU*(i+.4*(random()-.5))/n
      sites.push(new Vector3().setFromSphericalCoords(1,theta,phi))
    }
  }
  belt(ring,.024+.012*random(),0,0)
  belt(8,.101,.042,.43)
  belt(10,.242,.085,.18)
  for(let i=0;i<distant;i++) {
    const t = (i+.6)/distant
    const theta = Math.acos(.91-1.91*t**1.23)+(random()-.5)*.16
    const phi = phase+2.39996323*i+(random()-.5)*.48
    sites.push(new Vector3().setFromSphericalCoords(1,theta,phi))
  }
  const count = sites.length
  // A convex hull face is dual to a spherical Voronoi vertex. Each vertex
  // object is shared by all cells that meet there, including the polar face.
  const corners = sites.map((_,i)=>i<ring ? [up] : [])
  const a = new Vector3(), b = new Vector3(), p = new Vector3()
  for(let i=0;i<count;i++) for(let j=i+1;j<count;j++) {
    a.subVectors(sites[j],sites[i])
    for(let k=Math.max(j+1,ring);k<count;k++) {
      p.crossVectors(a,b.subVectors(sites[k],sites[i])).normalize()
      if (p.dot(sites[i])<0) p.negate()
      const limit = p.dot(sites[i])+1e-10
      if(sites.some(v=>p.dot(v)>limit)) continue
      const shared = p.clone()
      for (const n of [i,j,k]) corners[n].push(shared)
    }
  }
  const sides = new Map()
  return sites.map((site,i)=>{
    const u = new Vector3().crossVectors(site,up).normalize()
    const v = new Vector3().crossVectors(site,u)
    const az = p=>Math.atan2(p.dot(v),p.dot(u))
    const points = corners[i].sort((a,b)=>az(a)-az(b))
    const links = points.map((a,j)=>{
      const b = points[(j+1)%points.length]
      const reverse = sides.get(b)?.get(a)
      if (reverse) {
        reverse.neighbor = site
        return {reverse}
      }
      const link = {a,b,site}
      if (!sides.has(a)) sides.set(a,new Map())
      sides.get(a).set(b,link)
      return link
    })
    return {site,links}
  })
}

// At orbital altitude the patch below the pilot occupies far more pixels
// than the distant limb. Only the impact gets the smallest triangles.
function spacing(point,small) {
  return Math.min(.049,.0045+.105*point.distanceTo(up))*(small ? 1.8 : 1)
}

// Subdivide each shared arc only once. A displaced midpoint must still
// advance around BOTH sites, so the two surface fans can never fold over.
function crack({site,neighbor,a,b},random,small) {
  const path = [a]
  const axis = new Vector3().subVectors(site,neighbor).normalize()
  const normal = new Vector3()
  function split(p,q) {
    const length = p.distanceTo(q)
    if (length<=Math.min(spacing(p,small),spacing(q,small))) {
      path.push(q)
      return
    }
    const mid = new Vector3().addVectors(p,q).normalize()
    const n = normal.crossVectors(p,q)
    const margin = .19*Math.min(n.dot(site),-n.dot(neighbor))
    let shift = length*.19*(random()*2-1)
    const point = new Vector3()
    while (true) {
      point.copy(mid).addScaledVector(axis,shift).normalize()
      normal.crossVectors(p,point)
      if (normal.dot(site)>margin && normal.dot(neighbor)<-margin) {
        normal.crossVectors(point,q)
        if (normal.dot(site)>margin && normal.dot(neighbor)<-margin) break
      }
      shift *= .5
      if (Math.abs(shift)<1e-9) { point.copy(mid); break }
    }
    split(p,point)
    split(point,q)
  }
  split(a,b)
  return path
}

function solid(site,border,rows,depth,random) {
  const count = border.length
  // Allocate the final GPU buffers directly. Each cut face has its own
  // normal, while the curved exterior shares vertices between triangles.
  const layers = [.11,.35,.68]
  const faces = count*(2*layers.length+1)
  const size = 1+rows*count+3*faces
  const positions=new Float32Array(size*3), normals=new Float32Array(size*3)
  const crust=new Uint8Array(size), edge=new Float32Array(size)
  const indices=new Uint16Array(3*(count*(2*rows-1)+faces))
  let cursor=0, index=0
  function vertex(p,n,outer,distance) {
    p.toArray(positions,3*cursor)
    n.toArray(normals,3*cursor)
    crust[cursor]=outer
    edge[cursor++]=distance
  }
  function triangle(a,b,c) {
    indices[index++]=a
    indices[index++]=b
    indices[index++]=c
  }
  // The edge field is interpolated on the GPU, independent of screen pixels.
  const segments = border.map((p,i)=>{
    const d = border[(i+1)%count].clone().sub(p)
    return {p,d,inverse:1/d.lengthSq()}
  })
  // Enclose short runs of the rim in spheres. The radial endpoint gives
  // an upper bound, so distant runs need no individual segment tests.
  const spans = []
  for (let start=0;start<count;start+=8) {
    const end = Math.min(start+8,count)
    const center = border[(start+end)>>1]
    let radius = 0
    for(let j=start;j<=end;j++) radius=Math.max(radius,center.distanceTo(border[j%count]))
    spans.push({start,end,center,radius})
  }
  const diff = new Vector3()
  function distance(point,i=0) {
    let best = point.distanceToSquared(border[i])
    for (const {start,end,center,radius} of spans) {
      if (point.distanceToSquared(center)>(radius+Math.sqrt(best))**2) continue
      for (let j=start;j<end;j++) {
        const {p,d,inverse} = segments[j]
        diff.subVectors(point,p)
        const t = Math.min(1,Math.max(0,diff.dot(d)*inverse))
        best = Math.min(best,diff.addScaledVector(d,-t).lengthSq())
      }
    }
    return Math.sqrt(best)
  }
  vertex(site,site,1,distance(site))
  const point = new Vector3()
  for(let row=1;row<=rows;row++) {
    const base = cursor
    for(let i=0;i<count;i++) {
      const p = row===rows ? border[i] : point.lerpVectors(site,border[i],row/rows).normalize()
      vertex(p,p,1,row===rows ? 0 : distance(p,i))
      const a=base+i, b=base+(i+1)%count
      if (row===1) triangle(0,a,b)
      else {
        triangle(a-count,a,b)
        triangle(a-count,b,b-count)
      }
    }
  }

  // Cut facets have hard normals. They taper inward to an off-centre point
  // instead of putting coincident rock walls along the shared surface seam.
  const n = new Vector3()
  function face(a,b,c) {
    n.crossVectors(point.subVectors(b,a),diff.subVectors(c,a)).normalize()
    const base = cursor
    vertex(a,n,0,0); vertex(b,n,0,0); vertex(c,n,0,0)
    triangle(base,base+1,base+2)
  }
  let rim = border
  for (const layer of layers) {
    const inner = border.map(p=>p.clone().lerp(site,.44*layer)
      .setLength(1-depth*layer*(.91+.18*random())))
    for(let i=0;i<count;i++) {
      const j = (i+1)%count
      face(rim[j],rim[i],inner[i])
      face(rim[j],inner[i],inner[j])
    }
    rim = inner
  }
  const tip = site.clone().multiplyScalar(1-depth)
  for(let i=0;i<count;i++) face(rim[(i+1)%count],rim[i],tip)
  const geometry = new BufferGeometry()
  const position = new BufferAttribute(positions,3)
  geometry.setAttribute('position',position)
  geometry.setAttribute('source',position)
  geometry.setAttribute('normal',new BufferAttribute(normals,3))
  geometry.setAttribute('crust',new BufferAttribute(crust,1))
  geometry.setAttribute('edge',new BufferAttribute(edge,1))
  geometry.setIndex(new BufferAttribute(indices,1))
  return geometry
}

// Integrate signed tetrahedra so a densely tessellated rim doesn't bias
// the centre of rotation towards the surface of an asymmetric rock.
function centroid(geometry) {
  const {position} = geometry.attributes
  const indices = geometry.index.array
  const sum = new Vector3(), a = new Vector3(), b = new Vector3(), c = new Vector3()
  const cross = new Vector3()
  let volume = 0
  for(let i=0;i<indices.length;i+=3) {
    a.fromBufferAttribute(position,indices[i])
    b.fromBufferAttribute(position,indices[i+1])
    c.fromBufferAttribute(position,indices[i+2])
    const weight = a.dot(cross.crossVectors(b,c))
    sum.addScaledVector(a.add(b).add(c),weight)
    volume += weight
  }
  return sum.multiplyScalar(.25/volume)
}

// A brief second impulse follows the initial separation as the exposed
// interior vents. Use the same analytic transform for the rock on screen
// and for ejecta born on it, independently of frame rate or pause.
function pose(part,seconds,object) {
  const {pivot,direction,axis,spin,delay,arrival,opening,inertia,vent,pressure}=part
  const scale = 1-MathUtils.smoothstep(seconds,4.25,ROCK_END)
  const wave = MathUtils.smoothstep(seconds,arrival,Math.min(arrival+.22,burst))
  const t = Math.max(0,seconds-burst-delay)
  const s = Math.max(0,seconds-vent)
  const drift = t*t/(t+inertia)
  const travel = (1-pressure)*drift+pressure*s*s/(s+.24)
  object.quaternion.setFromAxisAngle(axis,spin*travel)
  object.scale.setScalar(scale)
  // T(center + displacement) * R * S * T(-center)
  object.position.copy(pivot).applyQuaternion(object.quaternion).multiplyScalar(-scale)
    .add(pivot).addScaledVector(direction,opening*wave+travel)
}

function pointAt(part,time,object,point,out) {
  pose(part,time,object)
  return out.copy(point).multiplyScalar(object.scale.x)
    .applyQuaternion(object.quaternion).add(object.position)
}

export class Fracture {
  constructor(seed,material,small=false) {
    this.root = new Group()
    this.seed = seed
    const random = randomSource(seed)
    const twist = (random()-.5)*.54
    const regions = cells(random)
    // A finer crack consumes more samples. Give each path and each rock
    // its own stream so quality settings cannot change launch timing.
    const stream = ()=>randomSource(random()*4294967296)
    this.parts = regions.map(({site,links},i)=>{
      const border = []
      for(const link of links) {
        if(link.reverse) border.push(...link.reverse.path.slice(1).reverse())
        else {
          link.path = crack(link,stream(),small)
          border.push(...link.path.slice(0,-1))
        }
      }
      const radius = Math.max(...links.map(link=>site.distanceTo(link.reverse?.b ?? link.a)))
      const size = MathUtils.smoothstep(radius,.04,.67)
      const depth = (.113+.8*size)*(.92+.15*random())
      const rows = Math.ceil(radius/(spacing(site,small)*.84))
      const geometry = solid(site,border,rows,depth,stream())
      const mesh = new Mesh(geometry,material)
      this.root.add(mesh)
      const pivot = centroid(geometry)
      const arc = Math.acos(site.y)/Math.PI
      const arrival = burst*arc
      const opening = .00048+.0011*random()
      const delay = i===0 ? 0 : .36*arc+.12*size+.08*random()
      const inertia = .53+1.14*size
      const direction = new Vector3(site.x,0,site.z).normalize()
      direction.applyAxisAngle(up,twist+(random()-.5)*.3)
      // Near-camera fragments spread laterally, clearing the line of sight.
      const lateral = Math.hypot(site.x,site.z)
      direction.multiplyScalar(.59+.41*lateral)
      direction.y = site.y*(site.y>0 ? .14+.34*lateral : .78)
      direction.normalize().multiplyScalar((1.04-.41*size)*(.81+.34*random()))
      const axis = new Vector3(random()-.5,random()-.5,random()-.5).normalize()
      const spin = (.8+random()*1.45)*(1-.7*size)
      const vent = burst+delay+.47+1.12*random()
      const pressure = .11+.12*random()
      return {mesh,pivot,direction,axis,spin,delay,arrival,opening,inertia,vent,pressure,
        rim:1+(rows-1)*border.length, count:border.length}
    })
  }

  update(seconds) {
    this.root.visible = seconds<ROCK_END
    for(const part of this.parts) pose(part,seconds,part.mesh)
  }

  // Populate both instanced passes once per split. The first sparks tear
  // along the faults near the strike. Later bursts shear off the actual
  // tumbling cut faces and inherit the velocity of that point on the rock.
  ejecta(launch,impulse) {
    const random=randomSource(this.seed ^ 0xbfe730d1)
    const near=this.parts.filter(p=>p.arrival<.085)
    const object=new Object3D(), point=new Vector3(), other=new Vector3()
    const anchor=new Vector3(), velocity=new Vector3(), normal=new Vector3()
    const spray=new Vector3()
    const dt=.002
    for(let i=0;i<launch.count;i++) {
      const early=i%7===0
      // Alternate fountains on the rim near the strike with later ones
      // on the moving mantle. Keep the same instance budget on every GPU.
      const fountain=i%21===1
      const late=!early && i%2===0
      const source=early || (fountain && !late) ? near : this.parts
      const part=source[Math.floor(random()*source.length)]
      const {rim,count,mesh,vent,delay,arrival,inertia}=part
      const {position}=mesh.geometry.attributes
      const j=Math.floor(random()*count)
      // The rim is followed by independent triples forming the cut facets.
      if (late) {
        const layer=Math.floor(3*random())
        const base=rim+count+3*(2*(layer*count+j)+Math.floor(2*random()))
        point.fromBufferAttribute(position,base)
          .lerp(other.fromBufferAttribute(position,base+1),random())
          .lerp(other.fromBufferAttribute(position,base+2),1-Math.sqrt(random()))
        normal.fromBufferAttribute(mesh.geometry.attributes.normal,base)
      } else {
        point.fromBufferAttribute(position,rim+j)
          .lerp(other.fromBufferAttribute(position,rim+(j+1)%count),random())
        normal.copy(point).normalize()
      }
      const time=early ? .1+arrival+random()*1.45 :
        late ? vent+random()**2*1.28 : burst+delay+random()*.42
      pointAt(part,time,object,point,anchor)
      normal.applyQuaternion(object.quaternion)
      pointAt(part,time+dt,object,point,velocity).sub(anchor).divideScalar(dt)
      const mass=fountain ? .8+.2*random() : random()
      const speed=(early ? .032 : .33+.44*random())*(1.38-.94*mass)
      other.set(random()-.5,random()-.5,random()-.5).normalize()
      // Redirect the inward hemisphere so chips cannot launch through
      // the parent face. Heavier pieces retain more of its original drift.
      if (other.dot(normal)<0) other.reflect(normal)
      velocity.addScaledVector(normal,speed*.34).addScaledVector(other,speed)
      const radius=(early ? .00016+.00052*mass : (.0011+.014*mass**4)*inertia)
      launch.setXYZW(i,anchor.x,anchor.y,anchor.z,time)
      impulse.setXYZW(i,velocity.x,velocity.y,velocity.z,radius)
      if (fountain) {
        // A large clot pulls a fan of smaller droplets out of the same
        // opening. Add only outward and tangential velocity to the jet.
        const end=Math.min(i+3,launch.count-1)
        while (i<end) {
          i++
          spray.set(random()-.5,random()-.5,random()-.5).projectOnPlane(normal)
          spray.multiplyScalar(.35).addScaledVector(normal,.025+.18*random()).add(velocity)
          launch.setXYZW(i,anchor.x,anchor.y,anchor.z,time)
          impulse.setXYZW(i,spray.x,spray.y,spray.z,radius*(.09+.26*random()))
        }
      }
    }
    launch.needsUpdate=impulse.needsUpdate=true
  }

  dispose() {
    for(const {mesh} of this.parts) mesh.geometry.dispose()
    this.root.clear()
    this.parts.length = 0
  }
}
