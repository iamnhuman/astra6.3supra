import {
  DirectionalLight, HalfFloatType, HemisphereLight, LinearFilter, MathUtils,
  Matrix3, Matrix4, Mesh, PlaneGeometry, PMREMGenerator, Quaternion, RepeatWrapping,
  ShaderMaterial, SRGBColorSpace, TextureLoader, Vector2, Vector3,
  WebGLRenderTarget,
} from 'three'
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js'
import vertexShader from './shaders/screen.vert?raw'
import fragmentShader from './shaders/orbit.frag?raw'
import { RegionMaps, routes } from './regions.js'

const { degToRad } = MathUtils
const Y = new Vector3(0,1,0)
const zenith = new Vector3(), forward = new Vector3(), east = new Vector3(), north = new Vector3()
const m = new Matrix4()
const q = new Quaternion()
const V = value => ({ value })
const textures = {
  daylight: ['day.jpg','day-4k.webp',true],
  cityLights: ['night.jpg',null,true],
  terrain: ['normal.webp'],
  clouds: ['clouds.webp','clouds-4k.webp'],
  oceans: ['water.webp'],
  milkyWay: ['stars.jpg','stars-4k.jpg',true],
  lunar: ['moon.jpg',null,true],
}

export async function loadMaps(small, progress) {
  const loader = new TextureLoader()
  const maps = {}
  await Promise.all(Object.entries(textures).map(async ([key, [file, low, srgb]]) => {
    const tex = await loader.loadAsync('./public/earth/' + ((small && low) || file))
    if (srgb) tex.colorSpace = SRGBColorSpace
    tex.wrapS = RepeatWrapping
    if (key === 'clouds' || key === 'milkyWay') tex.wrapT = RepeatWrapping
    if (['daylight','clouds','cityLights','terrain','oceans'].includes(key)) tex.anisotropy = small ? 2 : 8
    maps[key] = V(tex)
    progress()
  }))
  return maps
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
    this.uniforms = {
      ...this.regions.uniforms, fineDetail:V(!small),
      splitTime:V(-1), splitSeed:V(0),
      ...maps, skyBasis:V(new Matrix3()), earthBasis:V(new Matrix3()), celestialBasis:V(new Matrix3()),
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
    const u = this.uniforms
    const inv = q.copy(flight.worldRotation).invert()
    u.celestialBasis.value.setFromMatrix4(m.makeRotationFromQuaternion(inv).premultiply(
      m2.makeRotationY(2.28)
    ))
    u.earthBasis.value.setFromMatrix4(m.makeRotationFromQuaternion(inv.premultiply(this.frame)))
    // Resolve true north in the current tangent plane, including after a turn.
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
    u.sun.value.copy(this.solar).applyQuaternion(flight.worldRotation)
    u.moon.value.copy(this.lunar).applyQuaternion(flight.worldRotation)
    u.heightKm.value = flight.altitude
    u.clockTime.value = flight.time
    const vf = rig.cockpit ? Math.tan(degToRad(rig.camera.fov/2)) :
      Math.min(.92,.61 + Math.max(0,1.4-aspect)*.27) + flight.boost*.075
    u.extent.value.set(vf*aspect,vf)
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
