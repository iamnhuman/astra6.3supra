import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { gunzipSync } from 'node:zlib'

const root = new URL('https://iamnhuman.github.io/astra6.3supra/')
const page = new URL('index.html', root)
const html = readFileSync('index.html', 'utf8')

function localFile(path, parent = page) {
  const url = new URL(path, parent)
  assert.ok(url.href.startsWith(root.href), `Resource outside the project: ${url}`)
  const file = url.pathname.slice(root.pathname.length)
  assert.ok(statSync(file).isFile(), file)
  return file
}

test('GitHub Pages can serve the root index without a dev server', () => {
  for (const name of ['astra.js', 'astra.css']) {
    const path = './assets/'+name
    const version = createHash('sha256').update(readFileSync(path)).digest('hex').slice(0,10)
    assert.ok(html.includes(`"${path}?v=${version}"`), 'Outdated version of '+name)
  }
  assert.ok(!html.includes('/src/'))
  for (const [, path] of html.matchAll(/\b(?:src|href)="([^"#]+)"/g)) localFile(path)
  assert.ok(html.includes(`property="og:url" content="${root}"`))
  const preview = new URL('public/astra-supra.jpg', root)
  localFile(preview)
  for (const tag of ['og:image', 'twitter:image']) {
    assert.ok(html.includes(`"${tag}" content="${preview}"`))
  }
})

test('Published JS and CSS resolve their dependencies under the project URL', () => {
  for (const file of readdirSync('assets').filter(name => /\.(js|css)$/.test(name))) {
    const parent = new URL('assets/' + file, root)
    const code = readFileSync(localFile(parent), 'utf8')
    const references = file.endsWith('.css')
      ? /url\(\s*["']?([^"'\s)]+)/g
      : /\bimport\s*(?:[^;'"()]*?\bfrom\s*|\(\s*)?["']([^"']+)["']/g
    for (const [, path] of code.matchAll(references)) {
      if (!path.startsWith('data:')) localFile(path, parent)
    }
  }
  const js = readFileSync('assets/astra.js', 'utf8')
  assert.ok(!/\b(?:from|import)\s*['"`]\.\//.test(js), 'Pages must boot without external JS chunks')
  for (const path of ['./public/supra.glb','./public/supra-a90.glb','./public/earth/']) assert.ok(js.includes(path), path)
  localFile('./public/supra.glb')
  localFile('./public/supra-a90.glb')
  for (const [, texture] of js.matchAll(/["']([\w-]+\.(?:jpg|webp))["']/g)) {
    localFile('./public/earth/' + texture)
  }
})

test('compressed Supra files expand to the original GLB data', ()=>{
  for (const file of ['supra.glb','supra-a90.glb']) {
    const raw = readFileSync('public/'+file)
    const packed = readFileSync('public/'+file+'.gz')
    assert.ok(packed.length < raw.length)
    assert.ok(gunzipSync(packed).equals(raw))
  }
})
