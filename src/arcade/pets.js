import { heart, light, sprite } from './art.js'

const pets = {
  cat: {
    pixels: [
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
    ],
    colors: { k: '#241338', o: '#ff9336', p: '#ffe3b9', w: '#fffbea' },
    tail: ['#ff9336', '#fffbea'],
  },
  pup: {
    pixels: [
      '...kkkkk...',
      '.kkbbbbbkk.',
      'kddbbbbbddk',
      'kddbbbbbddk',
      'kddkbbbkddk',
      'kddkbbbkddk',
      '.kkwwkwwkk.',
      '..kwrrrwk..',
      '...krrrk...',
      '..kbbwbbk..',
      '..kbwwwbk..',
      '..kwkkkwk..',
      '..kkk.kkk..',
    ],
    colors: { k: '#2b1626', b: '#d98a4b', d: '#8a4a2f', w: '#fff1dc', r: '#ff5f7a' },
    tail: ['#d98a4b', '#fff1dc'],
  },
  bunny: {
    gait: 'hop',
    pixels: [
      '..kk...kk..',
      '.kwpk.kpwk.',
      '.kwpk.kpwk.',
      '.kwpk.kpwk.',
      '.kwwkkkwwk.',
      '.kwwwwwwwk.',
      '.kwkwwwkwk.',
      '.kwkwpwkwk.',
      '.kpwwwwwpk.',
      '..kwwwwwk..',
      '.kwwwwwwwk.',
      '.kwwkwkwwk.',
      '..kkkkkkk..',
    ],
    colors: { k: '#3b2352', w: '#fdf4ff', p: '#ff9cc8' },
  },
  frog: {
    gait: 'hop',
    pixels: [
      '.kkk...kkk.',
      'kwwgkkkgwwk',
      'kwkgggggkwk',
      'kgggggggggk',
      'kgggggggggk',
      'krgggggggrk',
      '.kgdddddgk.',
      '..kyyyyyk..',
      '.kgyyyyygk.',
      'kggkyyykggk',
      'kkkkkkkkkkk',
    ],
    colors: { k: '#0f3036', g: '#5bd65a', d: '#1d7a4b', y: '#e9ffb0', r: '#ff8fa8', w: '#ffffff' },
  },
  penguin: {
    pixels: [
      '...kkkkk...',
      '..kbbbbbk..',
      '.kbbbbbbbk.',
      '.kbwwbwwbk.',
      '.kbwkwkwbk.',
      '.kbwwowwbk.',
      '.kbbooobbk.',
      'kbbwwwwwbbk',
      'kbkwwwwwkbk',
      '.kkwwwwwkk.',
      '..kwwwwwk..',
      '..kookook..',
      '..kkk.kkk..',
    ],
    colors: { k: '#0d1030', b: '#3a56b8', w: '#ffffff', o: '#ffa62b' },
  },
  slime: {
    gait: 'hop',
    pixels: [
      '....kkk....',
      '..kkgggkk..',
      '.kgwwggggk.',
      '.kgwgggggk.',
      'kggkgggkggk',
      'kggkgggkggk',
      'kgpggkggpgk',
      'kgggggggggk',
      'kdgggggggdk',
      '.kkkkkkkkk.',
    ],
    colors: { k: '#4c1259', g: '#ff79c6', d: '#c94da7', w: '#ffffff', p: '#ffc0e8' },
  },
  ghost: {
    gait: 'float',
    glow: '#a9c8ff',
    pixels: [
      '...kkkkk...',
      '..kwwwwwk..',
      '.kwwwwwwwk.',
      '.kwkwwwkwk.',
      '.kwkwwwkwk.',
      '.kpwwkwwpk.',
      'kwwwwkwwwwk',
      '.kwwwwwwwk.',
      '.kwwwwwwwk.',
      '..kwwkwwk..',
      '..kwk.kwk..',
      '...k...k...',
    ],
    colors: { k: '#5a4f9c', w: '#eef2ff', p: '#ffb0dc' },
  },
  dragon: {
    gait: 'float',
    glow: '#ff8b2e',
    pixels: [
      '...y.....y...',
      '...yk...ky...',
      '...krkkkrk...',
      '...krrrrrk...',
      '...krkrkrk...',
      'kk.krkrkrk.kk',
      'kokkrrrrrkkok',
      'kookkdrdkkook',
      '.kookyyykook.',
      '..kkryyyrkk..',
      '...kryyyrkk..',
      '...krkkkrkrk.',
      '...kkk.kkkk..',
    ],
    colors: { k: '#3a0f2e', r: '#f0384f', d: '#8f1a3c', y: '#ffd95a', o: '#ff9136' },
  },
}
const find = (id) => (Object.hasOwn(pets, id) ? pets[id] : pets.cat)

// Standing with its feet at x, y. `s` is the size of one pixel.
export function drawPet(c, id, x, y, s, { dir = 1, time = 0, walking = false, love = 0, hover = 5 } = {}) {
  const { pixels, colors, gait, tail, glow } = find(id)
  const float = gait === 'float' ? hover + Math.sin(time * 3) * Math.min(1.6, hover) : 0
  if (glow) light(c, x, y - (float + 6) * s, 13 * s, glow, 0.3)
  c.save()
  c.translate(x, y)
  c.scale(dir * s, s)
  if (tail)
    for (let i = 0; i < 6; i++) {
      const x = -4 - Math.round(Math.sin(i * 0.34) * 3),
        y = -i - 3 + Math.round((Math.sin(time * 5) * i) / 5)
      c.fillStyle = colors.k
      c.fillRect(x - 0.5, y - 0.5, 3, 3)
      c.fillStyle = i < 4 ? tail[0] : tail[1]
      c.fillRect(x, y, 2, 2)
    }
  const bob = walking
    ? Math.abs(Math.sin(time * (gait === 'hop' ? 9 : 12))) * (gait === 'hop' ? 5 : 2)
    : love > 0
      ? Math.sin(time * 8) ** 2 * 3
      : Math.sin(time * 3) * 0.25
  const width = pixels[0].length
  sprite(c, pixels, colors, -Math.floor(width / 2), -pixels.length - bob - float)
  c.restore()
}

// Follows its owner around the arcade. `kind` says which pet it is right now.
export function createPet(kind = () => 'cat') {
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
      c.fillStyle = '#090526ab'
      c.beginPath()
      c.ellipse(pet.x, pet.y, 10, 4, 0, 0, Math.PI * 2)
      c.fill()
      drawPet(c, kind(), pet.x, pet.y, 1.65, { dir: pet.dir, time: clock, walking: pet.walking, love })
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
export const petArt = pets
