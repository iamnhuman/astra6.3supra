import { cpSync } from 'node:fs'
import { join } from 'node:path'
import { defineConfig, loadEnv } from 'vite'

// GitHub Pages serves the root HTML directly. Local Vite runs the same HTML
// against the source modules so edits still work without regenerating assets.
function sourceEntry() {
  return {
    name: 'astra-source-entry',
    transformIndexHtml: {
      order: 'pre',
      handler(html) {
        return html.replace('./assets/astra.js', './src/main.js')
          .replace('./assets/astra.css', './src/style.css')
      },
    },
    writeBundle({dir}) {
      cpSync('public', join(dir, 'public'), {
        recursive: true, filter: path => !path.endsWith('.DS_Store'),
      })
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
    plugins: pages ? [] : [sourceEntry(), socialPreview()],
    build: {
      outDir: pages ? 'assets' : 'dist',
      assetsDir: pages ? '' : 'assets',
      rolldownOptions: {
        input: pages ? ['src/main.js', 'src/style.css'] : 'index.html',
        output: {
          ...(pages && {
            entryFileNames: 'astra.js',
            assetFileNames: file => file.names.some(name => name.endsWith('.css'))
              ? 'astra.css' : '[name]-[hash][extname]',
          }),
          codeSplitting: {
            groups: [
              { name:'three-core', test:/three\/build\/three\.core\.js/, priority:2 },
              { name:'three-renderer', test:/three\/build\/three\.module\.js/, priority:1 },
              { name:'gltf', test:/three\/examples\/jsm\/loaders/ },
            ],
          },
        },
      },
    },
  }
})
