import { ink, light, sprite, heart } from './art.js'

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

const cat = [
  'k.......k',
  'kok...kok',
  'kowkkkwok',
  'kwwwwwwwk',
  'kwkwwwkwk',
  'kwkwowkwk',
  'kopppppok',
  '.kwwwwwk.',
  '..kkoook.',
  '..kwwwwkk',
  '..kwkwkok',
  '..kkkkkkk',
]
const fur = { k: '#241338', o: '#ff9336', p: '#ffe3b9', w: '#fffbea' }
export function createCat() {
  let love = 0,
    clock = 0
  const pet = {
    x: 0,
    y: 0,
    dir: 1,
    place(player, { small, w, h }) {
      pet.x = player.x + (small ? 15 : 43) * (player.x > w / 2 ? -1 : 1)
      pet.y = Math.min(h - 5, player.y + (small ? 17 : 6))
    },
    hit(x, y) {
      return Math.hypot(x - pet.x, y - pet.y + 10) < 13
    },
    pat() {
      love = 1.6
    },
    update(dt, player) {
      clock += dt
      love = Math.max(0, love - dt)
      const alongside = Math.abs(player.x - pet.x) < 28 && pet.y < player.y - 27
      const dx = player.x - pet.x + (alongside ? (pet.x < player.x ? -28 : 28) : 0),
        dy = player.y - pet.y
      const distance = Math.hypot(dx, dy)
      pet.walking = distance > 44
      if (Math.abs(dx) > 4) pet.dir = dx > 0 ? 1 : -1
      if (pet.walking) {
        const step = Math.min(dt * 198, distance - 43) / distance
        pet.x += dx * step
        pet.y += dy * step
      }
    },
    draw(c) {
      shadow(c, pet.x, pet.y, 10)
      c.save()
      c.translate(pet.x, pet.y)
      c.scale(pet.dir * 1.65, 1.65)
      for (let i = 0; i < 6; i++) {
        const x = -4 - Math.round(Math.sin(i * 0.34) * 3),
          y = -i - 3 + Math.round((Math.sin(clock * 5) * i) / 5)
        c.fillStyle = fur.k
        c.fillRect(x - 0.5, y - 0.5, 3, 3)
        c.fillStyle = i < 4 ? fur.o : fur.w
        c.fillRect(x, y, 2, 2)
      }
      const bob = pet.walking
        ? Math.abs(Math.sin(clock * 12)) * 2
        : love > 0
          ? Math.sin(clock * 8) ** 2 * 3
          : Math.sin(clock * 3) * 0.25
      sprite(c, cat, fur, -4, -12 - bob)
      c.restore()
      if (love > 0) {
        const y = pet.y - 38 + (love - 1) * 8
        light(c, pet.x, y, 14, '#ff2378', 0.6)
        sprite(c, heart, { x: '#ff487d' }, pet.x - 6, y - 5, 1.2)
        c.fillStyle = '#fff'
        c.fillRect(pet.x - 4, y - 3, 2, 2)
      }
    },
  }
  return pet
}
