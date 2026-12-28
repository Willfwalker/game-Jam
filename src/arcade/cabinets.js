import { ink, light, text } from './art.js'
import { gradient } from '../sky.js'

const catalog = [
  ['ORBIT', '#9274ff', '#4631a4', 'orbit'],
  ['STACK', '#25f2b3', '#087c81', 'stack'],
  ['TURBO', '#ff7a39', '#ab2840', 'race'],
  ['WIPEOUT', '#ff4fa6', '#932378', 'wipeout'],
  ['DYLAN', '#39ebff', '#2466b9', 'dylan'],
  ['PULSE', '#ad73ff', '#7833b4', 'beat'],
  ['FROST', '#4caaff', '#2447a1', 'catch'],
  ['ASTRO', '#f34997', '#aa275a', 'orbit'],
  ['LEDGE', '#b5f06a', '#47823f', 'ledge'],
  ['RUSH', '#49c9ff', '#234da6', 'race'],
  ['PRISM', '#ffae34', '#af4830', 'stack'],
  ['NOVA', '#8e65ff', '#4d32a0', 'beat'],
]
export const machines = catalog.map(([name, accent, shade, type], index) => ({
  name,
  accent,
  shade,
  type,
  index,
  id: name.toLowerCase(),
  variant: index >= 7,
}))

function monitor(c, m, t) {
  const { accent: a, type, index } = m
  c.save()
  c.beginPath()
  c.rect(0, 0, 50, 34)
  c.clip()
  c.fillStyle = '#0c0a29'
  c.fillRect(0, 0, 50, 34)
  for (let i = 0; i < 20; i++) {
    c.fillStyle = i % 3 ? '#c8aafa' : '#6751b5'
    c.fillRect((i * 23) % 50, (i * 13) % 34, 1, 1)
  }
  if (type === 'wipeout') {
    c.fillStyle = gradient(c, 0, 30, [
      [0, '#292067'],
      [0.52, '#ff6f92'],
      [1, '#ffbb4a'],
    ])
    c.fillRect(0, 0, 50, 34)
    c.fillStyle = '#fff791'
    c.beginPath()
    c.arc(36, 13, 7, 0, Math.PI * 2)
    c.fill()
    c.fillStyle = '#ff8d80'
    c.fillRect(29, 15, 16, 1)
    c.fillRect(29, 18, 16, 1)
    for (let x = 0; x < 50; x++) {
      const y = 21 + Math.round(5 * Math.sin((x + t * 7) / 6))
      c.fillStyle = '#281258'
      c.fillRect(x, y, 1, 20)
      c.fillStyle = '#ff49b8'
      c.fillRect(x, y, 1, 2)
      c.fillStyle = 'white'
      c.fillRect(x, y, 1, 0.7)
    }
    c.fillStyle = '#69ffff'
    c.fillRect(7, 14 + Math.sin(t * 3) * 4, 8, 2)
    c.fillStyle = 'white'
    c.fillRect(14, 12.5 + Math.sin(t * 3) * 4, 5, 5)
  } else if (type === 'ledge') {
    c.fillStyle = gradient(c, 0, 34, [
      [0, '#2b2270'],
      [0.5, '#f59a94'],
      [1, '#7d52a8'],
    ])
    c.fillRect(0, 0, 50, 34)
    // The runner stays put while the blocks scroll under each hop.
    const beat = (t * 1.1) % 1
    for (let i = -1; i < 3; i++) {
      const x = 12 + (i - beat) * 24
      c.fillStyle = '#64458c'
      c.fillRect(x, 25, 14, 9)
      c.fillStyle = a
      c.fillRect(x, 24, 14, 3)
    }
    const y = 24 - Math.max(0, Math.sin((beat - 0.15) * Math.PI * 1.4)) * 12
    c.fillStyle = '#ff5470'
    c.fillRect(10, y - 7 + Math.sin(t * 14), 6, 2)
    c.fillStyle = '#6a3d2e'
    c.fillRect(16, y - 11, 5, 4)
    c.fillStyle = '#fff3d6'
    c.fillRect(16, y - 7, 5, 4)
    c.fillStyle = '#3b4fae'
    c.fillRect(16, y - 3, 5, 3)
  } else if (type === 'dylan') {
    light(c, 25, 17, 23, '#1581e4', 0.75)
    text(c, '?', 25, 18 + Math.sin(t * 3), 20, a)
  } else if (type === 'race') {
    c.fillStyle = '#ee5299'
    c.fillRect(0, 9, 50, 2)
    for (let i = 0; i < 24; i++) {
      c.fillStyle = '#443967'
      c.fillRect(21 - i, 11 + i, 8 + 2 * i, 1)
      c.fillStyle = a
      c.fillRect(21 - i, 11 + i, 2, 1)
      c.fillRect(27 + i, 11 + i, 2, 1)
      c.fillStyle = '#fff'
      if ((i - t * 18 + 200) % 8 < 3) c.fillRect(24, 11 + i, 2, 1)
    }
    const x = 20 + Math.sin(t * 1.7) * 9
    c.fillStyle = a
    c.fillRect(x, 24, 11, 6)
    c.fillRect(x + 2, 21, 7, 4)
    c.fillStyle = 'white'
    c.fillRect(x + 1, 26, 2, 2)
    c.fillRect(x + 8, 26, 2, 2)
  } else if (type === 'stack') {
    for (let i = 0; i < 5; i++) {
      c.fillStyle = [a, '#feed54', '#ff477a', '#48fcff', '#bb6aff'][i]
      c.fillRect(i === 4 ? 12 + 12 * Math.sin(t * 3) : 9 + i * 2, 29 - i * 6, 25 - i * 2, 5)
    }
  } else if (type === 'catch') {
    for (let i = 0; i < 6; i++) {
      c.fillStyle = i % 2 ? a : '#ffec4e'
      c.fillRect(4 + 7 * i, ((i * 13 + t * 13) % 35) - 3, 4, 4)
    }
    c.fillStyle = 'white'
    c.fillRect(17 + Math.sin(t * 2) * 12, 28, 15, 3)
  } else if (type === 'orbit') {
    c.strokeStyle = a
    c.lineWidth = 2
    c.beginPath()
    c.arc(25, 17, 12, 0, Math.PI * 2)
    c.stroke()
    c.fillStyle = '#ffee7d'
    c.fillRect(21, 13, 8, 8)
    c.fillStyle = '#fff'
    c.fillRect(23 + 12 * Math.cos(t * 2), 15 + 12 * Math.sin(t * 2), 4, 4)
  } else {
    for (let i = 0; i < 7; i++) {
      const h = 6 + Math.sin(i + t * 4) * 5
      c.fillStyle = i % 2 ? a : '#4bffe0'
      c.fillRect(5 + i * 6, 17 - h, 4, h * 2)
    }
  }
  c.fillStyle = '#06061635'
  for (let y = 0; y < 34; y += 2) c.fillRect(0, y, 50, 0.6)
  c.restore()
}

export function cabinet(c, m, t, selected) {
  const { accent: a, shade: b, name, x, y, w } = m
  c.save()
  c.translate(x, y)
  c.scale(w / 80, w / 80)
  c.translate(-40, -134)
  const rect = (x, y, w, h, color) => {
    c.fillStyle = color
    c.fillRect(x, y, w, h)
  }
  const palette = gradient(c, 5, 129, [
    [0, a],
    [0.35, b],
    [0.6, a],
    [0.95, b],
    [1, ink],
  ])
  rect(-3, 128, 86, 9, '#07031992')
  light(c, 40, 122, 66, a, selected ? 0.33 : 0.17)
  light(c, 40, 15, 55, a, selected ? 0.4 : 0.17)
  rect(1, 4, 78, 80, ink)
  rect(4, 0, 72, 131, ink)
  rect(8, 122, 64, 12, ink)
  rect(4, 6, 72, 74, palette)
  rect(7, 2, 66, 3, a)
  rect(7, 5, 66, 75, '#261c48')
  rect(8, 9, 64, 67, ink)
  rect(3, 5, 74, 19, b)
  rect(5, 5, 70, 17, a)
  rect(6, 6, 68, 14, ink)
  rect(6, 6, 68, 1, '#fff9c5')
  light(c, 40, 12, 31, a, 0.27)
  text(c, name, 40, 15, 10, b, 63)
  text(c, name, 40, 13.5, 10, a, 63)
  rect(8, 25, 64, 4, '#3c3366')
  rect(10, 29, 60, 40, '#17102f')
  rect(12, 30, 56, 39, ink)
  rect(14, 31, 52, 36, b)
  c.save()
  c.translate(15, 32)
  monitor(c, m, t + m.index)
  c.restore()
  // Glass corner highlights and CRT bevel.
  rect(15, 32, 15, 1, '#ffffff77')
  rect(15, 33, 1, 8, '#ffffff77')
  rect(11, 27, 57, 1, '#73669c')
  rect(32, 70, 16, 2, b)
  rect(6, 82, 68, 46, b)
  rect(9, 83, 62, 46, '#241841')
  rect(12, 90, 56, 38, '#110e2b')
  rect(14, 93, 52, 34, '#201436')
  for (const dir of [-1, 1]) {
    c.save()
    c.translate(40, 0)
    c.scale(dir, 1)
    for (let j = 0; j < 3; j++) {
      rect(17 + j * 3, 99 + j * 4, 3, 16 - j * 4, b)
      rect(17 + j * 3, 99 + j * 4, 3, 3, a)
    }
    c.restore()
  }
  rect(29, 97, 22, 24, ink)
  rect(30, 98, 20, 21, '#413667')
  rect(32, 100, 16, 17, '#130f2d')
  for (const x of [33, 41]) {
    rect(x, 102, 6, 8, b)
    rect(x + 1, 102, 4, 6, '#ff5051')
    rect(x + 2, 103, 2, 4, ink)
    rect(x, 113, 6, 2, '#74618d')
  }
  rect(10, 126, 60, 2, b)
  rect(0, 77, 80, 13, ink)
  rect(1, 78, 78, 9, b)
  rect(3, 75, 74, 10, a)
  rect(6, 74, 68, 10, '#504070')
  rect(4, 83, 72, 2, a)
  rect(5, 85, 70, 2, b)
  for (const x of [13, 43]) {
    rect(x, 79, 10, 2, ink)
    rect(x + 3, 73, 4, 7, ink)
    rect(x + 4, 73, 1, 6, '#afa4d0')
    rect(x + 1, 69, 8, 6, ink)
    rect(x + 2, 68, 6, 6, '#ff3058')
    rect(x + 3, 69, 2, 2, '#ffcba2')
    for (let j = 0; j < 2; j++) {
      rect(x + 12 + 6 * j, 77 - j, 6, 4, ink)
      rect(x + 12 + 6 * j, 77 - j, 5, 2, j ? '#ff476a' : '#ffda42')
    }
  }
  if (selected) {
    for (const x of [0, 78]) {
      rect(x, 4, 2, 79, '#fffbd9')
      rect(x === 0 ? 4 : 74, 89, 2, 41, a)
    }
    rect(3, 0, 74, 2, '#fffbd9')
    rect(10, 127, 60, 2, a)
    light(c, 40, 30, 53, a, 0.11)
  }
  c.restore()
}
