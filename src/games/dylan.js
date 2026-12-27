import { text, light } from '../arcade/art.js'

// Dylan's cabinet. A fresh instance is created on every entry.
// draw receives a 320 × 240 canvas coordinate system, elapsed seconds,
// and frame seconds. The arcade shell owns Back, audio and fullscreen.
export function createDylan({ note }) {
  return {
    press(x, y) {
      note(330, 660, 0.15)
    },
    release() {},
    key(code, down) {},
    draw(c, time, dt) {
      light(c, 160, 105, 106, '#115bc2', 0.6)
      text(c, 'DYLAN', 160, 72, 27, '#4efbff')
      text(c, '?', 160, 122 + 3 * Math.sin(time * 3), 31, 'white')
      text(c, 'COMING SOON', 160, 166, 9, '#ffe368')
      text(c, 'CABINET RESERVED', 160, 188, 6, '#a99cef')
    },
  }
}
