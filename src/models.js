import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'

// Keep the original GLB as a fallback for engines without streaming gzip,
// and for hosts that serve a .gz file with the wrong Content-Encoding.
export class ModelLoader {
  constructor() {
    this.gltf = new GLTFLoader()
  }

  async loadAsync(path, progress) {
    if (typeof DecompressionStream !== 'undefined' && typeof TransformStream !== 'undefined') {
      try {
        const response = await fetch(path+'.gz')
        if (!response.ok || !response.body) throw new Error('HTTP '+response.status)
        const size = Number(response.headers.get('content-length'))
        let bytes = 0
        let stream = response.body
        if (progress && size) {
          stream = stream.pipeThrough(new TransformStream({
            transform(chunk,controller) {
              bytes+=chunk.byteLength
              progress(Math.min(1,bytes/size))
              controller.enqueue(chunk)
            },
          }))
        }
        if (!response.headers.get('content-encoding')?.includes('gzip')) {
          stream = stream.pipeThrough(new DecompressionStream('gzip'))
        }
        const buffer = await new Response(stream).arrayBuffer()
        return await this.gltf.parseAsync(buffer,'')
      } catch (err) {
        console.warn('Переход на обычную модель',err)
      }
    }
    return this.gltf.loadAsync(path, event=>{
      if (event.total) progress?.(event.loaded/event.total)
    })
  }
}

// Limit time on the splash screen. Keep a slow request alive so the user
// can select that car later without starting the same request twice.
export function firstAvailable(promise, timeout) {
  return new Promise(resolve=>{
    const timer = setTimeout(()=>resolve(null),timeout)
    promise.then(value=>{clearTimeout(timer);resolve(value)},()=>{
      clearTimeout(timer)
      resolve(null)
    })
  })
}
