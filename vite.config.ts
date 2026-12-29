import { fileURLToPath, URL } from 'node:url'

import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { handle } from './api/assistant.ts'
import { defineConfig, loadEnv, type PreviewServer, type ViteDevServer } from 'vite'
import sirv from 'sirv'
import vue from '@vitejs/plugin-vue'

// Local preview only. Never include personal recordings or their paths in dist.
function localRecords(server: ViteDevServer | PreviewServer) {
  const root = fileURLToPath(new URL('../.portfolio-music/', import.meta.url))
  const manifest = join(root, 'library.json')
  if (!existsSync(manifest)) return
  const tracks = JSON.parse(readFileSync(manifest, 'utf8')) as { file: string; cover: string }[]
  const files = new Set(['library.json', ...tracks.flatMap(t => [t.file, t.cover])])
  const serve = sirv(root, { dev: true, extensions: [] })
  server.middlewares.use('/__records', (req, res) => {
    const host = req.headers.host ?? ''
    const local = ['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(req.socket.remoteAddress ?? '')
    const site = req.headers['sec-fetch-site']
    const name = req.url?.slice(1) ?? ''
    if (!local || !/^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(host)
      || (site && site !== 'same-origin' && site !== 'none')
      || !/^[a-zA-Z0-9_-]+\.[a-zA-Z0-9]+$/.test(name) || !files.has(name)) {
      res.writeHead(404).end()
      return
    }
    res.setHeader('Cross-Origin-Resource-Policy', 'same-origin')
    res.setHeader('Cache-Control', 'private, no-store')
    serve(req, res)
  })
}

function assistant(server: ViteDevServer | PreviewServer) {
  const key = loadEnv(server.config.mode, server.config.root, 'DEEPSEEK_API_KEY').DEEPSEEK_API_KEY
  server.middlewares.use('/api/assistant', (req, res) => { void handle(req, res, key) })
}

// Ship only public assets used by the island. Keep archived demos in source.
const root = fileURLToPath(new URL('./public/', import.meta.url))
const publicFiles = [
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
      this.emitFile({type:'asset',fileName:'_routes.json',source:JSON.stringify({
        version:1, include:['/api/assistant'], exclude:[]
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
  }, { name:'portfolio-assistant', configureServer:assistant, configurePreviewServer:assistant }, { name: 'local-records', configureServer: localRecords, configurePreviewServer: localRecords }],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
})