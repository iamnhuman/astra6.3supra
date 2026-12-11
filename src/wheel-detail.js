import { CanvasTexture, Float32BufferAttribute, SRGBColorSpace, Vector3 } from 'three'

export function decal(width,height,paint) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  paint(canvas.getContext('2d'))
  const tex = new CanvasTexture(canvas)
  tex.colorSpace = SRGBColorSpace
  tex.anisotropy = 4
  return tex
}

export function circle(ctx,x,y,r,fill) {
  ctx.fillStyle = fill
  ctx.beginPath()
  ctx.arc(x,y,r,0,Math.PI*2)
  ctx.fill()
}

// The original wheels have no UVs. Project their two side faces into the
// plane of each axle, including the GLB's quantisation and node transforms.
export function wheelUV(mesh,diameter) {
  mesh.updateMatrix()
  const position = mesh.geometry.attributes.position
  const uv = new Float32Array(2*position.count)
  const p = new Vector3()
  for(let i=0;i<position.count;i++) {
    p.fromBufferAttribute(position,i).applyMatrix4(mesh.matrix)
    uv[i*2] = .5-Math.sign(p.x)*p.z/diameter
    uv[i*2+1] = .5+p.y/diameter
  }
  mesh.geometry.setAttribute('uv',new Float32BufferAttribute(uv,2))
}

export function rotor(ctx) {
  ctx.translate(256,256)
  circle(ctx,0,0,370,'#b0b4b8')
  for (let r=130;r<241;r+=1.7) {
    ctx.lineWidth = 1.1
    ctx.strokeStyle = 'rgba(255,255,255,'+(.27+.17*Math.cos(1.3*r))+')'
    ctx.beginPath()
    ctx.arc(0,0,r,0,Math.PI*2)
    ctx.stroke()
  }
  circle(ctx,0,0,138,'#464852')
  circle(ctx,0,0,130,'#25282d')
  for (let sector=0;sector<18;sector++) {
    ctx.rotate(Math.PI/9)
    for (let j=0;j<4;j++) {
      const y = j*j*3.4
      const x = 151+24*j
      circle(ctx,x,y,6.8,'#878c93')
      circle(ctx,x+1.4,y+1.2,5.7,'#fafbfe')
      circle(ctx,x,y,4.8,'#14141a')
    }
  }
}

export function sidewall(ctx) {
  ctx.translate(256,256)
  ctx.fillStyle = '#c4c5c8'
  ctx.fillRect(-256,-256,512,512)
  for (const r of [191,194,218,220]) {
    ctx.strokeStyle = r%2 ? '#84888b' : '#ecedef'
    ctx.beginPath()
    ctx.arc(0,0,r,0,Math.PI*2)
    ctx.stroke()
  }
  ctx.font = 'italic 900 15px sans-serif'
  ctx.textAlign = 'center'
  for(let half=0;half<2;half++) {
    ctx.rotate(Math.PI)
    for(let i=-18;i<=18;i++) {
      ctx.save()
      ctx.rotate(i*.075)
      if (Math.abs(i)<=3) {
        const ch = ' SUPRA '[i+3]
        ctx.fillStyle = '#797b81'
        ctx.fillText(ch,1,-200)
        ctx.fillStyle = '#fff'
        ctx.fillText(ch,0,-201)
      } else {
        ctx.fillStyle = '#abadb0'
        ctx.fillRect(-2,-214,2,13)
        ctx.fillStyle = '#dedfe2'
        ctx.fillRect(0,-214,1,13)
      }
      ctx.restore()
    }
  }
}
