import { fileURLToPath, URL } from 'node:url'

import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { handle } from './api/assistant.ts'
import { defineConfig, loadEnv, type PreviewServer, type ViteDevServer } from 'vite'
import vue from '@vitejs/plugin-vue'
import { albums, audioPath, sleevePath } from './src/data/after-class.ts'

function assistant(server: ViteDevServer | PreviewServer) {
  const key = loadEnv(server.config.mode, server.config.root, 'DEEPSEEK_API_KEY').DEEPSEEK_API_KEY
  server.middlewares.use('/api/assistant', (req, res) => { void handle(req, res, key) })
}

// Ship only public assets used by the island. Keep archived demos in source.
const root = fileURLToPath(new URL('./public/', import.meta.url))
const publicFiles = [
  ...albums.flatMap(({id}) => [audioPath(id), sleevePath(id)]),
  'favicon.svg', 'ink-tide/type/OFL.txt', 'images/photo/portrait-cutout.webp', 'images/onephoto/product-roi.jpg',
  'ink-tide/01-lake.webp', 'ink-tide/02-boat.webp', 'ink-tide/03-below.webp',
  ...['fonts', 'ink-tide/type'].flatMap(dir => readdirSync(join(root,dir))
    .filter(name => name.endsWith('.woff2')).map(name => dir+'/'+name)),
  ...readdirSync(join(root,'images/products')).filter(name => name.endsWith('.png') && !/^fraud-(form|input|result|evidence)\.png$/.test(name))
    .map(name => 'images/products/'+name),
]
export default defineConfig({
  build: { copyPublicDir:false },
  plugins: [vue(), {
    name:'island-assets', apply:'build',
    generateBundle(){
      // Both Pages projects build main. Only the former site's entry point redirects.
      const pagesURL = process.env.CF_PAGES_URL
      if (pagesURL && /(^|\.)self-profile-ddh\.pages\.dev$/.test(new URL(pagesURL).hostname)) {
        this.emitFile({type:'asset', fileName:'_redirects', source:'/ https://jason-self-profile.pages.dev/ 302\n'})
      }
      this.emitFile({type:'asset',fileName:'_routes.json',source:JSON.stringify({
        version:1, include:['/api/assistant','/audio/music/playback/*'], exclude:[]
      })})
      if (process.env.ISLAND_FILE_LIST === '1') {
        for (const id of this.getModuleIds()) {
          const file = id.split('?')[0]?.replaceAll('\\','/')
          if (file?.includes('/src/') && !file.includes('/node_modules/')) console.log('SHIP',file)
        }
        for (const file of publicFiles) console.log('SHIP','public/'+file)
      }
      for(const fileName of publicFiles) {
        this.emitFile({type:'asset',fileName,source:readFileSync(join(root,fileName))})
      }
    },
  }, { name:'portfolio-assistant', configureServer:assistant, configurePreviewServer:assistant }],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
})
