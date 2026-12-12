import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import {
  ClampToEdgeWrapping, LinearFilter, LinearMipmapLinearFilter, NoColorSpace,
  RedFormat, RepeatWrapping, SRGBColorSpace, Texture, Vector3,
} from 'three'
import { routes } from '../src/regions.js'
import { WeatherMaps } from '../src/weather.js'

test('optional single-channel relief fades in independently of regional maps and is reused', async t=>{
  t.mock.method(console,'warn',()=>{})
  const maps=new WeatherMaps(false)
  const {cloudRelief,reliefMix}=maps.uniforms
  const file='./public/earth/cloud-relief.bin'
  await maps.loadRelief(async()=>new Response(new Uint8Array(1024)))
  maps.update(1)
  assert.equal(cloudRelief.value,null)
  assert.equal(reliefMix.value,0)
  await maps.loadRelief(async path=>new Response(readFileSync(path)))
  const texture=cloudRelief.value
  assert.equal(texture.format,RedFormat)
  assert.equal(texture.wrapS,RepeatWrapping)
  assert.equal(texture.wrapT,RepeatWrapping)
  assert.equal(texture.image.data.byteLength,readFileSync(file).length)
  maps.update(0)
  assert.equal(reliefMix.value,0)
  maps.update(.2)
  assert.ok(reliefMix.value>0 && reliefMix.value<1)
  await maps.choose({start:routes[1].start})
  maps.update(.8)
  assert.equal(reliefMix.value,1)
  assert.equal(cloudRelief.value,texture)
})

test('each weather frame projects geographic positions in kilometres to east, north and up',async ()=>{
  const maps=new WeatherMaps(false)
  const frame=maps.uniforms.weatherFrame.value
  for (const {start} of routes) {
    await maps.choose({start})
    const [lat,lon]=start
    const project=(x,y)=>new Vector3()
      .setFromSphericalCoords(6375,(90-y)*Math.PI/180,x*Math.PI/180)
      .applyMatrix3(frame)
    assert.ok(project(lon,lat).distanceTo(new Vector3(0,0,6375))<1e-8)
    assert.ok(project(lon+1,lat).x>80)
    assert.ok(project(lon,lat+1).y>110)
    assert.ok(project(lon+180,-lat).z<0)
    assert.ok(Math.abs(frame.determinant()-1)<1e-12)
  }
})

test('only the latest field fades in and density samples bypass colour conversion',async ()=>{
  const pending=new Map()
  const maps=new WeatherMaps(false,{
    loadAsync:path=>new Promise(resolve=>pending.set(path,resolve)),
  })
  const {weatherRegion,weatherMix}=maps.uniforms
  const stale=new Texture(), current=new Texture({width:4096})
  current.colorSpace=SRGBColorSpace
  const disposed=[]
  for (const t of [stale,current]) t.addEventListener('dispose',()=>disposed.push(t))
  const first=maps.choose({...routes[0],weather:'a.jpg'})
  const second=maps.choose({...routes[1],weather:'b.jpg'})
  maps.update(1)
  assert.equal(weatherMix.value,0)
  pending.get('./public/earth/b.jpg')(current)
  await second
  maps.update(.2)
  assert.equal(weatherMix.value,.15625)
  pending.get('./public/earth/a.jpg')(stale)
  await first
  maps.update(0)
  assert.equal(weatherMix.value,.15625)
  assert.deepEqual(disposed,[stale])
  assert.equal(weatherRegion.value,current)
  assert.equal(current.colorSpace,NoColorSpace)
  assert.equal(current.generateMipmaps,true)
  assert.equal(current.magFilter,LinearFilter)
  assert.equal(current.minFilter,LinearMipmapLinearFilter)
  assert.equal(current.wrapS,ClampToEdgeWrapping)
  assert.equal(current.wrapT,ClampToEdgeWrapping)
  assert.equal(current.anisotropy,8)
  maps.update(.2)
  assert.equal(weatherMix.value,.5)
  maps.update(.4)
  assert.equal(weatherMix.value,1)
  await maps.choose({start:routes[2].start})
  assert.deepEqual(disposed,[stale,current])
  assert.equal(weatherRegion.value,null)
  assert.equal(weatherMix.value,0)
})

test('each route requests just one local three-band field at its intended resolution',async ()=>{
  const seen=new Set()
  for (const compact of [true,false]) {
    const paths=[]
    const maps=new WeatherMaps(compact,{loadAsync:async path=>{
      paths.push(path)
      return new Texture()
    }})
    const size=compact ? 2048 : 4096
    for (const route of routes) {
      await maps.choose(route)
      const file='./public/earth/'+(compact ? route.weatherSmall : route.weather)
      assert.deepEqual(paths.splice(0),[file])
      const data=readFileSync(file)
      // SOF0/SOF2 carries height, width and the component count.
      const sof=Math.max(...[0xc0,0xc2].map(id=>data.indexOf(Buffer.from([0xff,id]))))
      assert.ok(sof>0 && sof<4096)
      assert.equal(data.readUInt16BE(sof+5),size)
      assert.equal(data.readUInt16BE(sof+7),size)
      assert.equal(data[sof+9],3)
      assert.equal(maps.uniforms.weatherRegion.value.anisotropy,compact ? 2 : 8)
      seen.add(file)
    }
  }
  assert.equal(seen.size,routes.length*2)
})

test('missing weather keeps global coverage and a retry can succeed',async t=>{
  t.mock.method(console,'warn',()=>{})
  let attempt=0
  const maps=new WeatherMaps(false,{loadAsync:async ()=>{
    if (!attempt++) throw new Error('offline')
    return new Texture()
  }})
  const route={...routes[2],weather:'data.jpg'}
  const {weatherRegion,weatherMix}=maps.uniforms
  await maps.choose(route)
  maps.update(2)
  assert.equal(weatherRegion.value,null)
  assert.equal(weatherMix.value,0)
  await maps.choose(route)
  maps.update(2)
  assert.ok(weatherRegion.value)
  assert.equal(weatherMix.value,1)
})

function controlledWeather(small=true) {
  const requests=[], disposed=[]
  const maps=new WeatherMaps(small,{
    loadAsync:path=>new Promise((resolve,reject)=>{
      const map=new Texture()
      map.addEventListener('dispose',()=>disposed.push(map))
      requests.push({path,map,resolve:()=>resolve(map),reject})
    }),
  })
  return {maps,requests,disposed,...maps.uniforms}
}

test('compact quality swaps keep the existing field and fade until the new map is ready',async ()=>{
  const {maps,requests,disposed,weatherRegion,weatherMix}=controlledWeather()
  const first=maps.choose(routes[0])
  requests[0].resolve()
  await first
  maps.update(.4)
  const upgrade=maps.setQuality(true)
  assert.equal(requests[1].path,'./public/earth/'+routes[0].weather)
  assert.equal(weatherRegion.value,requests[0].map)
  assert.equal(weatherMix.value,.5)
  requests[1].resolve()
  await upgrade
  assert.equal(weatherRegion.value,requests[1].map)
  assert.equal(weatherMix.value,.5)
  assert.equal(weatherRegion.value.anisotropy,8)
  assert.deepEqual(disposed,[requests[0].map])
  const downgrade=maps.setQuality(false)
  assert.equal(requests[2].path,'./public/earth/'+routes[0].weatherSmall)
  requests[2].resolve()
  await downgrade
  assert.equal(weatherRegion.value,requests[2].map)
  assert.equal(weatherRegion.value.anisotropy,2)
  assert.deepEqual(disposed,[requests[0].map,requests[1].map])
})

test('a failed upgrade keeps 2K and a new route in high quality can fall back to 2K',async t=>{
  t.mock.method(console,'warn',()=>{})
  const paths=[]
  const maps=new WeatherMaps(true,{loadAsync:async path=>{
    paths.push(path)
    if ([routes[0],routes[1]].some(route=>path.endsWith(route.weather))) throw new Error('offline')
    return new Texture()
  }})
  await maps.choose(routes[0])
  const {weatherRegion,weatherMix}=maps.uniforms
  const original=weatherRegion.value
  maps.update(1)
  await maps.setQuality(true)
  assert.equal(weatherRegion.value,original)
  assert.equal(weatherMix.value,1)
  await maps.choose(routes[1])
  assert.equal(weatherRegion.value.anisotropy,2)
  assert.deepEqual(paths,[routes[0].weatherSmall,routes[0].weather,routes[1].weather,routes[1].weatherSmall]
    .map(file=>'./public/earth/'+file))
})

test('out-of-order resolution and route changes never resurrect stale fields',async ()=>{
  const {maps,requests,disposed,weatherRegion}=controlledWeather()
  const initial=maps.choose(routes[0])
  const upgrade=maps.setQuality(true)
  requests[1].resolve()
  await upgrade
  requests[0].resolve()
  await initial
  assert.equal(weatherRegion.value,requests[1].map)
  assert.deepEqual(disposed,[requests[0].map])
  const downgrade=maps.setQuality(false)
  const change=maps.choose(routes[2])
  const cancelled=maps.setQuality(true)
  const compact=maps.setQuality(false)
  assert.equal(requests.length,5)
  requests[3].resolve()
  requests[4].resolve()
  requests[2].resolve()
  await Promise.all([change,cancelled,compact,downgrade])
  assert.equal(weatherRegion.value,requests[3].map)
  assert.equal(disposed.length,4)
  for (const i of [0,1,2,4]) assert.ok(disposed.includes(requests[i].map))
})

test('desktop always retains the full-size field when quality changes',async ()=>{
  const {maps,requests,disposed,weatherRegion}=controlledWeather(false)
  const initial=maps.choose(routes[1])
  requests[0].resolve()
  await initial
  await maps.setQuality(true)
  await maps.setQuality(false)
  assert.equal(requests.length,1)
  assert.equal(requests[0].path,'./public/earth/'+routes[1].weather)
  assert.equal(weatherRegion.value,requests[0].map)
  assert.equal(disposed.length,0)
})
