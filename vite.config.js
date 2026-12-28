import { readFileSync } from 'node:fs'
import { defineConfig } from 'vite'
import tailwindcss from '@tailwindcss/vite'
import { viteSingleFile } from 'vite-plugin-singlefile'

import { GET as search } from './api/search.js'

const fontLicense = readFileSync('node_modules/@fontsource/press-start-2p/LICENSE', 'utf8')
const chessLicense = readFileSync('node_modules/chess.js/LICENSE', 'utf8')

export default defineConfig({
  plugins: [
    tailwindcss(),
    viteSingleFile(),
    {
      // Vercel runs the files in api/. This does the same during development.
      name: 'api',
      configureServer(server) {
        server.middlewares.use('/api/search', async (req, res) => {
          const response = await search({ url: req.originalUrl })
          res.statusCode = response.status
          res.setHeader('content-type', 'application/json')
          res.end(await response.text())
        })
      },
    },
    {
      name: 'include-font-license',
      transformIndexHtml(html) {
        return html.replace(
          '</body>',
          '<script type="text/plain" id="font-license">' +
            fontLicense +
            '</script><script type="text/plain" id="chess-license">' +
            chessLicense +
            '</script></body>',
        )
      },
    },
  ],
})
