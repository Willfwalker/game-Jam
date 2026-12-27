import { celebration } from './milestones.js'
import { createSky, gradient, randomStream } from './sky.js'
import { clamp, terrain, RADIUS } from './physics.js'
import { label, logo, prompt } from './title.js'

// The track runs one ball radius below the path of the center. Offset along
// the normal so the ball stays tangent even on a sharp launch lip.
function edgePoint(x, { y, slope }) {
  const dy = RADIUS / Math.hypot(1, slope)
  return [x - slope * dy, y + dy]
}

function drawLaunchFace(c, start, width, time) {
  const rim = new Path2D()
  for (let i = 5; i <= 48; i++) {
    const x = start + (i / 48) * width
    rim.lineTo(...edgePoint(x, terrain(x)))
  }
  c.save()
  for (const [w, color] of [
    [34, '#16edce37'],
    [17, '#0cf9ee76'],
    [9, '#15e9db'],
    [3, '#edffff'],
  ]) {
    c.lineWidth = w
    c.strokeStyle = color
    c.stroke(rim)
  }
  // A wave of light travels up the face, towards the launch point.
  for (let i = 0; i < 4; i++) {
    const x = start + width * (0.39 + i * 0.125)
    const track = terrain(x)
    c.save()
    c.translate(...edgePoint(x, track))
    c.rotate(Math.atan(track.slope))
    c.translate(0, 36)
    c.beginPath()
    c.moveTo(-11, -15)
    c.lineTo(4, -15)
    c.lineTo(17, 0)
    c.lineTo(4, 15)
    c.lineTo(-11, 15)
    c.lineTo(2, 0)
    c.closePath()
    c.strokeStyle = '#0e2759'
    c.lineWidth = 5
    c.stroke()
    c.fillStyle = Math.cos(time * 8 - i * 1.5) > 0.5 ? '#edffff' : '#37ffea'
    c.fill()
    c.restore()
  }
  c.restore()
}

function drawFloor(c, left, right, bottom, scale, time) {
  const rim = new Path2D()
  const floor = new Path2D()
  const points = []
  const ramps = []
  const spacing = clamp(4 / scale, 5, 14)
  for (let x = left - 110; x < right + 110; x += spacing) {
    const track = terrain(x)
    if (track.kicker && ramps.at(-1)?.start !== track.start) ramps.push(track)
    const point = edgePoint(x, track)
    rim.lineTo(...point)
    points.push(point)
  }
  floor.addPath(rim)
  floor.lineTo(right + 110, bottom)
  floor.lineTo(left - 110, bottom)
  floor.closePath()
  c.fillStyle = gradient(c, 0, Math.max(340, bottom * 0.86), [
    [0, '#351375'],
    [0.48, '#230d59'],
    [1, '#0d072a'],
  ])
  c.fill(floor)
  c.save()
  c.clip(floor)
  for (const [w, color] of [
    [192, '#6315b125'],
    [122, '#9413ce34'],
    [75, '#d810cd44'],
    [40, '#ff119650'],
    [20, '#ff1a92a0'],
  ]) {
    c.lineWidth = w
    c.strokeStyle = color
    c.stroke(rim)
  }
  for (let i = 1; i <= 15; i++) {
    const depth = i * 10 + i * i * 1.6
    const line = new Path2D()
    for (const [x, y] of points) line.lineTo(x, y + (228 - y) * (1 - Math.exp(-depth / 310)) + depth)
    c.lineWidth = 1.4
    c.strokeStyle = 'rgba(241,63,255,' + 0.52 * Math.exp(-depth / 88) + ')'
    c.stroke(line)
  }
  c.restore()
  c.lineCap = 'round'
  c.lineJoin = 'round'
  for (const [w, color] of [
    [24, '#ff2a9924'],
    [13, '#ff198e53'],
    [8, '#ff299a'],
    [4, '#ff8adb'],
    [2, '#fff0fb'],
  ]) {
    c.lineWidth = w
    c.strokeStyle = color
    c.stroke(rim)
  }
  for (const ramp of ramps) drawLaunchFace(c, ramp.start, ramp.width, time)
}

const jewel = [
  '....w....',
  '...wyw...',
  '..wyyyo..',
  '.wyygyyo.',
  'wyywwgyyo',
  'wygwyyggo',
  '.oyyyggo.',
  '..oyggo..',
  '...ogo...',
  '....o....',
]
function sprite() {
  const canvas = document.createElement('canvas')
  canvas.width = 13
  canvas.height = 14
  const c = canvas.getContext('2d')
  const colors = { w: '#ffffd5', y: '#ffea43', g: '#ffb200', o: '#ff830e' }
  for (const outline of [true, false]) {
    jewel.forEach((row, y) =>
      [...row].forEach((key, x) => {
        if (key === '.') return
        c.fillStyle = outline ? '#a13260' : colors[key]
        if (outline) c.fillRect(x + 1, y + 1, 3, 3)
        else c.fillRect(x + 2, y + 2, 1, 1)
      }),
    )
  }
  return canvas
}

function halo(color) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 128
  const c = canvas.getContext('2d')
  const g = c.createRadialGradient(64, 64, 4, 64, 64, 64)
  g.addColorStop(0, color + 'eb')
  g.addColorStop(0.38, color + '77')
  g.addColorStop(1, color + '00')
  c.fillStyle = g
  c.fillRect(0, 0, 128, 128)
  return canvas
}

function drawBall(c, ball, trail, glows, time, ready, size, speed) {
  const { x, y } = ball
  const tail = trail.at(-1).x > x ? [...trail.slice(0, -1), ball] : [...trail, ball]
  // Change color over a band of speeds so a close landing doesn't flicker.
  const blue = clamp((speed - 850) / 230, 0, 1)
  const gold = clamp((speed - 1400) / 180, 0, 1)
  const fire = clamp((speed - 1920) / 200, 0, 1)
  const stage = ready ? 0 : 1 + blue + gold + fire
  const index = Math.floor(stage)
  const mix = stage - index
  const color = (colors) => {
    const a = colors[index]
    if (!mix) return '#' + a
    const b = colors[index + 1]
    const channel = (i) =>
      Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - mix) + parseInt(b.slice(i, i + 2), 16) * mix)
    return `rgb(${channel(0)},${channel(2)},${channel(4)})`
  }
  const rim = color(['00cffe', 'b8c8fa', '006aff', 'ff9500', 'e71324'])
  const body = color(['62ffff', 'e4f2ff', '169aff', 'ffda00', 'ff3916'])
  const core = color(['ffffff', 'ffffff', '80f4ff', 'ffff76', 'ff9a13'])
  const bright = color(['ffffff', 'ffffff', 'ecffff', 'fffde1', 'fff06b'])
  const heat = ready ? 0 : fire
  const radius = size * (1 + 0.29 * heat)
  const phase = time * 17

  // Offset each point across the actual path, including steep climbs and dives.
  const edge = tail.map((p, i) => {
    const prev = tail[Math.max(0, i - 1)]
    const next = tail[Math.min(tail.length - 1, i + 1)]
    const dx = next.x - prev.x
    const dy = next.y - prev.y
    const length = Math.hypot(dx, dy) || 1
    const t = i / (tail.length - 1)
    const flicker = (side) => {
      const wave = Math.sin(t * 26 + phase + side) + 0.5 * Math.sin(t * 49 + phase * 1.7 + side * 2)
      return 1 + heat * (0.24 + 0.4 * wave + Math.max(0, wave - 0.9))
    }
    const width = radius * t ** (1.3 - 0.65 * heat)
    return { x: -dy / length, y: dx / length, a: width * flicker(-1), b: width * flicker(1) }
  })
  // Sweep little flame tongues back along the direction of travel.
  if (heat > 0) {
    c.globalAlpha = heat
    for (let i = 0; i < 6; i++) {
      const j = Math.floor((tail.length - 1) * (0.98 - i * 0.1))
      const p = tail[j]
      const n = edge[j]
      const wave = Math.sin(phase + i * 4)
      c.save()
      c.translate(p.x, p.y)
      c.transform(n.y, -n.x, n.x, n.y, 0, 0)
      const k = size * (1.2 - i * 0.12)
      c.scale(k, i % 2 ? k : -k)
      for (const fill of [rim, body]) {
        c.fillStyle = fill
        c.beginPath()
        c.moveTo(3, 3)
        c.quadraticCurveTo(-5, 25 + wave * 9, -28, 24)
        c.quadraticCurveTo(-44, 23, -64 + wave * 11, 34 + wave * 4)
        c.quadraticCurveTo(-32, 4, -12, 1)
        c.fill()
        c.scale(0.78, 0.78)
      }
      c.restore()
    }
  }
  for (const [width, fill, alpha] of [
    [20, rim, 0.28],
    [14, rim, 0.93],
    [9, body, 1],
    [5, core, 1],
    [2, bright, 1],
  ]) {
    c.beginPath()
    for (let i = 0; i < tail.length; i++) {
      const p = tail[i]
      const n = edge[i]
      c.lineTo(p.x - width * n.x * n.a, p.y - width * n.y * n.a)
    }
    for (let i = tail.length - 1; i >= 0; i--) {
      const p = tail[i]
      const n = edge[i]
      c.lineTo(p.x + width * n.x * n.b, p.y + width * n.y * n.b)
    }
    c.globalAlpha = alpha
    c.fillStyle = fill
    c.fill()
  }

  for (let i = 0; i < 23; i++) {
    const age = (i * 0.317 + time * (0.5 + heat)) % 1
    const j = Math.floor((1 - age) * (tail.length - 1))
    const p = tail[j]
    const n = edge[j]
    const offset = (Math.sin(i * 5) * 14 - 12 + heat * (12 + Math.cos(i) * (20 + age * 50))) * size
    const spark = ((i % 4) + 2 + heat * 2) * size
    c.globalAlpha = (0.72 + 0.26 * Math.sin(i + time * 5)) * (1 - age ** 2)
    c.fillStyle = [body, bright, core][i % 3]
    c.fillRect(p.x + offset * n.x, p.y + offset * n.y, spark, spark)
  }
  const s = ready ? 110 + 6 * Math.sin(time * 4) : (104 + heat * 39) * size
  c.globalAlpha = 1 - mix
  c.drawImage(glows[index], x - s / 2, y - s / 2, s, s)
  if (mix) {
    c.globalAlpha = mix
    c.drawImage(glows[index + 1], x - s / 2, y - s / 2, s, s)
  }
  c.globalAlpha = 1
  for (const [r, fill] of [
    [RADIUS + 2, rim],
    [RADIUS, body],
    [RADIUS - 3 - heat * 2, core],
    [RADIUS - 9, bright],
  ]) {
    c.beginPath()
    c.arc(x, y, r * radius, 0, 2 * Math.PI)
    c.fillStyle = fill
    c.fill()
  }
  return core
}

export function createScene(canvas) {
  const c = canvas.getContext('2d', { alpha: false })
  const title = logo(),
    diamond = sprite()
  const glows = ['#16fbff', '#ffffff', '#008cff', '#ffbf00', '#ff3300'].map(halo),
    gold = halo('#ffb618')
  let width, height, ratio, scale, sky, base, anchor
  function resize() {
    width = canvas.clientWidth
    height = canvas.clientHeight
    ratio = Math.min(2, window.devicePixelRatio)
    canvas.width = Math.round(width * ratio)
    canvas.height = Math.round(height * ratio)
    scale = Math.min(height / 805, Math.max(width / 1440, Math.min(width / 810, height / 1040)))
    base = height * (width < height ? 0.629 : 0.577)
    anchor = width * 0.23
    sky = createSky(width, height)
  }
  resize()

  const random = randomStream(97)
  const dust = Array.from({ length: 135 }, () => [random() * 1600, random() * 290, random() * 3 + 1])
  function draw(state, alpha) {
    const { run, time, mode, trail, particles, prev, tags } = state
    const mix = (a, b) => a + (b - a) * alpha
    const ball = { x: mix(prev.x, run.x), y: mix(prev.y, run.y) }
    const cameraX = mix(prev.cameraX, state.cameraX)
    const zoom = mix(prev.zoom, state.zoom)
    const shift = mix(prev.shift, state.shift)
    const ready = mode === 'ready'
    const s = scale * zoom
    const left = cameraX - anchor / s,
      right = left + width / s
    const origin = base + shift * s
    c.setTransform(ratio, 0, 0, ratio, 0, 0)
    sky(c, cameraX * scale, shift * s, time, -ball.y)
    c.save()
    c.translate(anchor - cameraX * s, origin)
    c.scale(s, s)
    drawFloor(c, left, right, (height - origin) / s + 450, s, time)
    for (const [x, y, d] of dust) {
      const px = x + Math.ceil((left - x) / 1600) * 1600
      c.fillStyle = d > 2.5 ? '#ff6df144' : '#b482ff44'
      c.fillRect(px, terrain(px).y + y + 40, d, d)
    }
    const jSize = clamp(2.4 / s, 2.1, 3.1)
    for (const gem of run.gems) {
      if (gem.taken || gem.x > right + 30) continue
      const y = gem.y + Math.sin(time * 3.4 + gem.j * 0.7) * 3
      c.drawImage(gold, gem.x - 31, y - 31, 62, 62)
      c.drawImage(diamond, gem.x - 6.5 * jSize, y - 7 * jSize, jSize * 13, jSize * 14)
    }
    if (!run.over) {
      // Keep the player legible when the camera frames several hills.
      const size = ready ? 1 : Math.max(1, 0.47 / s)
      const ring = drawBall(c, ball, trail, glows, time, ready, size, run.speed)
      if (run.held && !run.grounded) {
        c.lineWidth = 2 * size
        c.strokeStyle = ring
        c.beginPath()
        c.arc(ball.x, ball.y, (23 + Math.sin(time * 16) * 2) * size, 0, 2 * Math.PI)
        c.stroke()
      }
    }
    for (const p of particles) {
      c.globalAlpha = Math.min(1, p.life * 3)
      c.fillStyle = p.color
      c.fillRect(p.x, p.y, p.size, p.size)
    }
    c.restore()

    for (const tag of tags) {
      c.globalAlpha = clamp(tag.life * 3, 0, 1)
      const x = Math.max(width * 0.21, anchor + (tag.x - cameraX) * s * 0.19)
      label(
        c,
        tag.text,
        x,
        origin + (tag.y - 110) * s - (1 - tag.life) * 60,
        clamp(width * 0.014, 11, 20),
        tag.color,
      )
    }
    c.globalAlpha = 1
    const font = Math.max(12, Math.min(width * 0.016, height * 0.029, 26))
    if (ready) {
      const w = Math.min(width * 0.9, height * 0.99, width < height ? width * 0.93 : width * 0.625)
      const mid = height * (width < height ? 0.27 : 0.252)
      c.drawImage(title, (width - w) / 2, mid - w * 0.084, w, (w * 150) / 860)
      prompt(c, 'HOLD TO START', width / 2, mid + w * 0.078 + height * 0.052, font, time)
    } else if (mode === 'playing') {
      if (run.score === 0 && run.grounded && run.held) {
        const ramp = terrain(run.x)
        if (ramp.uphill && ramp.progress < 0.93) {
          c.globalAlpha = clamp(Math.min(ramp.progress, 0.93 - ramp.progress) * 7, 0, 1)
          label(
            c,
            'RELEASE',
            anchor + (ball.x - cameraX) * s,
            origin + (ball.y - 78) * s,
            font * 0.8,
            '#fffabe',
          )
          c.globalAlpha = 1
        }
      }
      celebration(c, state, width, height)
      const score = String(run.score).padStart(5, '0')
      label(c, score, width / 2, height * 0.081, clamp(width * 0.024, 16, 38))
      const combo = run.chain > 0 ? 'x' + (run.chain + 1) : ''
      const distance = run.jumpDistance > 0 ? Math.floor(run.jumpDistance / 10) + 'm' : ''
      const y = height * 0.081 + font * 1.75
      const size = font * 0.84
      const opacity = run.grounded ? clamp((state.distanceUntil - time) * 5, 0, 1) : 1
      if (combo) {
        const offset = distance ? (distance.length + 1) * size * 0.5 * opacity : 0
        label(c, combo, width / 2 + offset, y, size, '#5dfdff')
      }
      if (distance && opacity > 0) {
        c.globalAlpha = opacity
        label(c, distance, width / 2 - (combo ? 1.5 * size : 0), y, size, '#fff3be')
        c.globalAlpha = 1
      }
    } else {
      const crash = state.crash
      if (!crash || time - crash.time >= 0.24) {
        c.fillStyle = '#0f072a77'
        c.fillRect(0, 0, width, height)
      }
      if (crash) {
        const t = time - crash.time
        const x = anchor + (ball.x - cameraX) * s,
          y = origin + ball.y * s
        c.save()
        c.translate(x, y)
        c.strokeStyle = '#ff3959'
        c.lineCap = 'round'
        c.lineWidth = 5
        c.beginPath()
        c.moveTo(-8, -8)
        c.lineTo(8, 8)
        c.moveTo(-8, 8)
        c.lineTo(8, -8)
        c.stroke()
        c.beginPath()
        c.arc(0, 0, 19 + Math.sin(t * 6) * 2, 0, 2 * Math.PI)
        c.lineWidth = 2
        c.strokeStyle = '#fff'
        c.stroke()
        c.restore()
        if (t < 0.24) {
          c.fillStyle = 'rgba(255,52,65,' + 0.36 * (1 - t / 0.24) + ')'
          c.fillRect(0, 0, width, height)
          return
        }
      }
      const paused = mode === 'paused'
      label(c, paused ? 'PAUSED' : 'WIPEOUT', width / 2, height * 0.242, font * 2.7)
      label(c, 'SCORE ' + String(run.score).padStart(5, '0'), width / 2, height * 0.342, font, '#55ffff')
      if (crash) {
        label(c, 'HARD UPHILL HIT', width / 2, height * 0.411, font * 0.85, '#ffad88')
        label(c, 'AIM FOR A DOWNSLOPE', width / 2, height * 0.46, font * 0.67)
      }
      prompt(
        c,
        paused ? 'HOLD TO RESUME' : 'HOLD TO RETRY',
        width / 2,
        height * (paused ? 0.43 : 0.54),
        font,
        time,
      )
    }
  }
  return {
    resize,
    draw,
    get span() {
      return width / scale
    },
    get ceiling() {
      return (base - height * 0.25) / scale
    },
  }
}
