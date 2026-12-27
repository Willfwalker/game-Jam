import { gradient, randomStream } from '../sky.js'
import { ink, light, sign, sprite, star } from './art.js'
import { machines } from './cabinets.js'

function rect(c, x, y, w, h, color) {
  c.fillStyle = color
  c.fillRect(x, y, w, h)
}

function skyline(c, { w, floor }, random) {
  const scale = 1
  const top = floor - 13
  const sunX = Math.round(w / 2 - 136)
  const sunY = Math.floor(top * 0.47)
  rect(
    c,
    0,
    0,
    w,
    floor,
    gradient(c, 0, top, [
      [0, '#0a0833'],
      [0.16, '#2c1a72'],
      [0.38, '#8c36a7'],
      [0.57, '#f65ba5'],
      [0.72, '#ff9578'],
      [1, '#ffda84'],
    ]),
  )
  for (let i = 0; i < w * 0.42; i++) {
    const x = Math.floor(random() * w),
      y = Math.floor(random() * top * 0.56)
    rect(c, x, y, 1, 1, i % 2 ? '#f9dde4' : '#e484ff')
  }
  const radius = Math.round(scale * 20)
  light(c, sunX, sunY, radius * 3, '#ff9558', 0.65)
  light(c, sunX, sunY, radius * 1.7, '#ffd04a', 0.65)
  const sun = gradient(c, sunY - radius, sunY + radius, [
    [0, '#fffee3'],
    [0.39, '#fff184'],
    [0.65, '#ffb137'],
    [1, '#ff5661'],
  ])
  for (let i = -radius; i <= radius; i++) {
    if (i > 0 && i % 5 < 1 + i / 23) continue
    const x = Math.round(Math.sqrt(radius ** 2 - i ** 2))
    rect(c, sunX - x, sunY + i, x * 2, 1.1, sun)
  }
  // Long, stepped ribbons of backlit cloud.
  for (let i = 0; i < w / 24; i++) {
    const x = Math.round(random() * w),
      y = Math.floor((0.29 + random() * 0.45) * top)
    for (let j = 0; j < 6; j++) {
      const len = Math.floor(random() * 40 * scale)
      rect(c, x + Math.floor(random() * 24), y + j * 2, len, 2, j === 5 ? '#ffcf9b92' : '#ff8ab346')
    }
  }
  for (let layer = 0; layer < 3; layer++) {
    for (let x = 0; x < w;) {
      const width = Math.floor((8 + random() * 19) * scale)
      const y = Math.round(top * (0.53 + random() * 0.24 + layer * 0.094))
      const color = ['#9e4ca1', '#553381', '#251b5e'][layer]
      rect(c, x, y, width, floor - y, color)
      rect(c, x + 2, y - 3, width * 0.6, 4, color)
      rect(c, x, y, 1, floor - y, '#ff88a082')
      if (random() < 0.32) {
        rect(c, x + 4, y - 13, 1, 12, color)
        rect(c, x + 4, y - 14, 1, 2, '#ffe6be')
      }
      for (let a = x + 3; a < x + width - 2; a += 4) {
        for (let b = y + 3; b < floor; b += 4) {
          if (random() > 0.38)
            rect(c, a, b, 2, 2, layer === 2 ? (random() > 0.5 ? '#ffad77' : '#7473db') : '#ffacc667')
        }
      }
      x += width + Math.floor(random() * 4)
    }
  }
  // Two towers and their antennae frame the marquee.
  for (const d of [-1, 1]) {
    const x = Math.round(w / 2 + 105 * d)
    const y = Math.floor(top * 0.42)
    const neon = d < 0 ? '#ff6895' : '#4aebfe'
    rect(c, x - 7, y, 15, floor - y, '#211454')
    rect(c, x - 5, y - 6, 10, 7, '#472165')
    rect(c, x - 1, y - 19, 2, 14, ink)
    light(c, x, y - 19, 7, neon)
    rect(c, x - 1, y - 20, 2, 2, '#fffad3')
    rect(c, x - 7, y, 2, 58, neon)
    for (let j = 0; j < 12; j++) rect(c, x - 3, y + 2 + j * 4, 9, 2, j % 3 === 0 ? neon : '#573799')
    rect(c, x + 8, y + 21, 8, 50, '#120e3a')
  }
}

function marquee(c, { w, head }) {
  c.save()
  c.translate(w / 2, head)
  const s = 0.61
  c.scale(s, s)
  for (const d of [-1, 1]) {
    for (const x of [76, 82]) {
      rect(c, x * d - 1, -100, 3, 100, '#0b0829')
      rect(c, x * d, -100, 1, 100, '#5d3876')
    }
    c.save()
    c.scale(d, 1)
    for (let i = 0; i < 4; i++) {
      rect(c, 96, -14 + i * 8, 49 - i * 7, 9, ink)
    }
    c.restore()
  }
  for (const [n, color] of [
    [0, ink],
    [3, '#993070'],
    [4, '#ff4fa5'],
    [5, '#ffbdd0'],
    [6, '#610e62'],
    [8, '#160e40'],
  ]) {
    const width = 116 - n,
      h = 32 - n
    rect(c, -width + 9, -h, width * 2 - 18, h * 2, color)
    rect(c, -width + 4, -h + 4, width * 2 - 8, h * 2 - 8, color)
    rect(c, -width, -h + 9, width * 2, h * 2 - 18, color)
  }
  for (let i = -11; i <= 11; i++) {
    for (const d of [-1, 1]) {
      rect(c, i * 9 - 1, d * 21 - 1, 2, 2, i % 2 ? '#fb609b' : '#ffc251')
    }
  }
  sign(c, 0, -1, 1)
  c.restore()
}

// Paint the terrace palms as stepped silhouettes against the bright sky.
function palm(c, x, y, dir) {
  c.save()
  c.translate(x, y)
  c.scale(dir, 1)
  for (let i = 0; i < 32; i++) {
    const dx = Math.round(-i * 0.54)
    rect(c, dx, i * 3, 5 + Math.floor(i / 8), 4, '#120e36')
    rect(c, dx + 4 + Math.floor(i / 8), i * 3, 1, 2, '#792c79')
  }
  for (const [reach, lift, drop] of [
    [-32, 36, 8],
    [19, 53, -12],
    [40, 32, 5],
    [35, 16, 22],
    [-25, 22, 22],
    [9, 18, 32],
  ]) {
    const n = Math.ceil(Math.abs(reach) / 2)
    for (let i = 0; i <= n; i++) {
      const t = i / n
      const dx = Math.round(t * reach),
        dy = Math.round(t * drop - lift * t * (1 - t))
      const size = 1 + Math.round((1 - t) * (i % 3 === 1 ? 5 : 11))
      rect(c, dx, dy, 3, size, '#17123f')
      rect(c, dx, dy, 3, 1, '#472365')
    }
  }
  c.restore()
}
export function fern(c, x, y, dir) {
  c.save()
  c.translate(x, y)
  c.scale(dir, 1)
  rect(c, -12, -2, 25, 4, '#0a052c94')
  rect(c, -9, -20, 18, 20, ink)
  rect(c, -8, -17, 16, 15, '#3a2971')
  rect(c, -7, -17, 3, 15, '#7a4ab6')
  rect(c, -10, -20, 20, 5, '#be56c8')
  rect(c, -10, -20, 20, 1, '#ffadf6')
  for (let i = 0; i < 9; i++) {
    for (let j = 0; j < 14; j++) {
      const t = j / 14,
        dx = Math.round(t * (i - 4) * 4),
        dy = Math.round(((i % 3) - 1) * t * 8 - 17 - (i % 2 ? 17 : 24) * Math.sin(t * 2.2))
      rect(c, dx - 2, dy, 5, 4, '#0b133d')
      rect(c, dx - 1, dy, 3, 3, i % 2 ? '#088f89' : '#165975')
      rect(c, dx - 1, dy, 1, 2, i % 2 ? '#43f4c2' : '#29bcbe')
    }
  }
  c.restore()
}

function interior(c, { w, floor, head }) {
  // Balcony rail, steel crossbars, ceiling lamps and cables.
  rect(c, 0, floor - 22, w, 24, '#110d33')
  rect(c, 0, floor - 22, w, 2, '#ffa6bb')
  for (let x = 0; x < w; x += 16) rect(c, x, floor - 16, 13, 8, '#2b1e5f')
  for (const dir of [-1, 1]) {
    c.save()
    c.translate(w / 2, 0)
    c.scale(dir, 1)
    const end = w / 2 + 2
    rect(c, end - 12, 0, 14, floor, '#0d0926')
    rect(c, end - 12, 0, 2, floor, '#a44ace')
    rect(c, end - 8, 0, 1, floor, '#ff91e1')
    for (let j = 0; j < 8; j++) rect(c, end - 12 - j * 4, j * 4, 12, 5, ink)
    const start = 54
    for (const offset of [11, 0]) {
      c.beginPath()
      c.moveTo(start, -4)
      c.quadraticCurveTo((end + start) / 2, 57 - offset, end, -2)
      c.lineWidth = 2
      c.strokeStyle = ink
      c.stroke()
    }
    for (let j = 1; j < 35; j++) {
      const u = j / 35,
        x = start + u * (end - start),
        y = 119 * u * (1 - u) - 3
      const tint = ['#ff498d', '#ffbe66', '#4ffffd', '#e799ff'][j % 4]
      light(c, x, y + 3, 9, tint, 0.6)
      rect(c, x - 2, y, 4, 3, ink)
      rect(c, x - 1.5, y + 3, 3, 4, tint)
      rect(c, x - 0.5, y + 3, 1, 3, '#fffeca')
    }
    c.restore()
  }
  rect(c, 0, 0, w, 6, ink)
  rect(c, 0, 6, w, 1, '#8946c1')
  for (let x = 10; x < w - 10; x += 34) rect(c, x, 3, 30, 1, '#ab52ef')
  marquee(c, { w, head })
}

function floorArt(c, { floor, w, h, row, spawn }, random) {
  const mid = w / 2
  rect(
    c,
    0,
    floor,
    w,
    h - floor,
    gradient(c, floor, h, [
      [0, '#0c0928'],
      [0.37, '#302061'],
      [0.78, '#1f1549'],
      [1, '#0b0928'],
    ]),
  )
  const tile = 30
  for (let i = -Math.ceil(mid / tile); i < mid / tile; i++) {
    for (let j = 0; j < ((h - floor) / tile) * 1.65; j++) {
      const x = mid + tile * i,
        y = floor + tile * 0.63 * j
      rect(c, x, y, tile - 1, tile * 0.63 - 1, (i + j) % 2 ? '#41357d64' : '#0e0c3570')
      rect(c, x, y, tile - 1, 0.7, '#ba85ff42')
      rect(c, x, y, 0.7, tile * 0.63 - 1, '#ae72fe22')
    }
  }
  for (const m of machines) {
    c.save()
    c.translate(m.x, m.y)
    c.scale(0.65, 1)
    light(c, 0, 5, m.w, m.accent, 0.32)
    c.restore()
    for (let i = 0; i < 36; i++) {
      const y = random() ** 2 * m.w * 0.7,
        x = m.x + (random() - 0.5) * m.w * 0.75
      rect(c, x, m.y + y, 1 + random() * 8, 1, m.accent + '45')
    }
  }
  // Inlaid wings on the dance floor.
  const center = spawn - 5
  c.save()
  c.translate(mid, center)
  c.scale(0.76, 0.39)
  for (const [r, color, stroke] of [
    [81, '#100d3a', 0],
    [79, '#8151c9', 2],
    [72, '#4b3191', 4],
    [60, '#422581', 2],
  ]) {
    c.beginPath()
    c.arc(0, 0, r, 0, Math.PI * 2)
    if (stroke) {
      c.strokeStyle = color
      c.lineWidth = stroke
      c.stroke()
    } else {
      c.fillStyle = color
      c.fill()
    }
  }
  sprite(c, star, { x: '#472c87' }, -46, -41, 10)
  for (const d of [-1, 1]) {
    for (let j = 0; j < 3; j++) {
      rect(c, d * 85, -12 + j * 12, d * (41 - j * 9), 6, ['#6042af', '#8550c4', '#c253b9'][j])
    }
  }
  c.restore()
  for (const d of [-1, 1]) {
    for (let j = 0; j < 2; j++) {
      const x = mid + d * 131 + d * j * 4
      rect(c, x, row, 2, 154, j ? '#483071' : '#9854c7')
    }
  }
  for (let i = 0; i < (w * (h - floor)) / 630; i++) {
    const x = Math.floor(random() * w),
      y = Math.floor(floor + random() * (h - floor))
    rect(c, x, y, 2, 1, ['#fb76ab77', '#8845ce', '#54c9f480'][i % 3])
    if (i % 3 === 0) rect(c, x - 1, y + 1, 2, 1, '#ffffff66')
  }
  rect(c, 0, floor, w, 3, '#f743b2')
  rect(c, 0, floor + 3, w, 1, '#ffbbeb')
  const stage = 73
  for (const [offset, tint, width] of [
    [-12, ink, 25],
    [-11, '#422461', 17],
    [5, ink, 5],
    [7, '#ae288e', 2],
    [7, '#ff7aeb', 1],
  ]) {
    rect(c, mid - stage, row + 10 + offset, stage * 2, width, tint)
  }
  for (let x = mid - stage + 4; x < mid + stage - 6; x += 8) rect(c, x, row + 14, 4, 1, '#ffd995')
}

export function roomBackground(layout, decorate) {
  const img = document.createElement('canvas')
  img.width = Math.ceil(layout.w * 2)
  img.height = Math.ceil(layout.h * 2)
  const c = img.getContext('2d')
  c.scale(2, 2)
  const random = randomStream(391)
  skyline(c, layout, random)
  palm(c, 29, layout.floor * 0.43, 1)
  for (const dir of [-1, 1]) palm(c, layout.w / 2 + dir * 192, layout.floor * 0.43, -dir)
  palm(c, layout.w - 29, layout.floor * 0.47, -1)
  interior(c, layout)
  floorArt(c, layout, random)
  for (const dir of [-1, 1]) {
    fern(c, layout.w / 2 + dir * 86, layout.row - 2, dir)
  }
  decorate(c, layout.w, layout.h)
  return img
}

const ship = [
  '.....ddddddddddd.....',
  '...ddhhhhhmmmmmmdd...',
  '..dhmmmmmmmmmmmmmbd..',
  '.dhmmmmmwmmwmmmmmmbd.',
  '.dmmmmmmwmmwmmmmmmbd.',
  '.dmmmbmmmmmmbmmmbbbd.',
  '..dbbbbbbbbbbbbbbbd..',
  '...ddbbbbbbbbbbbdd...',
  '.....ddddddddddd.....',
  '.......dyyyyyd.......',
  '.......ddddddd.......',
]
export function nightLights(c, { w, head, floor }, time) {
  const scale = 0.61
  for (let i = 0; i < 16; i++) {
    const x = (i * 137 + 30) % w,
      y = 13 + ((i * 19) % (floor * 0.34))
    const size = Math.sin(time * 2 + i * 1.7)
    if (size < 0.5 || Math.abs(x - w / 2) < scale * 130) continue
    rect(c, x - 2 * size, y, 4 * size, 1, '#ffeba5')
    rect(c, x, y - 2 * size, 1, 4 * size, 'white')
  }
  for (let d of [-1, 1]) {
    const offset = Math.floor(time * 8) % 4
    for (let i = -11 + offset; i <= 11; i += 4) {
      const x = w / 2 + scale * i * 9,
        y = head + scale * d * 21
      light(c, x, y, 5, '#ffcc3f', 0.68)
      rect(c, x - 1, y - 1, 2, 2, '#ffffbd')
    }
  }
  const x = w / 2 + Math.min(w * 0.322, 142) + Math.sin(time * 0.32) * 19,
    y = 40 + Math.sin(time * 1.5) * 3
  sprite(
    c,
    ship,
    { d: ink, b: '#742379', m: '#ff5180', h: '#ffd2a8', w: '#160a42', y: '#ffeb8b' },
    Math.round(x - 16),
    Math.round(y - 8),
    1.55,
  )
  light(c, x - 7, y + 6, 6, '#ff7e45', 0.78)
}
