import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync, statSync } from 'node:fs'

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
  assert.ok(html.includes('src="./assets/astra.js"'))
  assert.ok(html.includes('href="./assets/astra.css"'))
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
  for (const path of ['./public/supra.glb', './public/earth/']) assert.ok(js.includes(path), path)
  localFile('./public/supra.glb')
  for (const [, texture] of js.matchAll(/["']([\w-]+\.(?:jpg|webp))["']/g)) {
    localFile('./public/earth/' + texture)
  }
})
