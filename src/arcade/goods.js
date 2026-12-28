// What the shop sells. The first thing on each shelf is free and everyone has it.
const shelf = (key, name, items) => ({
  key,
  name,
  items: items.map(([id, name, price]) => ({ id, name, price })),
})

export const shelves = [
  shelf('pet', 'PETS', [
    ['cat', 'CAT', 0],
    ['pup', 'PUP', 100],
    ['bunny', 'BUNNY', 150],
    ['frog', 'FROG', 250],
    ['penguin', 'PENGUIN', 400],
    ['slime', 'SLIME', 600],
    ['ghost', 'GHOST', 1000],
    ['dragon', 'DRAGON', 2000],
  ]),
  shelf('suit', 'SKINS', [
    ['none', 'MY FIT', 0],
    ['ninja', 'NINJA', 200],
    ['bones', 'BONES', 300],
    ['knight', 'KNIGHT', 450],
    ['astro', 'ASTRO', 600],
    ['robot', 'ROBOT', 800],
    ['wizard', 'WIZARD', 1200],
    ['royal', 'ROYAL', 2500],
  ]),
  shelf('trail', 'TRAILS', [
    ['none', 'NONE', 0],
    ['sparkle', 'SPARKLE', 150],
    ['bubbles', 'BUBBLES', 250],
    ['hearts', 'HEARTS', 350],
    ['fire', 'FIRE', 700],
    ['rainbow', 'RAINBOW', 1500],
  ]),
]
