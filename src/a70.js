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
const screen = .78, hatch = -1.89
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
  [rear,.837],[-2.02,.864],[hatch,.871],[-1.51,.876],[-.78,.862],
  [0,.834],[screen,.799],[1.28,.77],[1.55,.748],[1.94,.687],[front,.627],
])
// The liftback and windscreen meet the deck at an angle. Extend the
// spline beyond their ends to avoid flattening both pieces of glass.
const roofY = profile([
  [-2.04,.821],[hatch,belt(hatch)],[-1.51,1.001],[-.93,1.201],
  [-.805,1.239],[-.675,1.257],[-.29,1.265],[-.128,1.251],
  [-.04,1.224],[.049,1.179],[.49,.943],[screen,belt(screen)],[.91,.729],
])
const glassBase = z=>width(z)-.082
const glassTop = z=>glassBase(z)-.354*(roofY(z)-belt(z))
const molding = z=>.539-.031*z
const skin = (y,z)=>{
  // Rolled shoulder and recessed lower flanks.
  const t = clamp((y-belt(z)+.078)/.078,0,1)
  const flare = Math.exp(-((abs(z)-1.30)**2)/.158)
  const shoulder = MathUtils.smoothstep(y,.38,.70)*(1-t)
  return width(z) + (.019*flare-.012)*shoulder - .082*(1-sqrt(Math.max(0,1-t*t)))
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
  const rise = roofY(z)-belt(z)
  return [sign*(lerp(glassBase(z),glassTop(z),t)+.084*rise*t*(1-t)), belt(z)+rise*t,z]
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
    color:0xff590e,metalness:.41,roughness:.225,clearcoat:.84,clearcoatRoughness:.135,ior:1.46,
    side:DoubleSide,vertexColors:true,
  })
  const seam = mat(0x07080a,.04,.54,{side:DoubleSide})
  const rubber = mat(0x17171b,.04,.63,{side:DoubleSide})
  const leather = mat(0x25262d,.05,.59,{side:DoubleSide})
  const graphite = mat(0x30323a,.47,.28,{side:DoubleSide})
  const caliper = mat(0x652d27,.32,.48)
  const satin = mat(0x989ead,.79,.3,{side:DoubleSide})
  const chrome = mat(0xd2d8df,.965,.125,{side:DoubleSide})
  const glass = mat(0x101e2b,.32,.12,{
    side:DoubleSide,transparent:true,opacity:.72,forceSinglePass:true,depthWrite:false,
  })
  const rearGlass = glass.clone()
  rearGlass.color.setHex(0x0c1821)
  rearGlass.opacity = .88
  const surround = mat(0x0b0e14,.19,.27,{side:DoubleSide})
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
    box(tail,rubber,side(-2.067,.719,.006),[.022,.05,.123],.008,0,s*.19)
    box(tail,smoked,side(-2.067,.719,.011),[.021,.035,.114],.006,0,s*.19)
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

  // Retracting headlights. Sample the closed lid directly from the bonnet.
  // Build the reflector upright, then rotate it back into the hinge frame.
  const pods=[], tilt=.548, hinge=1.744, centre=.568, beamY=.744, faceZ=2.031
  const pivotY=deck(centre,hinge)[1]
  const raisedPoint=(x,y,z)=>[x,cos(tilt)*y-sin(tilt)*z,sin(tilt)*y+cos(tilt)*z]
  for (const s of edges) {
    const axis=group(s*centre,pivotY,hinge)
    axis.name='pop_up_'+s
    pods.push(axis)
    axis.rotation.x=-tilt
    tube(s>0?'fender_L_':'fender_R_',seam,samples(18,t=>deck(s*.717,lerp(1.74,2.061,t))),.003)
    const lid=(u,v,roll=0)=>{
      const z=lerp(hinge,2.057,v)
      const x=lerp(.597-.175*MathUtils.smoothstep(z,1.22,1.84),.714,u)
      const lip=.0018*sin(PI*roll)
      const [px,dy,dz]=raisedPoint(s*(x-centre+(2*u-1)*lip),-.01*roll*roll,(2*v-1)*lip)
      return [px,deck(x,z)[1]+.003-pivotY+dy,z-hinge+dz]
    }
    // Continuous skirts share the rolled edge of the lid and extend below
    // the fender even at full lift. The face sits just inside the front lip.
    const skirt=(u,v,down)=>{
      const [x,y,z]=lid(u,v,1)
      return raisedPoint(x+s*(1-2*u)*.006,down ? .624-pivotY : cos(tilt)*y+sin(tilt)*z,
        lerp(.006,faceZ-hinge,v))
    }
    panel(axis,lacquer,12,18,lid,s>0)
    for(const end of [0,1]) {
      for(const [n,edge,flip] of [[12,t=>[t,end],end?s>0:s<0],[18,t=>[end,t],end?s<0:s>0]]) {
        panel(axis,lacquer,n,4,(t,r)=>lid(...edge(t),r),flip)
        panel(axis,rubber,n,1,(t,r)=>r?skirt(...edge(t),0):lid(...edge(t),1),flip)
        panel(axis,rubber,n,1,(t,r)=>skirt(...edge(t),r),flip)
      }
    }
    const face=(x,y,z)=>raisedPoint(x,beamY-pivotY+y,faceZ-hinge+z)
    box(axis,seam,face(0,0,0),[.249,.135,.01],.005,tilt)
    box(axis,chrome,face(0,0,.005),[.231,.127,.009],.004,tilt)
    panel(axis,lowBeam,24,18,(u,v)=>{
      const x=2*u-1, y=2*v-1
      const w=.099+sqrt(Math.max(0,.009**2-Math.max(0,.057*abs(y)-.048)**2))
      return face(w*x,.057*y,.0095+.006*(1-x*x)*(1-y*y))
    })
    lamps.push([s*centre,beamY,faceZ+.026,0xfff5df,.46,1])
  }

  // Roof, sloping liftback, black window matrix and the narrow B-pillar.
  const windshield=.004, roofRear=-.83
  for (const [z0,z1,m] of [[hatch,roofRear,rearGlass],[roofRear,windshield,lacquer],[windshield,screen,glass]]) {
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
    // Mask the quarter light with a tapered sail panel and an inclined
    // B-pillar. All boundaries share the same section of the greenhouse.
    const rearEdge = t=>-1.566+.152*t
    const pillar = t=>-.573-.071*t
    const panes = [
      [()=>hatch,rearEdge,lacquer],
      [rearEdge,t=>pillar(t)-.098,rearGlass],
      [t=>pillar(t)-.098,pillar,surround],
      [pillar,t=>.527+.068*t,glass],
      [t=>.527+.068*t,()=>screen,surround],
    ]
    for(const [a,b,m] of panes) {
      panel(hull,m,32,12,(u,t)=>sideGlass(s,lerp(a(t),b(t),u),t),s>0)
      if (m===glass || m===rearGlass) {
        for(const edge of [a,b]) tube(hull,seam,samples(16,t=>sideGlass(s,edge(t),t)),.009)
      }
    }
    // Flat, black ceramic edging along the glazing, then a broad rolled
    // roof flange, with its outer surface continuing down the A-pillar.
    for (const top of [false,true]) {
      panel(hull,surround,80,3,(u,v)=>{
        const z=lerp(-1.568,.619,u)
        const band=Math.min(.26,(top?.038:.022)/(roofY(z)-belt(z)))
        const [x,y]=sideGlass(s,z,top?1-v*band:v*band)
        return [x+s*(.002+.003*sin(v*PI)),y,z]
      })
    }
    tube(hull,rubber,samples(64,t=>sideGlass(s,lerp(-1.58,.711,t),0)),.009)
    panel(hull,lacquer,88,10,(u,v)=>{
      const z=lerp(hatch,screen,u)
      const radius=Math.min(.046,.51*(roofY(z)-belt(z)))
      const a=v*PI*.5
      return [s*(glassTop(z)+radius*(.40*cos(a)-1.24*sin(a))),
        roofY(z)+radius*(.54*sin(a)-.35*cos(a)-.15),z]
    },s>0)
    for(const [a,b] of [[hatch,roofRear],[windshield,screen]]) {
      panel(hull,surround,36,3,(u,v)=>{
        const [x,y,z]=canopy(s*lerp(a===hatch?.858:.894,.974,v),lerp(a,b,u))
        return [x,y+.002,z]
      })
    }
    tube(hull,seam,samples(32,t=>canopy(.936*s,lerp(windshield,screen,t))),.006)
    // Angular mirrors, with the mirrored surface facing the driver.
    tube(hull,rubber,[[s*.732,.873,.535],[s*.819,.87,.512],[s*.904,.886,.468]],.035,9,12)
    box(hull,graphite,[s*.905,.906,.473],[.188,.108,.107],.034,0,s*.29)
    box(hull,lacquer,[s*.916,.917,.495],[.174,.094,.096],.034,0,s*.29)
    box(hull,chrome,[s*.886,.908,.421],[.156,.079,.013],.006,0,s*.31)
    const wiper=s*.302
    tube(hull,graphite,[[wiper+.209,.826,.806],[wiper+.075,.878,.659],[wiper-.212,.896,.635]],.008)
    tube(hull,rubber,[[wiper-.228,.897,.631],[wiper,.886,.65],[wiper+.25,.864,.681]],.011)
  }
  // Low wraparound lip. A continuous aerofoil spans the hatch and
  // blends into two swept end pieces that sit on the quarter panels.
  const blade = (u,v,top)=>{
    const x=(2*u-1)*.795
    const tip=(x/.795)**4
    const rise=.921+.031*v+.008*(1-tip)
    return [x, rise+(top?1:-1)*(.011+.014*sin(PI*v)), -1.986-.215*v+.05*tip]
  }
  for(const top of [true,false]) {
    panel(wing,lacquer,42,16,(u,v)=>blade(u,v,top),!top)
  }
  for (const edge of [0,1]) {
    panel(wing,lacquer,42,2,(u,v)=>lerpPoint(blade(u,edge,false),blade(u,edge,true),v))
    panel(wing,lacquer,16,2,(u,v)=>lerpPoint(blade(edge,u,false),blade(edge,u,true),v))
  }
  function lerpPoint(a,b,t) { return a.map((x,i)=>lerp(x,b[i],t)) }
  for(const s of edges) {
    const base = (t,v)=>{
      const z=lerp(-1.57,-2.14,t)
      const rise=MathUtils.smoothstep(t,0,.99)
      const w=.022+.081*rise
      const x=width(z)-.073-.062*rise
      return [s*(x+w*.5*cos(v*TAU)),lerp(belt(z)-.017,.914,rise)
        +(.018+.023*rise)*sin(v*TAU),z]
    }
    panel(wing,lacquer,32,20,base)
    panel(wing,lacquer,10,1,(u,v)=>lerpPoint(base(1,.5*u),base(1,1-.5*u),v))
  }
  box(wing,rubber,[0,.958,-2.199],[.457,.022,.012],.005)
  box(wing,red,[0,.958,-2.206],[.435,.012,.006],.002)

  // The front hubs turn independently about their kingpins. The brake
  // callipers follow the steering angle but don't rotate with the rotors.
  const knuckles=[]
  const tyre=mat(0x202124,.01,.78,{side:DoubleSide})
  const alloy=mat(0x73777d,.63,.43,{side:DoubleSide})
  const recess=mat(0x28292d,.34,.61,{side:DoubleSide})
  const steel=mat(0x424246,.52,.54,{side:DoubleSide})
  const tyreSection=[
    [-.091,.198],[-.107,.221],[-.113,.25],[-.114,.281],[-.11,.298],[-.102,.309],[-.092,.316],
    [-.082,.32],[-.063,.321],[-.061,.315],[-.056,.315],[-.054,.321],
    [-.025,.321],[-.023,.315],[-.018,.315],[-.016,.321],
    [.016,.321],[.018,.315],[.023,.315],[.025,.321],
    [.054,.321],[.056,.315],[.061,.315],[.063,.321],[.082,.32],
    [.092,.316],[.102,.309],[.11,.298],[.1125,.288],[.114,.2865],[.113,.285],
    [.114,.275],[.113,.25],[.111,.241],[.112,.2395],[.1105,.238],[.107,.221],[.091,.198],
  ]
  // Radial reach, half width and face offset of the cast spoke, in metres.
  const spokeSection=[
    [.062,.035,.081],[.079,.028,.086],[.113,.023,.093],
    [.158,.024,.093],[.177,.027,.09],[.19,.036,.086],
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
      const revolve=(material,section,n=64,flip=s>0)=>{
        panel(axle,material,n,section.length-1,(u,v)=>{
          const [x,r]=section[Math.round(v*(section.length-1))]
          return at(x,r,u*TAU)
        },flip)
      }
      revolve(tyre,tyreSection,80,s<0)
      const groove = [[.063,.322],[.082,.321],[.092,.317],[.102,.31],[.11,.299]]
      for(let k=0;k<56;k++) {
        const a=TAU*k/56
        for(const edge of edges) {
          panel(axle,seam,4,1,(u,v)=>{
            const [x,r]=groove[Math.round(u*4)]
            return at(edge*x,r,a+.056*u+.011*v)
          })
        }
      }
      // Hollow barrel, recessed spoke seat and rolled outer flange.
      revolve(recess,[[-.092,.211],[-.1,.204],[-.1,.19],[-.085,.185],[.065,.181]])
      revolve(alloy,[[.065,.181],[.083,.181],[.087,.184],[.088,.19]])
      revolve(steel,[[.088,.19],[.093,.194],[.103,.197]])
      revolve(alloy,[[.103,.197],[.112,.201],[.115,.204],[.115,.211],[.111,.214],[.097,.214]])

      // A plain swept track and darker hub behind the five windows.
      cylinder(axle,recess,at(.025),.147,.022,0,PI/2,56)
      revolve(steel,[[.036,.089],[.038,.093],[.038,.141],[.036,.145]],56)
      cylinder(axle,recess,at(.039),.086,.012,0,PI/2,48)
      const brake=(x,y,dz)=>[s*(x0+x),(knuckle?0:hubY)+y,(knuckle?0:z)+dz]
      box(knuckle || hull,caliper,brake(.032,.012,-.129),[.052,.106,.068],.015,-.14)
      for(const y of [-.012,.009,.03]) {
        box(knuckle || hull,steel,brake(.058,y,-.131),[.004,.006,.036],.001,-.14)
      }
      cylinder(axle,alloy,at(.063),.076,.04,0,PI/2,48)
      // Straight spokes with a flat crown, bevels and deep cast flanks.
      // Separate panels keep the crease normals sharp along the bevels.
      for(let j=0;j<5;j++) {
        const a=TAU*j/5
        const strip=(material,profile,flip=false)=>{
          panel(axle,material,spokeSection.length-1,1,(u,v)=>{
            const [r,w,face]=spokeSection[Math.round(u*(spokeSection.length-1))]
            const [x,t]=profile(w,face,v)
            return [s*(x0+x),r*cos(a)-t*sin(a),r*sin(a)+t*cos(a)]
          },flip ? s>0 : s<0)
        }
        strip(alloy,(w,x,v)=>[x,(w-.006)*(2*v-1)])
        for(const e of edges) {
          strip(alloy,(w,x,v)=>[x-.005*v,e*(w-.006+.006*v)],e<0)
          strip(steel,(w,x,v)=>[lerp(x-.005,.064,v),e*(w+.002*v)],e<0)
        }
        strip(recess,(w,x,v)=>[.064,(w+.002)*(2*v-1)],true)
        const lug=a+PI/5
        cylinder(axle,recess,at(.083,.05715,lug),.014,.003,0,PI/2,14)
        cylinder(axle,alloy,at(.088,.05715,lug),.0095,.01,0,PI/2,6)
      }
      cylinder(axle,recess,at(.084),.034,.005,0,PI/2,32)
      cylinder(axle,alloy,at(.086),.03,.007,0,PI/2,32)
      cylinder(axle,steel,at(.089),.018,.003,0,PI/2)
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
      let light=.93
      if (x>.72) {
        light*=1-.25*near(y-.29,.22)
        light*=1-.19*near(y-molding(z)+.064,.087)
        light*=1-.19*near(Math.hypot(abs(z)-1.30,y-.321)-.356,.061)
      }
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
    lacquer.roughness=rough+.025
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
    glass.opacity=rig.cockpit?.04:.72
    rearGlass.opacity=rig.cockpit?.15:.88
    red.emissiveIntensity=1.25+3.45*Math.max(0,-flight.thrust)
    raised=rig.reduced?1:Math.min(1,raised+dt*1.76)
    const lift=MathUtils.smoothstep(raised,0,1)
    lowBeam.emissiveIntensity=4.6*MathUtils.smoothstep(lift,.46,1)
    for(const pod of pods) pod.rotation.x=-.548*lift
  }
  return {root,paint,update,lamps,exhaust,seat:[-driver,.414,.31]}
}
