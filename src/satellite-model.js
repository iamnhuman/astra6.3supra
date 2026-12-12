import {
  BoxGeometry, CylinderGeometry, DataTexture, Euler, Group, LatheGeometry, LinearFilter,
  LinearMipmapLinearFilter, Mesh, MeshStandardMaterial, Quaternion, SphereGeometry,
  SRGBColorSpace, TorusGeometry, Vector2, Vector3,
} from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

// One shared finish atlas keeps each breakaway section to one draw call.
// The left 3/4 is photovoltaic glass. Each row on the right is a solid
// finish [sRGB, roughness, metalness, optional light colour].
const finishes = {
  alloy: [0xb9c7d6,.27,.76],
  titanium: [0x52647a,.32,.72],
  gold: [0xffad38,.30,.67],
  copper: [0xc56d29,.34,.57],
  ceramic: [0xe7ebed,.52,.18],
  rubber: [0x111924,.67,.03],
  lens: [0x123775,.09,.69,0x052453],
  red: [0xd72a11,.19,.14,0xff2503],
  aqua: [0x12c7ff,.19,.14,0x17e1ff],
}
const rows = Object.values(finishes)
const swatches = Object.keys(finishes)
const up = new Vector3(0,1,0)
const sides = [-1,1]
const prototypes = []
let finish

function satelliteFinish() {
  const albedo = new Uint8Array(512*512*4)
  const surface = new Uint8Array(16*16*4)
  const emission = new Uint8Array(16*16*4)
  function put(data,offset,rgb) {
    data[offset]=rgb>>16
    data[offset+1]=rgb>>8
    data[offset+2]=rgb
    data[offset+3]=255
  }
  for (let y=0;y<16;y++) for (let x=0;x<16;x++) {
    // A gutter prevents a bright lamp from leaking through the panel edge.
    const [,rough,metal,light=0] = (x>=13 && rows[y]) || [0,.21,.42]
    const i = (y*16+x)*4
    surface.set([0,rough*255,metal*255,255],i)
    put(emission,i,light)
  }
  // Clipped silicon corners, copper ribbons and fine silver collectors.
  // Mipmaps average the fingers together as the satellite recedes.
  for (let y=0;y<512;y++) for (let x=0;x<512;x++) {
    const i = (y*512+x)*4
    if (x>=416) {
      put(albedo,i,rows[y>>5]?.[0] || 0)
      continue
    }
    const u=x%32, v=y%32
    const column=x>>5, row=y>>5
    const sheen = Math.sin(53*column+17*row)+.6*Math.sin(.031*(x+y))
    const corner = Math.min(u,31-u)+Math.min(v,31-v)<5
    if (u===0 || v===0 || corner) put(albedo,i,0x15212d)
    else if (u===1 || v===1) put(albedo,i,0x9daab9)
    else if (u===9 || u===23) put(albedo,i,0xd1ac71)
    else {
      const trace = v%5===0 ? 23 : 0
      albedo[i]   = 17+trace+5*sheen
      albedo[i+1] = 52+trace+9*sheen
      albedo[i+2] = 123+trace+20*sheen
      albedo[i+3] = 255
    }
  }
  function texture(data,size,srgb) {
    const map = new DataTexture(data,size,size)
    if (srgb) map.colorSpace = SRGBColorSpace
    map.magFilter = LinearFilter
    if (size>16) {
      map.minFilter = LinearMipmapLinearFilter
      map.generateMipmaps = true
      map.anisotropy = 4
    }
    map.needsUpdate = true
    return map
  }
  const metal = texture(surface,16,false)
  return new MeshStandardMaterial({
    map:texture(albedo,512,true), roughness:1, metalness:1,
    metalnessMap:metal, roughnessMap:metal,
    emissiveMap:texture(emission,16,true), emissive:0xffffff, emissiveIntensity:4,
  })
}

// Creases in the thermal blanket change the reflected light as it rolls.
// Displace by position so the six faces stay joined at the seams.
function blanket(width,height,depth) {
  const g = new BoxGeometry(width,height,depth,24,18,18)
  const pos = g.attributes.position
  for (let i=0;i<pos.count;i++) {
    const x=pos.getX(i), y=pos.getY(i), z=pos.getZ(i)
    const fold = Math.sin(71*x-46*y+97*z)*Math.cos(24*y+31*z)
    const ripple = Math.sin(29*x+65*y-73*z)
    const stretch = 1+.023*fold+.009*ripple
    pos.setXYZ(i,x*stretch,y*stretch,z*stretch)
  }
  g.computeVertexNormals()
  return g
}

function build(variant) {
  const parts = [], shapes = []
  function add(g,skin,x=0,y=0,z=0) {
    const uv = g.attributes.uv
    const row = swatches.indexOf(skin)
    for (let i=0;i<uv.count;i++) {
      if (skin==='solar') uv.setXY(i,.006+.738*uv.getX(i),uv.getY(i))
      else uv.setXY(i,.875,(row+.5)/16)
    }
    shapes.push(g.translate(x,y,z))
  }
  function box(skin,w,h,d,x,y,z) {
    add(new BoxGeometry(w,h,d),skin,x,y,z)
  }
  function barrel(skin,radius,length,x,y,z) {
    add(new CylinderGeometry(radius,radius,length,32).rotateX(Math.PI/2),skin,x,y,z)
  }
  function rod(skin,radius,from,to) {
    const a=new Vector3(...from), b=new Vector3(...to)
    const p = a.clone().lerp(b,.5)
    const axis = new Quaternion().setFromUnitVectors(up,b.clone().sub(a).normalize())
    add(new CylinderGeometry(radius,radius,a.distanceTo(b),8).applyQuaternion(axis),skin,p.x,p.y,p.z)
  }
  function beacon(side,x,y,z) {
    add(new SphereGeometry(.043,10,6),side>0 ? 'aqua' : 'red',x,y,z)
  }
  function section(name,x=0,y=0,z=0,tilt=0,yaw=0) {
    const geometry = mergeGeometries(shapes)
    shapes.length=0
    // The collision box follows the leaf's tilt instead of filling the
    // surrounding empty space with an axis-aligned slab.
    const rotation = new Quaternion().setFromEuler(new Euler(tilt,yaw,0,'YXZ'))
    geometry.computeBoundingBox()
    const centre = geometry.boundingBox.getCenter(new Vector3())
    const hitBox = geometry.boundingBox.getSize(new Vector3()).multiplyScalar(.5)
    geometry.translate(-centre.x,-centre.y,-centre.z)
    centre.applyQuaternion(rotation).add(new Vector3(x,y,z))
    parts.push({name,geometry,centre,rotation,hitBox})
  }

  // Bus, panel drive shafts, folded thermal sheets and corner stringers.
  const telescope = variant===1
  if (telescope) {
    barrel('ceramic',.63,1.04,0,0,0)
    for (const s of sides) {
      barrel('gold',.643,.16,0,0,s*.28)
      barrel('titanium',.655,.055,0,0,s*.49)
    }
  } else {
    add(blanket(1.28,1.03,.95),'gold')
    for (const s of sides) {
      box('alloy',1.36,.065,1.03,0,s*.53,0)
      for (const t of sides) box('alloy',.057,1.05,.057,.636*s,0,.47*t)
      box('copper',.043,1.03,.995,s*.33,0,0)
    }
  }
  for (const s of sides) {
    rod('alloy',.065,[.55*s,0,0],[1.03*s,0,0])
    rod('titanium',.135,[.63*s,0,0],[.78*s,0,0])
    rod('gold',.082,[.82*s,0,0],[.89*s,0,0])
  }
  section('bus')

  // Equipment rack, radiator fins and four recessed exhaust bells.
  box('titanium',.98,.79,.29,0,0,-.63)
  box('rubber',.8,.59,.08,0,0,-.80)
  for (let i=-4;i<=4;i++) box('alloy',.46,.019,.063,0,i*.061,-.846)
  for (const s of sides) for (const t of sides) {
    const x=s*.429,y=t*.316
    add(new CylinderGeometry(.055,.104,.20,16).rotateX(Math.PI/2),'copper',x,y,-.853)
    barrel('rubber',.086,.01,x,y,-.955)
  }
  section('rack')

  // Dish surface, metal lip, tripod feed and horn. Two nested surfaces
  // give the reflector a distinct graphite back when it tumbles.
  function dish(side,r) {
    const profile = Array.from({length:10},(_,i)=>{
      const t=i/9
      return new Vector2(t*r,.34*t*t*r)
    })
    barrel('titanium',.26*r,.24,0,0,-.108)
    add(new LatheGeometry(profile,40).rotateX(Math.PI/2),'titanium',0,0,-.013)
    add(new LatheGeometry(profile.reverse(),40).rotateX(Math.PI/2),'ceramic')
    add(new TorusGeometry(r,.016,6,40),'alloy',0,0,.34*r)
    for (let i=0;i<3;i++) {
      const a=2*Math.PI*i/3
      rod('titanium',.012,[.93*r*Math.sin(a),.93*r*Math.cos(a),.29*r],[0,0,.85*r])
    }
    barrel('gold',.115*r,.21*r,0,0,.83*r)
    barrel('rubber',.075*r,.02,0,0,.94*r)
    section('reflector-'+side,side*.415,side ? .06 : .27,.712,-.35,side ? side*.46 : .17)
  }
  if (telescope) {
    barrel('rubber',.535,.73,0,0,.864)
    for (let i=0;i<6;i++) barrel('titanium',.565,.025,0,0,.56+i*.119)
    barrel('alloy',.562,.064,0,0,1.228)
    barrel('rubber',.507,.009,0,0,1.263)
    add(new SphereGeometry(.423,32,14).scale(1,1,.25),'lens',0,0,1.241)
    for (const s of sides) for (const t of sides)
      rod('titanium',.012,[s*.36,t*.36,1.259],[0,0,1.366])
    barrel('gold',.108,.09,0,0,1.34)
    section('optics')
  } else if (variant===2) {
    for (const s of sides) dish(s,.412)
  } else dish(0,.658)

  for (const s of sides) {
    const y = (s===1 ? 1.43 : .99) + .14*variant
    rod('alloy',.016,[.46*s,.48,0],[.61*s,y,0])
    rod('titanium',.047,[.46*s,.48,0],[.49*s,.655,0])
    beacon(s,.61*s,y,0)
    section('aerial-'+s)
  }

  // Individual double-sided photovoltaic leaves, bus bars and hinges.
  const count = telescope ? 3 : 2
  const width = 2.54/count
  const height = [1.41,.91,1.94][variant]
  for (const s of sides) for (let i=0;i<count;i++) {
    const x = s*(.96+width*(i+.5))
    box('alloy',width-.029,height,.046,0,0,0)
    box('solar',width-.094,height-.079,.053,0,0,0)
    box('alloy',width-.03,.021,.061,0,0,0)
    for (const t of sides) {
      box('titanium',.091,.072,.083,-s*width*.5,t*height*.34,0)
      if (i===count-1) {
        box('gold',.083,.12,.062,s*(width*.5-.055),t*(height*.5-.065),0)
      }
    }
    if (i===count-1) beacon(s,s*(width*.5-.049),height*.5-.062,.03)
    section('wing-'+s+'-'+i,x,0,0,[.12,-.31,.22][variant])
  }
  return parts
}

// Meshes need independent transforms and bounds during breakup, but the
// immutable geometry and maps are shared by every pass of the same craft.
export function createSatellite(variant=0) {
  const group = new Group()
  const id = variant===1 || variant===2 ? variant : 0
  group.name = ['Relay','Observer','Twin'][id]
  finish ??= satelliteFinish()
  for (const part of prototypes[id] ??= build(id)) {
    const mesh = new Mesh(part.geometry,finish)
    mesh.name = part.name
    mesh.position.copy(part.centre)
    mesh.quaternion.copy(part.rotation)
    mesh.userData.hitBox = part.hitBox.clone()
    group.add(mesh)
  }
  return group
}
