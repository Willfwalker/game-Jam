import { ink, light, sprite, text } from '../arcade/art.js'

function rect(c, x, y, w, h, color) {
  c.fillStyle = color
  c.fillRect(x, y, w, h)
}
function stool(c, x) {
  rect(c, x - 3, -13, 6, 12, ink)
  rect(c, x - 2, -13, 2, 11, '#a895cf')
  rect(c, x - 9, -3, 18, 4, ink)
  rect(c, x - 10, -17, 20, 6, ink)
  rect(c, x - 9, -16, 18, 3, '#ff497c')
  rect(c, x - 9, -16, 18, 1, '#ff9fb4')
}
// In profile, with one arm resting on the board.
const player = [
  '...kkkkkk.....',
  '..khhhhhhk....',
  '.khhhhhhhhk...',
  '.khhhhhhssk...',
  '.khhhhssssk...',
  '.khhssssksk...',
  '.khhsssskssk..',
  '..khssssssk...',
  '...kssssssk...',
  '...kkssskk....',
  '..kwaaaak.....',
  '.kwaaaaabk....',
  '.kwaaaaabkkk..',
  '.kaaaaaaaaask.',
  '.kaabbaaaassk.',
  '.kaabbbbkkkk..',
  '.kaaaabk......',
  '.kppppppppk...',
  '.kppppppppk...',
  '..kkkkkkppk...',
  '.......kppk...',
  '.......kwwwk..',
  '.......kkkkk..',
]
function sitter(c, x, dir, coat, bob) {
  c.save()
  c.translate(x, 0)
  c.scale(dir, 1)
  const body = player.slice(0, 17),
    size = 1.75
  const palette = { k: ink, s: '#ffbf85', p: '#2b2560', w: '#fff3dc', ...coat }
  sprite(c, player.slice(17), palette, -10, -17, size * 0.95)
  sprite(c, body, palette, -10, -17 - body.length * size + 1 + bob, size)
  c.restore()
}

// The seats fill up with the people who are really at the table.
export function chessTable(c, o, t, selected, seats) {
  c.save()
  c.translate(o.x, o.y)
  rect(c, -40, -3, 80, 7, '#0d052988')
  light(c, 0, -30, 46, o.accent, selected ? 0.42 : 0.2)
  stool(c, -30)
  stool(c, 30)
  const bob = Math.round(Math.sin(t * 2.2))
  if (seats > 0) sitter(c, -30, 1, { a: '#00a5b8', b: '#12607f', h: '#ff8b3d' }, Math.min(0, bob))
  if (seats > 1) sitter(c, 30, -1, { a: '#e04a9a', b: '#8d2470', h: '#6a3fc4' }, Math.min(0, -bob))
  rect(c, -5, -22, 10, 20, ink)
  rect(c, -3, -22, 3, 20, '#8d6bd0')
  rect(c, -13, -4, 26, 6, ink)
  rect(c, -12, -3, 24, 2, '#8d6bd0')
  // The board, seen from the same angle as the rest of the furniture.
  rect(c, -23, -43, 46, 25, ink)
  rect(c, -22, -42, 44, 19, selected ? '#fffbd9' : '#d58a4b')
  rect(c, -22, -23, 44, 4, '#7c3f38')
  for (let i = 0; i < 8; i++)
    for (let j = 0; j < 8; j++)
      rect(c, -20 + i * 5, -41 + j * 2.1, 5, 2.1, (i + j) % 2 ? '#6645ad' : '#e6d9ff')
  for (const [i, j, h, dark] of [
    [0, 0, 6, 1], [2, 0, 5, 1], [3, 0, 8, 1], [4, 1, 7, 1], [6, 0, 5, 1], [7, 1, 4, 1], [3, 3, 4, 1],
    [1, 6, 4, 0], [4, 4, 4, 0], [5, 5, 5, 0], [3, 7, 8, 0], [4, 7, 7, 0], [0, 7, 6, 0], [7, 7, 6, 0],
  ]) {
    const x = -19 + i * 5,
      y = -39 + j * 2.1
    rect(c, x - 0.5, y - h, 4, h + 0.5, ink)
    rect(c, x, y - h + 0.5, 3, h - 0.5, dark ? '#7b2f9e' : '#fff0cd')
    rect(c, x, y - h + 0.5, 1, h - 0.5, dark ? '#ff6db4' : '#ffffff')
  }
  c.restore()
}

export function chessBadge(c, o, t, label) {
  const y = o.top - 9 + Math.sin(t * 4),
    w = label.length * 6 + 10
  rect(c, o.x - w / 2 - 1, y - 6, w + 2, 12, ink)
  rect(c, o.x - w / 2, y - 5, w, 10, '#58ffed')
  rect(c, o.x - 3, y + 5, 6, 2, '#58ffed')
  text(c, label, o.x, y, 6, '#152052')
}
