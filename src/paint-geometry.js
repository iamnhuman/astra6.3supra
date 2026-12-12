import { BufferAttribute, MathUtils, Vector3 } from 'three'

const { smoothstep } = MathUtils

// The A90 export contains both split normals on continuous panels and
// shared normals where tiny bevels meet a large sheet. Reconstruct the
// shading field only; the original vertices also define the panel gaps,
// baked occlusion and the parts used by atmospheric breakup.
export function refinePaintGeometry(mesh) {
  const geometry=mesh.geometry
  const {position,normal}=geometry.attributes
  if (!normal || !position || !geometry.index) return
  const count=position.count, indices=geometry.index.array
  const points=[], source=[], axes=[], sums=[]
  const groups=new Uint32Array(count), samePosition=new Map()
  const weights=new Float32Array(indices.length), strongest=new Float32Array(count)
  const total=new Float32Array(count), support=new Float32Array(count)

  // Exact matches only, within this mesh. Authored discontinuities of more
  // than 10 degrees stay separate even when two panels touch at a vertex.
  const quantized=position.normalized && position.array instanceof Int16Array
  for (let i=0;i<count;i++) {
    const p=points[i]=new Vector3().fromBufferAttribute(position,i)
    const n=source[i]=new Vector3().fromBufferAttribute(normal,i).normalize()
    const key=quantized
      ? Math.round(p.x*32767)*4294967296+Math.round(p.y*32767)*65536+Math.round(p.z*32767)
      : p.x+','+p.y+','+p.z
    const first=samePosition.get(key)
    if (first!==undefined && n.dot(source[first])>.9848) {
      groups[i]=first
    } else {
      groups[i]=i
      if (first===undefined) samePosition.set(key,i)
      axes[i]=new Vector3()
      sums[i]=new Vector3()
    }
  }

  // Weight by corner angle and square root of face area. A narrow
  // triangulation fan then contributes in proportion to its angular span.
  const a=new Vector3(), b=new Vector3()
  const faces=[]
  for (let i=0;i<indices.length;i+=3) {
    const f=faces[i/3]=new Vector3()
    const p=points[indices[i]]
    f.crossVectors(a.subVectors(points[indices[i+1]],p),b.subVectors(points[indices[i+2]],p))
    const area=f.length()
    if (!area) continue
    f.divideScalar(area)
    const size=Math.sqrt(area)
    for (let j=0;j<3;j++) {
      const id=groups[indices[i+j]]
      const c=points[indices[i+j]]
      a.subVectors(points[indices[i+(j+1)%3]],c)
      b.subVectors(points[indices[i+(j+2)%3]],c)
      const weight=size*Math.atan2(area,a.dot(b))
      weights[i+j]=weight
      total[id]+=weight
      if (weight>strongest[id]) {
        strongest[id]=weight
        axes[id].copy(f)
      }
    }
  }
  for (let i=0;i<indices.length;i++) {
    const id=groups[indices[i]], f=faces[Math.floor(i/3)]
    const w=weights[i]*smoothstep(f.dot(axes[id]),.71,.94)
    sums[id].addScaledVector(f,w)
    support[id]+=w
  }
  // At an ambiguous ridge keep the artist's normal instead of choosing
  // between equally important flanks according to triangle ordering.
  for (let i=0;i<count;i++) {
    if (groups[i]!==i) continue
    const fitted=sums[i].normalize()
    const confidence=total[i] ? smoothstep(support[i]/total[i],.55,.88) : 0
    const fit=.91*confidence*smoothstep(source[i].dot(fitted),.34,.79)
    axes[i].copy(source[i]).lerp(fitted,fit).normalize()
    sums[i].set(0,0,0)
  }

  // One bilateral pass suppresses specular ripples. Never transport a
  // normal across a sharp crease, a disconnected panel or an empty gap.
  support.fill(0)
  for (let i=0;i<indices.length;i+=3) {
    for (let j=0;j<3;j++) {
      const u=groups[indices[i+j]], v=groups[indices[i+(j+1)%3]]
      const w=smoothstep(axes[u].dot(axes[v]),.965,.995)
      sums[u].addScaledVector(axes[v],w)
      sums[v].addScaledVector(axes[u],w)
      support[u]+=w
      support[v]+=w
    }
  }
  const result=new BufferAttribute(new Float32Array(count*3),3)
  for (let i=0;i<count;i++) {
    const id=groups[i]
    const n=a.copy(axes[id]).addScaledVector(sums[id],.66/Math.max(2,support[id])).normalize()
    result.setXYZ(i,n.x,n.y,n.z)
  }
  geometry.setAttribute('normal',result)
}
