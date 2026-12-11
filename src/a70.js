import {
  BoxGeometry, BufferGeometry, CatmullRomCurve3, CylinderGeometry, DataTexture,
  DoubleSide, Float32BufferAttribute, Group, LinearFilter, LinearMipmapLinearFilter, MathUtils, Mesh,
  MeshPhysicalMaterial, MeshStandardMaterial, SphereGeometry,
  TorusGeometry, TubeGeometry, Uint8BufferAttribute, Vector3,
} from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

// Original A70 body loft. All stations are in metres from the middle of the
// chassis. A positive station is toward the nose, with Y measured off the road.
const { cos, sin, sqrt, abs, PI } = Math
const { lerp, clamp, damp } = MathUtils
const TAU = PI*2
const edges = [-1,1]
const axles = [-1.31,1.285]
const rear = -2.17, front = 2.135
const screen = .78, hatch = -1.86
const sill = .137
const samples = (n,fn) => Array.from({length:n+1},(_,i)=>fn(i/n))

// Clamped cubic Hermite splines keep reflections continuous over each panel.
function profile(stations) {
  const slope = stations.map(([x,y],i)=>{
    if (!i || i === stations.length-1) return 0
    const [x0,y0] = stations[i-1], [x1,y1] = stations[i+1]
    const a = (y-y0)/(x-x0), b = (y1-y)/(x1-x)
    return a*b > 0 ? 2*a*b/(a+b) : 0
  })
  return z=>{
    let i=0
    while(i < stations.length-2 && stations[i+1][0]<z) ++i
    const [x,y] = stations[i], [x1,y1] = stations[i+1]
    const t = clamp((z-x)/(x1-x),0,1)
    return lerp(y,y1,t*t*(3-2*t)) + t*(1-t)*(x1-x)*lerp(slope[i],-slope[i+1],t)
  }
}
const width = profile([
  [rear,.802],[-2.05,.847],[-1.48,.879],[-1.19,.879],[-.63,.854],
  [.12,.849],[.72,.856],[1.26,.875],[1.53,.871],[2.03,.837],[front,.788],
])
const belt = profile([
  [rear,.838],[-1.96,.887],[-1.5,.925],[-1.18,.922],[-.65,.882],
  [0,.846],[screen,.799],[1.28,.77],[1.55,.748],[1.94,.687],[front,.627],
])
const roofline = profile([
  [hatch,.9],[-1.72,.956],[-1.38,1.062],[-.95,1.218],[-.75,1.26],
  [-.51,1.274],[-.22,1.271],[-.085,1.251],[.055,1.198],
  [.47,.966],[.72,.826],[screen,belt(screen)],
])
const roofY = z=>roofline(z)+Math.max(0,1-(z-hatch)*15)*(belt(hatch)-roofline(hatch))
const glassBase = z=>width(z)-.082
const glassTop = z=>glassBase(z)-.354*(roofY(z)-belt(z))
const molding = z=>.539-.035*z
const skin = (y,z)=>{
  // Rolled shoulder and recessed lower flanks.
  const t = clamp((y-belt(z)+.078)/.078,0,1)
  return width(z) - .082*(1-sqrt(Math.max(0,1-t*t)))
    - .045*Math.pow(clamp((.565-y)/.43,0,1),2)
    - .012*Math.pow(clamp((y-.55)/.16,0,1),2)*(1-t)
}
function deck(x,z) {
  const u = x/glassBase(z)
  const spine = MathUtils.smoothstep(z,.83,1.13)*(1-MathUtils.smoothstep(z,1.7,2.06))
  return [x,belt(z)+.025*(1-u*u)+.021*spine*(1-MathUtils.smoothstep(abs(x),.29,.388)),z]
}
function canopy(u,z) {
  return [u*glassTop(z),roofY(z)+(.025+.013*Math.sin(PI*(z-hatch)/(screen-hatch)))*(1-u*u),z]
}
function sideGlass(sign,z,t) {
  return [sign*(lerp(glassBase(z),glassTop(z),t)+.05*t*(1-t)), lerp(belt(z),roofY(z),t),z]
}

// The rectangular sealed beams have a hot centre and vertical prisms.
// Generate one tiny shared lens map, including mipmaps for distant shots.
function sealedBeam() {
  const w=192,h=96
  const pixels=new Uint8Array(w*h*4)
  for(let i=0;i<w*h;i++) {
    const x=(i%w+.5)/w-.5, y=(Math.floor(i/w)+.5)/h-.5
    const r=Math.hypot(x*1.8,y)
    const prism=.77+.23*cos(x*TAU*27+.45*sin(y*TAU*4))
    const fresnel=.72+.28*cos(r*TAU*18)
    const bulb=1/(1+61*r*r)
    const falloff=1-MathUtils.smoothstep(Math.max(abs(x),abs(y)),.39,.51)
    const light=.022+falloff*prism*(.052+.29*fresnel+bulb)
    const k=4*i
    pixels[k]=pixels[k+1]=pixels[k+2]=Math.min(255,Math.round(255*light))
    pixels[k+3]=255
  }
  const map=new DataTexture(pixels,w,h)
  map.minFilter=LinearMipmapLinearFilter
  map.magFilter=LinearFilter
  map.generateMipmaps=true
  map.needsUpdate=true
  return map
}

export function buildA70() {
  const root = new Group()
  root.name = 'Supra A70'
  const mat = (color,metalness,roughness,extra={})=>new MeshStandardMaterial({
    color,metalness,roughness,...extra,
  })
  const lacquer = new MeshPhysicalMaterial({
    color:0xff590e,metalness:.41,roughness:.225,clearcoat:1,clearcoatRoughness:.086,
    side:DoubleSide,vertexColors:true,
  })
  const seam = mat(0x07080a,.04,.54,{side:DoubleSide})
  const rubber = mat(0x17171b,.04,.63,{side:DoubleSide})
  const leather = mat(0x25262d,.05,.59,{side:DoubleSide})
  const graphite = mat(0x30323a,.47,.28,{side:DoubleSide})
  const caliper = mat(0xa51916,.38,.27)
  const satin = mat(0x989ead,.79,.3,{side:DoubleSide})
  const chrome = mat(0xd2d8df,.965,.125,{side:DoubleSide})
  const glass = mat(0x122034,.45,.094,{
    side:DoubleSide,transparent:true,opacity:.64,forceSinglePass:true,depthWrite:false,
  })
  const lens = (color,emissive,intensity)=>mat(color,.21,.21,{
    emissive,emissiveIntensity:intensity,side:DoubleSide,
  })
  const red = lens(0x930914,0xff0901,1.25)
  const smoked = lens(0x38020a,0xad0007,.15)
  const signals = [lens(0xc14705,0xff4802,.3),lens(0xc14705,0xff4802,.3)]
  const indicator = side=>signals[side>0?1:0]
  const ice = lens(0xe8f1ff,0xcce2ff,2.45)
  const lowBeam = new MeshPhysicalMaterial({
    color:0x6a7986,roughness:.13,metalness:.53,
    clearcoat:.85,clearcoatRoughness:.09,
    emissive:0xfff5df,emissiveIntensity:4.6,emissiveMap:sealedBeam(),
  })
  const dash = lens(0xbad1ca,0x8bfcdd,1.2)
  const lamps = []
  const exhaust = []
  const batches = new Map()

  // Batch rigid surfaces by material. Moving pivots get their own local space.
  function group(x,y,z,parent=root) {
    const g = new Group()
    g.position.set(x,y,z)
    parent.add(g)
    return g
  }
  function emit(part,m,g) {
    if (!batches.has(part)) batches.set(part,new Map())
    const bucket = batches.get(part)
    if (!bucket.has(m)) bucket.set(m,[])
    if (!m.emissiveMap) g.deleteAttribute('uv')
    if (!g.index) g.setIndex(Array.from({length:g.attributes.position.count},(_,i)=>i))
    bucket.get(m).push(g)
  }
  function panel(part,m,nu,nv,fn,flip=false) {
    const pos=[], indices=[], ids=[], uv=[]
    for (let j=0;j<=nv;j++) {
      for(let i=0;i<=nu;i++) {
        const p=fn(i/nu,j/nv)
        const k=j*(nu+1)+i, b=ids[k-nu-1]
        // A tapered sheet can terminate at a single point. Share the vertex
        // there, rather than emitting zero-area faces with undefined normals.
        if (j && (i===0 || i===nu) && p.every((x,n)=>abs(x-pos[3*b+n])<1e-7)) ids.push(b)
        else {
          ids.push(pos.length/3)
          pos.push(...p)
          if (m.emissiveMap) uv.push(i/nu,j/nv)
        }
        if (!i || !j) continue
        const a=ids[k-nu-2], c=ids[k-1], d=ids[k]
        if(a!==c) indices.push(a,flip?c:b,flip?b:c)
        if(b!==d) indices.push(b,flip?c:d,flip?d:c)
      }
    }
    const g = new BufferGeometry()
    g.setAttribute('position',new Float32BufferAttribute(pos,3))
    if (uv.length) g.setAttribute('uv',new Float32BufferAttribute(uv,2))
    g.setIndex(indices)
    g.computeVertexNormals()
    emit(part,m,g)
  }
  function box(part,m,[x,y,z],[w,h,d],r=0,rx=0,ry=0,rz=0) {
    const g = r ? new RoundedBoxGeometry(w,h,d,1,Math.min(r,.46*Math.min(w,h,d))) : new BoxGeometry(w,h,d)
    emit(part,m,g.rotateX(rx).rotateY(ry).rotateZ(rz).translate(x,y,z))
  }
  function cylinder(part,m,p,r,h,rx=0,rz=0,n=24) {
    const g = new CylinderGeometry(r,r,h,n)
    emit(part,m,g.rotateX(rx).rotateZ(rz).translate(...p))
  }
  function tube(part,m,points,r=.004,n=points.length-1,sides=6) {
    const path = new CatmullRomCurve3(points.map(p=>new Vector3(...p)))
    emit(part,m,new TubeGeometry(path,n,r,sides))
  }
  function ring(part,m,p,r,wire,ry=0,n=48) {
    emit(part,m,new TorusGeometry(r,wire,8,n).rotateY(ry).translate(...p))
  }
  function crest(part,m,[x,y,z],size,face) {
    for (const [w,h,rise,depth] of [[1,.66,0,0],[.274,.617,0,.03],[.777,.312,.22,.027]]) {
      const oval=new TorusGeometry(1,.054,5,28)
      emit(part,m,oval.scale(w*size,h*size,size).translate(x,y+rise*size,z+face*depth*size))
    }
  }

  const hull='shell_', cabin='cabin_', nose='bumper_F_', tail='bumper_R_', wing='wing_'
  const hood='hood_'
  const arch = .368, hubY=.321, radius=.358
  const archCurve = (z,a)=>[z-arch*cos(a),hubY+radius*sin(a)]
  const axes = []
  for(const s of edges) {
    const fender = s>0?'fender_L_':'fender_R_'
    const flank = (part,curve,n)=>{
      panel(part,lacquer,n,24,(u,v)=>{
        const [z,low] = curve(u)
        const y = lerp(low,belt(z),1-(1-v)**2)
        return [s*skin(y,z),y,z]
      },s>0)
    }
    // Each opening cuts through both the outer skin and the suspension tub.
    for(const z of axles) {
      const part = z>0 ? fender : hull
      flank(part,u=>archCurve(z,PI*u),52)
      const lip = u=>{
        if(u<.1) return [z-arch,lerp(sill,hubY,u*10)]
        if(u>.9) return [z+arch,lerp(hubY,sill,(u-.9)*10)]
        return archCurve(z,(u-.1)*PI/.8)
      }
      panel(part,rubber,60,1,(u,v)=>{
        const [a,y]=lip(u)
        return [s*lerp(skin(y,a),.57,v),y,a]
      })
      panel(part,lacquer,60,6,(u,v)=>{
        const a=clamp((u-.1)/.8,0,1)*PI
        const [zp,yp]=lip(u)
        const q=zp-.022*v*cos(a), y=yp+.022*v*sin(a)
        return [s*(skin(y,q)+.001+.0085*sin(PI*v)),y,q]
      },s>0)
      box(hull,seam,[.563*s,.383,z],[.025,.562,.8])
    }
    for(const [z0,z1,part] of [
      [rear,-1.31-arch,tail],[-1.31+arch,.836,hull],[.836,1.285-arch,fender],[1.285+arch,front,nose],
    ]) {
      flank(part,u=>[lerp(z0,z1,u),sill],Math.ceil((z1-z0)*38))
      panel(part,lacquer,18,4,(u,v)=>{
        const z=lerp(z0,z1,u), y=lerp(.119,.196,v)
        return [s*(skin(sill,z)+.011+.018*sin(v*PI)),y,z]
      },s>0)
      panel(part,rubber,18,1,(u,v)=>{
        const z=lerp(z0,z1,u)
        return [s*lerp(.52,skin(sill,z)+.011,v),lerp(sill,.119,v),z]
      },s>0)
    }
    const trim=(part,z0,z1)=>{
      const band=(m,y0,y1,out)=>{
        panel(part,m,48,4,(u,v)=>{
          const y=lerp(y0,y1,v)
          const limit = z=>arch*sqrt(1-((molding(z)+y-hubY)/radius)**2)
          const a = z0+(z0===rear?0:limit(z0+arch))
          const b = z1-(z1===front?0:limit(z1-arch))
          const z=lerp(a,b,u), h=molding(z)+y
          return [s*(skin(h,z)+out+.003*sin(PI*v)),h,z]
        },s>0)
      }
      band(rubber,-.029,.031,.005)
      band(graphite,-.02,.018,.009)
      band(satin,.013,.017,.015)
    }
    trim(tail,rear,axles[0])
    trim(hull,...axles)
    trim(nose,axles[1],front)
    // Frameless doors, flush pulls, side repeaters and separate rocker panels.
    const side=(z,y,extra=.001)=>[s*(skin(y,z)+extra),y,z]
    for(const [z,tilt] of [[-.573,-.088],[.732,-.047]]) {
      tube(hull,seam,samples(30,t=>{
        const q=z+tilt*(1-t)
        return side(q,lerp(.188,belt(q),1-(1-t)**2))
      }),.0031)
    }
    tube(hull,seam,samples(28,t=>side(lerp(-.661,.686,t),.198)),.003)
    box(hull,rubber,side(-.402,.765),[.015,.049,.178],.007)
    box(hull,graphite,side(-.402,.771,.007),[.017,.024,.153],.007)
    box(nose,rubber,side(1.89,.539,.007),[.026,.052,.152],.009)
    box(nose,indicator(s),side(1.89,.539,.013),[.026,.034,.136],.008)
    box(tail,smoked,side(-1.995,.709,.009),[.028,.054,.17],.011,0,s*.084)
    if (s===1) {
      const cap = [[-1.945,.782],[-1.931,.807],[-1.813,.807],[-1.803,.787],
        [-1.803,.677],[-1.817,.666],[-1.929,.666],[-1.945,.683],[-1.945,.782]]
      tube(hull,seam,cap.map(([z,y])=>side(z,y)),.0024,48)
    }
    // A pronounced bonnet power bulge, with a narrow reveal either side.
    const shut = z=>.593-.175*MathUtils.smoothstep(z,1.22,1.84)
    panel(fender,lacquer,12,50,(u,v)=>{
      const z=lerp(screen,front,v)
      return deck(s*lerp(shut(z),glassBase(z),u),z)
    },s>0)
    panel(hood,lacquer,26,50,(u,v)=>{
      const z=lerp(screen,front,v)
      return deck(s*u*shut(z),z)
    },s>0)
    tube(hood,seam,samples(48,t=>{
      const z=lerp(screen,front,t)
      return deck(s*shut(z),z)
    }),.003)
    tube(hood,lacquer,samples(40,t=>{
      const z=lerp(.856,2.005,t)
      return deck(s*lerp(.347,.287,t),z)
    }),.0038)
    for(const z of [1.74,2.061]) {
      tube(fender,seam,samples(14,t=>deck(s*lerp(shut(z),.717,t),z)),.003)
    }
  }
  panel(tail,lacquer,36,20,(u,v)=>{
    const z=lerp(rear,hatch,v)
    return deck((2*u-1)*glassBase(z),z)
  },true)
  // Flat floor, lower rails, transmission tunnel and twin stainless tips.
  box(hull,rubber,[0,.195,0],[1.118,.15,4.32],.045)
  box(hull,leather,[0,.205,-.034],[1.61,.116,1.805],.025)
  box(hull,graphite,[0,.14,.197],[.32,.088,2.715],.039)
  box(hull,graphite,[0,.131,1.42],[.549,.092,.623],.041)
  box(hull,leather,[-.194,.131,-1.698],[.612,.106,.562],.042)
  for(const axle of axles) {
    box(hull,graphite,[0,.151,axle],[1.096,.092,.142],.025)
    cylinder(hull,satin,[0,.31,axle],.027,1.432,0,PI/2)
    for(const s of edges) {
      tube(hull,graphite,[[s*.511,.132,axle-.173],[s*.705,.22,axle],[s*.511,.132,axle+.173]],.025,12,8)
    }
  }
  for(let j=0;j<9;j++) box(hull,satin,[0,.084,1.245+j*.048],[.319,.009,.012])
  for(const s of edges) {
    box(hull,graphite,[.527*s,.124,0],[.075,.062,3.53],.019)
    for(const x of [.242,.348,.456]) box(hull,rubber,[x*s,.116,.071],[.018,.015,1.74])
    box(hull,satin,[-.194+s*.161,.076,-1.698],[.033,.011,.505])
    box(hull,rubber,[0,.232,s*1.918],[1.53,.19,.45],.045)
    const x=.52+s*.056
    cylinder(hull,chrome,[x,.181,-2.139],.054,.294,PI/2,0,36)
    cylinder(hull,seam,[x,.181,-2.288],.047,.004,PI/2,0,36)
    ring(hull,chrome,[x,.181,-2.287],.05,.004)
    exhaust.push([x,.181,-2.288])
  }
  tube(hull,satin,[[.219,.131,1.07],[.209,.111,.06],[.19,.111,-.89],[.454,.113,-1.47],[.525,.184,-1.89]],.041,36,12)
  box(hull,satin,[.525,.176,-1.879],[.246,.138,.44],.042)

  // The fascias wrap around the corners. Tail lamps, flutes, pinstripes
  // and grilles follow the same contour so the glass stays flush at the ends.
  function bumper(sign) {
    const forward=sign===1, part=forward?nose:tail
    const z=forward?front:rear, w=glassBase(z)
    const bulge=forward?.141:.099
    const outer=(u,y,out=0)=>[u*skin(y,z),y,z+sign*(bulge*(1-u**6)+out)]
    const band=(m,x0,x1,y0,y1,out,count=32)=>{
      panel(part,m,count,4,(u,v)=>{
        const y=lerp(y0,y1,v)
        const x=lerp(x0,x1,u)
        return outer(x/skin(y,z),y,out+.0025*sin(PI*v))
      },!forward)
    }
    const cap=(m,y0,y1,out)=>{
      panel(part,m,60,8,(u,v)=>{
        const t=sin(v*PI/2)
        return outer(2*u-1,lerp(y0,y1,t),out*sin(u*PI))
      },!forward)
    }
    const trimY=molding(z)
    cap(lacquer,sill,trimY-.03,0)
    cap(rubber,trimY-.03,trimY+.031,.003)
    cap(lacquer,trimY+.031,belt(z),0)
    cap(satin,trimY+.013,trimY+.017,.008)
    panel(part,graphite,60,1,(u,v)=>{
      const [x,y,q]=outer(2*u-1,sill)
      return [x,y,lerp(z,q,v)]
    },!forward)
    panel(part,lacquer,60,8,(u,v)=>{
      const t=2*u-1
      const [x,y]=deck(t*w,z)
      return [x,lerp(y,belt(z),v),z+sign*bulge*(1-t**6)*v]
    },forward)
    const point=(x,y,out=0)=>outer(x/skin(y,z),y,out)
    if(forward) {
      cap(graphite,sill,.183,.013)
      cap(lacquer,.183,.201,.01)
      // Two-stage air intake, crossmembers, and ribbed glass fog lamps.
      band(seam,-.553,.553,.204,.394,.009)
      band(rubber,-.532,.532,.228,.361,.012)
      for(let j=0;j<4;j++) band(graphite,-.528,.528,.239+j*.033,.249+j*.033,.016)
      for(const j of [-1,0,1]) band(rubber,j*.341-.012,j*.341+.012,.219,.378,.022,4)
      band(seam,-.389,.389,.506,.565,.009)
      band(graphite,-.375,.375,.525,.535,.014)
      for(const s of edges) {
        const pair=(m,x0,x1,y0,y1,out)=>band(m,...(s===1?[x0,x1]:[-x1,-x0]),y0,y1,out,20)
        pair(rubber,.413,.751,.503,.578,.01)
        pair(indicator(s),.61,.732,.511,.567,.015)
        pair(satin,.429,.607,.511,.567,.015)
        pair(ice,.443,.602,.522,.558,.02)
        pair(graphite,.564,.721,.224,.344,.008)
        pair(satin,.578,.712,.238,.322,.013)
        pair(ice,.592,.705,.249,.311,.017)
        for(let j=0;j<10;j++) {
          const x=.592+.011*j
          pair(satin,x,x+.002,.249,.311,.022)
        }
        pair(satin,.418,.74,.488,.495,.012)
      }
      emit(part,seam,new SphereGeometry(1,24,12).scale(.045,.029,.008).translate(...point(0,.594,.007)))
      crest(part,chrome,point(0,.594,.016),.042,1)
    } else {
      cap(graphite,sill,.242,.005)
      band(seam,-.785,.785,.656,.815,.008)
      band(smoked,-.771,.771,.665,.803,.013)
      band(graphite,-.215,.215,.678,.786,.018)
      band(rubber,-.333,.333,.343,.539,.007)
      box(part,chrome,point(0,.444,.02),[.458,.137,.018],.005)
      box(part,seam,point(0,.444,.032),[.441,.124,.009],.004)
      for(const s of edges) {
        for(let j=0;j<3;j++) {
          const y=.67+.0445*j
          band(red,s<0?-.647:.224,s<0?-.224:.647,y,y+.034,.025)
          band(j===2?indicator(s):smoked,s<0?-.753:.655,s<0?-.655:.753,y,y+.033,.025)
          band(smoked,s<0?-.653:.217,s<0?-.217:.653,y+.034,y+.041,.028)
        }
        band(satin,s<0?-.301:.223,s<0?-.223:.301,.669,.747,.031)
        for(let j=0;j<15;j++) {
          const x=.328+j*.021
          band(smoked,s<0?-x-.001:x,s<0?-x:x+.001,.669,.79,.029,2)
        }
        for(const x of [.37,.551]) lamps.push([...point(s*x,.738,.041),0xff1904,.326,-1])
      }
      // Small engraved block lettering, legible from the chase camera.
      const strokes=[
        [[1,1],[0,1],[0,.5],[1,.5],[1,0],[0,0]],
        [[0,1],[0,.13],[.13,0],[.87,0],[1,.13],[1,1]],
        [[0,0],[0,1],[1,1],[1,.5],[0,.5]],
        [[0,0],[0,1],[1,1],[1,.5],[0,.5],[.42,.5],[1,0]],
        [[0,0],[.4,1],[.6,1],[1,0],[.8,.47],[.2,.47]],
      ]
      for(const [width,height,y,offset,metal] of [[.339,.068,.443,.043,satin],[.265,.03,.73,.033,chrome]]) {
        const letter=width/6.5
        strokes.forEach((points,index)=>{
          for(let i=1;i<points.length;i++) {
            const line=points.slice(i-1,i+1).map(([u,v])=>
              point(width/2-letter*(index*1.36+u+.12*v),y+height*(v-.5),offset))
            tube(part,metal,line,height*.058,1)
          }
        })
      }
    }
  }
  bumper(-1)
  bumper(1)

  // Retracting headlights. The lamp and its housing tilt as one around the
  // rear edge of the painted lid, not around the optical centre of the lens.
  const pods=[]
  for (const s of edges) {
    const axis=group(s*.573,.717,1.745)
    axis.name='pop_up_'+s
    pods.push(axis)
    const tilt=.548
    axis.rotation.x=-tilt
    box(axis,rubber,[0,-.105,.16],[.271,.108,.251],.012,-.139)
    box(axis,graphite,[0,-.085,.196],[.285,.158,.176],.012,tilt)
    box(axis,lacquer,[0,-.016,.15],[.296,.023,.313],.01,.184)
    const face=(x,y,z)=>[x,-.091+cos(tilt)*y-sin(tilt)*z,.209+sin(tilt)*y+cos(tilt)*z]
    box(axis,seam,face(0,0,.075),[.271,.154,.051],.012,tilt)
    box(axis,chrome,face(0,0,.102),[.244,.134,.014],.006,tilt)
    panel(axis,lowBeam,24,8,(u,v)=>{
      const x=2*u-1, y=2*v-1
      return face(.1115*x,.0595*y,.113+.006*(1-x*x)+.001*(1-y*y))
    })
    for(let j=-6;j<=6;j++) {
      box(axis,satin,face(j*.016,0,.121),[.0012,.113,.001],0,tilt)
    }
    for(const y of [-.031,.029]) box(axis,satin,face(0,y,.12),[.214,.002,.002],0,tilt)
    lamps.push([s*.573,.752,2.094,0xfff5df,.46,1])
  }

  // Roof, sloping liftback, black window matrix and the narrow B-pillar.
  const windshield=.038, roofRear=-.815
  for (const [z0,z1,m] of [[hatch,roofRear,glass],[roofRear,windshield,lacquer],[windshield,screen,glass]]) {
    panel(hull,m,36,32,(u,v)=>canopy(u*2-1,lerp(z0,z1,v)),true)
  }
  for(const z of [hatch,roofRear,windshield,screen]) {
    tube(hull,rubber,samples(36,t=>canopy(2*t-1,z)),.0105)
  }
  for(const z of [-.7,-.074]) tube(hull,seam,samples(40,t=>canopy(2*t-1,z)),.003)
  // Printed heater elements on the rear hatch.
  for(let j=1;j<=12;j++) {
    const z=lerp(hatch,roofRear,j/13)
    tube(hull,graphite,samples(14,t=>canopy(1.86*t-.93,z)),.00075,14,4)
  }
  for(const s of edges) {
    // Distinct rear quarter glass framed by the raked sail panel.
    for(const [z0,z1,m] of [[hatch,-1.52,graphite],[-1.52,-.653,glass],
      [-.653,-.571,graphite],[-.571,.575,glass],[.575,screen,rubber]]) {
      panel(hull,m,28,10,(u,t)=>sideGlass(s,lerp(z0,z1,u),t),s>0)
      tube(hull,rubber,samples(10,t=>sideGlass(s,z1,t)),.009)
    }
    tube(hull,rubber,samples(76,t=>sideGlass(s,lerp(hatch,screen,t),0)),.014)
    tube(hull,satin,samples(76,t=>{
      const [x,y,z]=sideGlass(s,lerp(hatch,screen,t),0)
      return [x+s*.013,y-.003,z]
    }),.0035)
    tube(hull,rubber,samples(72,t=>sideGlass(s,lerp(hatch,screen,t),1)),.031,72,10)
    tube(hull,lacquer,samples(72,t=>{
      const [x,y,z]=sideGlass(s,lerp(hatch,screen,t),1)
      return [x+s*.013,y+.013,z]
    }),.023,72,10)
    tube(hull,rubber,samples(36,t=>canopy(.947*s,lerp(windshield,screen,t))),.010)
    // Angular mirrors, with the mirrored surface facing the driver.
    tube(hull,rubber,[[s*.732,.873,.535],[s*.819,.87,.512],[s*.904,.886,.468]],.035,9,12)
    box(hull,graphite,[s*.905,.906,.473],[.188,.108,.107],.034,0,s*.29)
    box(hull,lacquer,[s*.916,.917,.495],[.174,.094,.096],.034,0,s*.29)
    box(hull,chrome,[s*.886,.908,.421],[.156,.079,.013],.006,0,s*.31)
    const wiper=s*.302
    tube(hull,graphite,[[wiper+.209,.826,.806],[wiper+.075,.878,.659],[wiper-.212,.896,.635]],.008)
    tube(hull,rubber,[[wiper-.228,.897,.631],[wiper,.886,.65],[wiper+.25,.864,.681]],.011)
  }
  // Three-piece wraparound spoiler with tapered uprights and high brake lamp.
  for(const s of edges) {
    tube(wing,lacquer,[[s*.796,.866,-1.765],[s*.788,.921,-1.921],[s*.77,.97,-2.072]],.049,19,12)
    box(wing,lacquer,[s*.728,.931,-2.047],[.106,.128,.18],.029,.24)
  }
  box(wing,lacquer,[0,.987,-2.089],[1.598,.073,.18],.032,.178)
  box(wing,lacquer,[0,1.006,-2.169],[1.59,.037,.047],.017,.12)
  box(wing,rubber,[0,1.001,-2.189],[.492,.025,.011],.004)
  box(wing,red,[0,1.002,-2.196],[.464,.015,.006])

  // The front hubs turn independently about their kingpins. The brake
  // callipers follow the steering angle but don't rotate with the rotors.
  const knuckles=[]
  const tyreSection=[
    [-.091,.198],[-.107,.221],[-.113,.25],[-.114,.281],[-.11,.298],[-.102,.309],[-.092,.316],
    [-.082,.32],[-.063,.321],[-.061,.315],[-.056,.315],[-.054,.321],
    [-.025,.321],[-.023,.315],[-.018,.315],[-.016,.321],
    [.016,.321],[.018,.315],[.023,.315],[.025,.321],
    [.054,.321],[.056,.315],[.061,.315],[.063,.321],[.082,.32],
    [.092,.316],[.102,.309],[.11,.298],[.114,.281],[.113,.25],[.107,.221],[.091,.198],
  ]
  for(const z of axles) {
    const rearAxle=z<0 ? group(0,hubY,z) : null
    if (rearAxle) {
      rearAxle.name='rear_axle'
      axes.push(rearAxle)
    }
    for(const s of edges) {
      const x0 = rearAxle ? .743 : 0
      const knuckle=rearAxle ? null : group(s*.743,hubY,z)
      const axle=rearAxle || group(0,0,0,knuckle)
      if(knuckle) {
        knuckle.name='knuckle_'+s
        axle.name='front_hub_'+s
        knuckles.push(knuckle)
        axes.push(axle)
      }
      const at=(x,r=0,a=0)=>[s*(x0+x),r*cos(a),r*sin(a)]
      const rim=(m,x,r,wire,n=64)=>ring(axle,m,at(x),r,wire,PI/2,n)
      panel(axle,rubber,80,tyreSection.length-1,(u,v)=>{
        const [x,r]=tyreSection[Math.round(v*(tyreSection.length-1))]
        return at(x,r,u*TAU)
      },s<0)
      for(const r of [.237,.245,.286,.292]) rim(rubber,.112,r,.002,48)
      // The bands are cut into the tyre shoulders rather than drawn on screen.
      for(let k=0;k<56;k++) {
        const a=TAU*k/56
        for(const edge of edges) {
          const groove = [[.041,.322],[.081,.321],[.095,.315],[.105,.306],[.111,.296]]
          panel(axle,seam,4,1,(u,v)=>{
            const [x,r]=groove[Math.round(u*4)]
            return at(edge*x,r,a+.056*u+.011*v)
          })
        }
      }
      cylinder(axle,graphite,at(-.026),.209,.147,0,PI/2,64)
      cylinder(axle,satin,at(.052),.163,.016,0,PI/2,56)
      for(const r of [.108,.147]) rim(graphite,.061,r,.0013,48)
      for(let k=0;k<28;k++) {
        const a=TAU*k/28
        for(const r of [.123,.142]) {
          cylinder(axle,seam,at(.061,r,a+1.8*r),.0033,.002,0,PI/2,6)
        }
      }
      const brake=(x,y,dz)=>[s*(x0+x),(knuckle?0:hubY)+y,(knuckle?0:z)+dz]
      box(knuckle || hull,caliper,brake(.05,.018,-.126),[.04,.128,.09],.017,-.14)
      for(const y of [-.012,.008,.028]) {
        box(knuckle || hull,satin,brake(.071,y,-.131),[.003,.006,.042],.001,-.14)
      }
      rim(chrome,.106,.205,.009)
      rim(satin,.089,.195,.012)
      panel(axle,chrome,64,1,(u,v)=>at(lerp(.03,.109,v),lerp(.19,.201,v),TAU*u))
      cylinder(axle,satin,at(.078),.081,.046,0,PI/2,48)
      // Directional, swept five-spoke alloys. Stepped edges catch the glints
      // from the horizon while the brake disc remains visible through slots.
      for(let j=0;j<5;j++) {
        const a=TAU*j/5
        const spoke=(u,v)=>{
          const radius=lerp(.065,.199,u)
          const angle=a+.42*u+(v-.5)*lerp(1.03,.55,u)
          return at(.094+.008*sin(PI*v)+.006*sin(PI*u),radius,angle)
        }
        panel(axle,satin,7,8,spoke,s<0)
        for(const edge of [0,1]) {
          panel(axle,graphite,7,1,(u,v)=>{
            const [x,y,z]=spoke(u,edge)
            return [x-.019*v*s,y,z]
          })
        }
        panel(axle,chrome,7,1,(u,v)=>{
          const [x,y,z]=spoke(u,.923+.067*v)
          return [x+.001*s,y,z]
        })
        cylinder(axle,seam,at(.102,.053,a),.014,.004,0,PI/2,14)
        cylinder(axle,chrome,at(.108,.053,a),.0095,.014,0,PI/2,6)
      }
      rim(chrome,.104,.034,.0026,32)
      cylinder(axle,graphite,at(.105),.031,.009,0,PI/2)
      cylinder(axle,chrome,at(.11),.018,.003,0,PI/2)
    }
  }

  // The cabin is a hollow shell, including the hatch parcel shelf. Driver eye
  // position is behind the wheel and below the roof even with a wide lens.
  const driver=.354
  box(cabin,rubber,[0,.316,-.255],[1.483,.1,2.083],.03)
  box(cabin,rubber,[0,.539,-1.281],[1.52,.526,1.119],.041)
  box(cabin,leather,[0,.83,-1.303],[1.484,.051,1.077],.015)
  for(const s of edges) {
    const x=s*driver
    box(cabin,rubber,[s*.773,.533,-.041],[.086,.503,1.558],.027)
    box(cabin,leather,[s*.737,.596,-.14],[.091,.241,1.114],.031)
    box(cabin,graphite,[s*.684,.595,.016],[.062,.051,.416],.021)
    box(cabin,satin,[s*.679,.706,.229],[.023,.022,.106],.009)
    // Padded bolsters, contrasting centre inserts, piping and head restraints.
    box(cabin,leather,[x,.457,-.28],[.528,.132,.569],.06)
    box(cabin,leather,[x,.745,-.582],[.513,.58,.154],.071,-.184)
    box(cabin,graphite,[x,.756,-.51],[.33,.47,.052],.024,-.184)
    box(cabin,graphite,[x,.511,-.231],[.332,.049,.452],.02)
    for(const e of edges) {
      box(cabin,rubber,[x+e*.211,.745,-.491],[.125,.476,.171],.06,-.184)
      box(cabin,rubber,[x+e*.212,.515,-.242],[.111,.151,.476],.052)
      cylinder(cabin,satin,[x+e*.074,1.032,-.634],.011,.124)
      tube(cabin,graphite,[[x+e*.155,.568,-.424],[x+e*.155,.751,-.458],[x+e*.155,.965,-.495]],.006,10)
    }
    box(cabin,leather,[x,1.11,-.649],[.308,.184,.122],.055,-.19)
    for(let j=0;j<7;j++) box(cabin,rubber,[x,.603+.049*j,-.451-.009*j],[.28,.005,.006])
    // Underside of the main dashboard and heater vents at each end.
    box(cabin,rubber,[s*.64,.732,.366],[.164,.087,.052],.012)
    for(let j=0;j<5;j++) box(cabin,graphite,[s*.64,.704+j*.014,.338],[.142,.005,.012])
  }
  box(cabin,leather,[0,.625,.557],[1.518,.34,.406],.062)
  box(cabin,rubber,[0,.773,.584],[1.472,.079,.39],.037)
  box(cabin,rubber,[-.331,.625,.349],[.402,.181,.024],.011)
  box(cabin,graphite,[-.335,.681,.333],[.106,.023,.014],.006)
  box(cabin,leather,[0,.453,.011],[.258,.19,1.127],.041)
  box(cabin,rubber,[0,.618,.316],[.265,.35,.105],.018,-.24)
  box(cabin,graphite,[0,.731,.28],[.236,.07,.027],.01,-.24)
  for(let j=0;j<6;j++) box(cabin,rubber,[0,.701+j*.011,.257+j*.0026],[.223,.005,.007])
  box(cabin,graphite,[0,.619,.251],[.22,.087,.018],.007,-.24)
  box(cabin,seam,[0,.631,.24],[.154,.04,.008],.003)
  for(let j=0;j<12;j++) box(cabin,dash,[-.061+.011*j,.632,.234],[.006,.007+.016*abs(sin(j)),.003])
  for(const s of edges) cylinder(cabin,satin,[s*.093,.619,.234],.012,.022,PI/2)
  box(cabin,rubber,[0,.544,.052],[.176,.034,.164],.014)
  cylinder(cabin,chrome,[0,.581,.058],.012,.116)
  emit(cabin,leather,new SphereGeometry(.042,18,12).translate(0,.643,.058))
  box(cabin,rubber,[0,.553,-.326],[.202,.082,.38],.03)
  tube(cabin,graphite,[[.098,.528,-.147],[.098,.599,-.068],[.098,.636,.018]],.016,9)
  // Rear-view mirror and sun visors.
  box(cabin,rubber,[0,1.195,.047],[.029,.072,.042],.009)
  box(cabin,graphite,[0,1.148,.042],[.24,.07,.032],.014)
  box(cabin,chrome,[0,1.148,.024],[.224,.058,.007],.003)
  for(const s of edges) box(cabin,rubber,[s*.359,1.213,.017],[.394,.019,.122],.009,.21)

  // Recessed analogue gauges, individually illuminated hashes and live hands.
  box(cabin,leather,[driver,.786,.41],[.477,.184,.231],.051)
  box(cabin,seam,[driver,.781,.304],[.456,.15,.04],.019)
  box(cabin,graphite,[driver,.871,.342],[.49,.022,.178],.011)
  const needles=[]
  // Short illuminated strokes keep the dial numbers sharp from the seat
  // without loading any fonts. The driver faces positive Z, so +X is left.
  const digits=[63,6,91,79,102,109,125,7,127,111]
  const strokes=[[0,2,1.5,.25],[.75,1,.25,1.8],[.75,-1,.25,1.8],
    [0,-2,1.5,.25],[-.75,-1,.25,1.8],[-.75,1,.25,1.8],[0,0,1.5,.25]]
  function numeral(x,y,value) {
    const label=String(value)
    for(let i=0;i<label.length;i++) {
      const bits=digits[Number(label[i])]
      for(let k=0;k<strokes.length;k++) {
        if(!(bits & (1<<k))) continue
        const [dx,dy,w,h]=strokes[k]
        const offset=dx+2.44*(i-(label.length-1)*.5)
        panel(cabin,dash,1,1,(u,v)=>[
          x-.0022*(offset+(u-.5)*w),y+.0022*(dy+(v-.5)*h),.272,
        ])
      }
    }
  }
  for(const d of [-.171,-.066,.066,.171]) {
    const r=abs(d)>.1?.037:.062, x=driver+d
    cylinder(cabin,seam,[x,.781,.281],r,.012,PI/2)
    ring(cabin,satin,[x,.781,.274],r,.0028)
    const ticks=r>.04?32:12
    for(let j=0;j<=ticks;j++) {
      const angle=lerp(-2.34,2.34,j/ticks)
      const big=!(j%4)
      const mark=j>ticks*.82?red:dash
      box(cabin,mark,[x-r*.846*sin(angle),.781+r*.846*cos(angle),.273],
        [big?.0024:.0013,r*(big?.189:.09),.001],0,0,0,angle)
      if(r>.04 && big) numeral(x-r*.599*sin(angle),.781+r*.599*cos(angle),d<0?j:j/4)
    }
    if(r>.04) {
      const hand=group(x,.781,.267)
      hand.name='gauge_'+needles.length
      box(hand,red,[0,.018,0],[.0026,.056,.002])
      needles.push(hand)
    } else {
      box(cabin,red,[x,.793,.27],[.002,.031,.003],0,0,0,d*3)
    }
    cylinder(cabin,graphite,[x,.781,.265],.006,.006,PI/2,0,12)
  }
  cylinder(cabin,graphite,[driver,.69,.217],.052,.214,PI/2+.328)
  const wheel=group(driver,.729,.119)
  wheel.name='steering_wheel'
  wheel.rotation.x=.279
  ring(wheel,rubber,[0,0,0],.168,.018,0,56)
  box(wheel,leather,[0,0,-.012],[.158,.086,.054],.023)
  crest(wheel,satin,[0,0,-.041],.025,-1)
  for(const s of edges) {
    box(wheel,graphite,[s*.113,-.004,.006],[.117,.044,.026],.012,0,0,-s*.08)
    box(wheel,leather,[s*.056,-.092,.006],[.039,.14,.024],.011,0,0,s*.244)
  }

  // Bake the contact shadows of the trim, lower sill and spoiler into
  // linear vertex colours, so changing paint preserves those recesses.
  function shadeBody(g,part) {
    const p=g.attributes.position
    const colors=new Uint8Array(p.count*3)
    const near=(d,range)=>Math.max(0,1-abs(d)/range)**2
    for(let i=0;i<p.count;++i) {
      const x=abs(p.getX(i)), y=p.getY(i), z=p.getZ(i)
      let light=1
      if (part===tail && y>.76) {
        light*=1-.49*near(z+2.073,.32)*near(y-.876,.21)
      }
      if (part===hood || part==='fender_R_' || part==='fender_L_') {
        light*=1-.37*near(z-screen,.186)
        light*=1-.22*near(x-.573,.182)*near(z-1.82,.23)
      }
      if (x>.685 && y<.9) {
        light*=1-.58*near(abs(y-molding(z))-.023,.045)
        light*=1-.31*near(y-.184,.09)
        light*=1-.25*near(y-belt(z),.082)
      }
      if (y<.3) light*=lerp(.51,1,MathUtils.smoothstep(y,.10,.30))
      colors.fill(Math.round(255*light),i*3,i*3+3)
    }
    g.setAttribute('color',new Uint8BufferAttribute(colors,3,true))
  }

  // Preserve names used by the re-entry simulation to detach body panels.
  for(const [part,byMaterial] of batches) {
    const group=typeof part==='string'?root:part
    let index=0
    for(const [m,shapes] of byMaterial) {
      const g=shapes.length===1?shapes[0]:mergeGeometries(shapes)
      if(m===lacquer) shadeBody(g,part)
      const mesh=new Mesh(g,m)
      mesh.name=(group===root?part:part.name+'_')+index++
      mesh.castShadow=mesh.receiveShadow=!m.transparent
      group.add(mesh)
    }
  }
  function paint(hex,metal,rough) {
    lacquer.color.setHex(hex)
    lacquer.metalness=metal
    lacquer.roughness=rough
  }
  let raised=0,steer=0,blink=0
  function update(dt,flight,controls,rig) {
    const motion=rig.reduced?0:1
    for(const axle of axes) axle.rotation.x+=dt*.29*flight.speed*motion
    steer=damp(steer,-controls.turn*.153,7,dt)
    for(const pivot of knuckles) pivot.rotation.y=steer*(1+steer*pivot.position.x*.4)
    blink=abs(controls.turn)>.23?(blink+dt)%.82:0
    for(const s of edges) {
      const on=s*controls.turn<-.23 && (rig.reduced || blink<.41)
      indicator(s).emissiveIntensity=on?3.25:.3
    }
    wheel.rotation.z=damp(wheel.rotation.z,controls.turn*1.23,8,dt)
    needles[0].rotation.z=-2.34+4.68*clamp(flight.speed/32,0,1)
    needles[1].rotation.z=clamp(-1.48+3.31*flight.speed/30+flight.thrust*.86,-2.34,2.34)
    glass.opacity=rig.cockpit?.04:.64
    red.emissiveIntensity=1.25+3.45*Math.max(0,-flight.thrust)
    raised=rig.reduced?1:Math.min(1,raised+dt*1.76)
    const lift=MathUtils.smoothstep(raised,0,1)
    lowBeam.emissiveIntensity=4.6*MathUtils.smoothstep(lift,.46,1)
    for(const pod of pods) pod.rotation.x=-.548*lift
  }
  return {root,paint,update,lamps,exhaust,seat:[-driver,.414,.31]}
}
