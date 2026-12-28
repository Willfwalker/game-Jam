import { light, sprite } from '../../arcade/art.js'
import { clamp } from '../../physics.js'
import { gradient, randomStream } from '../../sky.js'
import { label, prompt } from '../../title.js'
import { LANES } from './course.js'
import { BAR, FUSE, MAX_FLOW, fallen, multiplier, support } from './run.js'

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
function stamp(c, pixels, scarf, x, y, s) {
  const key = scarf + pixels.join()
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

  function runner(run, game, time) {
    const depth = run.z - camZ
    const floor = support(run, 0.6)
    if (floor && !run.over) {
      const size = 0.4 / (1 + Math.max(0, run.y - floor.top) * 0.2)
      c.globalAlpha = 0.45
      tile('#22103f', run.x - size, run.x + size, depth - size, depth + size, floor.top)
      c.globalAlpha = 1
    }
    const unit = focal / depth
    const x = px(run.x, depth),
      y = py(run.y, depth)
    const s = (unit * 1.5) / 18
    const heat = run.flow / MAX_FLOW
    const scarf = heat > 0.7 ? '#ffe773' : heat > 0.3 ? '#ff9d4d' : '#ff5470'
    const stride = game.mode === 'ready' ? 0 : Math.sin(run.z * 2.1)
    if (heat) light(c, x, y - 9 * s, unit * (0.8 + heat), scarf, 0.25 + heat * 0.35)
    c.save()
    c.translate(x, y)
    if (run.wall) c.rotate(-run.wall * 0.42)
    else if (!run.grounded) c.rotate((run.lane - run.x) * 0.2)
    if (run.over) c.rotate(game.dead * 5)
    const sliding = run.slide > 0
    if (sliding) {
      stamp(c, head, scarf, -6, -10, s)
      stamp(c, crouch, scarf, -6, -3, s)
      c.fillStyle = colors.p
      c.fillRect(-7 * s, -1.6 * s, 5 * s, 1.8 * s)
      c.fillRect(2 * s, -1.6 * s, 5 * s, 1.8 * s)
    } else {
      const bob = run.grounded ? Math.abs(stride) : 0
      for (const dir of [-1, 1]) {
        const lift = run.grounded || run.wall ? Math.max(0, dir * stride) * 3 : dir > 0 ? 2.4 : 0.6
        const left = dir < 0 ? -4 : 1
        c.fillStyle = colors.k
        c.fillRect((left - 0.5) * s, (-4.5 - bob) * s, 4 * s, (4.5 + bob - lift) * s)
        c.fillStyle = colors.p
        c.fillRect(left * s, (-4.5 - bob) * s, 3 * s, (3.2 + bob - lift) * s)
        c.fillStyle = '#fff'
        c.fillRect(left * s, (-1.4 - lift) * s, 3 * s, 1.4 * s)
      }
      stamp(c, body, scarf, -6, -11 - bob, s)
      stamp(c, head, scarf, -6, -18 - bob, s)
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
  }

  function hud(run, game, time) {
    const font = clamp(Math.min(w * 0.03, h * 0.029), 11, 24)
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
      prompt(c, game.touch ? 'TAP TO RUN' : 'SPACE TO RUN', mid, y, font, time)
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
    label(c, 'BEST ' + game.best, mid, top + font * 1.7, font * 0.6, '#ffe9c4')
    if (run.flow) {
      const cell = font * 0.62
      const y = top + font * 2.7
      for (let i = 0; i < MAX_FLOW; i++) {
        c.fillStyle = i < run.flow ? (i > 6 ? '#ffe773' : i > 2 ? '#ff9d4d' : '#ff5470') : '#2a184f88'
        c.fillRect(mid + (i - MAX_FLOW / 2) * cell * 1.2, y, cell, cell * 0.7)
      }
      label(c, 'x' + multiplier(run), mid + cell * 8.4, y + cell * 0.35, font * 0.8, '#ffe773')
    }
    for (const tag of game.tags) {
      c.globalAlpha = clamp(tag.life * 3, 0, 1)
      label(c, tag.text, mid, h * 0.47 - (1 - tag.life) * h * 0.06, font, tag.color)
      c.globalAlpha = 1
    }
    if (game.mode === 'play') return
    const paused = game.mode === 'paused'
    c.globalAlpha = paused ? 1 : clamp(game.dead * 4, 0, 1)
    c.fillStyle = '#170c3bb8'
    c.fillRect(0, h * 0.36, w, h * 0.3)
    label(c, paused ? 'PAUSED' : run.over, mid, h * 0.42, font * 1.9)
    if (!paused) {
      const record = game.record ? 'NEW BEST  ' : ''
      const meters = Math.floor(run.z) + 'M   ' + run.perfects + ' EDGE JUMPS'
      label(c, record + meters, mid, h * 0.5, font * 0.75, '#ffe773')
    }
    const verb = paused ? 'TO RESUME' : 'TO RETRY'
    prompt(c, (game.touch ? 'TAP ' : 'SPACE ') + verb, mid, h * 0.59, font, time)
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
        c.globalAlpha = 1
        if (i === run.row) runner(ahead, game, time)
        for (const lane of order) if (row.cells[lane]?.kind === 'bar') bar(row, lane)
      }
      for (const p of game.particles) {
        const depth = p.z - camZ
        if (depth < 1) continue
        c.globalAlpha = clamp(p.life * 3, 0, 1)
        board(p.color, p.x - p.size, p.x + p.size, p.y - p.size, p.y + p.size, depth)
      }
      c.globalAlpha = 1
      hud(run, game, time)
    },
  }
}
