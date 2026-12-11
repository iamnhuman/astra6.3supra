import assert from 'node:assert/strict'
import { statSync } from 'node:fs'
import test from 'node:test'
import { SRGBColorSpace, Texture } from 'three'
import { RegionMaps, routes } from '../src/regions.js'

test('regional maps cover each starting position and are locally available', ()=>{
  for (const {start:[lat,lon], west, south, day, night} of routes) {
    assert.ok(lon > west && lon < west+32 && lat > south && lat < south+24)
    for (const file of [day,night].filter(Boolean)) {
      assert.ok(statSync('public/earth/'+file).size > 100000)
    }
  }
})

test('late responses cannot replace another route and unused maps are released', async ()=>{
  const pending = new Map()
  const maps = new RegionMaps(false, {
    loadAsync: path => new Promise(resolve=>pending.set(path,resolve)),
  })
  const {regionDay,regionNight,regionMix} = maps.uniforms
  const first = maps.choose(routes[0])
  const second = maps.choose(routes[2])
  const night = new Texture()
  const stale = new Texture()
  const disposed = []
  for (const tex of [stale,night]) tex.addEventListener('dispose',()=>disposed.push(tex))
  pending.get('./public/earth/usa-night.jpg')(night)
  await second
  pending.get('./public/earth/japan.jpg')(stale)
  await first
  maps.update(.25)
  assert.equal(regionDay.value,null)
  assert.equal(regionNight.value,night)
  assert.equal(night.colorSpace,SRGBColorSpace)
  assert.deepEqual(regionMix.value.toArray(),[0,.5])
  maps.update(1)
  assert.equal(regionMix.value.y,1)
  const next = maps.choose(routes[1])
  assert.deepEqual(disposed,[stale,night])
  assert.equal(regionMix.value.y,0)
  for (const file of ['italy.jpg','italy-night.jpg']) pending.get('./public/earth/'+file)(new Texture())
  await next
  maps.update(1)
  assert.deepEqual(regionMix.value.toArray(),[1,1])
})
