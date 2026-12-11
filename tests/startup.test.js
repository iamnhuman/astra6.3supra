import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createContext, Script } from 'node:vm'

// Execute the exact classic scripts served by Pages, with no module loader,
// network or GPU. Stop at WebGL context creation and verify error handling.
const html = readFileSync('index.html', 'utf8')
const [guard, flight] = [...html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/g)]
  .map(([,code]) => new Script(code, {filename:'index.html'}))

function startup() {
  const events = {}
  const loading = {hidden:false, classList:{remove(){},contains(){return false}}}
  const status = {textContent:html.match(/id="status"[^>]*>([^<]+)/)[1]}
  const reload = {hidden:true}
  const progress = {style:{}}
  const contexts = []
  const space = {getContext(type){ contexts.push(type); return null }}
  const elements = {loading,status,reload,space}
  const location = new URL('https://iamnhuman.github.io/astra6.3supra/?v=test')
  location.replace = href => {location.href = href}
  const listen = (name, fn) => {events[name]=fn}
  const document = {
    getElementById:id=>elements[id],
    querySelector:selector=>selector==='.progress i' ? progress : elements[selector.slice(1)],
    addEventListener:listen, baseURI:location.href,
  }
  const context = createContext({
    document,location,URL,URLSearchParams,navigator:{},console:{error(){},warn(){}},
    setTimeout(){}, matchMedia:()=>({matches:false}),
    addEventListener:listen,removeEventListener:name=>delete events[name],
    performance, TextDecoder, TextEncoder,
  })
  context.window = context.self = context
  // window.status has its own meaning in browsers.
  context.status = ''
  guard.runInContext(context)
  return {context,events,status,reload,progress,contexts,location}
}

test('Pages reaches WebGL without external scripts and reports an unavailable GPU', () => {
  const {context,events,status,reload,progress,contexts,location} = startup()
  flight.runInContext(context)
  events.DOMContentLoaded()
  assert.deepEqual(contexts,['webgl2'])
  assert.equal(progress.style.width,'8%')
  assert.match(status.textContent,/WebGL 2/)
  assert.equal(reload.hidden,false)
  reload.onclick()
  assert.equal(location.searchParams.get('lite'),'1')
  assert.equal(location.searchParams.get('v'),'test')
})

test('An unrelated script failure cannot trigger a retry or a false connection warning', () => {
  const {events,status,reload} = startup()
  const before = status.textContent
  events.error({target:{tagName:'SCRIPT',src:'https://example.org/other.js'}})
  assert.equal(status.textContent,before)
  assert.equal(reload.hidden,true)
  events.DOMContentLoaded()
  assert.match(status.textContent,/не запустил код/)
  assert.equal(reload.hidden,false)
})

test('The first error from the page is retained when parsing finishes', () => {
  const {context,events,status,location} = startup()
  const target = new Script('window').runInContext(context)
  events.error({target,filename:location.href,message:'SyntaxError',lineno:123})
  events.DOMContentLoaded()
  assert.match(status.textContent,/SyntaxError \(123\)/)
})
