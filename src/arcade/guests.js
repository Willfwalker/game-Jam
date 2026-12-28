import { ink, sprite } from './art.js'

// The two regulars face their games. Each has a separate head animation.
const jacket = [
  '....kkkkkkk....',
  '..kkbbbbbbbkk..',
  '.kbbhhhhhhhbbk.',
  'kbbbaaaaaaabbbk',
  'kabbaaaaaaabbak',
  'kkkbbaaaaabbkkk',
  '...kbbbbbbbk...',
  '...kaaaaaaak...',
  '...khhhhhhhk...',
  '...kpppppppk...',
  '...kpppkpppk...',
  '...kpppkpppk...',
  '..kwwwkkwwwk...',
  '..kkkkkkkkkk...',
]
const phones = [
  '....kkkkkkk....',
  '...kwwwwwwwk...',
  '..kwkkkkkkkwk..',
  '.kwkcsssssckwk.',
  '.kkcslllllsckk.',
  'kkaasssssssaakk',
  'kwbascscscsabwk',
  'kwaacccccccaawk',
  'kbbaacccccaabbk',
  '.kbbkccccckbbk.',
  '..kkkccscckkk..',
  '....kkkkkkk....',
]
const buns = [
  '..kkk.....kkk..',
  '.klssk...klssk.',
  'klsscckkkcsssck',
  'kssbaalllaabbck',
  '.kblssssssslck.',
  '..ksllsssslsk..',
  '..ksssssssssk..',
  '.ksscssssscssk.',
  '.ksscccccccssk.',
  '.kcscccccccsck.',
  '..kckccccckck..',
  '...k.kkkkk.k...',
]
function shadow(c, x, y, w) {
  c.fillStyle = '#090526ab'
  c.beginPath()
  c.ellipse(x, y, w, 4, 0, 0, Math.PI * 2)
  c.fill()
}

export function regular(c, m, t) {
  const left = m.id === 'stack' || m.id === 'turbo'
  const pal = left
    ? { a: '#00cbc8', b: '#1761af', h: '#9dfcfc', c: '#501e52', s: '#b84a52', l: '#ff995c' }
    : { a: '#fa499f', b: '#802888', h: '#ffc3c0', c: '#391d71', s: '#7b41e3', l: '#d484ff' }
  Object.assign(pal, { k: ink, p: '#231c46', w: '#fff6d6' })
  c.save()
  c.translate(m.x + (left ? -4 : 4), m.y + 8)
  shadow(c, 0, 0, 15)
  // Stools lift the players up to the controls.
  c.fillStyle = ink
  c.fillRect(-4, -18, 8, 17)
  c.fillRect(-10, -3, 20, 3)
  c.fillStyle = '#6e538c'
  c.fillRect(-2, -18, 4, 16)
  c.fillRect(-8, -4, 16, 2)
  c.fillStyle = '#ffd6cd'
  c.fillRect(-2, -13, 1, 10)
  c.translate(0, -9)
  c.scale(m.w / 33, m.w / 33)
  const bounce = Math.round(Math.sin(t * (left ? 5 : 3)))
  sprite(c, jacket, pal, -7.5, -14)
  c.fillStyle = ink
  c.fillRect(-7, -6, 14, 4)
  c.fillStyle = '#c12861'
  c.fillRect(-6, -6, 12, 3)
  c.fillStyle = '#ff6172'
  c.fillRect(-6, -6, 12, 1)
  sprite(c, left ? phones : buns, pal, -7.5 + bounce, -24 + Math.min(0, bounce))
  c.restore()
}
