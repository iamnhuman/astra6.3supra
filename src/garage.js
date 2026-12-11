import { ModelLoader } from './models.js'
import { Vehicle } from './vehicle.js'
import { Reentry } from './reentry.js'

// Keep one prepared car per generation. The A90 GLB is only requested on
// first selection. A late network response must never undo a newer choice.
export class Garage {
  constructor(scene, rig, flight, small, original, loader = new ModelLoader(), pendingA80 = null) {
    this.scene = scene
    this.rig = rig
    this.flight = flight
    this.small = small
    this.loader = loader
    this.current = original ? this.prepare(original,'a80') : this.prepare(null,'a70')
    this.cars = new Map([[this.current.vehicle.id,this.current]])
    if (!original && pendingA80) {
      const pending = pendingA80.then(gltf=>this.prepare(gltf.scene,'a80'))
      this.cars.set('a80',pending)
      pending.catch(()=>this.cars.delete('a80'))
    }
    this.request = 0
    scene.add(this.current.vehicle.body)
    rig.seat.fromArray(this.current.vehicle.seat)
  }

  prepare(model,id) {
    const vehicle = new Vehicle(model,id)
    const entry = new Reentry(vehicle,this.small)
    return { vehicle,entry }
  }

  async select(id) {
    const request = ++this.request
    if (this.flight.entering) return false
    if (!this.cars.has(id)) {
      const path = id === 'a90' ? './public/supra-a90.glb' : './public/supra.glb'
      const pending = id === 'a70' ? this.prepare(null,id) :
        this.loader.loadAsync(path).then(gltf=>this.prepare(gltf.scene,id))
      this.cars.set(id,pending)
    }
    const pending = this.cars.get(id)
    let next
    try {
      next = await pending
    } catch (error) {
      if (pending === this.cars.get(id)) this.cars.delete(id)
      if (request !== this.request) return false
      throw error
    }
    if (request !== this.request || this.flight.entering) return false
    const previous = this.current.vehicle
    if (next.vehicle === previous) return true
    next.vehicle.paint(previous.color)
    this.scene.remove(previous.body)
    this.scene.add(next.vehicle.body)
    this.rig.seat.fromArray(next.vehicle.seat)
    this.current = next
    return true
  }
}
