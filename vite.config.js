import { defineConfig, loadEnv } from 'vite'

// Link unfurlers read the initial HTML before the simulation starts.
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
        return html.replace(/(<meta (?:property="og:(?:url|image)"|name="twitter:image") content=")(\/[^"]*)"/g,
          (_, prefix, path) => prefix + url.origin + path + '"')
      },
    },
  }
}

export default defineConfig({
  plugins: [socialPreview()],
  build: {
    rolldownOptions: {
      output: {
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
})
