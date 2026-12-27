import { label } from './title.js'
import { light, sprite } from './arcade/art.js'

const levels = [
  { height: 250, title: 'MT. EVEREST!', color: '#74f7ff', note: 523 },
  { height: 820, title: 'TO THE MOON!', color: '#c8bfff', note: 659 },
  { height: 1550, title: 'TO JUPITER!', color: '#ffa954', note: 784 },
  { height: 2800, title: 'TO THE SUN!', color: '#ff5847', note: 1047 },
]

export function checkHeight(state, note) {
  const r = state.run
  // Keep the highest badge visible through the peak of a long launch.
  if (state.milestone && (r.grounded || r.vy >= 0)) state.milestone.peak ??= state.time
  const next = levels[state.level]
  if (!next || r.grounded || r.over || -r.y < next.height) return
  state.milestone = { ...next, rank: state.level, at: state.time }
  state.level++
  for (let i = 0; i <= state.level; i++) {
    const hz = next.note * [1, 1.25, 1.5, 2, 2.5][i]
    note(hz, hz, 0.26, 0.036, i * 0.07, 'triangle')
  }
}

const mountain = [
  '......w......',
  '.....www.....',
  '....wwwww....',
  '...wwbwwww...',
  '..wbbbbwbbw..',
  '.bbbbbbbbbbw.',
  'bbbbbbbbbbbbb',
]
function medal(c, rank, color, time) {
  light(c, 0, 0, 13 + rank * 2, color, 0.75)
  if (!rank) {
    sprite(c, mountain, { w: 'white', b: '#38bdff' }, -6.5, -4)
    return
  }
  if (rank === 3) {
    c.save()
    c.rotate(time * 0.9)
    c.fillStyle = '#ffb316'
    for (let i = 0; i < 12; i++) {
      c.rotate(Math.PI / 6)
      c.fillRect(-0.6, -9, 1.2, 2.5)
    }
    c.restore()
  }
  const palette = [
    [],
    ['#efebff', '#c4bce2', '#868bce'],
    ['#fff5c6', '#ffae59', '#da5938'],
    ['#fff8ac', '#ffdd39', '#ff802d'],
  ][rank]
  for (let y = -5; y <= 5; y++) {
    const x = Math.round(Math.sqrt(30 - y * y))
    c.fillStyle = palette[rank === 2 ? [0, 1, 1, 2, 0, 1, 2, 1, 1, 0, 1][y + 5] : y > 2 ? 1 : 0]
    c.fillRect(-x, y - 0.5, 2 * x, 1.1)
  }
  c.fillStyle = palette[2]
  if (rank === 1) {
    c.fillRect(-3, -2, 2, 2)
    c.fillRect(1, 2, 2, 2)
    c.fillRect(2, -3, 1, 1)
  } else if (rank === 2) c.fillRect(1, 1, 3, 2)
  else {
    c.fillRect(-3, -3, 2, 1)
    c.fillRect(1, 2, 2, 1)
  }
}

export function celebration(c, state, w, h) {
  const tag = state.milestone
  if (!tag) return
  const t = state.time - tag.at
  const end = Math.max(tag.at + 1.3, (tag.peak ?? state.time) + 0.45)
  if (state.time > end) return
  const { rank, color, title } = tag
  const size = Math.min(w / 21, h * 0.031, 28) * (1 + 0.045 * rank)
  const x = w / 2,
    y = h * 0.225 - Math.min(t, 1) * h * 0.035
  const fade = Math.min(1, (end - state.time) * 4)
  c.save()
  c.globalAlpha = fade
  c.translate(x, y)
  const pop = 1 + Math.sin(Math.min(1, t * 5) * Math.PI) * 0.13
  c.scale(pop, pop)
  for (let i = 0; i <= rank; i++) light(c, (i - rank / 2) * size * 2, 0, size * 3.4, color, 0.15)
  for (let i = 0; i < 14 + rank * 7; i++) {
    const a = i * 2.4
    const d = (1 - Math.exp(-5 * t)) * (1 + (i % 7) * 0.12)
    c.fillStyle = i % 3 === 0 ? '#fff' : color
    c.globalAlpha = fade * Math.max(0, 1 - t * 1.3)
    c.fillRect(Math.cos(a) * d * size * 5, Math.sin(a) * d * size * 1.6, size * 0.14, size * 0.14)
  }
  c.globalAlpha = fade
  c.save()
  c.translate((-size * title.length) / 2, 0)
  c.scale(size * 0.135, size * 0.135)
  medal(c, rank, color, state.time)
  c.restore()
  c.shadowColor = '#0a0a34'
  c.shadowBlur = 8
  label(c, title, size, 0, size, color)
  c.restore()
}
