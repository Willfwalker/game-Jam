// 13 by 13 pixel pieces: outline, body, shade, highlight.
const art = {
  p: [
    '.............',
    '.............',
    '.....kkk.....',
    '....khbbk....',
    '....kbbsk....',
    '....kbbsk....',
    '.....kkk.....',
    '....khbsk....',
    '.....kbk.....',
    '....khbsk....',
    '...khbbbsk...',
    '...kbbbssk...',
    '...kkkkkkk...',
  ],
  r: [
    '.............',
    '..kkk.k.kkk..',
    '..khkkkkksk..',
    '..khbbbbbsk..',
    '..kkbbbbskk..',
    '...khbbsk....',
    '...khbbbsk...',
    '...khbbbsk...',
    '...khbbbsk...',
    '..kkbbbbskk..',
    '..khbbbbbsk..',
    '..kbbbbbssk..',
    '..kkkkkkkkk..',
  ],
  n: [
    '....k..k.....',
    '...khkkbk....',
    '...khbbbskk..',
    '..khbkbbbssk.',
    '..khbbbbbbsk.',
    '.khbbbbbbbsk.',
    '.kbbkkbbbbsk.',
    '..kk.khbbbsk.',
    '....khbbbssk.',
    '...khbbbbsk..',
    '..khbbbbbssk.',
    '..kbbbbbsssk.',
    '..kkkkkkkkkk.',
  ],
  b: [
    '......k......',
    '.....khk.....',
    '....khbsk....',
    '...khbbksk...',
    '...khbkbsk...',
    '...khbbbsk...',
    '....kbbsk....',
    '...kkkkkkk...',
    '....khbsk....',
    '....khbsk....',
    '..kkhbbbskk..',
    '..kbbbbbssk..',
    '..kkkkkkkkk..',
  ],
  q: [
    '..k...k...k..',
    '.khk.khk.khk.',
    '..kk.kbk.kk..',
    '..khkkbkksk..',
    '..khbkbkbsk..',
    '..khbbbbbsk..',
    '...khbbbsk...',
    '...kkkkkkk...',
    '....khbsk....',
    '...khbbbsk...',
    '..khbbbbbsk..',
    '..kbbbbbssk..',
    '..kkkkkkkkk..',
  ],
  k: [
    '.....kkk.....',
    '....kkhkk....',
    '....khhhk....',
    '....kkhkk....',
    '..kkkkbkkkk..',
    '.khbbkbkbbsk.',
    '.khbbbbbbbsk.',
    '.khbbbbbbbsk.',
    '..khbbbbbsk..',
    '...kkkkkkk...',
    '..khbbbbbsk..',
    '..kbbbbbssk..',
    '..kkkkkkkkk..',
  ],
}
const colors = {
  w: { k: '#1c0f3d', b: '#ffe9c4', s: '#dba77f', h: '#ffffff' },
  b: { k: '#0d0522', b: '#46206e', s: '#2b1150', h: '#ff5fae' },
}
const cache = {}
export function piece(c, color, type, x, y, size) {
  const key = color + type
  if (!cache[key]) {
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = 13
    const p = canvas.getContext('2d')
    art[type].forEach((row, j) =>
      [...row].forEach((pixel, i) => {
        if (pixel === '.') return
        p.fillStyle = colors[color][pixel]
        p.fillRect(i, j, 1, 1)
      }),
    )
    cache[key] = canvas
  }
  c.imageSmoothingEnabled = false
  c.drawImage(cache[key], x, y, size, size)
}
