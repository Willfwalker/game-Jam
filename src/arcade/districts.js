import { ink, light, sprite, star, text } from './art.js'
import { fern } from './rooftop.js'

function box(c, x, y, w, h, color) {
  c.fillStyle = color
  c.fillRect(x, y, w, h)
}
function neon(c, x, y, title, tint, size = 9) {
  c.save()
  c.shadowBlur = 8
  c.shadowColor = tint
  text(c, title, x, y, size, tint)
  c.shadowBlur = 0
  text(c, title, x, y - 1, size, '#fff4e4')
  c.restore()
}
function bulbs(c, x, y, n, tint) {
  for (let i = 0; i < n; i++) box(c, x + i * 7, y, 3, 2, i % 2 ? tint : '#fff3cb')
}
function rug(c, x, y, w, h, tint) {
  box(c, x, y, w, h, ink)
  box(c, x + 2, y + 2, w - 4, h - 4, tint + 'ab')
  box(c, x + 4, y + 4, w - 8, h - 8, '#100d31')
  box(c, x + 8, y + 8, w - 16, h - 16, tint + '29')
  for (const d of [0, w - 20])
    for (const v of [0, h - 20]) {
      box(c, x + d + 6, y + v + 6, 8, 8, ink)
      box(c, x + d + 8, y + v + 8, 4, 4, tint)
    }
}
function arrows(c, x, y, angle, tint) {
  c.save()
  c.translate(x, y)
  c.rotate(angle)
  for (let j = -1; j <= 1; j++)
    for (let i = -4; i <= 4; i++) box(c, j * 8 - Math.abs(i), i * 2, 3, 2, tint)
  c.restore()
}
export function decorate(c, w, h) {
  const mid = w / 2
  // The colour of the trim leads back to the corresponding games.
  for (const d of [-1, 1]) {
    const left = d < 0,
      x = mid + d * 465,
      accent = left ? '#ff7148' : '#9e74ff'
    rug(c, x - 115, 147, 230, 165, accent)
    for (let j = -12; j < 12; j++) {
      if (left) {
        for (let k = 0; k < 2; k++)
          box(c, x + j * 8, 233 + k * 8, 8, 8, (j + k) % 2 ? '#fbceb5' : '#201743')
      } else sprite(c, star, { x: accent }, x + j * 8, 233 + (j % 2) * 6, 0.68)
    }
    text(c, left ? 'SPEEDWAY' : 'STAR PORT', x, 293, 11, accent)
    arrows(c, mid + d * 154, 206, left ? Math.PI : 0, accent)
    arrows(c, mid + d * 308, 206, left ? Math.PI : 0, accent)
    for (let j = 0; j < 12; j++) {
      const px = mid + d * (207 + j * 13)
      box(c, px, 226, 7, 1.5, accent + '80')
      box(c, px, 183, 7, 1.5, accent + '80')
    }
    rug(c, mid + d * 323 - 91, 453, 182, 128, left ? '#46bdff' : '#ff4063')
    text(c, left ? 'ICE' : 'FIRE', mid + d * 323, 559, 11, left ? '#64dfff' : '#ff8978')
    for (let i = -4; i <= 4; i++) {
      const ox = mid + d * 323 + i * 16
      for (let j = 0; j < 7; j++)
        box(c, ox - j, 452 - j * 2, j * 2 + 1, 2, (left ? '#61e0ff' : '#ff5b57') + '92')
    }
    const outside = d < 0 ? 15 : w - 21
    for (let j = 0; j < 40; j++) {
      box(c, outside, 131 + j * 17, 6, 12, j % 4 ? '#55338b' : accent)
      box(c, outside + 1, 131 + j * 17, 1, 12, '#fff0f6a1')
    }
    rug(c, x - 131, 647, 262, 144, left ? '#ff7599' : '#ffb350')
    for (let j = -5; j <= 5; j++)
      sprite(c, star, { x: left ? '#c7437d' : '#d5943d' }, x + j * 18 - 4, 772)
    for (let j = 0; j < 5; j++) {
      const px = mid + d * (100 + j * 23)
      box(c, px, 466, 9, 2, accent)
      box(c, px, 471, 6, 2, accent + '60')
    }
  }
  for (const y of [279, 325, 526, 566]) arrows(c, mid, y, Math.PI / 2, '#9a6ad8')
  // The compass rose is the junction between the four wings.
  rug(c, mid - 102, 373, 204, 91, '#9264ec')
  for (const [label, dx, dy, color] of [
    ['ARCADE', 0, -31, '#ff9edc'],
    ['SNACKS', -63, 0, '#ff9a86'],
    ['PRIZES', 63, 0, '#ffcf55'],
    ['DANCE', 0, 31, '#45ffe6'],
  ]) {
    text(c, label, mid + dx, 419 + dy, 8, color)
    c.save()
    c.translate(mid + dx * 0.41, 419 + dy * 0.45)
    c.scale(0.65, 0.65)
    arrows(c, 0, 0, Math.atan2(dy, dx), color)
    c.restore()
  }
  for (const d of [-1, 1]) {
    for (let j = 0; j < 3; j++) {
      box(c, mid + d * 159, 618 + j * 7, d * 119, 3, ['#6256da', '#ac56e9', '#e854bb'][j])
    }
  }
  rug(c, mid - 153, 624, 306, 174, '#ff56cd')
  for (let i = 0; i < 3; i++) box(c, 0, h - 18 + i * 5, w, 3, ['#ff53b0', '#963cbb', '#38196b'][i])
  for (let i = 0; i < w; i += 35) box(c, i, h - 27, 24, 3, '#9647b2')
}

export function dance(c, t) {
  for (let i = 0; i < 16; i++)
    for (let j = 0; j < 7; j++) {
      const x = 624 + (i - 8) * 15,
        y = 704 + j * 11
      const active = Math.sin(i * 0.85 + t * 2) + Math.sin(j * 1.3 - t * 3)
      c.globalAlpha = 0.17 + (2 + active) * 0.127
      box(c, x, y, 14, 10, ['#fa388e', '#6733d9', '#26dffd', '#783af5'][(i + j) % 4])
    }
  c.globalAlpha = 1
}
const plush = [
  '.kk.....kk.',
  'kbbkkkkkbbk',
  'kbwwwwwwwbk',
  '.kwbbbbbwk.',
  '.kbkbwbkbk.',
  '.kbwwkwwbk.',
  '..kbbbbbk..',
  '.kbkwwwkbk.',
  '..kbbbbbk..',
  '..kkk.kkk..',
]
const mascot = [
  '..kk.....kk..',
  '..kakkkkkak..',
  '.kaaaaaaaaak.',
  'kaaaaaaaaaaak',
  'kakkkkkkkkkak',
  'kakbwwbwwbkak',
  'kakbbbbbbbkak',
  '.kkkkkkkkkkk.',
  '..kaaaawwak..',
  '.kakbbbbbkak.',
  '..kkkkkkkkk..',
]
function store(c, prizes, t) {
  const tint = prizes ? '#ffbe46' : '#ff6089'
  box(c, -102, -119, 204, 119, ink)
  box(c, -98, -117, 196, 112, tint)
  box(c, -96, -115, 192, 108, '#351946')
  box(c, -90, -104, 180, 68, '#150d33')
  for (let i = 0; i < 8; i++) {
    const x = -88 + i * 22
    const color = ['#ff5986', '#43e1f6', '#ab76ff', '#fea139'][i % 4]
    if (prizes) {
      for (let j = 0; j < 2; j++)
        sprite(
          c,
          plush,
          { k: ink, w: '#fff3d1', b: j ? color : ['#5891ff', '#fd95c1', '#fed445', '#8ae3dc'][i % 4] },
          x,
          -91 + j * 25,
          1.9,
        )
    } else if (i < 4) {
      for (let j = 0; j < 2; j++) {
        box(c, x + 3, -89 + j * 25, 14, 17, color)
        box(c, x + 3, -89 + j * 25, 14, 2, '#f5ccff')
        box(c, x + 5, -85 + j * 25, 2, 11, '#ffffff8f')
        box(c, x + 5, -82 + j * 25, 10, 5, '#fff292')
      }
    }
  }
  for (const y of [-70, -45]) box(c, -90, y, 180, 3, '#914478')
  for (let j = 0; j < 13; j++) {
    box(c, j * 16 - 104, -114, 16, 16, j % 2 ? tint : '#ffe3bb')
    box(c, j * 16 - 103, -98, 14, 3, j % 2 ? '#a3295e' : '#e29193')
  }
  box(c, -78, -144, 156, 30, ink)
  box(c, -76, -142, 152, 26, tint)
  box(c, -74, -140, 148, 22, '#35133b')
  neon(c, 0, -128, prizes ? 'PRIZE CLUB' : 'SODA POP', tint, 12)
  const x = prizes ? -25 : 43
  sprite(
    c,
    mascot,
    { k: ink, a: tint, w: '#d3ffff', b: '#324776' },
    x - 19,
    -73 + Math.sin(t * 3) * 2,
    3,
  )
  box(c, -103, -41, 206, 35, '#452049')
  box(c, -104, -41, 208, 6, '#ffe9b3')
  box(c, -102, -35, 204, 3, tint)
  box(c, -97, -29, 194, 21, ink)
  bulbs(c, -93, -28, 27, tint)
  bulbs(c, -93, -11, 27, tint)
  text(c, prizes ? 'WIN BIG!' : 'OPEN 24H', 0, -18, 8, tint)
}
function car(c, t) {
  for (const x of [-48, 27]) {
    box(c, x, -21, 24, 20, ink)
    box(c, x + 4, -15, 16, 12, '#3e3a61')
    box(c, x + 8, -12, 8, 6, '#d3ddff')
  }
  box(c, -34, -55, 70, 36, ink)
  box(c, -31, -52, 64, 24, '#fe4472')
  box(c, -27, -48, 55, 15, '#251754')
  box(c, -5, -48, 3, 15, '#ff969f')
  for (let i = 0; i < 8; i++) {
    box(c, -35 - i * 2, -52 + i * 3, 70 + i * 4, 3, '#ff376d')
    box(c, -31 - i * 2, -51 + i * 3, 62 + i * 4, 3.05, '#252454')
    box(c, 10 - i * 2, -51 + i * 3, 11, 3, '#644ac5')
    box(c, 23 - i * 2, -51 + i * 3, 3, 3, '#644ac5')
    box(c, -10, -51 + i * 3, 4, 3, '#ee184d')
  }
  box(c, -68, -31, 136, 20, ink)
  box(c, -66, -30, 132, 13, '#ef2453')
  box(c, -64, -29, 127, 3, '#ffa595')
  box(c, -20, -31, 35, 14, '#ffe369')
  text(c, '01', -2, -23, 10, ink)
  box(c, 47, -27, 17, 5, '#ffffae')
  box(c, -69, -40, 22, 6, ink)
  box(c, -66, -40, 19, 2, '#ff3f77')
  box(c, -60, -35, 4, 7, ink)
  light(c, 64, -24, 23, '#ffc655', 0.55 + 0.25 * Math.sin(t * 4))
}
function planet(c, t) {
  box(c, -54, -12, 108, 12, ink)
  box(c, -52, -10, 104, 3, '#bf6bff')
  for (let j = 0; j < 4; j++) box(c, -32 + j * 6, -14 - j * 4, 64 - j * 12, 2, '#59edfb')
  c.translate(0, -64 + Math.sin(t * 2) * 4)
  light(c, 0, 0, 65, '#7c55fd', 0.76)
  c.rotate(-0.23)
  for (let i = -30; i <= 30; i += 2) {
    const x = Math.round(Math.sqrt(31 ** 2 - i ** 2))
    box(
      c,
      -x,
      i,
      x * 2,
      2.2,
      ['#f55dba', '#ff9987', '#ffcc86', '#a651be', '#e951a3'][Math.floor((i + 30) / 7) % 5],
    )
    box(c, x * 0.54, i, x * 0.46, 2.2, '#55187566')
  }
  for (let i = -61; i <= 61; i += 2) {
    const y = Math.round(Math.sqrt(62 ** 2 - i ** 2) * 0.2)
    box(c, i, y, 2.2, 4, '#ffe886')
    box(c, i, y, 2.2, 1, 'white')
    if (Math.abs(i) > 29) box(c, i, -y, 2.2, 3, '#deaaff')
  }
}
function booth(c, t) {
  for (const x of [-70, 42]) {
    box(c, x, -85, 28, 84, ink)
    for (const y of [-67, -36]) {
      for (const [r, color] of [
        [12, '#7752ac'],
        [10, ink],
        [7, '#4b3375'],
        [4 + Math.sin(t * 9), '#ff5298'],
      ]) {
        c.fillStyle = color
        c.beginPath()
        c.arc(x + 14, y, r, 0, Math.PI * 2)
        c.fill()
      }
    }
  }
  sprite(
    c,
    mascot,
    { k: ink, a: '#4cddff', w: '#ffffbc', b: '#473288' },
    -20,
    -85 + Math.sin(t * 8) * 3,
    3,
  )
  box(c, -48, -54, 96, 50, ink)
  neon(c, 0, -40, 'DISCO', '#ef56da', 11)
  for (let j = 0; j < 14; j++) {
    const h = 2 + Math.abs(Math.sin(t * 4 + j)) * 19
    box(c, j * 6 - 41, -7 - h, 5, h, j % 2 ? '#fa4393' : '#4aeccc')
  }
  light(c, 0, -108, 42, '#bf6aff', 0.7)
  for (let y = -15; y <= 15; y += 4) {
    const w = Math.floor(Math.sqrt(16 ** 2 - y * y) / 4)
    for (let x = -w; x < w; x++)
      box(
        c,
        x * 4,
        y - 108,
        3.8,
        3.8,
        ['#935fe2', '#c0dfff', '#56d8fe', 'white'][(x + Math.floor(t * 5) + y + 20) % 4],
      )
  }
}

export function prop(c, o, t) {
  c.translate(o.x, o.y)
  box(c, -o.w * 0.45, -6, o.w * 0.9, 10, '#0d052988')
  if (o.type === 'bench') {
    box(c, -44, -33, 88, 26, ink)
    box(c, -42, -31, 84, 15, '#b63380')
    box(c, -42, -31, 84, 2, '#ff628c')
    box(c, -46, -17, 92, 12, '#ff497c')
    box(c, -45, -9, 90, 6, '#711f68')
    for (const x of [-48, 40]) box(c, x, -22, 8, 20, ink)
    for (const x of [-20, 20]) box(c, x, -31, 2, 24, '#6a224e')
  } else if (o.type === 'plant') fern(c, 0, 0, 1)
  else if (o.type === 'booth') booth(c, t)
  else if (o.type === 'car') car(c, t)
  else if (o.type === 'planet') planet(c, t)
  else store(c, o.type === 'prizes', t)
}

// The little attendants patrol open lanes between the game banks.
export function rovers(c, time, view) {
  for (const [cx, cy, rx, ry, phase, tint] of [
    [329, 262, 83, 0, 0, '#ff8959'],
    [910, 266, 83, 0, 3, '#b785ff'],
    [184, 470, 0, 75, 1, '#5af6ff'],
    [1064, 470, 0, 75, 4, '#f9be52'],
    [624, 508, 151, 0, 5, '#7affdc'],
  ]) {
    const t = time * 0.6 + phase
    const x = cx + Math.sin(t) * rx,
      y = cy + Math.sin(t) * ry
    if (x < view.x - 20 || x > view.x + view.w + 20 || y < view.y - 10 || y > view.y + 36 + view.h)
      continue
    c.save()
    c.translate(x, y)
    box(c, -10, -3, 20, 4, '#1007328c')
    c.scale(Math.cos(t) > 0 ? 1 : -1, 1)
    c.translate(0, Math.sin(time * 4 + phase) * 2)
    light(c, 0, -6, 10, tint, 0.56)
    box(c, -4, -6, 9, 2, tint)
    sprite(c, mascot, { k: ink, w: '#fffac4', a: tint, b: '#282056' }, -11, -27, 1.75)
    box(c, 0, -28, 1, 5, ink)
    box(c, -1, -30, 3, 3, Math.sin(time * 5) > 0 ? tint : '#fff4a1')
    c.restore()
  }
}
