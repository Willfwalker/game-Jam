import { ink, light, sprite, text } from './art.js'

const coin = [
  '...kkk...',
  '..kyyyk..',
  '.kywwwyk.',
  'kywyyyook',
  'kywyooyok',
  'kywywoyok',
  'kywywoyok',
  'kywyooyok',
  '.kyyyyok.',
  '..koook..',
  '...kkk...',
]
const crown = [
  '.....y.....',
  'y...ywy...y',
  'wy..yyy..yw',
  'yyoyyyyyoyy',
  '.yyyyryyyy.',
  '.ybyyryyby.',
  '.ooooooooo.',
  '.yyyyyyyyy.',
]
const colors = { k: '#612145', y: '#ffcf24', w: '#fffdd3', o: '#ee7619', r: '#ef2865', b: '#27e5fa' }
const flashes = ['#ff57ba', '#ffd352', '#a669ff', '#47faff', '#fffad4']

export const drawCoin = (c, x, y, s) => sprite(c, coin, colors, x - 4.5 * s, y - 5.5 * s, s)

export function createHunt(chime) {
  let tokens = [],
    particles = [],
    count = 0,
    winTime = 0
  const collected = new Set()
  function arrange(positions) {
    tokens = positions.map(({ x, y }, id) => ({ x, y, id }))
    particles = []
  }
  function hit(p) {
    return tokens.find(
      (token) => !collected.has(token.id) && Math.hypot(token.x - p.x, token.y - 10 - p.y) < 14,
    )
  }
  function burst(x, y, n, power) {
    for (let i = 0; i < n; i++) {
      const a = i * 2.4,
        speed = power * (0.5 + Math.random() * 0.5)
      particles.push({
        x,
        y,
        vx: Math.cos(a) * speed,
        vy: Math.sin(a) * speed - 23,
        life: 0.45 + Math.random() * 0.35,
        color: flashes[i % 5],
      })
    }
  }
  function firework(p) {
    if (particles.length < 230) burst(p.x, p.y, 42, 68)
  }
  function update(dt, p) {
    for (const token of tokens) {
      if (collected.has(token.id) || Math.hypot(token.x - p.x, token.y - p.y) > 16) continue
      collected.add(token.id)
      count = collected.size
      burst(token.x, token.y - 10, 15, 44)
      chime(count)
      if (count === tokens.length) winTime = 3.6
    }
    if (winTime > 0) {
      const next = Math.max(0, winTime - dt)
      if (Math.floor(winTime * 3) !== Math.floor(next * 3)) {
        const side = Math.floor(winTime * 3) % 2 ? 1 : -1
        burst(p.x + side * (38 + Math.random() * 41), p.y - 50 - Math.random() * 48, 38, 72)
      }
      winTime = next
    }
    particles = particles.filter((a) => (a.life -= dt) > 0)
    for (const a of particles) {
      a.x += dt * a.vx
      a.y += dt * a.vy
      a.vy += dt * 95
    }
  }
  function floor(c, layout, t) {
    if (count === 5) {
      const { w, spawn } = layout
      const tile = 16
      for (let i = -5; i < 5; i++)
        for (let j = -3; j < 3; j++) {
          const k = Math.floor(t * 3) + Math.abs(i + 0.5) + Math.abs(j + 0.5)
          c.fillStyle = flashes[k % 4] + '50'
          c.fillRect(w / 2 + i * tile, spawn - 4 + j * tile * 0.57, tile - 1, tile * 0.57 - 1)
        }
    }
    for (const { x, y, id } of tokens) {
      if (collected.has(id)) continue
      c.save()
      c.translate(x, y)
      c.fillStyle = '#0e073eb0'
      c.beginPath()
      c.ellipse(0, 0, 7, 2, 0, 0, Math.PI * 2)
      c.fill()
      c.translate(0, -11 + 2 * Math.sin(t * 3 + id))
      light(c, 0, 0, 17, '#ffae1d', 0.48)
      c.scale(0.28 + 0.72 * Math.abs(Math.cos(t * 2.6 + id)), 1)
      sprite(c, coin, colors, -5.4, -6.6, 1.2)
      c.restore()
    }
  }
  function effects(c, p) {
    for (const a of particles) {
      c.fillStyle = a.color
      const size = Math.min(2.5, a.life * 7)
      c.fillRect(a.x, a.y, size, size)
    }
    if (count === 5) {
      light(c, p.x, p.y - 47, 13, '#ffbd36', 0.45)
      sprite(c, crown, colors, p.x - 9, p.y - 53, 1.6)
    }
  }
  function counter(c, small) {
    c.save()
    c.translate(small ? 19 : 27, small ? 26 : 25)
    c.fillStyle = ink
    c.fillRect(-8, -9, 57, 19)
    c.fillStyle = '#654392'
    c.fillRect(-8, 9, 57, 1)
    sprite(c, coin, colors, -4.5, -5.5)
    text(c, count + '/5', 19, 0, 7.5, '#ffec9b')
    sprite(
      c,
      crown,
      count === 5 ? colors : { y: '#9873cd', o: '#543e84', b: '#563b83', r: '#563b83', w: '#bc94ee' },
      33,
      -4,
    )
    c.restore()
  }
  return {
    arrange,
    hit,
    firework,
    update,
    floor,
    effects,
    counter,
    get remaining() {
      return tokens.filter((t) => !collected.has(t.id))
    },
    get won() {
      return count === 5
    },
  }
}
