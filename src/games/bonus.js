import { light, text } from '../arcade/art.js'
import { clamp } from '../physics.js'

// Nine bonus cabinets share five one-button rulesets. The second cabinet
// in a pair changes the target, timing, or movement pattern.
function stack({ variant, accent, hit, lose }) {
  let width = 100,
    x = 5,
    dir = 1,
    last = 110,
    speed = 110
  const rows = [{ x: last, width }]
  return {
    tip: variant ? 'DROP ON THE MOVING STACK' : 'TAP TO STACK THE BLOCKS',
    tap() {
      const left = Math.max(x, last),
        right = Math.min(x + width, last + width)
      if (right <= left) return lose()
      width = right - left
      last = left
      rows.push({ x: left, width })
      if (rows.length > 8) rows.shift()
      hit()
      speed += 12
      dir *= -1
      x = dir > 0 ? 5 : 315 - width
    },
    draw(c, t, dt) {
      if (variant) last = rows.at(-1).x + Math.sin(t * 3) * 14
      x += dir * speed * dt
      if (x + width > 315 || x < 5) {
        x = clamp(x, 5, 315 - width)
        dir *= -1
      }
      rows.forEach((row, i) => {
        c.fillStyle = [accent, '#4befff', '#ff6592', '#8961ee'][i % 4]
        c.fillRect(i === rows.length - 1 ? last : row.x, 192 - i * 14, row.width, 13)
      })
      c.fillStyle = '#fcf9b1'
      c.fillRect(x, 192 - rows.length * 14, width, 13)
    },
  }
}

function orbit({ variant, accent, hit, lose }) {
  let angle = 0,
    dir = 1,
    speed = 2.25,
    target = Math.PI,
    clock = 0
  return {
    tip: variant ? 'TAP INSIDE THE MOVING ARC' : 'TAP INSIDE THE GOLD ARC',
    tap() {
      if (Math.cos(angle - target) < Math.cos(0.39)) return lose()
      hit()
      clock = 0
      dir *= -1
      speed += 0.1
      target = angle + dir * (1.6 + Math.random() * 2.6)
    },
    draw(c, t, dt) {
      angle += dt * speed * dir
      if (variant) target -= dt * dir * 0.86
      if (Math.cos(angle - target) > 0.9) clock = 0.3
      else if (clock > 0 && (clock -= dt) <= 0) lose()
      c.lineWidth = 3
      c.strokeStyle = '#52429c'
      c.beginPath()
      c.arc(160, 124, 63, 0, 7)
      c.stroke()
      c.lineWidth = 10
      c.strokeStyle = '#ffe74a'
      c.beginPath()
      c.arc(160, 124, 63, target - 0.39, target + 0.39)
      c.stroke()
      const x = 160 + 63 * Math.cos(angle),
        y = 124 + 63 * Math.sin(angle)
      light(c, x, y, 18, accent)
      c.fillStyle = '#fff'
      c.fillRect(x - 4, y - 4, 8, 8)
      c.fillStyle = accent
      c.fillRect(151, 115, 18, 18)
    },
  }
}

function pulse({ variant, hit, lose, accent }) {
  let pos = 0,
    start = 0.43,
    speed = 0.56,
    dir = 1,
    span = 0.2
  return {
    tip: variant ? 'HIT THE MOVING ZONE' : 'TAP IN THE GOLD ZONE',
    tap() {
      if (pos < start || pos > start + span) return lose()
      hit()
      span = Math.max(0.08, span * 0.96)
      speed += 0.065
      start = dir > 0 ? 0.12 + Math.random() * 0.19 : 0.61 + Math.random() * 0.06
      dir *= -1
    },
    draw(c, t, dt) {
      if (variant) start += Math.cos(t * 4) * 0.34 * dt
      pos += speed * dir * dt
      if (pos < 0 || pos > 1) lose()
      for (let i = 0; i < 54; i++) {
        const h = 6 + Math.abs(Math.sin(t * 3 + i * 0.5)) * 15
        c.fillStyle = i / 54 >= start && i / 54 <= start + span ? '#ffe339' : accent
        c.fillRect(25 + i * 5, 126 - h, 4, h * 2)
      }
      c.fillStyle = 'white'
      c.fillRect(22 + pos * 270, 93, 5, 66)
    },
  }
}

function lanes({ variant, accent, hit, lose, type }) {
  const racing = type === 'race'
  let lane = 1,
    y = 46,
    object = 0,
    speed = racing ? 112 : 84
  const at = (i) => 110 + i * 50
  return {
    tip: racing
      ? 'LEFT / RIGHT   DODGE CARS'
      : 'CATCH THE ICE CRYSTALS',
    tap(x) {
      lane = clamp(lane + (x < 160 ? -1 : 1), 0, 2)
    },
    draw(c, t, dt) {
      c.fillStyle = '#201745'
      c.fillRect(85, 45, 150, 162)
      for (let i = 0; i < 4; i++) {
        c.fillStyle = i === 0 || i === 3 ? accent : '#5e5c9c'
        for (let n = 0; n < 10; n++) c.fillRect(84 + i * 50, 45 + ((n * 16 + t * 80) % 155), 2, 8)
      }
      y += dt * speed
      if (y >= 184) {
        const safe = (object === lane) === !racing
        if (!safe) return lose()
        hit()
        speed += variant ? 14 : 8
        y = 48
        object = Math.floor(Math.random() * 3)
      }
      const px = at(lane),
        ox = at(object)
      if (racing) {
        const car = (x, y, color) => {
          c.fillStyle = '#080621'
          c.fillRect(x - 12, y - 8, 24, 19)
          c.fillStyle = color
          c.fillRect(x - 9, y - 12, 18, 25)
          c.fillStyle = '#312061'
          c.fillRect(x - 7, y - 6, 14, 6)
          c.fillStyle = 'white'
          c.fillRect(x - 8, y - 11, 4, 2)
          c.fillRect(x + 4, y - 11, 4, 2)
        }
        car(px, 186, accent)
        car(ox, y, variant ? '#ff4d71' : '#ffcc36')
      } else {
        c.fillStyle = '#fff'
        c.fillRect(px - 16, 184, 32, 7)
        light(c, ox, y, 23, accent)
        text(c, '+', ox, y, 18, accent)
      }
      text(c, '<', 58, 130, 15, accent)
      text(c, '>', 262, 130, 15, accent)
    },
  }
}

export function createBonus(m, note, { read, store } = { read() {}, store() {} }) {
  let mode,
    game,
    score,
    elapsed,
    best = Number(read('best.' + m.id)) || 0
  function reset() {
    mode = 'ready'
    score = elapsed = 0
    const factory = { stack, orbit, beat: pulse, catch: lanes, race: lanes }[m.type]
    game = factory({
      ...m,
      hit() {
        score++
        if (score > best) {
          best = score
          store('best.' + m.id, best)
        }
        note(440, 880, 0.2)
      },
      lose() {
        if (mode !== 'play') return
        mode = 'over'
        note(240, 65, 0.35)
      },
    })
  }
  reset()
  function press(x) {
    if (mode === 'over') reset()
    if (mode === 'ready') {
      mode = 'play'
      return
    }
    game.tap(x)
  }
  return {
    press,
    release() {},
    key(code, down) {
      if (!down) return
      if (['Space', 'Enter', 'ArrowLeft', 'ArrowRight', 'KeyA', 'KeyD'].includes(code))
        press(code === 'KeyA' || code === 'ArrowLeft' ? 0 : 320)
    },
    draw(c, time, dt) {
      const playing = mode === 'play'
      text(c, m.name, 160, 19, 15, m.accent)
      text(c, 'SCORE ' + score + '    BEST ' + best, 160, 36, 6, '#ffeb93')
      if (playing) elapsed += dt
      game.draw(c, elapsed, playing ? dt : 0)
      if (mode !== 'play') {
        c.fillStyle = '#110832d9'
        c.fillRect(0, 85, 320, 70)
        text(c, mode === 'over' ? 'GAME OVER' : 'READY', 160, 109, 14)
        text(c, mode === 'over' ? 'TAP TO RETRY' : 'TAP TO START', 160, 134, 8, '#ffda44')
      }
      text(c, game.tip, 160, 225, 7, '#c9c0ff')
    },
  }
}
