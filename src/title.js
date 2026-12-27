import { gradient } from './sky.js'

const letters = {
  P: [
    '11111110',
    '11111111',
    '11000011',
    '11000011',
    '11111111',
    '11111110',
    '11000000',
    '11000000',
    '11000000',
  ],
  O: [
    '01111110',
    '11111111',
    '11000011',
    '11000011',
    '11000011',
    '11000011',
    '11000011',
    '11111111',
    '01111110',
  ],
  U: [
    '11000011',
    '11000011',
    '11000011',
    '11000011',
    '11000011',
    '11000011',
    '11000011',
    '11111111',
    '01111110',
  ],
  T: [
    '11111111',
    '11111111',
    '00011000',
    '00011000',
    '00011000',
    '00011000',
    '00011000',
    '00011000',
    '00011000',
  ],
  I: ['1111', '1111', '1111', '1111', '1111', '1111', '1111', '1111', '1111'],
  W: [
    '110000011',
    '110000011',
    '110000011',
    '110010011',
    '110111011',
    '111111111',
    '111101111',
    '111000111',
    '011000110',
  ],
  E: ['1111111', '1111111', '1100000', '1100000', '1111110', '1111110', '1100000', '1111111', '1111111'],
}

export function logo() {
  const canvas = document.createElement('canvas')
  canvas.width = 860
  canvas.height = 150
  const c = canvas.getContext('2d')
  const word = new Path2D()
  let pos = 0
  for (const letter of 'WIPEOUT') {
    const lines = letters[letter]
    lines.forEach((row, y) => {
      for (const run of row.matchAll(/1+/g)) {
        word.rect(pos + run.index * 10, y * 10, run[0].length * 10, 10)
      }
    })
    pos += lines[0].length * 10 + 12
  }

  c.translate(430, 16)
  for (const side of [-1, 1]) {
    c.save()
    c.scale(side, 1)
    for (let i = 0; i < 3; i++) {
      const x = 325 - i * 2
      const y = 21 + i * 19
      const right = 424 - i * 24
      c.beginPath()
      c.moveTo(x, y)
      c.lineTo(right, y)
      c.lineTo(right - 15, y + 14)
      c.lineTo(x - 3, y + 14)
      c.closePath()
      c.strokeStyle = '#1c0b4b'
      c.lineWidth = 8
      c.stroke()
      c.fillStyle = ['#fff2ac', '#ff9b62', '#ff4a98'][i]
      c.fill()
    }
    c.restore()
  }
  c.transform(1, 0, -0.22, 1, -(pos - 12) / 2 + 10, 0)
  function stamp(dy, fill, stroke, size) {
    c.save()
    c.translate(0, dy)
    c.strokeStyle = stroke
    c.lineWidth = size
    c.stroke(word)
    c.fillStyle = fill
    c.fill(word)
    c.restore()
  }
  for (let i = 20; i >= 0; i -= 2) stamp(i, '#180b45', '#180b45', 15)
  for (let i = 16; i > 0; i -= 2) stamp(i, '#7a2cd3', '#6222ba', 2)
  stamp(10, '#ad44ff', '#ad44ff', 1)
  stamp(6, '#ff50ac', '#ff50ac', 1)
  const chrome = gradient(c, 0, 90, [
    [0, '#fffff7'],
    [0.46, '#fff9ff'],
    [0.47, '#ffecfa'],
    [0.51, '#ffa1d9'],
    [0.54, '#ffc3ed'],
    [0.61, '#ffdcf5'],
    [1, '#ff81c6'],
  ])
  stamp(0, chrome, '#fff9ff', 2)
  return canvas
}

export function label(c, text, x, y, size, color = '#fff') {
  c.font = size + 'px "Press Start 2P", monospace'
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  c.fillStyle = '#22104a'
  c.fillText(text, x, y + size * 0.18)
  c.fillStyle = color
  c.fillText(text, x, y)
}

export function prompt(c, text, x, y, size, time) {
  c.save()
  const padding = (text.length / 2 + 0.94 + 0.1 * Math.sin(time * 4)) * size
  label(c, text, x, y, size, '#fffce2')
  for (const sign of [-1, 1]) {
    c.save()
    c.translate(x + sign * padding, y)
    c.scale(sign, 1)
    const u = size / 6
    for (let i = 0; i < 3; i++) {
      c.fillStyle = '#622056'
      c.fillRect(i * u, -(i + 1) * u + 3, u + 0.5, (2 * i + 2) * u)
      c.fillStyle = '#ffde65'
      c.fillRect(i * u, -(i + 1) * u, u + 0.5, (2 * i + 2) * u)
    }
    c.restore()
  }
  c.restore()
}
