import {
  DataTexture, DirectionalLight, HalfFloatType, HemisphereLight, LinearFilter, MathUtils,
  Matrix3, Matrix4, Mesh, PlaneGeometry, PMREMGenerator, Quaternion, RepeatWrapping,
  ShaderMaterial, SRGBColorSpace, TextureLoader, Vector2, Vector3,
  WebGLRenderTarget,
} from 'three'
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js'
import vertexShader from './shaders/screen.vert?raw'
import fragmentShader from './shaders/orbit.frag?raw'
import { SurfaceDamage } from './damage.js'
import { flowVolume } from './cloud-volume.js'
import { RegionMaps, routes } from './regions.js'
import { WeatherMaps } from './weather.js'

const { degToRad } = MathUtils
const Y = new Vector3(0,1,0)
const zenith = new Vector3(), forward = new Vector3(), east = new Vector3(), north = new Vector3()
const m = new Matrix4()
const q = new Quaternion(), mapOrbit = new Quaternion()
const V = value => ({ value })
const textures = {
  daylight: ['day.jpg','day-4k.webp',true],
  cityLights: ['night.jpg',null,true],
  terrain: ['normal.webp'],
  clouds: ['clouds-4k.webp'],
  oceans: ['water.webp'],
  milkyWay: ['stars.jpg','stars-4k.jpg',true],
  lunar: ['moon.jpg',null,true],
}

// All uniforms have a usable value before any image arrives. The globe can
// render during a slow download, and each map replaces only its own sampler.
export function prepareMaps(small, progress, loader = new TextureLoader()) {
  const maps = {}
  const fallback = {
    daylight:[30,59,117], cityLights:[0,0,0], terrain:[128,128,255], clouds:[0,0,0],
    oceans:[255,255,255], milkyWay:[0,0,0], lunar:[164,164,164],
  }
  for (const [key,rgb] of Object.entries(fallback)) {
    const tex = new DataTexture(new Uint8Array([...rgb,255]),1,1)
    if (textures[key][2]) tex.colorSpace = SRGBColorSpace
    tex.needsUpdate = true
    maps[key] = V(tex)
  }
  async function replace(key,file) {
    try {
      const tex = await loader.loadAsync('./public/earth/' + file)
      if (textures[key][2]) tex.colorSpace = SRGBColorSpace
      tex.wrapS = RepeatWrapping
      if (key==='clouds' || key==='milkyWay') tex.wrapT = RepeatWrapping
      if (['daylight','clouds','cityLights','terrain','oceans'].includes(key)) tex.anisotropy = small ? 2 : 4
      maps[key].value.dispose()
      maps[key].value = tex
    } catch (error) {
      console.warn('Не удалось загрузить карту',file,error)
    }
  }
  const first = ['daylight','milkyWay','oceans','clouds']
  const requests = first.map(key=>replace(key,textures[key][1] || textures[key][0]).then(progress))
  // Colour, the water mask and the stars get a head start before the first frame.
  const ready = Promise.all(requests.slice(0,3))
  async function refine() {
    await Promise.all(['terrain','cityLights','lunar'].map(key=>replace(key,textures[key][0])))
    if (!small) {
      for (const [i,key] of first.entries()) {
        if (!textures[key][1]) continue
        await requests[i]
        await replace(key,textures[key][0])
      }
    }
  }
  return {maps, ready, refine}
}

// Define a local tangent plane, north toward the initial camera's vanishing point.
function mapFrame(lat, lon) {
  const x = degToRad(lon), y = degToRad(lat)
  const east = new Vector3(Math.cos(x),0,-Math.sin(x))
  const up = new Vector3(Math.sin(x)*Math.cos(y),Math.sin(y),Math.cos(x)*Math.cos(y))
  const south = east.clone().cross(up)
  return new Quaternion().setFromRotationMatrix(m.makeBasis(east,up,south))
    .multiply(q.setFromAxisAngle(Y,-.94))
}

export class Space {
  constructor(scene, renderer, maps, hdr, small = false) {
    this.regions = new RegionMaps(small)
    this.weather = new WeatherMaps(small)
    this.damage = new SurfaceDamage()
    this.uniforms = {
      ...this.damage.uniforms, ...this.regions.uniforms, ...this.weather.uniforms, fineDetail:V(!small),
      cloudFrame:V(null), volumeReady:V(false),
      splitTime:V(-1), splitSeed:V(0), splitMotion:V(1), impactBasis:V(new Matrix3()),
      ...maps, vapor:V(flowVolume()), skyBasis:V(new Matrix3()), earthBasis:V(new Matrix3()), celestialBasis:V(new Matrix3()),
      extent:V(new Vector2()), sun:V(new Vector3()), moon:V(new Vector3()),
      heightKm:V(420), clockTime:V(0), cloudPhase:V(0), probe:V(false),
    }
    this.mat = new ShaderMaterial({
      vertexShader,fragmentShader,uniforms:this.uniforms,depthTest:false,depthWrite:false,
    })
    this.dome = new Mesh(new PlaneGeometry(2,2),this.mat)
    this.dome.frustumCulled = false
    this.dome.renderOrder = -1000
    scene.add(this.dome)
    this.key = new DirectionalLight(0xffe6c5,4)
    this.key.castShadow = true
    Object.assign(this.key.shadow.camera, { left:-2.6, right:2.6, top:2.6, bottom:-2.6, near:2, far:16 })
    this.key.shadow.camera.updateProjectionMatrix()
    this.key.shadow.mapSize.setScalar(2048)
    this.key.shadow.bias = -.00012
    this.key.shadow.normalBias = .003
    this.key.shadow.radius = 2
    this.fill = new DirectionalLight(0xffeee3,1.9)
    this.fill.position.set(.65,.94,.77)
    this.rim = new DirectionalLight(0x9dcaff,2.2)
    this.rim.position.set(.6,.31,-.85)
    this.ambient = new HemisphereLight(0xdeecff,0x698aba,.5)
    scene.add(this.key,this.fill,this.rim,this.ambient)
    this.scene = scene
    this.renderer = renderer
    this.hdr = hdr
    this.choose(0)
  }

  // A filtered HDR panorama keeps the bright limb readable in the clear coat.
  bakeReflection(renderer) {
    if (!this.hdr) {
      this.ambient.intensity = 1.25
      return
    }
    const rt = new WebGLRenderTarget(1024,512,{
      type:HalfFloatType,depthBuffer:false,minFilter:LinearFilter,
    })
    const quad = new FullScreenQuad(this.mat)
    this.uniforms.probe.value = true
    renderer.setRenderTarget(rt)
    quad.render(renderer)
    renderer.setRenderTarget(null)
    const pmrem = new PMREMGenerator(renderer)
    this.environment = pmrem.fromEquirectangular(rt.texture,this.environment)
    this.scene.environment = this.environment.texture
    this.uniforms.probe.value = false
    rt.dispose()
    pmrem.dispose()
  }

  choose(i) {
    this.location = i
    const route = routes[i]
    this.weather.choose(route)
    this.regions.choose(route)
    this.uniforms.cloudPhase.value = route.drift
    this.uniforms.heightKm.value = 420
    this.uniforms.clockTime.value = 0
    this.frame = mapFrame(...route.start)
    this.solar = new Vector3(-.998,[-.025,-.32,-1.72][i],[-.048,-.15,.54][i]).normalize()
    this.lunar = new Vector3(-.363,-.095,-.927).normalize()
    this.uniforms.sun.value.copy(this.solar)
    this.uniforms.earthBasis.value.setFromMatrix4(m.makeRotationFromQuaternion(this.frame))
    this.bakeReflection(this.renderer)
  }

  update(flight, rig, aspect, dt = 0) {
    this.regions.update(dt)
    this.weather.update(dt)
    const u = this.uniforms
    // On the overview, draw all celestial objects and surface hits in the
    // same frame captured on zoom-in. The instruments still track flight.
    const lock = rig.mapLock || 0
    const orbit = lock ? mapOrbit.copy(flight.worldRotation).slerp(rig.mapFrame,lock) : flight.worldRotation
    const inv = q.copy(orbit).invert()
    u.celestialBasis.value.setFromMatrix4(m.makeRotationFromQuaternion(inv).premultiply(
      m2.makeRotationY(2.28)
    ))
    u.earthBasis.value.setFromMatrix4(m.makeRotationFromQuaternion(inv.premultiply(this.frame)))
    // Resolve true north in the current tangent plane, including after a turn.
    if (lock) inv.copy(flight.worldRotation).invert().premultiply(this.frame)
    zenith.copy(Y).applyQuaternion(inv)
    forward.set(-Math.sin(flight.yaw),0,-Math.cos(flight.yaw)).applyQuaternion(inv)
    east.crossVectors(Y,zenith).normalize()
    north.crossVectors(zenith,east)
    this.bearing = (MathUtils.radToDeg(Math.atan2(forward.dot(east),forward.dot(north)))+360)%360
    u.skyBasis.value.setFromMatrix4(m.makeRotationFromQuaternion(rig.sky))
    if (aspect < 1) {
      if (this.location === 0) this.solar.set(-.916,-.034,-.402).normalize()
      this.lunar.set(-.628,.085,-.774).normalize()
    } else {
      if (this.location === 0) this.solar.set(-.998,-.025,-.048).normalize()
      this.lunar.set(-.363,-.095,-.927).normalize()
    }
    u.sun.value.copy(this.solar).applyQuaternion(orbit)
    u.moon.value.copy(this.lunar).applyQuaternion(orbit)
    u.clockTime.value = flight.time
    const vf = rig.cockpit ? Math.tan(degToRad(rig.camera.fov/2)) :
      Math.min(.92,.61 + Math.max(0,1.4-aspect)*.27) + flight.boost*.075*(1-lock)
    u.extent.value.set(vf*aspect,vf)
    // Interpolate the apparent angular radius, not the flight altitude.
    // All Earth rendering, fracture projection and picking use the same eye.
    u.heightKm.value = flight.altitude
    if (rig.globe>0) {
      const radius = 6371
      const altitude = lock ? MathUtils.lerp(flight.altitude,rig.mapAltitude,lock) : flight.altitude
      const current = Math.asin(radius/(radius+altitude))
      const fit = Math.atan(rig.globeRadius*Math.min(u.extent.value.x,u.extent.value.y))
      const angle = MathUtils.lerp(current,fit,rig.globe)
      u.heightKm.value = radius*(1/Math.sin(angle)-1)
    }
    const day = MathUtils.smoothstep(u.sun.value.y,-.75,-.05)
    this.key.position.copy(u.sun.value).addScaledVector(Y,.41).normalize().multiplyScalar(9)
    this.key.intensity = 4.9*day
    this.fill.intensity = 1.05+.98*day
    this.rim.intensity = 2.4-.85*day
    this.rim.color.setHex(0x9dcaff)
    this.scene.environmentIntensity = .64+.37*day
  }
}
const m2 = new Matrix4()
