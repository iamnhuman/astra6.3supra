import {
  BoxGeometry, CircleGeometry, CylinderGeometry, LatheGeometry, Quaternion, RingGeometry, Vector2, Vector3,
} from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { satelliteUV as shape } from './satellite-model.js'

const cache = []
const sides = [-1,1]
const up = new Vector3(0,1,0)

// Keep the silhouettes and the panel UV layout of the breakaway models.
// Weld the visual assembly into one draw per variant for the entire field.
export function satelliteLOD(variant=0) {
  const id = variant===1 || variant===2 ? variant : 0
  return cache[id] ??= build(id)
}

function build(id) {
  const parts = []
  const box = (skin,w,h,d)=>shape(new BoxGeometry(w,h,d),skin)
  function barrel(skin,r,z0,z1,segments=16,open=true) {
    return shape(new CylinderGeometry(r,r,z1-z0,segments,1,open),skin)
      .rotateX(Math.PI/2).translate(0,0,(z0+z1)/2)
  }
  function strut(a,b,w) {
    const axis = new Quaternion().setFromUnitVectors(up,b.clone().sub(a).normalize())
    const p = a.clone().lerp(b,.5)
    return box('titanium',w,a.distanceTo(b),w).applyQuaternion(axis).translate(p.x,p.y,p.z)
  }

  // Dish backs terminate at the lip. The support stops behind the dish,
  // never poking through its white face as the depth precision decreases.
  function dish(side,r) {
    const segments = 16
    const bowl = []
    const lip = .34*r, base = .08*r, thickness = .048
    for (const front of [true,false]) {
      const skin = front ? 'ceramic' : 'titanium'
      const profile = [new Vector2(r,lip),new Vector2(.5*r,base)]
      if (!front) profile.reverse()
      const rim = shape(new LatheGeometry(profile,segments),skin).rotateX(Math.PI/2)
      const face = front ? shape(new CircleGeometry(.5*r,segments),skin)
        : shape(new RingGeometry(.25*r,.5*r,segments),skin).rotateY(Math.PI)
      const z = front ? 0 : -thickness
      bowl.push(rim.translate(0,0,z),face.translate(0,0,base+z))
    }
    bowl.push(barrel('alloy',r,lip-thickness,lip),
      barrel('titanium',.25*r,-.33,base-thickness),
      barrel('gold',.12*r,.73*r,.95*r,8,false))
    for (let i=0;i<3;i++) {
      const a = i*2*Math.PI/3
      bowl.push(strut(new Vector3(.93*r*Math.sin(a),.93*r*Math.cos(a),.29*r),
        new Vector3(0,0,.84*r),.028))
    }
    parts.push(mergeGeometries(bowl).rotateX(-.35).rotateY(side ? side*.46 : .17)
      .translate(.415*side,side ? .06 : .27,.712))
  }

  const telescope = id===1
  if (telescope) {
    // Non-overlapping axial bands keep the telescope legible edge-on.
    const rings = [-.52,-.36,-.2,.2,.36,.52]
    for (let i=0;i<5;i++) {
      parts.push(barrel(i%2?'gold':'ceramic',.64,rings[i],rings[i+1]))
    }
    parts.push(shape(new CircleGeometry(.64,16),'titanium').rotateY(Math.PI).translate(0,0,-.52),
      shape(new RingGeometry(.55,.64,16),'alloy').translate(0,0,.52),
      barrel('rubber',.55,.52,1.19),barrel('alloy',.55,1.19,1.26),
      shape(new RingGeometry(.423,.55,16),'alloy').translate(0,0,1.26),
      shape(new RingGeometry(.11,.423,16),'lens').translate(0,0,1.26),
      barrel('gold',.11,1.26,1.447),shape(new CircleGeometry(.11,16),'gold').translate(0,0,1.447))
  } else {
    parts.push(box('gold',1.28,1,.95))
    for (const s of sides) parts.push(box('alloy',1.36,.065,1.03).translate(0,.53*s,0))
    if (id===2) for (const s of sides) dish(s,.412)
    else dish(0,.658)
  }
  parts.push(box('titanium',.98,.79,.32).translate(0,0,-.625),
    box('rubber',.81,.59,.14).translate(0,0,-.85))

  for (const s of sides) {
    const y = (s===1 ? 1.43 : .99)+.14*id
    parts.push(strut(new Vector3(.46*s,.48,0),new Vector3(.61*s,y,0),.04),
      box(s>0?'aqua':'red',.085,.085,.085).translate(.61*s,y,0),
      box('alloy',.39,.12,.13).translate(.8*s,0,0))
    const count = telescope ? 3 : 2
    const width = 2.54/count
    for (let i=0;i<count;i++) {
      const panel = box('solar',width-.029,[1.41,.91,1.94][id],.058)
      parts.push(panel.rotateX([.12,-.31,.22][id]).translate(s*(.96+width*(i+.5)),0,0))
    }
  }
  const geometry = mergeGeometries(parts)
  geometry.computeBoundingBox()
  geometry.computeBoundingSphere()
  return geometry
}
