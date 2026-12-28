import { character, light, sprite, text } from './art.js'
import { shelves } from './goods.js'
import { outfit } from './look.js'
import { drawPet } from './pets.js'
import { drawCoin } from './tokens.js'
import { createTrails, trailColors } from './trails.js'
import { clamp } from '../physics.js'

function rect(c, x, y, w, h, color) {
  c.fillStyle = color
  c.fillRect(x, y, w, h)
}

const COLUMNS = 4
// Where everything goes, in CSS pixels. The header buttons stay clear.
export function layout(width, height) {
  const top = 84,
    gap = 8,
    button = 42
  const tall = width < height * 1.15
  const w = tall ? Math.min(width - 24, 600) : Math.min(560, width * 0.56)
  const side = tall ? w : Math.min(320, width * 0.32)
  const x = tall ? (width - w) / 2 : (width - side - w - 24) / 2 + side + 24
  const stageHeight = tall ? clamp(height * 0.24, 112, 300) : 0
  const bottom = tall ? button + gap * 2 : 12
  const tabs = tall ? 36 : 34
  const y = top + (tall ? stageHeight + gap : 0)
  const room = height - y - tabs - gap - bottom
  const card = { w: (w - gap * (COLUMNS - 1)) / COLUMNS, h: Math.min(150, (room - gap) / 2) }
  const h = tabs + gap + card.h * 2 + gap
  const start = tall ? y : Math.max(top, (height - h) / 2)
  const cards = (i) => ({
    x: x + (i % COLUMNS) * (card.w + gap),
    y: start + tabs + gap + Math.floor(i / COLUMNS) * (card.h + gap),
    ...card,
  })
  const tab = (i) => ({ x: x + (i * (w + gap)) / shelves.length, y: start, w: (w + gap) / shelves.length - gap, h: tabs })
  const left = tall ? x : x - side - 24
  const stage = tall
    ? { x, y: top, w, h: stageHeight }
    : { x: left, y: start, w: side, h: h - button - gap }
  const row = tall ? start + h + gap : start + h - button
  const done = Math.min(100, side * 0.32)
  return {
    stage,
    tab,
    card: cards,
    act: { x: left, y: row, w: side - done - gap, h: button },
    done: { x: left + side - done, y: row, w: done, h: button },
  }
}
const inside = (b, x, y) => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h

// Choosing only tries something on. Coins are spent by the button alone.
export function createShop(canvas, note, { wallet, get, set, done }) {
  const c = canvas.getContext('2d')
  const trails = createTrails(),
    model = {}
  let view,
    shelf = 0,
    index = 0,
    onTabs = false,
    keyboard = false,
    time = 0,
    bought = 0,
    refused = 0,
    looks = new Map(),
    looksFor

  const worn = () => get()[shelves[shelf].key]
  const chosen = () => shelves[shelf].items[index]
  // The same look object each time, so its sprites are only built once.
  function wearing(key, id) {
    const look = get()
    if (looksFor !== look) {
      looksFor = look
      looks = new Map()
    }
    if (!looks.has(key + id)) looks.set(key + id, { ...look, [key]: id })
    return looks.get(key + id)
  }
  function open(next) {
    shelf = (next + shelves.length) % shelves.length
    bought = 0
    index = Math.max(0, shelves[shelf].items.findIndex((item) => item.id === worn()))
    note(440, 560, 0.08, 0.025)
  }
  function choose(next) {
    index = next
    bought = 0
    note(520, 620, 0.07, 0.025)
  }
  function state() {
    const { key } = shelves[shelf],
      { id, price } = chosen()
    if (worn() === id) return { label: key === 'pet' ? 'WITH YOU' : 'IN USE' }
    if (wallet.owns(key, id)) return { label: 'USE', ready: true }
    const missing = price - wallet.coins
    return missing > 0 ? { label: 'NEED ' + missing + ' MORE' } : { label: 'BUY ' + price, ready: true, price }
  }
  function act() {
    const { ready, price } = state()
    const { key } = shelves[shelf],
      { id } = chosen()
    if (!ready || (price && !wallet.buy(key, id))) {
      refused = 0.3
      return note(170, 130, 0.14, 0.04, 0, 'triangle')
    }
    set(wearing(key, id))
    if (!price) return note(523, 784, 0.12, 0.03)
    bought = 1.6
    ;[523, 659, 784, 1047, 1319].forEach((hz, i) => note(hz, hz, 0.22, 0.04, i * 0.08, 'triangle'))
  }
  shelf = 0
  index = Math.max(0, shelves[0].items.findIndex((item) => item.id === worn()))

  function goods(key, item, box) {
    const x = box.x + box.w / 2,
      room = box.h - 40,
      y = box.y + 8 + room / 2
    const s = Math.min(room, box.w - 16)
    if (key === 'pet') return drawPet(c, item.id, x, y + s * 0.46, s / 16, { time, hover: 1 })
    if (key === 'suit') {
      const { head, colors } = outfit(wearing('suit', item.id))
      return sprite(c, head, colors, x - (s / 18) * 9, y - (s / 18) * 6, s / 18)
    }
    const colors = trailColors[item.id]
    if (!colors) return text(c, '-', x, y, s * 0.3, '#8c74d9')
    if (item.id === 'rainbow')
      return colors.forEach((color, i) => rect(c, x - s * 0.42, y + (i - 3) * s * 0.12, s * 0.84, s * 0.12, color))
    for (let i = 0; i < 7; i++) {
      const a = i * 2.4 + time * 0.6,
        r = s * (0.12 + i * 0.045),
        d = s * (0.17 - i * 0.012)
      const px = x + Math.cos(a) * r - d / 2,
        py = y + Math.sin(a) * r - d / 2
      const color = colors[i % colors.length]
      if (item.id === 'hearts') heartAt(px, py, d, color)
      else if (item.id === 'bubbles') {
        c.strokeStyle = color
        c.lineWidth = Math.max(1.5, d * 0.16)
        c.strokeRect(px, py, d, d)
      } else rect(c, px, py, d, d, color)
    }
  }
  function heartAt(x, y, size, color) {
    const s = size / 5
    for (const [i, line] of ['x.x', 'xxx', '.x.'].entries())
      sprite(c, [line], { x: color }, x, y + i * s * 1.7, s * 1.7)
  }
  function price(item, key, x, y, size) {
    if (worn() === item.id) return text(c, 'ON', x, y, size, '#ffe864')
    if (wallet.owns(key, item.id)) return text(c, 'OWNED', x, y, size, '#94ffe9')
    const label = String(item.price),
      wide = label.length * size
    drawCoin(c, x - wide / 2 - size * 0.25, y, size / 9)
    text(c, label, x + size * 0.65, y, size, wallet.coins >= item.price ? '#ffec9b' : '#9d8cc9')
  }
  function button(b, label, main, dim) {
    const shake = main && refused > 0 ? Math.sin(refused * 60) * 3 : 0
    const x = b.x + shake
    rect(c, x, b.y + 3, b.w, b.h, '#0c072b')
    rect(c, x, b.y, b.w, b.h, dim ? '#5b4a94' : main ? '#ffe864' : '#b9a1ff')
    rect(c, x + 2, b.y + 2, b.w - 4, b.h - 4, main && !dim ? '#6b2a7a' : '#241653')
    const size = Math.min(12, (b.w - 14) / label.length)
    text(c, label, x + b.w / 2, b.y + b.h / 2, size, dim ? '#b9a9e6' : 'white')
  }

  return {
    press(e) {
      if (!view) return
      const box = canvas.getBoundingClientRect(),
        x = e.clientX - box.left,
        y = e.clientY - box.top
      keyboard = onTabs = false
      if (inside(view.done, x, y)) return done()
      if (inside(view.act, x, y)) return act()
      const tab = shelves.findIndex((_, i) => inside(view.tab(i), x, y))
      if (tab >= 0) return open(tab)
      const card = shelves[shelf].items.findIndex((_, i) => inside(view.card(i), x, y))
      if (card >= 0) choose(card)
    },
    release() {},
    key(code, down) {
      if (!down) return
      keyboard = true
      if (code === 'Enter' || code === 'Space') {
        if (!onTabs) return act()
        onTabs = false
        return choose(index)
      }
      const dy = { ArrowUp: -1, KeyW: -1, ArrowDown: 1, KeyS: 1 }[code] ?? 0
      const dx = { ArrowLeft: -1, KeyA: -1, ArrowRight: 1, KeyD: 1 }[code] ?? 0
      if (!dx && !dy) return
      const count = shelves[shelf].items.length
      if (onTabs) {
        if (dx) open(shelf + dx)
        else if (dy > 0) {
          onTabs = false
          choose(index)
        }
      } else if (dy < 0 && index < COLUMNS) {
        onTabs = true
        note(440, 560, 0.08, 0.025)
      } else {
        const next = index + dx + dy * COLUMNS
        if (next >= 0 && next < count) choose(next)
      }
    },
    draw(dt) {
      time += dt
      bought = Math.max(0, bought - dt)
      refused = Math.max(0, refused - dt)
      const width = canvas.clientWidth,
        height = canvas.clientHeight,
        ratio = canvas.width / width
      const { key, items } = shelves[shelf]
      const item = chosen()
      const look = wearing(key, item.id)
      view = layout(width, height)
      c.setTransform(ratio, 0, 0, ratio, 0, 0)
      c.imageSmoothingEnabled = false
      rect(c, 0, 0, width, height, '#0d0629')

      const { stage } = view,
        mid = stage.x + stage.w / 2
      light(c, mid, stage.y + stage.h / 2, Math.max(stage.w, stage.h) * 0.8, '#ffb52e', 0.32)
      const scale = Math.min((stage.h - 44) / 52, (stage.w - 20) / 92)
      const floor = stage.y + 30 + (stage.h - 44 - scale * 52) / 2 + scale * 45
      c.save()
      c.translate(mid, floor)
      c.scale(scale, scale)
      c.fillStyle = '#7a3df0'
      c.beginPath()
      c.ellipse(0, 2, 44, 8, 0, 0, Math.PI * 2)
      c.fill()
      c.fillStyle = '#b48cff'
      c.beginPath()
      c.ellipse(0, 1, 42, 7, 0, 0, Math.PI * 2)
      c.fill()
      // Trails only show on the move, so walk the whole time when choosing one.
      const walking = key === 'trail' || time % 6 > 3
      if (walking) trails.leave(model, 6, 0, look.trail, dt, -58)
      trails.update(dt)
      trails.draw(c)
      drawPet(c, look.pet, -25, 1, 1.65, { time, walking, love: bought && key === 'pet' ? 1 : 0 })
      character(c, { x: 10, y: 1, facing: 1, walking }, time * 0.6, true, outfit(look))
      c.restore()

      const purse = String(wallet.coins),
        big = 14
      const start = mid - (purse.length * big) / 2
      drawCoin(c, start - 5, stage.y + 14, 1.7)
      text(c, purse, mid + 9, stage.y + 14, big, '#ffec9b')
      if (bought) text(c, 'YOURS!', mid, floor - scale * 50 + 4, Math.min(14, scale * 5), '#fff6b8')

      shelves.forEach(({ name }, i) => {
        const b = view.tab(i),
          active = i === shelf
        rect(c, b.x, b.y, b.w, b.h, active ? '#ffe864' : '#4a3a8c')
        rect(c, b.x + 2, b.y + 2, b.w - 4, b.h - 4, active ? (keyboard && onTabs ? '#9a3aa8' : '#6b2a7a') : '#1b1145')
        text(c, name, b.x + b.w / 2, b.y + b.h / 2, Math.min(11, (b.w - 12) / name.length), active ? '#ffe864' : '#cbbcf0')
      })
      items.forEach((item, i) => {
        const b = view.card(i)
        const active = i === index
        rect(c, b.x, b.y, b.w, b.h, active ? '#ffe864' : '#4a3a8c')
        rect(c, b.x + 2, b.y + 2, b.w - 4, b.h - 4, active ? '#43267f' : '#1f144c')
        goods(key, item, b)
        const size = Math.min(9, (b.w - 8) / 7.2)
        text(c, item.name, b.x + b.w / 2, b.y + b.h - 26, size, '#eee7ff')
        price(item, key, b.x + b.w / 2, b.y + b.h - 12, size)
      })
      const { label, ready } = state()
      button(view.act, label, true, !ready)
      button(view.done, 'DONE')
    },
  }
}
