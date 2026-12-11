import {
  Color, Float32BufferAttribute, Group, InstancedMesh, LatheGeometry, MathUtils,
  Matrix4, MeshBasicMaterial, MeshStandardMaterial, Quaternion, Vector3,
} from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

// Pivots in chassis space, just ahead of each generation's wing mirrors.
const mounts = {
  a70: [1.112, .406, -.714],
  a80: [1.142, .441, -.546],
  a90: [1.103, .425, -.354],
}
const tip = -.303
const graphite = 0x222b3b, titanium = 0xb9ccdf, steel = 0x586d87
const cyan = 0x22faff, blue = 0x0084ba, ice = 0xccffff

// Profile rows give axial position, radius and colour. Alternating the
// colour around the crystal picks out its facets even without direct light.
function prism(rows, sides = 10) {
  const points = rows.map(([y,x])=>({x,y}))
  const geometry = new LatheGeometry(points,sides,Math.PI/sides).rotateX(Math.PI/2)
  const colors = [], color = new Color()
  for (let i=0;i<=sides;i++) {
    for (const [,,base,alternate=base] of rows) {
      color.setHex(i%2 ? alternate : base)
      colors.push(color.r,color.g,color.b)
    }
  }
  return geometry.setAttribute('color',new Float32BufferAttribute(colors,3))
}

function pair(geometry,material) {
  const mesh = new InstancedMesh(geometry,material,2)
  mesh.frustumCulled = false
  return mesh
}

export class Emitters {
  constructor(scene) {
    this.group = new Group()
    this.group.visible = false
    this.group.matrixAutoUpdate = false
    scene.add(this.group)
    this.tips = [new Vector3(),new Vector3()]
    this.rotations = [new Quaternion(),new Quaternion()]
    this.lastUpdate = null

    const alloy = new MeshStandardMaterial({
      vertexColors:true, flatShading:true, metalness:.72, roughness:.255,
    })
    const bracket = prism([
      [-.498,.089,graphite],[-.392,.089,graphite],[-.38,.084,titanium],
      [-.37,.083,steel],[-.337,.057,graphite],[-.152,.038,steel],
      [-.14,.044,titanium],[-.13,.047,graphite],[-.04,.067,graphite],
    ],8).rotateY(Math.PI/2).scale(1,1,1.44).rotateZ(.67)
    this.brackets = pair(bracket,alloy)

    const casing = [prism([
      [-.073,.054,graphite],[-.069,.089,steel],[-.055,.108,titanium],
      [-.042,.113,graphite],[.042,.113,graphite],[.055,.108,titanium],
      [.069,.089,steel],[.073,.054,graphite],
    ])]
    const luminous = [
      prism([
        [tip,0,ice],[-.267,.034,cyan,blue],[-.16,.064,blue,cyan],[-.1,.056,cyan,blue],
        [0,.067,blue],[.098,.066,cyan,blue],[.164,.051,blue,cyan],[.21,.034,cyan,blue],[.224,0,ice],
      ],6),
      prism([[-.008,.114,blue],[0,.117,cyan],[.008,.114,blue]]),
    ]
    // Two floating halos and a luminous lip on each side of the crystal.
    for (const z of [-.178,.145]) {
      casing.push(prism([
        [z-.019,.078,graphite],[z-.019,.112,titanium],[z-.009,.125,steel],
        [z+.009,.125,graphite],[z+.019,.112,titanium],[z+.019,.078,graphite],
        [z-.019,.078,graphite],
      ]))
      luminous.push(prism([
        [z-.021,.081,cyan],[z-.021,.093,cyan],[z-.019,.094,blue],
      ]),prism([
        [z+.019,.094,blue],[z+.021,.093,cyan],[z+.021,.081,cyan],
      ]),prism([[z-.006,.126,cyan],[z+.006,.126,cyan]]))
    }
    this.shells = pair(mergeGeometries(casing),alloy)
    this.crystals = pair(mergeGeometries(luminous),new MeshBasicMaterial({vertexColors:true}))
    this.group.add(this.brackets,this.shells,this.crystals)
  }

  update(vehicle,targetWorld,strength) {
    const {body,id} = vehicle
    const [x,y,z] = mounts[id] ?? mounts.a80
    const target = body.worldToLocal(localTarget.copy(targetWorld))
    this.group.matrix.copy(this.group.parent.matrixWorld).invert().multiply(body.matrixWorld)
    this.group.matrixWorldNeedsUpdate = true
    const now = performance.now()
    const snap = strength>0 || this.lastUpdate===null || id!==this.model
    const follow = snap ? 1 : MathUtils.damp(0,1,35,(now-this.lastUpdate)*.001)
    this.lastUpdate = now
    this.model = id
    this.crystals.material.color.setScalar(2.35+4.6*strength)

    for (let i=0;i<2;i++) {
      pivot.set(i ? x : -x,y,z)
      this.brackets.setMatrixAt(i,transform.makeRotationY(i ? 0 : Math.PI).setPosition(pivot))
      // Rotate from the current heading to avoid a roll flip at the rear.
      const rotation = this.rotations[i]
      forward.set(0,0,-1).applyQuaternion(rotation)
      direction.subVectors(target,pivot).normalize()
      desired.setFromUnitVectors(forward,direction).multiply(rotation)
      rotation.slerp(desired,follow).normalize()
      transform.makeRotationFromQuaternion(rotation).setPosition(pivot)
      this.shells.setMatrixAt(i,transform)
      this.crystals.setMatrixAt(i,transform)
      this.tips[i].set(0,0,tip).applyMatrix4(transform).applyMatrix4(body.matrixWorld)
    }
    this.brackets.instanceMatrix.needsUpdate = true
    this.shells.instanceMatrix.needsUpdate = true
    this.crystals.instanceMatrix.needsUpdate = true
  }
}

const transform = new Matrix4(), desired = new Quaternion()
const localTarget = new Vector3(), pivot = new Vector3()
const forward = new Vector3(), direction = new Vector3()
