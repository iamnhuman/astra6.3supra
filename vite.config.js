import { cpSync, readFileSync, writeFileSync } from 'node:fs'
import { Script } from 'node:vm'
import { join } from 'node:path'
import { defineConfig, loadEnv } from 'vite'

const template = () => readFileSync('src/page.html', 'utf8')

// Vite dev and dist use the editable template, never the generated inline code.
function sourceEntry() {
  return {
    name: 'astra-source-entry',
    transformIndexHtml: {
      order: 'pre',
      handler(html, { filename }) {
        return filename.endsWith('/index.html') ? template() : html
      },
    },
    writeBundle({dir}) {
      cpSync('public', join(dir, 'public'), {
        recursive: true, filter: path => !path.endsWith('.DS_Store'),
      })
    },
  }
}

// Pages serves a single document. Keep fonts and the optional sound worker
// in assets/ alongside older bundles still referenced by cached HTML.
function inlinePages() {
  let page
  return {
    name: 'astra-inline-pages',
    enforce: 'post',
    generateBundle(_, bundle) {
      const js = bundle['astra.js']
      const css = bundle['astra.css'].source
      if (js.imports.length || js.dynamicImports.length || /<\/script|<!--/i.test(js.code) || /<\/style/i.test(css)) {
        this.error('The Pages entry is not safe to inline')
      }
      const script = `(function () { "use strict";\n${js.code}\n})();`
      new Script(script, { filename: 'flight-code.js' })
      page = template()
        .replace('<link rel="stylesheet" href="./src/style.css">', () => `<style>${css}</style>`)
        .replace('<script type="module" src="./src/main.js"></script>', () => `<script id="flight-code">${script}</script>`)
      if (!page.includes('<script id="flight-code">') || !page.includes('<style>')) {
        this.error('Missing entry tags in src/page.html')
      }
      delete bundle['astra.js']
      delete bundle['astra.css']
    },
    writeBundle() {
      writeFileSync('index.html', page)
    },
  }
}

function socialPreview() {
  let site
  return {
    name: 'astra-social-preview',
    configResolved(config) {
      const env = loadEnv(config.mode, config.envDir, ['VITE_SITE_URL', 'VERCEL_', 'CF_PAGES_URL', 'NETLIFY', 'URL'])
      site = env.VITE_SITE_URL || env.VERCEL_PROJECT_PRODUCTION_URL || env.VERCEL_URL ||
        env.CF_PAGES_URL || (env.NETLIFY && env.URL)
    },
    transformIndexHtml: {
      order: 'post',
      handler(html, { server }) {
        const host = site || server?.resolvedUrls?.local?.[0]
        if (!host) return html
        const url = new URL(/^https?:\/\//i.test(host) ? host : 'https://' + host)
        if (!['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)) url.protocol = 'https:'
        if (!url.pathname.endsWith('/')) url.pathname += '/'
        return html.replace(/(<meta (?:property="og:(?:url|image)"|name="twitter:image") content=")[^"]*"/g,
          (_, prefix) => prefix + new URL(prefix.includes('og:url') ? './' : 'public/astra-supra.jpg', url).href + '"')
      },
    },
  }
}

export default defineConfig(({mode}) => {
  const pages = mode === 'pages'
  return {
    base: './',
    publicDir: false,
    // The worker and font URLs in the inlined code resolve from index.html.
    ...(pages && {
      define: { 'import.meta.url': 'document.baseURI' },
      experimental: { renderBuiltUrl: file => './assets/' + file },
    }),
    plugins: pages ? [inlinePages()] : [sourceEntry(), socialPreview()],
    build: {
      target: 'es2020',
      outDir: pages ? 'assets' : 'dist',
      emptyOutDir: !pages,
      assetsDir: pages ? '' : 'assets',
      chunkSizeWarningLimit: 1000,
      rolldownOptions: {
        input: pages ? ['src/main.js', 'src/style.css'] : 'index.html',
        output: {
          ...(pages && {
            entryFileNames: 'astra.js',
            assetFileNames: file => file.names.some(name => name.endsWith('.css'))
              ? 'astra.css' : '[name]-[hash][extname]',
          }),
        },
      },
    },
  }
})
