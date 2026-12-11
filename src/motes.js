import {
  AdditiveBlending, BufferAttribute, BufferGeometry, DynamicDrawUsage, LineBasicMaterial, LineSegments,
  MathUtils, Vector3,
} from 'three'

// A sparse foreground layer gives thrust and sideslip a visual reference.
export class Motes {
  constructor(scene) {
    const count = 1850
    this.coords = new Float32Array(6*count)
    this.shades = new Float32Array(6*count)
    this.points = Array.from({length:count},()=>new Vector3(
      Math.random()*112-56,Math.random()*112-56,Math.random()*112-56
    ))
    const geo = new BufferGeometry()
    geo.setAttribute('position',new BufferAttribute(this.coords,3).setUsage(DynamicDrawUsage))
    geo.setAttribute('color',new BufferAttribute(this.shades,3).setUsage(DynamicDrawUsage))
    this.lines = new LineSegments(geo,new LineBasicMaterial({
      vertexColors:true, transparent:true,depthWrite:false,blending:AdditiveBlending,
    }))
    this.lines.frustumCulled = false
    scene.add(this.lines)
  }

  update(dt,f,camera) {
    const tail = .003+.019*f.boost
    const v = f.velocity
    for(let i=0; i<this.points.length;i++) {
      const p = this.points[i]
      p.addScaledVector(v,-dt*.81)
      if(Math.abs(p.x)>56) p.x -= Math.sign(p.x)*112
      if(Math.abs(p.y)>56) p.y -= Math.sign(p.y)*112
      if(Math.abs(p.z)>56) p.z -= Math.sign(p.z)*112
      const d = p.distanceTo(camera.position)
      const a = MathUtils.smoothstep(d,3,9)*(1-MathUtils.smoothstep(d,32,56))
        *(.15+f.boost*.68)*(.4+i%7*.21)
      const k = 6*i
      this.coords[k]=p.x
      this.coords[k+1]=p.y
      this.coords[k+2]=p.z
      this.coords[k+3]=p.x+v.x*tail
      this.coords[k+4]=p.y+v.y*tail
      this.coords[k+5]=p.z+v.z*tail
      this.shades[k]=a*.63
      this.shades[k+1]=a*.82
      this.shades[k+2]=a
    }
    const attrs = this.lines.geometry.attributes
    attrs.position.needsUpdate = attrs.color.needsUpdate = true
  }
}
