import {
  BoxGeometry, CylinderGeometry, DataTexture, Euler, Group, LatheGeometry, LinearFilter,
  LinearMipmapLinearFilter, Mesh, MeshStandardMaterial, Quaternion, SphereGeometry,
  SRGBColorSpace, Vector2, Vector3,
} from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

// One shared finish atlas keeps each breakaway section to one draw call.
// The left 3/4 is photovoltaic glass. Each row on the right is a solid
// finish [sRGB, roughness, metalness, optional light colour].
const finishes = {
  alloy: [0xb9c7d6,.46,.72],
  titanium: [0x52647a,.48,.67],
  gold: [0xffad38,.44,.65],
  copper: [0xc56d29,.46,.57],
  ceramic: [0xe7ebed,.60,.18],
  rubber: [0x111924,.67,.03],
  lens: [0x123775,.28,.62,0x052453],
  red: [0xd72a11,.19,.14,0xff2503],
  aqua: [0x12c7ff,.19,.14,0x17e1ff],
}
const rows = Object.values(finishes)
const swatches = Object.keys(finishes)
const up = new Vector3(0,1,0)
const sides = [-1,1]
const prototypes = []
let finish

// Both faces of the solid leaf use the same photovoltaic tile. The narrow
// sides sample plain alloy, so a grazing angle never squeezes a whole array
// into a line. The same UVs work on the instanced, distant version.
export function satelliteUV(g,skin) {
  const {uv,normal} = g.attributes
  const row = swatches.indexOf(skin==='solar' ? 'alloy' : skin)
  for (let i=0;i<uv.count;i++) {
    if (skin==='solar' && Math.abs(normal.getZ(i))>.99) {
      uv.setXY(i,(.5+383*uv.getX(i))/512,(.5+511*uv.getY(i))/512)
    } else uv.setXY(i,.875,(row+.5)/16)
  }
  return g
}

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
    const [,rough,metal,light=0] = (x>=13 && rows[y]) || [0,.42,.38]
    const i = (y*16+x)*4
    surface.set([0,rough*255,metal*255,255],i)
    put(emission,i,light)
  }
  // Frame and bus bar share the glass surface. A metallic plate behind
  // the glass would punch through it in the depth buffer at flyby range.
  for (let y=0;y<512;y++) for (let x=0;x<512;x++) {
    const i = (y*512+x)*4
    if (x>=416) {
      put(albedo,i,rows[y>>5]?.[0] || 0)
      continue
    }
    const rim = Math.min(x,383-x,y,511-y)
    if (x>=384) { put(albedo,i,0x283f79); continue }
    if (rim<8 || Math.abs(y-255.5)<3) { put(albedo,i,0xa6b7cd); continue }
    const col=(x-8)/46, row=(y-8)/49.6
    const u=Math.abs(col-Math.round(col)), v=Math.abs(row-Math.round(row))
    const sheen = Math.sin(53*Math.floor(col)+17*Math.floor(row))+.6*Math.sin(.031*(x+y))
    const edge = Math.max(0,1-24*Math.min(u,v))
    const wire = Math.max(0,1-34*Math.abs(u-.25))
    const trace = 4*Math.cos(row*Math.PI*14)
    albedo[i]   = 21+trace+4*sheen+73*edge+57*wire
    albedo[i+1] = 54+trace+7*sheen+60*edge+37*wire
    albedo[i+2] = 124+trace+13*sheen+16*edge-12*wire
    albedo[i+3] = 255
  }
  function texture(data,size,srgb) {
    const map = new DataTexture(data,size,size)
    if (srgb) map.colorSpace = SRGBColorSpace
    map.magFilter = LinearFilter
    if (size>16) {
      map.minFilter = LinearMipmapLinearFilter
      map.generateMipmaps = true
      map.anisotropy = 8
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

// Creases in the thermal blanket change the reflected light with viewpoint.
// Displace by position so the six faces stay joined at the seams.
function blanket(width,height,depth) {
  const g = new BoxGeometry(width,height,depth,24,18,18)
  const pos = g.attributes.position
  for (let i=0;i<pos.count;i++) {
    const x=pos.getX(i), y=pos.getY(i), z=pos.getZ(i)
    const fold = Math.sin(71*x-46*y+97*z)*Math.cos(24*y+31*z)
    const ripple = Math.sin(29*x+65*y-73*z)
    const stretch = 1+.014*fold+.006*ripple
    pos.setXYZ(i,x*stretch,y*stretch,z*stretch)
  }
  g.computeVertexNormals()
  return g
}

function build(variant) {
  const parts = [], shapes = []
  function add(g,skin,x=0,y=0,z=0) {
    shapes.push(satelliteUV(g,skin).translate(x,y,z))
  }
  function box(skin,w,h,d,x,y,z) {
    add(new BoxGeometry(w,h,d),skin,x,y,z)
  }
  // A sequence of (radius, z) pairs describes the exposed surface. Adjacent
  // finishes share their boundary instead of stacking capped cylinders.
  function turned(skin,path,x=0,y=0,segments=32) {
    const profile = path.map(([r,z])=>new Vector2(r,z))
    add(new LatheGeometry(profile,segments).rotateX(Math.PI/2),skin,x,y)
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
    turned('ceramic',[[.63,-.20],[.63,.20]])
    for (const s of sides) {
      const band = (skin,profile)=>turned(skin, s>0 ? profile : profile.reverse().map(([r,z])=>[r,-z]))
      band('gold',[[.63,.20],[.654,.21],[.654,.35],[.63,.36]])
      band('ceramic',[[.63,.36],[.63,.45]])
      band('titanium',[[.63,.45],[.66,.46],[.66,.50],[.63,.52],[0,.52]])
    }
  } else {
    add(blanket(1.28,1.03,.95),'gold')
    for (const s of sides) {
      box('alloy',1.36,.065,1.03,0,s*.53,0)
      for (const t of sides) box('alloy',.069,1.05,.074,.636*s,0,.48*t)
      box('copper',.043,1.03,1.023,s*.33,0,0)
    }
  }
  for (const s of sides) {
    rod('alloy',.065,[.55*s,0,0],[1.03*s,0,0])
    rod('titanium',.135,[.63*s,0,0],[.78*s,0,0])
    rod('gold',.098,[.82*s,0,0],[.89*s,0,0])
  }
  section('bus')

  // Equipment rack, radiator fins and four recessed exhaust bells.
  box('titanium',.98,.79,.29,0,0,-.63)
  box('rubber',.8,.59,.08,0,0,-.80)
  for (let i=-4;i<=4;i++) box('alloy',.46,.019,.063,0,i*.061,-.846)
  for (const s of sides) for (const t of sides) {
    const x=s*.429,y=t*.316
    turned('rubber',[[0,-.906],[.073,-.906]],x,y,16)
    turned('copper',[[.073,-.906],[.082,-.953],[.104,-.953],[.055,-.753]],x,y,16)
  }
  section('rack')

  // The support joins the back of the dish at a ring. There is no cap
  // extending through the ceramic at the focus, even on the small dishes.
  function dish(side,r) {
    const profile = Array.from({length:13},(_,i)=>{
      const t=i/12
      return [t*r,.34*t*t*r]
    })
    const back = profile.slice(3).map(([radius,z])=>[radius,z-.041])
    turned('titanium',[[0,-.33],[r*.25,-.33],...back],0,0,40)
    turned('alloy',[[r,.34*r-.041],[r+.016,.34*r-.033],[r+.016,.34*r],[r,.34*r]],0,0,40)
    turned('ceramic',profile.reverse(),0,0,40)
    for (let i=0;i<3;i++) {
      const a=2*Math.PI*i/3
      rod('titanium',.012,[.93*r*Math.sin(a),.93*r*Math.cos(a),.29*r],[0,0,.85*r])
    }
    turned('gold',[[0,.72*r],[.115*r,.72*r],[.115*r,.94*r],[.075*r,.94*r]])
    turned('rubber',[[.075*r,.94*r],[0,.94*r]])
    section('reflector-'+side,side*.415,side ? .06 : .27,.712,-.35,side ? side*.46 : .17)
  }
  if (telescope) {
    for (let i=0;i<6;i++) {
      const z=.52+i*.112
      turned('rubber',[[.535,z],[.535,z+.076]])
      turned('titanium',[[.535,z+.076],[.57,z+.081],[.57,z+.107],[.535,z+.112]])
    }
    turned('alloy',[[.535,1.192],[.57,1.205],[.57,1.26],[.507,1.26]])
    turned('rubber',[[.507,1.26],[.423,1.26]])
    turned('lens',Array.from({length:9},(_,i)=>[.423*(1-i/8),1.26+.062*(1-(1-i/8)**2)]))
    for (const s of sides) for (const t of sides)
      rod('titanium',.012,[s*.36,t*.36,1.259],[0,0,1.414])
    turned('gold',[[0,1.353],[.108,1.353],[.108,1.447],[0,1.447]])
    section('optics')
  } else if (variant===2) {
    for (const s of sides) dish(s,.412)
  } else dish(0,.658)

  for (const s of sides) {
    const y = (s===1 ? 1.43 : .99) + .14*variant
    rod('alloy',.016,[.49*s,.655,0],[.61*s,y,0])
    rod('titanium',.047,[.46*s,.40,0],[.49*s,.665,0])
    beacon(s,.61*s,y,0)
    section('aerial-'+s)
  }

  // Individual double-sided photovoltaic leaves, bus bars and hinges.
  const count = telescope ? 3 : 2
  const width = 2.54/count
  const height = [1.41,.91,1.94][variant]
  for (const s of sides) for (let i=0;i<count;i++) {
    const x = s*(.96+width*(i+.5))
    box('solar',width-.029,height,.058,0,0,0)
    for (const t of sides) {
      box('titanium',.091,.072,.122,-s*width*.5,t*height*.34,0)
      if (i===count-1) {
        box('gold',.087,.12,.12,s*(width*.5-.055),t*(height*.5-.065),0)
      }
    }
    if (i===count-1) beacon(s,s*(width*.5-.055),height*.5-.065,.082)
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
