import { createBonus } from '../games/bonus.js'
import { createDylan } from '../games/dylan.js'
import { light } from './art.js'

export function createMachine(m, canvas, note, scores) {
  const c = canvas.getContext('2d')
  const game = m.id === 'dylan' ? createDylan({ note }) : createBonus(m, note, scores)
  let time = 0
  function geometry() {
    const scale = Math.min(canvas.width / 330, canvas.height / 310)
    return {
      scale,
      x: (canvas.width - scale * 320) / 2,
      y: (canvas.height - scale * 235) / 2 + scale * 18,
    }
  }
  return {
    press(e) {
      const { scale, x, y } = geometry(),
        rect = canvas.getBoundingClientRect()
      game.press(
        (((e.clientX - rect.left) * canvas.width) / rect.width - x) / scale,
        (((e.clientY - rect.top) * canvas.height) / rect.height - y) / scale,
      )
    },
    release: game.release,
    key: game.key,
    draw(dt) {
      const { x, y, scale } = geometry()
      time += dt
      c.resetTransform()
      c.fillStyle = '#0d0629'
      c.fillRect(0, 0, canvas.width, canvas.height)
      c.save()
      c.translate(x, y)
      c.scale(scale, scale)
      light(c, 160, 115, 270, m.accent, 0.45)
      c.fillStyle = '#100831'
      c.fillRect(0, 0, 320, 240)
      c.strokeStyle = m.accent
      c.lineWidth = 1.5
      c.strokeRect(-2, -2, 324, 244)
      c.beginPath()
      c.rect(0, 0, 320, 240)
      c.clip()
      game.draw(c, time, dt)
      c.restore()
    },
  }
}
