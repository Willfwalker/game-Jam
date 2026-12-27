// Low-resolution scenery is painted once at each size. The foreground and
// ball move at native display resolution, independently of the pixel art.
function layer(w, h) {
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  return canvas.getContext('2d')
}

export function randomStream(seed) {
  return () => {
    seed = (Math.imul(1664525, seed) + 1013904223) | 0
    return (seed >>> 0) / 4294967296
  }
}

export function gradient(ctx, top, bottom, stops) {
  const g = ctx.createLinearGradient(0, top, 0, bottom)
  for (const [offset, color] of stops) g.addColorStop(offset, color)
  return g
}

function skyLayer(w, h, random) {
  const c = layer(w, h)
  c.fillStyle = gradient(c, 0, h, [
    [0, '#0c0833'],
    [0.105, '#1d1057'],
    [0.23, '#462188'],
    [0.335, '#8937b0'],
    [0.42, '#df529d'],
    [0.5, '#ff817d'],
    [0.605, '#ffbd72'],
    [0.72, '#fe7cab'],
    [1, '#882693'],
  ])
  c.fillRect(0, 0, w, h)
  const x = Math.round(w * (w < h ? 0.78 : 0.791)),
    y = Math.round(h * 0.537)
  const r = Math.round(Math.min(w * 0.137, h * 0.112))
  const glow = c.createRadialGradient(x, y, 0, x, y, r * 2.48)
  glow.addColorStop(0.24, '#ffd05af2')
  glow.addColorStop(0.51, '#ff994496')
  glow.addColorStop(1, '#ff665500')
  c.fillStyle = glow
  c.fillRect(0, 0, w, h)
  c.fillStyle = gradient(c, y - r, y + r, [
    [0, '#ffffcc'],
    [0.4, '#ffef95'],
    [0.78, '#ffb041'],
    [1, '#ff6a65'],
  ])
  for (let i = -r; i <= r; i++) {
    const v = i / r
    if (
      (v > -0.05 && v < 0) ||
      (v > 0.12 && v < 0.18) ||
      (v > 0.29 && v < 0.38) ||
      (v > 0.48 && v < 0.6) ||
      (v > 0.69 && v < 0.84)
    )
      continue
    const half = Math.round(Math.sqrt(r * r - i * i))
    c.fillRect(x - half, y + i, half * 2, 1)
  }
  for (let i = 0; i < (w * h) / 610; i++) {
    const x = Math.floor(random() * w),
      y = Math.floor(random() * h * 0.445)
    c.globalAlpha = (0.25 + random() * 0.72) * (1 - (y / h) * 1.65)
    c.fillStyle = random() < 0.7 ? '#fff7ed' : '#a7eeff'
    c.fillRect(x, y, 1, 1)
  }
  return c.canvas
}

function clouds(w, h, random) {
  const c = layer(w, h)
  // Tapered broken bands at successive depths.
  for (let i = 0; i < 41; i++) {
    const x = Math.floor(random() * w)
    const y = Math.floor(h * (0.29 + random() * 0.32))
    if (y < h * 0.403 && x > w * 0.16 && x < w * 0.8) continue
    const width = Math.floor(h * (0.06 + random() * 0.26))
    const size = Math.ceil(h * (0.005 + random() * 0.025))
    for (const shift of [-w, 0, w]) {
      for (let j = 0; j < size; j++) {
        const length = Math.floor(width * (1 - j / size) * (0.55 + random() * 0.55))
        const left = Math.floor(length * (0.25 + random() * 0.3))
        c.fillStyle = j === 0 ? '#ffcd8a83' : y < h * 0.42 ? '#ff74b944' : '#fa508051'
        c.fillRect(x - left + shift, y - j, length, 1)
      }
      c.fillStyle = '#ffb19874'
      c.fillRect(x + shift - Math.floor(width * 0.85), y + 2, Math.floor(width * 0.63), 1)
    }
  }
  return c.canvas
}

function ridge(w, h, idx, random) {
  const c = layer(w, h)
  const outline = [
    [
      [0, 0.59],
      [0.09, 0.51],
      [0.16, 0.62],
      [0.24, 0.56],
      [0.31, 0.62],
      [0.41, 0.505],
      [0.48, 0.58],
      [0.54, 0.535],
      [0.63, 0.59],
      [0.69, 0.54],
      [0.8, 0.64],
      [0.94, 0.51],
      [1, 0.59],
    ],
    [
      [0, 0.57],
      [0.047, 0.5],
      [0.13, 0.605],
      [0.18, 0.57],
      [0.27, 0.65],
      [0.35, 0.573],
      [0.43, 0.65],
      [0.54, 0.592],
      [0.61, 0.67],
      [0.72, 0.609],
      [0.79, 0.672],
      [0.9, 0.557],
      [0.95, 0.59],
      [1, 0.57],
    ],
    [
      [0, 0.59],
      [0.095, 0.64],
      [0.17, 0.596],
      [0.31, 0.721],
      [0.375, 0.68],
      [0.47, 0.72],
      [0.6, 0.603],
      [0.68, 0.69],
      [0.763, 0.738],
      [0.87, 0.657],
      [0.92, 0.63],
      [0.974, 0.56],
      [1, 0.59],
    ],
    [
      [0, 0.668],
      [0.09, 0.637],
      [0.222, 0.7],
      [0.345, 0.768],
      [0.46, 0.718],
      [0.6, 0.666],
      [0.735, 0.747],
      [0.81, 0.771],
      [0.945, 0.678],
      [1, 0.668],
    ],
  ][idx]
  const colors = [
    ['#b74792', '#ed608a', '#ff9876'],
    ['#7f3288', '#ae3f92', '#f2668e'],
    ['#47207a', '#713399', '#a84291'],
    ['#28145d', '#46217e', '#642578'],
  ][idx]
  const heights = []
  for (let i = 1; i < outline.length; i++) {
    const [u, a] = outline[i - 1],
      [v, b] = outline[i]
    const l = Math.round(u * w),
      r = Math.round(v * w)
    function split(x, y, end, z) {
      if (end - x < 2) {
        heights[x] = Math.round(y)
        return
      }
      const m = (x + end) >> 1
      const my = (y + z) / 2 + (random() - 0.5) * Math.pow(end - x, 0.78) * 0.63
      split(x, y, m, my)
      split(m, my, end, z)
    }
    split(l, a * h, r, b * h)
  }
  const fill = gradient(c, h * 0.5, h * 0.8, [
    [0, colors[0]],
    [1, colors[1]],
  ])
  for (let x = 0; x < w; x++) {
    const y = heights[x]
    c.fillStyle = fill
    c.fillRect(x, y, 1, h - y)
    if (idx < 2) {
      const rise = heights[(x + 4) % w] - y
      const light = Math.max(0, (x < w * 0.8 ? rise : -rise) + random() * 2)
      c.fillStyle = colors[2]
      c.globalAlpha = 0.47
      c.fillRect(x, y, 1, Math.floor(light * (0.6 + random())))
      c.globalAlpha = 1
    }
  }
  if (idx >= 2) {
    for (let x = 0; x < w; x += Math.floor(random() * 3) + 1) {
      const y = heights[x] + 2
      const size = Math.round((0.009 + random() ** 2 * 0.046) * h * (idx === 2 ? 0.58 : 1))
      c.fillStyle = colors[0]
      c.fillRect(x, y - size, 1, size)
      for (let j = 2; j < size; j++) {
        const half = Math.floor(j * 0.26 * (j % 3 === 0 ? 0.6 : 1))
        c.fillRect(x - half, y - size + j, half * 2 + 1, 1)
      }
    }
  }
  return c.canvas
}

export function createSky(width, height) {
  const pixel = Math.max(1.6, Math.min(height / 300, width / 370))
  const w = Math.round(width / pixel),
    h = Math.round(height / pixel)
  const random = randomStream(182)
  const sky = skyLayer(w, h, random)
  const bands = [clouds(w, h, random), ...[0, 1, 2, 3].map((i) => ridge(w, h, i, random))]
  const stars = Array.from({ length: Math.floor((w * h) / 5100) }, () => [
    random() * width,
    random() * height * 0.42,
    random() * 7,
  ])
  // At the top of a big jump the sunset drops toward the horizon.
  const upper = layer(w, h)
  upper.fillStyle = gradient(upper, 0, h * 0.69, [
    [0, '#03031b'],
    [0.35, '#0d1150'],
    [0.6, '#352698f0'],
    [0.78, '#864fe888'],
    [1, '#e66bff00'],
  ])
  upper.fillRect(0, 0, w, h)
  for (let i = 0; i < (w * h) / 370; i++) {
    upper.fillStyle = random() < 0.5 ? '#97dcffa6' : '#f9edffc9'
    upper.fillRect(Math.floor(random() * w), Math.floor(random() * h * 0.54), 1, 1)
  }
  return (c, travel, heightShift, time, altitude) => {
    c.imageSmoothingEnabled = false
    c.drawImage(sky, 0, 0, width, height)
    const high = Math.min(1, Math.max(0, (altitude - 600) / 2400))
    if (high > 0) {
      c.globalAlpha = high * high * (3 - 2 * high)
      c.drawImage(upper.canvas, 0, 0, width, height)
    }
    for (const [x, y, phase] of stars) {
      const shine = Math.sin(time * 2.2 + phase)
      c.globalAlpha = 0.55 + 0.38 * shine
      c.fillStyle = '#fff8eb'
      c.fillRect(x - pixel * 1.5, y - pixel / 2, pixel * 3, pixel)
      c.fillRect(x - pixel / 2, y - pixel * 1.5, pixel, pixel * 3)
      if (shine > 0.8) c.fillRect(x - pixel / 2, y - pixel * 2.5, pixel, pixel * 5)
    }
    c.globalAlpha = 1
    bands.forEach((band, i) => {
      const offset = (travel * [0.009, 0.026, 0.063, 0.123, 0.206][i] + (i === 0 ? time * 2 : 0)) % width
      const dy = heightShift * (0.04 + i * 0.055)
      c.drawImage(band, -offset, dy, width, height)
      c.drawImage(band, width - offset - 0.25, dy, width, height)
    })
  }
}
