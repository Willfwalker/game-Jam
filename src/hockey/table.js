import { character, ink, light } from '../arcade/art.js'
import { outfit, parseLook } from '../arcade/look.js'

const visitors = [
  { style: 'pony', hair: 'mint', skin: 'tan', jacket: 'teal', tee: 'yellow', pants: 'denim' },
  { style: 'short', hair: 'pink', skin: 'honey', face: 'shades', jacket: 'pink', tee: 'black', pants: 'purple' },
].map((look) => outfit(parseLook(JSON.stringify(look))))

function rect(c, x, y, w, h, color) {
  c.fillStyle = color
  c.fillRect(x, y, w, h)
}
function mallet(c, x, y, color, shade) {
  rect(c, x - 5, y - 3, 10, 6, ink)
  rect(c, x - 4, y - 2, 8, 4, shade)
  rect(c, x - 4, y - 2, 8, 2, color)
  rect(c, x - 2, y - 6, 4, 5, ink)
  rect(c, x - 1, y - 5, 2, 3, color)
}

// An air hockey table seen from its side. The ends fill up with the people who are really playing.
export function hockeyTable(c, o, t, selected, seats) {
  c.save()
  c.translate(o.x, o.y)
  rect(c, -58, -4, 116, 8, '#0d052988')
  light(c, 0, -30, 68, o.accent, selected ? 0.42 : 0.2)
  if (seats > 0) character(c, { x: -70, y: -7, facing: 1 }, t, true, visitors[0])
  if (seats > 1) character(c, { x: 70, y: -7, facing: -1 }, t, true, visitors[1])
  for (const x of [-48, 38]) {
    rect(c, x, -16, 10, 17, ink)
    rect(c, x + 1, -16, 4, 15, '#8d6bd0')
  }
  // The cabinet below the playing surface.
  rect(c, -59, -46, 118, 34, ink)
  rect(c, -58, -23, 116, 10, '#4a2f8e')
  rect(c, -58, -23, 58, 2, '#58ffed')
  rect(c, 0, -23, 58, 2, '#ff5fae')
  for (let i = 0; i < 9; i++) {
    const on = Math.floor(t * 5) % 9 === i
    rect(c, -50 + i * 12, -18, 4, 2, on ? '#ffe864' : '#8d6bd0')
  }
  rect(c, -58, -45, 116, 22, selected ? '#fffbd9' : '#a87bff')
  rect(c, -55, -43, 110, 18, '#efe9ff')
  for (let x = -50; x < 54; x += 8) for (let y = -41; y < -26; y += 5) rect(c, x, y, 1, 1, '#c9bdf0')
  rect(c, -1, -43, 2, 18, '#7a3df0')
  rect(c, -58, -38, 4, 8, ink)
  rect(c, 54, -38, 4, 8, ink)
  const playing = seats > 1
  const swing = Math.abs(((t * 0.9) % 2) - 1),
    lift = Math.sin(t * 2.3) * 5
  mallet(c, -43, -33 + (playing ? lift : 0), '#58ffed', '#0f7f91')
  mallet(c, 43, -33 - (playing ? lift : 0), '#ff5fae', '#8d2470')
  const x = playing ? -34 + swing * 68 : 12,
    y = playing ? -34 + lift : -31
  rect(c, x - 3, y - 2, 6, 4, ink)
  rect(c, x - 2, y - 1, 4, 2, '#ff7a1a')
  c.restore()
}
