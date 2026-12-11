import { BufferGeometry, Float32BufferAttribute, Group, Mesh, Vector3 } from 'three'

const TAU = Math.PI*2
const up = new Vector3(0,1,0)

function randomSource(seed) {
  let state = seed >>> 0
  return ()=>{
    state = (state+0x6d2b79f5) >>> 0
    let n = Math.imul(state ^ (state >>> 15), state | 1)
    n ^= n + Math.imul(n ^ (n >>> 7), n | 61)
    return ((n ^ (n >>> 14)) >>> 0)/4294967296
  }
}

// A ring equidistant from the impact guarantees a crack junction exactly at
// the strike. The rest of the sphere uses a perturbed equal-area spiral.
function cells(random) {
  const count = 30+Math.floor(14*random())
  const ring = random()<.5 ? 4 : 5
  const phase = TAU*random()
  const angle = .135+.083*random()
  const sites = []
  for(let i=0;i<count;i++) {
    const t = (i-ring+.6)/(count-ring)
    const theta = i<ring ? angle : Math.acos(.93-1.93*t**1.23)+(random()-.5)*.18
    const phi = phase+(i<ring ? TAU*i/ring : 2.39996323*i)+(random()-.5)*.48
    sites.push(new Vector3().setFromSphericalCoords(1,theta,phi))
  }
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

// Subdivide each shared arc only once. A displaced midpoint must still
// advance around BOTH sites, so the two surface fans can never fold over.
function crack({site,neighbor,a,b},random,step) {
  const path = [a]
  const axis = new Vector3().subVectors(site,neighbor).normalize()
  const normal = new Vector3()
  function split(p,q,depth) {
    if (!depth) {
      path.push(q)
      return
    }
    const mid = new Vector3().addVectors(p,q).normalize()
    const n = normal.crossVectors(p,q)
    const margin = .19*Math.min(n.dot(site),-n.dot(neighbor))
    let shift = p.distanceTo(q)*.17*(random()*2-1)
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
    split(p,point,depth-1)
    split(point,q,depth-1)
  }
  split(a,b,Math.max(0,Math.ceil(Math.log2(a.distanceTo(b)/step))))
  return path
}

function solid(site,border,rows,random) {
  const positions=[], normals=[], crust=[], edge=[], indices=[]
  const count = border.length
  function vertex(p,n,outer,distance) {
    positions.push(p.x,p.y,p.z)
    normals.push(n.x,n.y,n.z)
    crust.push(outer)
    edge.push(distance)
  }
  // The edge field is interpolated on the GPU, independent of screen pixels.
  const segments = border.map((p,i)=>{
    const d = border[(i+1)%count].clone().sub(p)
    return {p,d,inverse:1/d.lengthSq()}
  })
  const diff = new Vector3()
  function distance(point) {
    let best = Infinity
    for (const {p,d,inverse} of segments) {
      diff.subVectors(point,p)
      const t = Math.min(1,Math.max(0,diff.dot(d)*inverse))
      best = Math.min(best,diff.addScaledVector(d,-t).lengthSq())
    }
    return Math.sqrt(best)
  }
  vertex(site,site,1,distance(site))
  const point = new Vector3()
  for(let row=1;row<=rows;row++) {
    const base = crust.length
    for(let i=0;i<count;i++) {
      const p = row===rows ? border[i] : point.lerpVectors(site,border[i],row/rows).normalize()
      vertex(p,p,1,row===rows ? 0 : distance(p))
      const a=base+i, b=base+(i+1)%count
      if (row===1) indices.push(0,a,b)
      else indices.push(a-count,a,b, a-count,b,b-count)
    }
  }

  // Cut facets have hard normals. They taper inward to an off-centre point
  // instead of putting coincident rock walls along the shared surface seam.
  const n = new Vector3()
  function face(a,b,c) {
    n.crossVectors(point.subVectors(b,a),diff.subVectors(c,a)).normalize()
    const base = crust.length
    vertex(a,n,0,0); vertex(b,n,0,0); vertex(c,n,0,0)
    indices.push(base,base+1,base+2)
  }
  let rim = border
  for (const depth of [.08,.23,.47,.69]) {
    const inner = border.map(p=>p.clone().lerp(site,.33*depth)
      .setLength(1-depth*(.91+.18*random())))
    for(let i=0;i<count;i++) {
      const j = (i+1)%count
      face(rim[j],rim[i],inner[i])
      face(rim[j],inner[i],inner[j])
    }
    rim = inner
  }
  const tip = site.clone().multiplyScalar(.055+.11*random())
  for(let i=0;i<count;i++) face(rim[(i+1)%count],rim[i],tip)
  const geometry = new BufferGeometry()
  const position = new Float32BufferAttribute(positions,3)
  geometry.setAttribute('position',position)
  geometry.setAttribute('source',position)
  geometry.setAttribute('normal',new Float32BufferAttribute(normals,3))
  geometry.setAttribute('crust',new Float32BufferAttribute(crust,1))
  geometry.setAttribute('edge',new Float32BufferAttribute(edge,1))
  geometry.setIndex(indices)
  return geometry
}

export class Fracture {
  constructor(seed,material,small=false) {
    this.root = new Group()
    const random = randomSource(seed)
    const twist = (random()-.5)*.54
    const regions = cells(random)
    this.parts = regions.map(({site,links})=>{
      const border = []
      for(const link of links) {
        if(link.reverse) border.push(...link.reverse.path.slice(1).reverse())
        else {
          link.path = crack(link,random,small ? .084 : .043)
          border.push(...link.path.slice(0,-1))
        }
      }
      const radius = Math.max(...border.map(p=>p.distanceTo(site)))
      const geometry = solid(site,border,Math.ceil(radius/(small ? .067 : .037)),random)
      const mesh = new Mesh(geometry,material)
      this.root.add(mesh)
      const direction = new Vector3(site.x,0,site.z).normalize()
      direction.applyAxisAngle(up,twist+(random()-.5)*.3)
      // Near-camera fragments spread laterally, clearing the line of sight.
      direction.multiplyScalar(Math.max(.78,Math.hypot(site.x,site.z)))
      direction.y = site.y*(site.y>0 ? .31 : .68)
      direction.multiplyScalar(.85+.41*random())
      const axis = new Vector3(random()-.5,random()-.5,random()-.5).normalize()
      const spin = (.36+random()*.9)*Math.min(1,.48/radius)
      const pivot = site.clone().multiplyScalar(.72)
      return {mesh,pivot,direction,axis,spin,delay:(1-site.y)*.14+.09*random()}
    })
  }

  update(seconds) {
    for(const {mesh,pivot,direction,axis,spin,delay} of this.parts) {
      const t = Math.max(0,seconds-1.7-delay)
      const distance = t*(.049+t*(.127+.0039*t))
      mesh.quaternion.setFromAxisAngle(axis,spin*t*t/(t+2.3))
      mesh.position.copy(pivot).applyQuaternion(mesh.quaternion).negate()
        .add(pivot).addScaledVector(direction,distance)
    }
  }

  dispose() {
    for(const {mesh} of this.parts) mesh.geometry.dispose()
    this.root.clear()
    this.parts.length = 0
  }
}
