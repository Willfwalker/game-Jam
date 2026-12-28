import { readFileSync } from 'node:fs'
import { defineConfig } from 'vite'
import tailwindcss from '@tailwindcss/vite'
import { viteSingleFile } from 'vite-plugin-singlefile'

const fontLicense = readFileSync('node_modules/@fontsource/press-start-2p/LICENSE', 'utf8')
const chessLicense = readFileSync('node_modules/chess.js/LICENSE', 'utf8')

export default defineConfig({
  plugins: [
    tailwindcss(),
    viteSingleFile(),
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
