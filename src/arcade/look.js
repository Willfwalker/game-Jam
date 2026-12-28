import { ink } from './art.js'
import { shelves } from './goods.js'
import { findSuit } from './suits.js'

// How the player looks: the choices, the sprites they swap in, and the saved form.
// The first choice in each list is the original character.
const colour = (key, letters, options) => ({
  key,
  options: options.map(([id, ...shades]) => ({
    id,
    swatch: shades[0],
    colors: Object.fromEntries(letters.map((letter, i) => [letter, shades[i]])),
  })),
})

// Letters: r d h hat, j l hair, s o skin, b t jacket, e tee, n trousers, q shoes, k outline.
const short = [
  '.....kkkkkkk......',
  '...kkjjjjjjjkk....',
  '..kjjlljjjjjjjk...',
  '..kjljjjjjjjjjjk..',
  '..kjjjjjjjjjjjjk..',
  '..kjjjjjjjjjssjk..',
  '..kjjjsjjsssssk...',
  '..kjjjssssssssk...',
  '..kjjskswsskssk...',
  '..ksssksssskskk...',
  '...ksssssssssksk..',
  '...kksssoossskk...',
]
const shortBack = [
  ...short.slice(0, 5),
  '..kjjjjjjjjjjjk...',
  '..kjjjjjjjjjjjk...',
  '..kjjjjjjjjjjjk...',
  '..ksjjjjjjjjjsk...',
  '..kssjjjjjjjssk...',
  '...kjjjjjjjjjk....',
  '....kkkkkkkkk.....',
]
// Rows replaced on another head, starting at a given row.
const patch = (rows, start, lines) => [
  ...rows.slice(0, start),
  ...lines,
  ...rows.slice(start + lines.length),
]
const cap = patch(short, 0, [
  '.....kkkkkkkk.....',
  '....krrrrrrrrk....',
  '...krhhrrrrrrrk...',
  '...krhrrrrwrrrk...',
  '...krrrrrrwrrrk...',
  '..krrrdddddddddk..',
  '..kjddrrrrrrrrrrk.',
])
const beanie = [
  '......kwwwk.......',
  '....kkwwwwwkk.....',
  '...krrrrrrrrrk....',
  '..krhhrrrrrrrrk...',
  '..krhrrrrrrrrrrk..',
  '..kdddddddddddddk.',
  '..krdrdrdrdrdrdrk.',
]
const phones = [
  '....kkkkkkkkk.....',
  '...krrrrrrrrrk....',
  '..krhjjjjjjjjrk...',
  '..krjjljjjjjjjjk..',
  '..krjjjjjjjjjjjk..',
]
const curls = [
  '....kkkkkkkkkk....',
  '..kkjjjjjjjjjjkk..',
  '.kjjlljjjjjjjjjjk.',
  'kjjljjjjljjjjjjjjk',
  'kjjjjjjjjjjjljjjjk',
  'kjjljjjjjjjjjjjjjk',
]
const styles = [
  {
    id: 'cap',
    hat: true,
    front: cap,
    back: patch(shortBack, 0, [
      ...cap.slice(0, 5),
      '..krrrddddddddk...',
      '..kjddkkkkkkddk...',
      '..kjjjjjttjjjjk...',
    ]),
  },
  { id: 'beanie', hat: true, front: patch(short, 0, beanie), back: patch(shortBack, 0, beanie) },
  { id: 'short', front: short, back: shortBack },
  {
    id: 'bob',
    front: patch(short, 6, [
      '.kjjjjsjjssssjjk..',
      '.kjjjjssssssssjk..',
      '.kjjjskswsskssjk..',
      '.kjjjsksssskssjk..',
      '.kjjjssssssssjjk..',
      '.kjjkksssoosskjk..',
    ]),
    back: patch(shortBack, 6, [
      '.kjjjjjjjjjjjjjk..',
      '.kjjjjjjjjjjjjjk..',
      '.kjjljjjjjjjjjjk..',
      '.kjjljjjjjjjjjjk..',
      '.kjjjjjjjjjjjjjk..',
      '.kkjjjjjjjjjjjkk..',
    ]),
  },
  {
    id: 'pony',
    hat: true,
    front: patch(short, 4, [
      '.krjjjjjjjjjjjjk..',
      'kjkjjjjjjjjjssjk..',
      'kjkjjjsjjsssssk...',
      'kjkjjjssssssssk...',
      'kjkjjskswsskssk...',
      '.kksssksssskskk...',
    ]),
    back: patch(shortBack, 4, [
      '..kjjjjrrrjjjjk...',
      '..kjjjkjljkjjjk...',
      '..kjjjkjljkjjjk...',
      '..kjjjkjljkjjjk...',
      '..ksjjkjljkjjsk...',
      '..kssjkjljkjssk...',
      '...kjjkjjjkjjk....',
      '....kkkkjkkkk.....',
    ]),
  },
  {
    id: 'curls',
    front: patch(short, 0, [
      ...curls,
      'kjjjjjjjssssssjjjk',
      'kjjjjjssssssssjjk.',
      '.kjjjskswsskssjk..',
    ]),
    back: patch(shortBack, 0, [
      ...curls,
      'kjjjjjjjjjjjjjjjjk',
      'kjjjljjjjjjjljjjk.',
      '.kjjjjjjjjjjjjjk..',
    ]),
  },
  {
    id: 'phones',
    hat: true,
    front: patch(patch(short, 0, phones), 7, [
      '.krrhjssssssssk...',
      '.krrrdkswsskssk...',
      '.krrrdksssskskk...',
    ]),
    back: patch(patch(shortBack, 0, phones), 7, [
      '.krrjjjjjjjjjrrk..',
      '.krrjjjjjjjjjrrk..',
      '.krrjjjjjjjjjrrk..',
    ]),
  },
]

// Drawn over the front of the head, from the row given.
const faces = [
  { id: 'plain', row: 0, pixels: [] },
  {
    id: 'glasses',
    row: 7,
    pixels: ['.....ggg..ggg', '.....g.gggg.g', '.....g.g..g.g', '.....ggg..ggg'],
  },
  { id: 'shades', row: 8, pixels: ['.....kkkkkkkkk', '.....kckk.kckk'] },
  { id: 'blush', row: 10, pixels: ['.....pp....pp'] },
]

export const choices = [
  { key: 'style', options: styles },
  colour('hat', ['r', 'd', 'h'], [
    ['red', '#ff304f', '#a11648', '#ff8898'],
    ['orange', '#ff8b2e', '#b0451d', '#ffc27d'],
    ['yellow', '#ffd23b', '#b9791b', '#fff2a1'],
    ['green', '#35d07f', '#14796a', '#a0f5b9'],
    ['blue', '#2fa4ff', '#1a53b3', '#a0dcff'],
    ['purple', '#9a5cff', '#5628a8', '#d2b3ff'],
    ['pink', '#ff6cc4', '#a92b87', '#ffc0e8'],
    ['black', '#3f3a5c', '#211c3a', '#817aa8'],
  ]),
  colour('hair', ['j', 'l'], [
    ['navy', '#343192', '#5a58c9'],
    ['black', '#2a2233', '#574a69'],
    ['brown', '#6b3d2b', '#a0643f'],
    ['ginger', '#d9622b', '#ff9a55'],
    ['blonde', '#efc052', '#fff0a0'],
    ['silver', '#b9bdd6', '#f2f4ff'],
    ['pink', '#f05aae', '#ffaad8'],
    ['mint', '#26bfa5', '#8df5dc'],
  ]),
  colour('skin', ['s', 'o'], [
    ['peach', '#ffbf85', '#c96757'],
    ['porcelain', '#ffdcc0', '#d9807a'],
    ['honey', '#e8a565', '#a9563f'],
    ['tan', '#c98350', '#8b4334'],
    ['brown', '#9a5b39', '#602c2a'],
    ['deep', '#6e3d2c', '#3f1c20'],
    ['alien', '#8fdc7a', '#3f8a5a'],
    ['robot', '#a9b8d6', '#5a6a95'],
  ]),
  { key: 'face', options: faces },
  colour('jacket', ['b', 't'], [
    ['navy', '#343192', '#59cbff'],
    ['red', '#c22747', '#ffb3a1'],
    ['orange', '#d9682a', '#ffd98a'],
    ['green', '#1f8a5b', '#a5f5a0'],
    ['teal', '#14889c', '#8bfff0'],
    ['purple', '#7a35c4', '#ff9df0'],
    ['pink', '#e04a9a', '#ffd0ee'],
    ['grey', '#5b5778', '#d8d4ee'],
  ]),
  colour('tee', ['e'], [
    ['red', '#ff304f'],
    ['orange', '#ff8b2e'],
    ['yellow', '#ffd23b'],
    ['green', '#35d07f'],
    ['blue', '#2fa4ff'],
    ['purple', '#9a5cff'],
    ['pink', '#ff6cc4'],
    ['black', '#2b2640'],
  ]),
  colour('pants', ['n'], [
    ['navy', '#242051'],
    ['denim', '#3866b0'],
    ['grey', '#6a6685'],
    ['khaki', '#a88655'],
    ['green', '#2b6b4c'],
    ['red', '#94263f'],
    ['purple', '#5e2f96'],
    ['white', '#d9d5ea'],
  ]),
  colour('shoes', ['q'], [
    ['white', '#fff8eb'],
    ['red', '#ff304f'],
    ['yellow', '#ffd23b'],
    ['green', '#35d07f'],
    ['blue', '#2fa4ff'],
    ['pink', '#ff6cc4'],
    ['purple', '#9a5cff'],
    ['grey', '#7d7899'],
  ]),
]

const option = (row, id) => row.options.find((o) => o.id === id) ?? row.options[0]
// Anything unknown, from an old save or a damaged one, falls back to the original.
// A look also carries what the shop sells: a pet, a skin and a trail.
const goods = shelves.map(({ key, items }) => ({ key, options: items }))
const clean = (value) =>
  Object.fromEntries([...choices, ...goods].map((row) => [row.key, option(row, value?.[row.key]).id]))
export const original = clean()
export function parseLook(saved) {
  try {
    return clean(JSON.parse(saved))
  } catch {
    return original
  }
}
export const randomLook = (random = Math.random) =>
  clean(
    Object.fromEntries(
      choices.map(({ key, options }) => [key, options[Math.floor(random() * options.length)].id]),
    ),
  )
export const wearsHat = (look) => Boolean(findSuit(look.suit) || option(choices[0], look.style).hat)
// The closet's clothes go on instead of a skin. The pet and the trail stay.
export const dress = (look, clothes) => ({ ...clothes, pet: look.pet, trail: look.trail, suit: 'none' })

const made = new WeakMap()
export function outfit(look) {
  let result = made.get(look)
  if (!result) {
    const colors = { k: ink, w: '#fff8eb', g: '#ffe9a0', c: '#58ffed', p: '#ff7d8e' }
    for (const row of choices) Object.assign(colors, option(row, look[row.key]).colors)
    const suit = findSuit(look.suit)
    if (suit) {
      result = { head: suit.front, back: suit.base, colors: { ...colors, ...suit.colors } }
      made.set(look, result)
      return result
    }
    const { front, back } = option(choices[0], look.style)
    const face = option(choices[4], look.face)
    const head = front.map((line, i) => {
      const over = face.pixels[i - face.row] ?? ''
      return [...line].map((p, j) => (over[j] && over[j] !== '.' ? over[j] : p)).join('')
    })
    result = { head, back, colors }
    made.set(look, result)
  }
  return result
}
