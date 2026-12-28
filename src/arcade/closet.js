import { character, ink, light, sprite, text } from './art.js'
import { choices, dress, original, outfit, randomLook, wearsHat } from './look.js'
import { clamp } from '../physics.js'

function rect(c, x, y, w, h, color) {
  c.fillStyle = color
  c.fillRect(x, y, w, h)
}

const shirt = ['.xx..xx.', 'xxxxxxxx', 'xxxxxxxx', '.xxxxxx.', '.xxxxxx.', '.xxxxxx.', '.oooooo.']
// A lit mirror beside a rail of clothes. The mirror shows the player's own look.
export function closet(c, o, t, selected, look) {
  c.save()
  c.translate(o.x, o.y)
  rect(c, -40, -3, 80, 7, '#0d052988')
  light(c, -16, -34, 50, o.accent, selected ? 0.42 : 0.2)
  rect(c, -38, -4, 44, 6, ink)
  rect(c, -36, -3, 40, 3, '#8a3c78')
  rect(c, -36, -66, 40, 63, ink)
  rect(c, -35, -65, 38, 61, selected ? '#fffbd9' : '#e0559f')
  rect(c, -31, -61, 30, 53, ink)
  rect(c, -30, -60, 28, 51, '#3b3f8f')
  c.save()
  c.beginPath()
  c.rect(-30, -60, 28, 51)
  c.clip()
  rect(c, -30, -19, 28, 10, '#2a2560')
  c.fillStyle = '#7f9be044'
  for (let i = 0; i < 6; i++) c.fillRect(-14 + i * 2, -60 + i * 8, 5, 8)
  c.translate(-16, -13)
  c.scale(0.8, 0.8)
  character(c, { x: 0, y: 0, facing: -1 }, t, true, outfit(look))
  c.restore()
  for (let i = 0; i < 5; i++)
    for (const x of [-34, 0]) {
      const on = (Math.floor(t * 2) + i) % 5
      rect(c, x, -60 + i * 12, 2, 3, on ? '#fff3b0' : '#ffb347')
    }
  rect(c, 9, -48, 2, 48, ink)
  rect(c, 37, -48, 2, 48, ink)
  rect(c, 7, -50, 34, 4, ink)
  rect(c, 8, -49, 32, 2, '#cbbcf0')
  rect(c, 7, -2, 6, 3, '#8d6bd0')
  rect(c, 35, -2, 6, 3, '#8d6bd0')
  for (const [i, [x, o]] of [
    ['#2fa4ff', '#1a53b3'],
    ['#ffd23b', '#b9791b'],
    ['#35d07f', '#14796a'],
  ].entries()) {
    const y = -45 + (i % 2)
    rect(c, 12 + i * 8, y - 1, 9, 25, ink)
    sprite(c, shirt, { x, o }, 12.5 + i * 8, y, 1)
    rect(c, 13 + i * 8, y + 6, 7, 17, x)
    rect(c, 18 + i * 8, y + 6, 2, 17, o)
  }
  rect(c, 14, -5, 9, 5, ink)
  rect(c, 15, -4, 7, 3, '#ff497c')
  rect(c, 25, -5, 9, 5, ink)
  rect(c, 26, -4, 7, 3, '#58ffed')
  c.restore()
}

// Where everything goes, in CSS pixels. The header buttons stay clear.
export function layout(width, height) {
  const top = 84,
    count = choices.length
  if (width < height * 1.15) {
    const w = Math.min(width - 24, 560),
      x = (width - w) / 2
    const stage = clamp(height * 0.2, 104, 260)
    const row = Math.min(50, (height - top - stage - 68) / count)
    const y = top + stage
    return { x, y, w, row, stage: { x, y: top, w, h: stage }, buttons: y + row * count + 10 }
  }
  const side = Math.min(320, width * 0.32),
    w = Math.min(540, width * 0.56)
  const left = (width - side - w - 24) / 2
  const row = Math.min(52, (height - top - 12) / count)
  const y = Math.max(top, (height - row * count) / 2)
  const h = row * count
  return {
    x: left + side + 24,
    y,
    w,
    row,
    stage: { x: left, y, w: side, h: h - 52 },
    buttons: y + h - 42,
  }
}

const labelWidth = (view) => Math.min(96, view.w * 0.24)
export function chipAt(view, x, y) {
  const row = Math.floor((y - view.y) / view.row)
  if (!choices[row] || x > view.x + view.w) return null
  const cell = (view.w - labelWidth(view)) / 8
  const index = Math.floor((x - view.x - labelWidth(view)) / cell)
  return index >= 0 && choices[row].options[index] ? { row, index } : null
}

// Changes apply and save straight away, so there is nothing to confirm.
export function createCloset(canvas, note, { get, set, done }) {
  const c = canvas.getContext('2d')
  let view,
    row = 0,
    keyboard = false,
    turn = 0,
    time = 0
  const buttons = [
    { label: 'RANDOM', run: () => change(randomLook()) },
    { label: 'RESET', run: () => change(original) },
    { label: 'DONE', run: done, main: true },
  ]
  function change(look) {
    set(dress(get(), look))
    turn = 0
    note(520, 780, 0.1, 0.03)
  }
  const choose = (row, index) =>
    change({ ...get(), [choices[row].key]: choices[row].options[index].id })

  function chip(choice, item, x, y, size, look) {
    if (item.swatch) {
      rect(c, x, y, size, size, item.swatch)
      rect(c, x, y, size, Math.max(2, size * 0.14), '#ffffff40')
      return
    }
    // Styles and faces are shown on the player's own head.
    const { head, colors } = outfit(previews(choice.key, item.id, look))
    rect(c, x, y, size, size, '#4a3a8c')
    const s = size / 19
    sprite(c, head, colors, x + s * 0.5, y + (size - 12 * s) / 2, s)
  }
  let cache = new Map(),
    cachedFor
  function previews(key, id, look) {
    if (cachedFor !== look) {
      cachedFor = look
      cache = new Map()
    }
    if (!cache.has(key + id)) cache.set(key + id, { ...look, suit: 'none', [key]: id })
    return cache.get(key + id)
  }

  return {
    press(e) {
      if (!view) return
      const box = canvas.getBoundingClientRect(),
        x = e.clientX - box.left,
        y = e.clientY - box.top
      keyboard = false
      const button = buttons.find((b) => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h)
      if (button) return button.run()
      const hit = chipAt(view, x, y)
      if (!hit) return
      row = hit.row
      choose(hit.row, hit.index)
    },
    release() {},
    key(code, down) {
      if (!down) return
      if (code === 'Enter' || code === 'Space') return done()
      if (code === 'KeyR') return change(randomLook())
      const move = { ArrowUp: -1, KeyW: -1, ArrowDown: 1, KeyS: 1 }[code]
      const step = { ArrowLeft: -1, KeyA: -1, ArrowRight: 1, KeyD: 1 }[code]
      if (!move && !step) return
      keyboard = true
      if (move) {
        row = (row + move + choices.length) % choices.length
        return note(440, 440, 0.05, 0.02)
      }
      const { key, options } = choices[row]
      const index = options.findIndex((o) => o.id === get()[key])
      choose(row, (index + step + options.length) % options.length)
    },
    draw(dt) {
      time += dt
      turn += dt
      const width = canvas.clientWidth,
        height = canvas.clientHeight,
        ratio = canvas.width / width
      const look = get()
      view = layout(width, height)
      c.setTransform(ratio, 0, 0, ratio, 0, 0)
      c.imageSmoothingEnabled = false
      rect(c, 0, 0, width, height, '#0d0629')

      const { stage } = view,
        mid = stage.x + stage.w / 2
      light(c, mid, stage.y + stage.h / 2, Math.max(stage.w, stage.h) * 0.8, '#ff5fae', 0.4)
      const scale = Math.min((stage.h - 28) / 50, (stage.w - 20) / 42)
      const floor = stage.y + (stage.h - 20 - scale * 50) / 2 + scale * 43
      c.save()
      c.translate(mid, floor)
      c.scale(scale, scale)
      c.fillStyle = '#7a3df0'
      c.beginPath()
      c.ellipse(0, 1, 27, 7, 0, 0, Math.PI * 2)
      c.fill()
      c.fillStyle = '#b48cff'
      c.beginPath()
      c.ellipse(0, 0, 25, 6, 0, 0, Math.PI * 2)
      c.fill()
      // Stand, then walk towards the player and away again, to show every side.
      const phase = turn % 6
      const p = { x: 0, y: 0, facing: 1, walking: phase > 3, back: phase > 4.5 }
      character(c, p, time * 0.6, true, outfit(look))
      c.restore()
      const suited = look.suit !== 'none'
      text(c, suited ? 'PICKING CLOTHES TAKES OFF YOUR SKIN' : 'SAVED IN THIS BROWSER', mid, floor + scale * 7 + 10, 7, '#b9a1ff', stage.w)

      const label = labelWidth(view),
        cell = (view.w - label) / 8
      const size = Math.floor(Math.min(cell, view.row) - 7)
      choices.forEach((choice, i) => {
        const y = view.y + view.row * (i + 0.5)
        const active = keyboard && i === row
        c.globalAlpha = choice.key === 'hat' && !suited && !wearsHat(look) ? 0.3 : 1
        if (active) rect(c, view.x - 6, y - view.row / 2 + 1, view.w + 12, view.row - 2, '#3a2478')
        const font = Math.min(10, label / 6.6)
        text(c, choice.key.toUpperCase(), view.x + label * 0.46, y, font, active ? '#ffe864' : '#eee7ff')
        choice.options.forEach((item, j) => {
          const x = Math.round(view.x + label + cell * (j + 0.5) - size / 2),
            top = Math.round(y - size / 2)
          if (!suited && look[choice.key] === item.id) {
            rect(c, x - 3, top - 3, size + 6, size + 6, '#ffe864')
            rect(c, x - 1, top - 1, size + 2, size + 2, ink)
          }
          chip(choice, item, x, top, size, look)
        })
        c.globalAlpha = 1
      })

      const wide = stage.x === view.x ? view.w : stage.w,
        gap = 8
      buttons.forEach((b, i) => {
        b.w = (wide - gap * (buttons.length - 1)) / buttons.length
        b.h = 40
        b.x = stage.x + i * (b.w + gap)
        b.y = view.buttons
        rect(c, b.x, b.y + 3, b.w, b.h, '#0c072b')
        rect(c, b.x, b.y, b.w, b.h, b.main ? '#ffe864' : '#b9a1ff')
        rect(c, b.x + 2, b.y + 2, b.w - 4, b.h - 4, b.main ? '#6b2a7a' : '#241653')
        text(c, b.label, b.x + b.w / 2, b.y + b.h / 2, Math.min(11, (b.w - 14) / b.label.length))
      })
    },
  }
}
