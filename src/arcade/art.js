import { gradient } from '../sky.js'

export const ink = '#09061e'
export const font = '"Press Start 2P",monospace'
export function text(c, word, x, y, size, color = 'white', limit = 1000) {
  c.font = size + 'px ' + font
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  c.fillStyle = color
  c.fillText(word, x, y + size * 0.05, limit)
}

export function light(c, x, y, r, color, alpha = 1) {
  c.save()
  c.globalAlpha *= alpha
  const g = c.createRadialGradient(x, y, 0, x, y, r)
  g.addColorStop(0, color)
  g.addColorStop(1, color + '00')
  c.fillStyle = g
  c.fillRect(x - r, y - r, 2 * r, 2 * r)
  c.restore()
}

export function sprite(c, pixels, colors, x, y, s = 1) {
  for (let i = 0; i < pixels.length; i++) {
    for (let j = 0; j < pixels[i].length; j++) {
      const color = colors[pixels[i][j]]
      if (!color) continue
      c.fillStyle = color
      c.fillRect(x + j * s, y + i * s, s + 0.04, s + 0.04)
    }
  }
}

export const star = [
  '....x....',
  '....x....',
  '...xxx...',
  '...xxx...',
  'xxxxxxxxx',
  '.xxxxxxx.',
  '..xxxxx..',
  '..xx.xx..',
  '.xx...xx.',
]
export const heart = [
  '.xxx...xxx.',
  'xxxxx.xxxxx',
  'xxxxxxxxxxx',
  'xxxxxxxxxxx',
  '.xxxxxxxxx.',
  '..xxxxxxx..',
  '...xxxxx...',
  '....xxx....',
  '.....x.....',
]

export function sign(c, x, y, s) {
  c.save()
  c.translate(x, y)
  c.scale(s, s)
  const word = 'ARCADE'
  const width = 29
  light(c, 0, 0, 115, '#e028d3', 0.28)
  for (let i = -1; i <= 1; i += 2) {
    c.save()
    c.scale(i, 1)
    for (let n = 0; n < 3; n++) {
      const color = ['#ffef52', '#ff9249', '#ff379d'][n]
      c.fillStyle = color
      c.fillRect(112, -6 + n * 6, 27 - 6 * n, 3)
      c.fillRect(139 - 6 * n, -6 + n * 6, 2, 2)
    }
    light(c, 98, 0, 23, '#ff9d2e', 0.45)
    sprite(c, star, { x: '#ffda41' }, 89, -10, 2)
    c.fillStyle = '#fffccc'
    c.fillRect(96, -6, 2, 4)
    c.fillRect(90, -2, 7, 2)
    c.restore()
  }
  const g = gradient(c, -17, 14, [
    [0, '#fffec7'],
    [0.38, '#ffe849'],
    [0.52, '#ffad2b'],
    [0.56, '#ff7220'],
    [1, '#ff3878'],
  ])
  c.shadowColor = '#ff1793'
  c.shadowBlur = 12
  text(c, word, 0, 4, width, '#ff1b85')
  c.shadowBlur = 0
  for (let n = 6; n > 0; n--)
    text(c, word, 0, n, width, n > 4 ? '#490e58' : n > 2 ? '#a30e60' : '#ff2878')
  text(c, word, 0, -1, width, '#fffac7')
  text(c, word, 0, 0, width, g)
  c.restore()
}

const kid = [
  '.....kkkkkkkk.....',
  '....krrrrrrrrk....',
  '...krhhrrrrrrrk...',
  '...krhrrrrwrrrk...',
  '...krrrrrrwrrrk...',
  '..krrrdddddddddk..',
  '..kbddrrrrrrrrrrk.',
  '..kbbbssssssssk...',
  '..kbbskswsskssk...',
  '..ksssksssskskk...',
  '...ksssssssssksk..',
  '...kksssoossskk...',
  '....kbbbbbbbk.....',
  '...kbbrrwwrbbk....',
  '..kbbbrwwwwrbbk...',
  '..kttbrwwwwrbtk...',
  '..ksskbrrrrbkssk..',
  '...kkkbbbbbbkkk...',
  '.....knnnnnnk.....',
  '.....knnkknnk.....',
  '....kwwwkkwwwk....',
  '....kkkkkkkkkk....',
]
const back = [
  ...kid.slice(0, 5),
  '..krrrddddddddk...',
  '..kbddkkkkkkddk...',
  '..kbbbbbttbbbbk...',
  '..ksbbbbbbbbbsk...',
  '..kssbbbbbbbssk...',
  '...kbbbbbbbbbk....',
  '....kkkkkkkkk.....',
  '....kbbbbbbbk.....',
  '...kbbrrrrrbbk....',
  '..kbbrwwwwwrbbk...',
  '..ktbrwrwrwrbtk...',
  '..ksskrwwwrkssk...',
  '...kkkrrrrrkkk....',
]
const colors = {
  k: '#09061d',
  b: '#343192',
  n: '#242051',
  r: '#ff304f',
  d: '#a11648',
  s: '#ffbf85',
  h: '#ff8898',
  t: '#59cbff',
  w: '#fff8eb',
  o: '#c96757',
}
export function character(c, p, time, crowned) {
  const stride = p.walking ? Math.sin(time * 20) : 0
  c.save()
  c.translate(p.x, p.y)
  c.fillStyle = '#09062599'
  c.beginPath()
  c.ellipse(0, 0, 15, 4, 0, 0, 2 * Math.PI)
  c.fill()
  c.scale(p.facing * 1.95, 1.95)
  const bob = Math.abs(stride) * 1.5
  sprite(c, p.back && p.walking ? back : kid.slice(0, 18), colors, -9, -21 - bob)
  for (let i = 0; i < 2; i++) {
    sprite(
      c,
      kid.slice(18).map((line) => line.slice(i * 8, 8 + i * 8)),
      colors,
      -9 + 8 * i + (i ? 1 : -1) * stride * 1.5,
      -3 - bob + (i ? 1 : -1) * stride,
    )
  }
  c.restore()
  if (!p.walking && !crowned) {
    const y = p.y - 47 + Math.sin(time * 4) * 1.1
    text(c, 'P1', p.x, y - 5, 7, '#fff37c')
    c.fillStyle = '#ffdd52'
    c.fillRect(p.x - 3, y, 6, 1)
    c.fillRect(p.x - 2, y + 1, 4, 1)
    c.fillRect(p.x - 1, y + 2, 2, 1)
  }
}
