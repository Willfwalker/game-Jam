import { outfit, wearsHat } from '../../arcade/look.js'
import { light, sprite } from '../../arcade/art.js'
import { drawPet } from '../../arcade/pets.js'
import { findSuit } from '../../arcade/suits.js'
import { clamp } from '../../physics.js'
import { gradient, randomStream } from '../../sky.js'
import { label, prompt } from '../../title.js'
import { LANES, POWERS } from './course.js'
import { BAR, FUSE, LASTS, LIFE, MAX_FLOW, fallen, left, multiplier, support } from './run.js'

const HAZE = [236, 160, 170]
const VIEW = 74 // How far ahead blocks fade in from the haze.
const BACK = 7.5 // Camera distance behind the runner.
const RISE = 4.6

const paints = {
  solid: { top: '#9be36c', alt: '#8bd663', side: '#64458c', front: '#7a559f', lip: '#5cab58' },
  crumble: { top: '#ffb277', alt: '#f7a46b', side: '#9c4a5c', front: '#b95f62', lip: '#e0825d' },
  slime: { top: '#ff79c6', alt: '#ff8bd0', side: '#a83b93', front: '#c94da7', lip: '#ffb1e0' },
  post: { top: '#ffe773', alt: '#ffe773', side: '#b06a2c', front: '#d38b36', lip: '#fff6b8' },
  wall: { top: '#b0c4ff', alt: '#b0c4ff', side: '#5570d6', front: '#4056b0', lip: '#8fa8ff' },
}
paints.bar = paints.solid

// Colours are mixed towards the haze in a few fixed steps, then remembered.
const mixed = new Map()
function haze(color, depth) {
  const level = Math.round(clamp((depth - 16) / (VIEW - 16), 0, 1) * 20)
  if (!level) return color
  const key = color + level
  let value = mixed.get(key)
  if (!value) {
    const t = level / 20
    const parts = [1, 3, 5].map((i, n) => {
      const v = parseInt(color.slice(i, i + 2), 16)
      return Math.round(v + (HAZE[n] - v) * t)
    })
    value = `rgb(${parts})`
    mixed.set(key, value)
  }
  return value
}

const head = [
  '...kkkkkk...',
  '..khhhhhhk..',
  '.khhhhhhhhk.',
  '.khhhhhhhdk.',
  '.kdhhhhhddk.',
  '.kddddddddk.',
  '..krrrrrrk..',
]
const body = [
  '.kkrrrrrrkk.',
  'kbbbrrrrbbbk',
  'kbkbbbbbbkbk',
  'kbkbbbbbbkbk',
  'kskbbbbbbksk',
  '.kkppppppkk.',
  '..kppppppk..',
]
const colors = {
  k: '#1a1038',
  h: '#6a3d2e',
  d: '#4a2730',
  r: '#ff5470',
  b: '#fff3d6',
  s: '#ffc796',
  p: '#3b4fae',
}

// Painted once per scarf colour at one pixel each, then scaled up whole,
// so no seams show between the pixels.
const stamps = new Map()
const darker = (hex) =>
  '#' + [1, 3, 5].map((i) => Math.round(parseInt(hex.slice(i, i + 2), 16) * 0.66).toString(16).padStart(2, '0')).join('')
// Everyone runs in the outfit from their closet, or a skin from the shop.
const kits = new WeakMap()
function kit(look) {
  if (!look) return colors
  let value = kits.get(look)
  if (!value) {
    const { r, d, j, b, s, n } = outfit(look).colors
    const [h, dark] = wearsHat(look) ? [r, d] : [j, darker(j)]
    value = { k: colors.k, h, d: dark, b, s, p: n }
    kits.set(look, value)
  }
  return value
}
function stamp(c, pixels, colors, scarf, x, y, s) {
  const key = Object.values(colors).join() + scarf + pixels.join()
  let image = stamps.get(key)
  if (!image) {
    image = document.createElement('canvas')
    image.width = pixels[0].length
    image.height = pixels.length
    sprite(image.getContext('2d'), pixels, { ...colors, r: scarf }, 0, 0)
    stamps.set(key, image)
  }
  c.imageSmoothingEnabled = false
  c.drawImage(image, x * s, y * s, image.width * s, image.height * s)
}
const icons = {
  wings: {
    glow: '#8fe9ff',
    pixels: ['.........', 'ww.....ww', 'www...www', 'wwww.wwww', '.wwwwwww.', '.ww.w.ww.', '....w....'],
  },
  slow: {
    glow: '#8c9dff',
    pixels: ['wwwwwww', '.wcccw.', '..wcw..', '...w...', '..w.w..', '.wcccw.', 'wwwwwww'],
  },
  fever: {
    glow: '#ffc53d',
    pixels: ['....ww.', '...yy..', '..yyw..', '.yyyyy.', '..wyy..', '..yy...', '.ww....'],
  },
  spare: {
    glow: '#ff6d97',
    pixels: ['.rr.rr.', 'rwwrrrr', 'rwrrrrr', 'rrrrrrr', '.rrrrr.', '..rrr..', '...r...'],
  },
  magnet: {
    glow: '#ff6a5c',
    pixels: ['ww...ww', 'rr...rr', 'rr...rr', 'rr...rr', 'rrr.rrr', '.rrrrr.', '..rrr..'],
  },
  moon: {
    glow: '#cbbcff',
    pixels: ['..www..', '.www...', 'www....', 'www....', 'www...w', '.wwwww.', '..www..'],
  },
  bridge: {
    glow: '#6df5cb',
    pixels: ['...g...', '..ggg..', '.ggggg.', '...g...', 'wwwwwww', 'g.g.g.g', 'wwwwwww'],
  },
}
const coinPixels = ['..yyy..', '.ywwyo.', 'ywyyyoo', 'ywyyyoo', 'yyyyyoo', '.yyyoo.', '..ooo..']
const inks = { w: '#ffffff', c: '#8c9dff', y: '#ffd84d', r: '#ff5d8c', g: '#6df5cb', o: '#e8902a' }
// An icon centred on a point, on a dark plate so it reads against any block.
function icon(c, kind, x, y, size) {
  const { glow, pixels } = icons[kind]
  const s = size / 11
  c.fillStyle = glow
  c.fillRect(x - size / 2, y - size / 2, size, size)
  c.fillStyle = '#2a184f'
  c.fillRect(x - size / 2 + s, y - size / 2 + s, size - 2 * s, size - 2 * s)
  picture(c, pixels, x, y, s)
}
function picture(c, pixels, x, y, s, turn = 1) {
  let image = stamps.get(pixels)
  if (!image) {
    image = document.createElement('canvas')
    image.width = pixels[0].length
    image.height = pixels.length
    sprite(image.getContext('2d'), pixels, inks, 0, 0)
    stamps.set(pixels, image)
  }
  const width = image.width * s * turn,
    height = image.height * s
  c.imageSmoothingEnabled = false
  c.drawImage(image, x - width / 2, y - height / 2, width, height)
}
const crouch = body.slice(1, 4)

export function createView(canvas) {
  const c = canvas.getContext('2d')
  const random = randomStream(41)
  const stars = Array.from({ length: 70 }, () => [random(), random() ** 1.6, random()])
  const islands = Array.from({ length: 13 }, (_, i) => [
    (i + random() * 0.7) / 13,
    random(),
    0.4 + random() * 0.6,
  ])
  const cam = { x: 3, y: 0 }
  let ratio, w, h, focal, horizon, camZ, camY

  const px = (x, depth) => w / 2 + ((x - cam.x) * focal) / depth
  const py = (y, depth) => horizon + ((camY - y) * focal) / depth
  function quad(color, a, b, d, e, f, g, i, j) {
    c.fillStyle = color
    c.beginPath()
    c.moveTo(a, b)
    c.lineTo(d, e)
    c.lineTo(f, g)
    c.lineTo(i, j)
    c.fill()
  }
  // A flat rectangle lying at height y.
  function tile(color, x0, x1, near, far, y) {
    const a = py(y, near),
      b = py(y, far)
    quad(color, px(x0, near), a, px(x1, near), a, px(x1, far), b, px(x0, far), b)
  }
  function board(color, x0, x1, y0, y1, depth) {
    const x = px(x0, depth),
      y = py(y1, depth)
    c.fillStyle = color
    c.fillRect(x, y, px(x1, depth) - x, py(y0, depth) - y)
  }

  function sky(run, time) {
    c.fillStyle = gradient(c, 0, h, [
      [0, '#171449'],
      [0.13, '#3a2b7d'],
      [0.25, '#9a5aa8'],
      [0.34, '#f59a94'],
      [0.38, '#ffd09a'],
      [0.46, '#eca0aa'],
      [0.7, '#a469b4'],
      [1, '#4c3a92'],
    ])
    c.fillRect(0, 0, w, h)
    for (const [x, y, s] of stars) {
      c.globalAlpha = (1 - y) * (0.5 + 0.4 * Math.sin(time * (1 + s) + s * 20))
      c.fillStyle = '#fff3e0'
      const size = s > 0.8 ? 3 : 2
      c.fillRect(Math.round(x * w), Math.round(y * horizon * 0.8), size, size)
    }
    c.globalAlpha = 1
    const sun = Math.min(w, h) * 0.085
    const sx = w * 0.5 - (cam.x - 3) * w * 0.006,
      sy = horizon - sun * 0.35
    light(c, sx, sy, sun * 3.4, '#ffd08a', 0.75)
    c.fillStyle = '#fff2bd'
    const unit = Math.max(3, Math.round(sun / 9))
    for (let y = -sun; y < sun; y += unit) {
      const half = Math.round(Math.sqrt(Math.max(0, sun * sun - y * y)) / unit) * unit
      c.fillRect(sx - half, sy + y, half * 2, unit + 0.5)
    }
    // Distant islands drift by on two slow layers.
    for (const [x, y, s] of islands) {
      const size = s * Math.min(w, h) * 0.06
      const span = w + size * 6
      const drift = (x * span - (cam.x - 3) * w * 0.012 * s + time * 2 * s) % span
      const ix = Math.round(((drift + span) % span) - size * 3),
        iy = Math.round(horizon - h * 0.13 + y * h * 0.12)
      c.fillStyle = s > 0.7 ? '#a877b4' : '#d58fae'
      c.fillRect(ix - size, iy, size * 2, size * 0.36)
      c.fillRect(ix - size * 0.65, iy + size * 0.36, size * 1.3, size * 0.4)
      c.fillRect(ix - size * 0.25, iy + size * 0.76, size * 0.5, size * 0.35)
      c.fillStyle = s > 0.7 ? '#b9b98f' : '#e0b09c'
      c.fillRect(ix - size, iy, size * 2, Math.max(2, size * 0.12))
    }
    // A sea of cloud, far below the blocks.
    for (let i = 0; i < 9; i++) {
      const depth = 90 / (i + 1 + ((run.z * 0.02) % 1))
      const y = py(-9, depth)
      if (y > h) continue
      c.globalAlpha = 0.16
      c.fillStyle = i % 2 ? '#ffd9cf' : '#c98cc8'
      c.fillRect(0, y, w, Math.max(2, (h - y) * 0.14))
    }
    c.globalAlpha = 1
  }

  function block(run, row, index, lane, time) {
    const cell = row.cells[lane]
    if (!cell) return
    let near = row.z0 - camZ,
      far = row.z1 - camZ,
      { top, kind } = cell
    if (far < 0.7) return
    near = Math.max(0.7, near)
    let x0 = lane - 0.5,
      x1 = lane + 0.5
    const lit = kind === 'crumble' ? run.touched.get(cell.id) : undefined
    if (lit !== undefined) {
      const age = run.time - lit
      if (age > FUSE) top -= 14 * (age - FUSE) ** 2 + (age - FUSE)
      else x0 += Math.sin(time * 70 + lane) * 0.03
      x1 = x0 + 1
      if (top < -12) return
    }
    if (kind === 'slime') top += Math.sin(time * 4 + index) * 0.03
    const { rows } = run.course
    const beside = (dir) => {
      const other = row.cells[lane + dir]
      return other && !fallen(run, other) && other.top >= top
    }
    const paint = paints[kind]
    const deep = kind === 'wall' ? 6 : kind === 'post' ? 5 : 1.3
    const shade = (color) => haze(color, near)

    // Whichever side faces the camera. The lip is a band of turf.
    const side = x0 > cam.x ? -1 : x1 < cam.x ? 1 : 0
    if (side && !beside(side)) {
      const x = side < 0 ? x0 : x1
      const a = px(x, near),
        b = px(x, far)
      const face = (color, y0, y1) =>
        quad(shade(color), a, py(y1, near), b, py(y1, far), b, py(y0, far), a, py(y0, near))
      face(paint.side, top - deep, top)
      face(paint.lip, top - 0.22, top)
      if (kind === 'wall' && near < 45) {
        // Arrows run along the wall at the height it is meant to be caught.
        const middle = (near + far) / 2
        const arrow = Math.sin(time * 7 - index * 1.4) > 0.2 ? '#ffffff' : '#93adff'
        const m = px(x, middle)
        for (const y of [0.7, 2.2])
          quad(shade(arrow), a, py(y, near), m, py(y + 0.5, middle), b, py(y, far), m, py(y + 0.2, middle))
      }
    }
    if (camY > top) {
      tile(shade((lane + index) % 2 ? paint.top : paint.alt), x0, x1, near, far, top)
      if (near < 34 && kind !== 'wall') {
        for (let i = 0; i < 3; i++) {
          const spot = (index * 37 + lane * 17 + i * 29) % 31
          const x = x0 + 0.06 + ((spot % 6) / 6) * 0.86,
            z = row.z0 - camZ + ((spot % 5) / 5) * (row.z1 - row.z0)
          if (z < 0.8) continue
          const speck = kind === 'slime' ? '#ffd3ee' : paint.lip
          tile(shade(speck), x, x + 0.14, z, z + 0.3, top)
        }
      }
      // Light up a lip that drops into the void: this is where to jump.
      const next = rows[index + 1]?.cells[lane]
      if (kind !== 'wall' && (!next || next.top < top - 0.5))
        tile(shade('#fffbe0'), x0, x1, Math.max(0.7, far - 0.3), far, top)
    }
    const front = rows[index - 1]?.cells[lane]
    if (row.z0 - camZ > 0.7 && !(front && front.top >= top && !fallen(run, front))) {
      board(shade(paint.front), x0, x1, top - deep, top, near)
      board(shade(paint.lip), x0, x1, top - 0.22, top, near)
      if (kind === 'wall') {
        board(shade('#ff5470'), x0 + 0.15, x1 - 0.15, 0.3, 3.9, near)
        board(shade('#40306e'), x0 + 0.28, x1 - 0.28, 0.5, 3.7, near)
      }
    }
  }
  function bar(row, lane) {
    const depth = row.z0 - camZ
    if (depth < 0.7) return
    const { top } = row.cells[lane]
    const y0 = top + BAR.bottom,
      y1 = top + BAR.top
    board(haze('#2c1b54', depth), lane - 0.5, lane + 0.5, y0, y1, depth)
    for (let i = 0; i < 4; i++)
      board(
        haze(i % 2 ? '#ff5470' : '#ffeccd', depth),
        lane - 0.5 + i * 0.25,
        lane - 0.25 + i * 0.25,
        y0,
        y0 + 0.4,
        depth,
      )
    board(haze('#ff5470', depth), lane - 0.5, lane + 0.5, y1 - 0.14, y1, depth)
  }

  function coin({ x, y, z }, time, size = 0.5) {
    const depth = z - camZ
    if (depth < 1) return
    const turn = 0.25 + 0.75 * Math.abs(Math.cos(time * 4 + z * 0.4))
    picture(c, coinPixels, px(x, depth), py(y, depth), ((focal / depth) * size) / 7, turn)
  }
  // The glass of a skywalk, only near the runner's feet. It flickers at the end.
  function glass(run, row, time) {
    const depth = row.z0 - camZ
    const ahead = row.z0 - run.z
    if (ahead > 14 || row.z1 - camZ < 1) return
    const ending = left(run, 'bridge') < 1.2 && Math.sin(time * 30) > 0.3
    const fade = c.globalAlpha
    for (let lane = 0; lane < LANES; lane++) {
      const cell = row.cells[lane]
      const near = 1 - Math.max(0, ahead) / 16 - Math.abs(lane - run.x) / 3
      if (near <= 0 || (cell && !fallen(run, cell))) continue
      c.globalAlpha = near * (ending ? 0.25 : 0.7)
      const z0 = Math.max(0.7, depth),
        z1 = row.z1 - camZ
      tile('#d9fff3', lane - 0.48, lane + 0.48, z0, z1 - 0.06, 0)
      tile('#6df5cb', lane - 0.38, lane + 0.38, z0 + 0.12, z1 - 0.2, 0)
    }
    c.globalAlpha = fade
  }

  // Under a beam of light, to be spotted in time to plan a route.
  function powerUp({ kind, lane, y, z }, time) {
    const depth = z - camZ
    if (depth < 1) return
    const unit = focal / depth
    const x = px(lane, depth),
      mid = py(y + Math.sin(time * 4) * 0.08, depth)
    const { glow } = icons[kind]
    const fade = c.globalAlpha
    c.globalAlpha = fade * 0.3
    board(glow, lane - 0.16, lane + 0.16, y, y + 7, depth)
    c.globalAlpha = fade
    light(c, x, mid, unit * 1.1, glow, 0.55)
    icon(c, kind, x, mid, unit * 0.85)
  }

  function runner(run, game, time, look) {
    const depth = run.z - camZ
    const fade = c.globalAlpha
    const wear = kit(look)
    const suit = findSuit(look?.suit)
    // Skins bring their own head: a hat, a helmet or a crown.
    const top = (y) =>
      suit
        ? stamp(c, suit.base, { ...wear, ...suit.colors }, suit.colors.r, -9, (y + 8) / 0.75 - 12, s * 0.75)
        : stamp(c, head, wear, scarf, -6, y, s)
    const floor = run.course && support(run, 0.6)
    if (floor && !run.over) {
      const size = 0.4 / (1 + Math.max(0, run.y - floor.top) * 0.2)
      c.globalAlpha = 0.45
      tile('#22103f', run.x - size, run.x + size, depth - size, depth + size, floor.top)
      c.globalAlpha = fade
    }
    const unit = focal / depth
    const x = px(run.x, depth),
      y = py(run.y, depth)
    const s = (unit * 1.5) / 18
    const heat = run.flow / MAX_FLOW
    const scarf = heat > 0.7 ? '#ffe773' : heat > 0.3 ? '#ff9d4d' : '#ff5470'
    const stride = game.mode === 'ready' ? 0 : Math.sin(run.z * 2.1)
    if (heat) light(c, x, y - 9 * s, unit * (0.8 + heat), scarf, 0.25 + heat * 0.35)
    if (run.spare || run.rescue) {
      c.globalAlpha = run.rescue ? 0.9 : 0.6 + 0.2 * Math.sin(time * 5)
      c.strokeStyle = '#ff9dbb'
      c.lineWidth = Math.max(2, s)
      c.beginPath()
      c.arc(x, y - 9 * s, 13 * s, 0, Math.PI * 2)
      c.stroke()
      c.globalAlpha = fade
    }
    c.save()
    c.translate(x, y)
    if (run.wall) c.rotate(-run.wall * 0.42)
    else if (!run.grounded) c.rotate((run.lane - run.x) * 0.2)
    if (run.over) c.rotate(game.dead * 5)
    const sliding = run.slide > 0
    const wings = left(run, 'wings')
    // Folded while running, spread in the air. They blink before they go.
    if (wings && !sliding && (wings > 1.5 || Math.sin(time * 25) > 0)) {
      const spread = run.grounded ? 0 : 3 + Math.sin(time * 18)
      for (const dir of [-1, 1])
        for (let i = 0; i < 4; i++) {
          c.fillStyle = i % 2 ? '#c9f6ff' : '#ffffff'
          const reach = (4 - i * 0.7) * 2 + spread
          c.fillRect(dir < 0 ? (-5 - reach) * s : 5 * s, (-12 + i * 2 - spread * 0.6) * s, reach * s, 2.1 * s)
        }
    }
    if (sliding) {
      top(-10)
      stamp(c, crouch, wear, scarf, -6, -3, s)
      c.fillStyle = wear.p
      c.fillRect(-7 * s, -1.6 * s, 5 * s, 1.8 * s)
      c.fillRect(2 * s, -1.6 * s, 5 * s, 1.8 * s)
    } else {
      const bob = run.grounded ? Math.abs(stride) : 0
      for (const dir of [-1, 1]) {
        const lift = run.grounded || run.wall ? Math.max(0, dir * stride) * 3 : dir > 0 ? 2.4 : 0.6
        const left = dir < 0 ? -4 : 1
        c.fillStyle = colors.k
        c.fillRect((left - 0.5) * s, (-4.5 - bob) * s, 4 * s, (4.5 + bob - lift) * s)
        c.fillStyle = wear.p
        c.fillRect(left * s, (-4.5 - bob) * s, 3 * s, (3.2 + bob - lift) * s)
        c.fillStyle = '#fff'
        c.fillRect(left * s, (-1.4 - lift) * s, 3 * s, 1.4 * s)
      }
      stamp(c, body, wear, scarf, -6, -11 - bob, s)
      top(-18 - bob)
    }
    // The scarf grows with flow, and whips back towards the camera.
    const ready = game.mode === 'ready'
    const length = ready ? 5 : 7 + Math.round(heat * 9)
    for (let i = 0; i < length; i++) {
      const wave = Math.sin(time * 13 - i * 0.7) * i * 0.16
      const sag = ready ? i : wave + clamp(run.vy * 0.05, -0.5, 0.5) * -i
      c.fillStyle = i % 4 === 3 ? '#fff0d0' : scarf
      c.fillRect((3 + i * (ready ? 0.3 : 1.3)) * s, ((sliding ? -5 : -12) + sag) * s, 2.1 * s, 2.3 * s)
    }
    c.restore()
    // The pet keeps up at knee height, below the blocks coming next.
    if (look && !run.over) {
      const side = run.x > 5.2 ? -1 : 1
      drawPet(c, look.pet, x + side * 13 * s, y - (3 + Math.sin(time * 4)) * s, s * 0.5, { dir: -side, time, walking: true, hover: 1 })
    }
  }

  // Someone else in the race. See-through, so they never hide what is ahead.
  function rival({ name, look, run }, me, time) {
    const depth = run.z - camZ
    if (depth < 1.5) return
    const fade = c.globalAlpha
    const blocking = run.z < me.z && Math.abs(run.x - me.x) < 0.9
    c.globalAlpha = fade * (blocking ? 0.25 : 0.62)
    const body = { ...run, lane: run.x, slide: run.slide ? 1 : 0, time: 0, wings: 0 }
    runner(body, { mode: 'play', dead: 0 }, time, look)
    c.globalAlpha = fade
    const size = clamp((focal / depth) * 0.2, 7, 15)
    label(c, name, px(run.x, depth), py(run.y + 1.85, depth), size, '#ffd9f0')
  }
  const textSize = () => clamp(Math.min(w * 0.03, h * 0.029), 11, 24)
  function standings(game) {
    const size = textSize() * 0.58,
      narrow = w < 600
    const x = w * 0.035,
      y = game.mode === 'ready' ? h * 0.42 : h * (narrow ? 0.27 : 0.17)
    const rows = game.table.slice(0, 8)
    const width = size * 19
    c.fillStyle = '#170c3b99'
    c.fillRect(x, y, width, size * (rows.length * 1.9 + 1))
    rows.forEach((p, i) => {
      const line = y + size * (1.5 + i * 1.9)
      const color = p.me ? '#ffe773' : p.out ? '#a99bcf' : '#ffffff'
      label(c, p.name, x + size * (1 + p.name.length / 2), line, size, color)
      const score = p.score === null ? 'READY' : String(p.score)
      label(c, score, x + width - size * (1 + score.length / 2), line, size, color)
    })
  }

  function hud(run, game, time) {
    const font = textSize()
    const mid = w / 2
    const narrow = w < 600
    const top = h * 0.081 + (narrow ? 34 : 0)
    if (game.mode === 'ready') {
      const size = Math.min(w * 0.13, h * 0.13)
      for (let i = 5; i > 0; i--)
        label(c, 'LEDGE', mid, h * 0.2 + i * size * 0.035, size, i > 2 ? '#3a2468' : '#4c9a4c')
      label(c, 'LEDGE', mid, h * 0.2, size, '#e2ffc4')
      const y = h * 0.2 + size * 1.2
      c.fillStyle = '#170c3b99'
      c.fillRect(0, y - font * 1.1, w, font * 2.2)
      prompt(c, (game.touch ? 'TAP TO ' : 'SPACE TO ') + (game.table ? 'RACE' : 'RUN'), mid, y, font, time)
      const lines = game.touch
        ? ['SWIPE TO MOVE, JUMP, SLIDE', 'JUMP FROM THE BRIGHT EDGE']
        : ['ARROWS MOVE - HOLD JUMP TO GO FAR', 'JUMP FROM THE BRIGHT EDGE FOR FLOW']
      const small = font * 0.62
      c.fillStyle = '#170c3bcc'
      c.fillRect(0, h - small * 6, w, small * 6)
      label(c, lines[0], mid, h - small * 4.2, small)
      label(c, lines[1], mid, h - small * 2.1, small, '#ffe773')
      return
    }
    label(c, String(Math.floor(run.score)), mid, top, font * 1.5)
    // Best score and coins share a line, centred as a pair.
    const best = 'BEST ' + game.best,
      coins = (run.coins % LIFE) + '/' + LIFE
    const small = font * 0.6
    const start = mid - ((best.length + coins.length + 4) * small) / 2
    label(c, best, start + (best.length * small) / 2, top + font * 1.7, small, '#ffe9c4')
    const purse = start + (best.length + 4) * small
    picture(c, coinPixels, purse - small * 1.1, top + font * 1.7, font * 0.14)
    label(c, coins, purse + (coins.length * small) / 2, top + font * 1.7, small, '#ffe773')
    if (run.flow) {
      const cell = font * 0.62
      const y = top + font * 2.7
      for (let i = 0; i < MAX_FLOW; i++) {
        c.fillStyle = i < run.flow ? (i > 6 ? '#ffe773' : i > 2 ? '#ff9d4d' : '#ff5470') : '#2a184f88'
        c.fillRect(mid + (i - MAX_FLOW / 2) * cell * 1.2, y, cell, cell * 0.7)
      }
      label(c, 'x' + multiplier(run), mid + cell * 8.4, y + cell * 0.35, font * 0.8, '#ffe773')
    }
    const powers = POWERS.filter((kind) => (kind === 'spare' ? run.spare : left(run, kind)))
    powers.forEach((kind, i) => {
      const size = font * 1.7
      const x = mid + (i - (powers.length - 1) / 2) * size * 1.35,
        y = top + font * 4.7
      icon(c, kind, x, y, size)
      if (kind === 'spare') return
      c.fillStyle = '#2a184f'
      c.fillRect(x - size / 2, y + size * 0.58, size, size * 0.16)
      c.fillStyle = icons[kind].glow
      c.fillRect(x - size / 2, y + size * 0.58, (size * left(run, kind)) / LASTS[kind], size * 0.16)
    })
    for (const tag of game.tags) {
      c.globalAlpha = clamp(tag.life * 3, 0, 1)
      label(c, tag.text, mid, h * 0.42 - Math.max(0, 1 - tag.life) * h * 0.06, font, tag.color)
      c.globalAlpha = 1
    }
    if (game.mode === 'play') return
    if (game.mode === 'count') return label(c, String(Math.ceil(game.wait)), mid, h * 0.45, font * 4, '#ffe773')
    const strip = (text, y) => {
      c.fillStyle = '#170c3bb8'
      c.fillRect(0, y - font * 1.4, w, font * 2.8)
      label(c, text, mid, y, font * 0.85)
    }
    if (game.mode === 'watch') {
      if (game.watching) return strip('WATCHING ' + game.watching, h * 0.93)
      strip(game.finished ? 'THE RACE IS OVER' : 'A RACE IS ON', h * 0.45)
      if (game.finished) prompt(c, (game.touch ? 'TAP ' : 'SPACE ') + 'TO RACE', mid, h * 0.59, font, time)
      return
    }
    const paused = game.mode === 'paused'
    c.globalAlpha = paused ? 1 : clamp(game.dead * 4, 0, 1)
    c.fillStyle = '#170c3bb8'
    c.fillRect(0, h * 0.36, w, h * 0.3)
    const first = game.table?.length > 1 && game.finished && game.table[0]
    const title = paused ? 'PAUSED' : first ? (first.me ? 'YOU WIN!' : first.name + ' WINS!') : run.over
    label(c, title, mid, h * 0.42, Math.min(font * 1.9, (w * 0.9) / title.length))
    if (!paused) {
      const record = game.record ? 'NEW BEST  ' : ''
      const meters = Math.floor(run.z) + 'M   ' + run.perfects + ' EDGE JUMPS'
      label(c, record + meters, mid, h * 0.49, font * 0.75, '#ffe773')
      label(c, '+' + run.coins + ' COINS   ' + game.bank + ' TOTAL', mid, h * 0.53, font * 0.75, '#ffe773')
    }
    const verb = paused ? 'TO RESUME' : game.table ? 'TO RACE AGAIN' : 'TO RETRY'
    if (game.table && !game.finished) label(c, 'OTHERS ARE STILL RUNNING', mid, h * 0.59, font * 0.75)
    else prompt(c, (game.touch ? 'TAP ' : 'SPACE ') + verb, mid, h * 0.59, font, time)
    c.globalAlpha = 1
  }

  return {
    draw(run, game, time, dt, lag) {
      ratio = canvas.width / canvas.clientWidth
      w = canvas.clientWidth
      h = canvas.clientHeight
      focal = Math.min(h * 0.8, w * 1.25)
      horizon = h * 0.34
      const ease = (rate) => 1 - Math.exp(-rate * dt)
      if (game.fresh) Object.assign(cam, { x: run.x, y: 0 })
      cam.x += ((run.x - 3) * 0.8 + 3 - cam.x) * ease(7)
      if (!run.over) cam.y += (Math.max(-0.5, run.y * 0.75) - cam.y) * ease(5)
      camY = cam.y + RISE
      // Draw between physics steps, or the blocks judder.
      camZ = run.z + lag - BACK
      c.setTransform(ratio, 0, 0, ratio, 0, 0)
      sky(run, time)
      const { rows } = run.course
      let last = run.row
      while (last < rows.length - 1 && rows[last].z0 < camZ + VIEW) last++
      let first = run.row
      while (first > 0 && rows[first - 1].z1 > camZ + 0.7) first--
      // Far to near, and from the outside lanes in, so nearer faces cover others.
      const order = Array.from({ length: LANES }, (_, i) => i).sort(
        (a, b) => Math.abs(b - cam.x) - Math.abs(a - cam.x),
      )
      const ahead = { ...run, z: run.z + lag }
      for (let i = last; i >= first; i--) {
        const row = rows[i]
        c.globalAlpha = clamp((camZ + VIEW - row.z0) / 12, 0, 1)
        for (const lane of order) block(run, row, i, lane, time)
        if (left(run, 'bridge')) glass(run, row, time)
        for (const spot of row.coins ?? []) if (!run.taken.has(spot)) coin(spot, time)
        if (row.item && row.item !== run.got) powerUp(row.item, time)
        c.globalAlpha = 1
        for (const m of game.rivals) if (m.run.z >= row.z0 && m.run.z < row.z1) rival(m, run, time)
        if (i === run.row) runner(ahead, game, time, game.look)
        for (const lane of order) if (row.cells[lane]?.kind === 'bar') bar(row, lane)
      }
      for (const { x, y, z, life } of game.pulled) {
        const to = (from, end) => end + (from - end) * life
        coin({ x: to(x, run.x), y: to(y, run.y + 0.8), z: to(z, ahead.z) }, time, 0.4)
      }
      for (const p of game.particles) {
        const depth = p.z - camZ
        if (depth < 1) continue
        c.globalAlpha = clamp(p.life * 3, 0, 1)
        board(p.color, p.x - p.size, p.x + p.size, p.y - p.size, p.y + p.size, depth)
      }
      const slow = Math.min(1, left(run, 'slow') / 0.6)
      if (slow && !run.over) {
        c.globalAlpha = 0.13 * slow
        c.fillStyle = '#5468ff'
        c.fillRect(0, 0, w, h)
      }
      c.globalAlpha = 1
      hud(run, game, time)
      if (game.table) standings(game)
    },
  }
}
