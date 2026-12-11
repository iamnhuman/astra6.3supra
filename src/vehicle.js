import {
  AdditiveBlending, CanvasTexture, CylinderGeometry, DoubleSide, Group,
  MathUtils, Mesh, MeshStandardMaterial, PlaneGeometry, ShaderMaterial,
  Sprite, SpriteMaterial, SRGBColorSpace, Vector3,
} from 'three'
import vertexShader from './shaders/plume.vert?raw'
import fragmentShader from './shaders/plume.frag?raw'
import { buildA70 } from './a70.js'
import { buildA90 } from './a90.js'

export const paints = [
  ['Оранжевый металлик',0xff590e,.41,.225],
  ['Белый перламутр',0xeaf0f5,.3,.25],
  ['Титановое серебро',0xafbad1,.82,.205],
  ['Рубиновый',0xc10816,.40,.24],
  ['Ультрафиолет',0x702bea,.56,.21],
  ['Графит',0x23262e,.68,.25],
]

function texture(size,height,draw) {
  const c = document.createElement('canvas')
  c.width = size
  c.height = height
  const ctx = c.getContext('2d')
  draw(ctx)
  return new CanvasTexture(c)
}

function numberPlate() {
  const map = texture(1024,256,ctx=>{
    ctx.fillStyle = '#090d14'
    ctx.fillRect(0,0,1024,256)
    ctx.strokeStyle = '#919ca7'
    ctx.lineWidth = 7
    ctx.beginPath()
    ctx.roundRect(12,12,1000,232,20)
    ctx.stroke()
    ctx.font = 'italic 900 180px Arial, sans-serif'
    ctx.fillStyle = '#f4f8ff'
    ctx.textAlign = 'center'
    ctx.letterSpacing = '19px'
    ctx.fillText('SUPRA',525,193,815)
    for (const x of [48,976]) {
      ctx.fillStyle = '#79818d'
      ctx.beginPath()
      ctx.arc(x,128,11,0,Math.PI*2)
      ctx.fill()
    }
  })
  map.colorSpace = SRGBColorSpace
  map.anisotropy = 4
  const m = new MeshStandardMaterial({map,roughness:.29,metalness:.21,
    emissive:0xffffff,emissiveMap:map,emissiveIntensity:.35})
  const mesh = new Mesh(new PlaneGeometry(.513,.127),m)
  mesh.position.set(0,.62,-2.218)
  mesh.rotation.y = Math.PI
  return mesh
}

const finishes = {
  'esta80_carbon':[null,.58,.31],
  'esta80_black2':[0x20222a,.22,.33],
  'esta80_chrome':[0xcfd5df,.97,.135],
  'esta80_rubber':[0x141315,.01,.72],
  'esta80_plastic':[0x141619,.06,.38],
  'esta80_interior':[0x23252c,.05,.59],
  'esta80_boot':[0x19191b,.04,.66],
  'esta80_seats':[0x18191e,.06,.52],
  'esta80_glass_dark':[0x0d121d,.28,.14],
  'esta80_glass':[0x172337,.49,.072,.66],
  'esta80_glass_clear':[0x1c2630,.19,.111,.117],
  'esta80_nobumper':[0x27262a,.38,.47],
  'esta80_coupe':[0x151619,.33,.64],
  'esta80_chargespeed_wheel':[0xeef0fa,.88,.208],
  'RRpbrMatteBlack':[0x212027,.11,.49],
  'RRpbrChrome':[0xc5cacf,.91,.15],
  'mirror':[0xc1d0e3,1,.059],
  'sdd_leather':[0x211f25,.09,.64],
  'sdd_mk4_symbols':[0xffb66a,.12,.45],
  'Scene_-_Root.004':[0x202024,.05,.65],
  'tormoz1.001':[0x69676a,.74,.54],
  '1disk.001':[0x55535a,.72,.45],
  'headlight_matte':[0x0d1117,.11,.34],
  'esta80_brake':[0xb70308,.54,.18],
  'esta80_reverse':[0x7f0409,.46,.23],
  'esta80_blinker_l':[0x90100a,.42,.24],
  'esta80_taillight':[0x350408,.35,.22],
  'esta80_chmsl':[0xa90602,.36,.18],
  '.002':[0x18191c,.49,.25],
  '.003':[0x0b0b0e,.09,.69],
  '.004':[0x080810,.12,.51],
  '.026':[0x757c88,.86,.32],
}
const luminous = {
  'esta80_running.002':[0xff0903,4.65],
  'esta80_brake':[0xff1201,.41],
  'esta80_chmsl':[0xff0002,.1],
  'esta80_running':[0xd3edff,4],
  'esta80_light2':[0xb8d8ff,1.9],
  'material':[0xe7f2ff,6],
  'sdd_mk4_symbols':[0xffb485,1],
  'sdd_mk4_gauges':[0xffeddd,1.3],
  'esta80_taillight.001':[0xff2606,.9],
}

function finish(m) {
  m.emissiveIntensity = 0
  const row = finishes[m.name]
  if (row) {
    const [color,metalness,roughness,opacity] = row
    if (color !== null) m.color.setHex(color)
    m.metalness = metalness
    m.roughness = roughness
    if (opacity != null) m.opacity = opacity
  }
  if(m.transparent) {
    m.depthWrite = false
    m.forceSinglePass = true
  }
  if (m.name === 'sdd_mk4_gauges' || m.name === 'sdd_mk4_symbols') m.emissiveMap = m.map
  const led = luminous[m.name]
  if(led) {
    m.emissive.setHex(led[0])
    m.emissiveIntensity = led[1]
  }
  if(m.map) m.map.anisotropy = 4
  if(m.name === 'esta80'){
    m.clearcoat = 1
    m.clearcoatRoughness = .089
    m.ior = 1.53
  }
  if (m.name === 'esta80_chargespeed_wheel') {
    // The spokes in the original atlas are pure black. Give them an alloy base.
    m.onBeforeCompile = program => {
      program.fragmentShader = program.fragmentShader.replace('#include <map_fragment>',
        '#include <map_fragment>\n diffuseColor.rgb += vec3(.055,.061,.074);')
    }
  }
}

const viewDir = new Vector3()
export class Vehicle {
  constructor(model, id = 'a80') {
    this.id = id
    this.body = new Group()
    this.fixture = new Group()
    this.materials = new Map()
    this.body.add(this.fixture)
    this.fixture.rotation.y = Math.PI
    this.fixture.position.y = -.65
    if (id === 'a80') {
      this.buildModel(model)
      this.fixture.add(numberPlate())
      this.seat = [-.347,.411,.275]
    } else {
      this.variant = id === 'a70' ? buildA70() : buildA90(model)
      this.fixture.add(this.variant.root)
      this.seat = this.variant.seat
    }
    this.paint(0)
    this.buildLights()
  }

  buildModel(model) {
    const meshes = []
    model.updateMatrixWorld(true)
    model.traverse(mesh=>{ if(mesh.isMesh) meshes.push(mesh) })
    // Each pair of wheels is a single mesh centered on the axle.
    const pivot = (x,y,z) => {
      const root = new Group()
      root.position.set(x,y,z)
      this.fixture.add(root)
      return root
    }
    this.steering = pivot(.347,.805,.132)
    this.wheels = [pivot(0,.371,1.303),pivot(0,.371,-1.242)]
    this.tacho = pivot(.343,.838,.365)
    this.speedo = pivot(.223,.807,.358)
    this.fixture.add(model)
    this.body.updateMatrixWorld(true)
    for(const mesh of meshes) {
      const m = mesh.material
      finish(m)
      this.materials.set(m.name,m)
      mesh.castShadow = !m.transparent
      mesh.receiveShadow = !m.transparent
      if (mesh.name.includes('esta80_steer')) this.steering.attach(mesh)
      if (mesh.name.includes('needle_tacho')) this.tacho.attach(mesh)
      if (mesh.name.includes('needle_speedo')) this.speedo.attach(mesh)
      if (['esta80_chargespeed_wheel','Scene_-_Root.004','1disk.001'].includes(m.name)) {
        mesh.geometry.computeBoundingBox()
        const center = mesh.geometry.boundingBox.getCenter(new Vector3())
        this.fixture.worldToLocal(mesh.localToWorld(center))
        this.wheels[center.z > 0 ? 0 : 1].attach(mesh)
      }
    }
  }
  paint(index) {
    const [,hex,metal,rough] = paints[index]
    this.color = index
    if (this.variant) return this.variant.paint(hex,metal,rough)
    const paint = this.materials.get('esta80')
    paint.color.setHex(hex)
    paint.metalness = metal
    paint.roughness = rough
  }

  buildLights() {
    this.lights = []
    const glow = texture(128,128,c=>{
      const gradient = c.createRadialGradient(64,64,0,64,64,64)
      gradient.addColorStop(0,'#fff')
      gradient.addColorStop(.16,'#ffffff9e')
      gradient.addColorStop(.49,'#ffffff28')
      gradient.addColorStop(1,'#ffffff00')
      c.fillStyle = gradient
      c.fillRect(0,0,128,128)
    })
    const lamp = (x,y,z,color,size,dir)=>{
      const mesh = new Sprite(new SpriteMaterial({
        map:glow,color,transparent:true,blending:AdditiveBlending,depthWrite:false,
      }))
      mesh.position.set(x,y,z)
      mesh.scale.set(size,size,1)
      this.fixture.add(mesh)
      this.lights.push({mesh,dir})
    }
    if (this.variant) {
      for (const params of this.variant.lamps) lamp(...params)
    } else for(const s of [-1,1]) {
      for(const [x,z] of [[.273,2.127],[.375,2.11],[.479,2.091],[.577,2.057]]) {
        lamp(x*s,.831,-z-.048,0xff1104,.262,-1)
      }
      lamp(.427*s,.636,2.16,0xc1deff,.48,1)
      lamp(.557*s,.63,2.137,0xa0cdff,.31,1)
    }
    const geometry = new CylinderGeometry(.012,.052,1,32,12,true)
    const material = new ShaderMaterial({
      vertexShader,fragmentShader, uniforms:{t:{value:0},power:{value:0}},
      transparent:true,depthWrite:false,forceSinglePass:true,side:DoubleSide,blending:AdditiveBlending,
    })
    const pipes = this.variant?.exhaust ?? [[.558,.328,-2.18]]
    this.plumes = pipes.map(([x,y,z])=>{
      lamp(x,y,z-.03,0x659aff,.63,0)
      const plume = new Mesh(geometry,material)
      plume.rotation.x = -Math.PI/2
      plume.position.set(x,y,z)
      this.fixture.add(plume)
      return {plume,z}
    })
  }

  updateA80(dt,flight,controls,rig) {
    const m = rig.reduced ? 0 : 1
    for (const wheel of this.wheels) wheel.rotation.x += dt*.29*flight.speed*m
    this.steering.rotation.z = MathUtils.damp(this.steering.rotation.z,controls.turn*1.3,8,dt)
    this.tacho.rotation.z = MathUtils.damp(this.tacho.rotation.z,-1.8+flight.speed*.09+flight.thrust*.8,8,dt)
    this.speedo.rotation.z = -1.84+flight.speed*.132
    this.materials.get('esta80_glass').opacity = rig.cockpit ? .04 : .66
    this.materials.get('esta80_brake').emissiveIntensity = .29 + 4*Math.max(0,-flight.thrust)
    this.materials.get('esta80_chmsl').emissiveIntensity = .03 + 4.5*Math.max(0,-flight.thrust)
  }

  update(dt,flight,camera,controls,rig) {
    if (this.variant) this.variant.update(dt,flight,controls,rig)
    else this.updateA80(dt,flight,controls,rig)
    viewDir.copy(camera.position).sub(this.body.position).normalize().applyQuaternion(
      this.body.quaternion.clone().invert()
    )
    for (const {mesh,dir} of this.lights) {
      const visible = dir ? MathUtils.smoothstep(-viewDir.z*dir,.045,.87) : flight.boost
      mesh.material.opacity = visible * (dir < 0 ? .264 + .19*Math.max(0,-flight.thrust) : .42)
      mesh.visible = !rig.cockpit && mesh.material.opacity > .003
    }
    const power = flight.boost
    const length = power*(1.66+(rig.reduced ? 0 : .11*Math.sin(flight.time*66)))
    for (const {plume,z} of this.plumes) {
      plume.scale.y = length
      plume.position.z = z-length*.5
      plume.visible = power > .015
      plume.material.uniforms.t.value = flight.time
      plume.material.uniforms.power.value = power
    }
  }
}
