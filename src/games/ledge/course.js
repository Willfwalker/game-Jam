import { randomStream } from '../../sky.js'

// One lane and one block are both 1 unit wide. Each map row is 2 units long
// at the opening pace, and stretches as the runner speeds up.
export const LANES = 7
const ROW = 2
const OPENING = 9
export const pace = (distance) => OPENING + 5 * (1 - Math.exp(-Math.max(0, distance) / 900))
const stretch = (distance) => ROW * (pace(distance) / OPENING) ** 0.85

// Maps read in the direction of travel, first row first.
//   .  void            0 1 2  solid block, by height
//   c  crumble         s  slime
//   p  post            b  bar to slide under
//   W  wall to run along
const cells = {
  0: { kind: 'solid', top: 0 },
  1: { kind: 'solid', top: 1 },
  2: { kind: 'solid', top: 2 },
  c: { kind: 'crumble', top: 0 },
  s: { kind: 'slime', top: 0 },
  p: { kind: 'post', top: 0 },
  b: { kind: 'bar', top: 0 },
  W: { kind: 'wall', top: 4.5 },
}
export const POWERS = ['wings', 'slow', 'fever', 'spare', 'magnet', 'moon', 'bridge']
export const canHold = (cell) => !!cell && cell.kind !== 'bar' && cell.kind !== 'wall'
// Lay a line of coins along one way through some rows, starting near a lane:
// low along the floor and under bars, in an arc over gaps, and beside walls.
export function layCoins(rows, lane) {
  const nearest = (row, test) => {
    const lanes = row.cells.flatMap((cell, i) => (cell && test(cell) ? [i] : []))
    return lanes.sort((a, b) => Math.abs(a - lane) - Math.abs(b - lane))[0]
  }
  const drop = (row, x, y) => {
    if (row.item && Math.abs(row.item.lane - x) < 0.6) return
    row.coins = [{ x, y, z: (row.z0 + row.z1) / 2 }]
  }
  let last
  rows.forEach((row, i) => {
    const next = nearest(row, canHold) ?? nearest(row, (cell) => cell.kind === 'bar')
    if (next === undefined) return
    const cell = row.cells[next]
    drop(row, next, cell.top + 0.5)
    const gap = last ? rows.slice(last.i + 1, i) : []
    const walled = gap.some((r) => nearest(r, (c) => c.kind === 'wall') !== undefined)
    for (const r of gap) {
      const wall = nearest(r, (c) => c.kind === 'wall')
      if (wall !== undefined) drop(r, wall + (wall > 3 ? -1 : 1), 1.4)
      if (walled) continue
      const t = ((r.z0 + r.z1) / 2 - last.row.z1) / (row.z0 - last.row.z1)
      const rise = (last.cell.kind === 'slime' ? 4.2 : 1.2) * 4 * t * (1 - t)
      const floor = last.cell.top + (cell.top - last.cell.top) * t
      drop(r, lane + (next - lane) * t, floor + 0.8 + rise)
    }
    lane = next
    last = { row, i, cell }
  })
}
export const powerUp = (row, lane, kind) => ({
  kind,
  lane,
  y: row.cells[lane].top + 0.9,
  z: (row.z0 + row.z1) / 2,
})
const pad = '0000000 0000000 0000000 '
const section = (name, tier, map) => ({ name, tier, rows: (pad + map).split(/\s+/) })

export const sections = [
  section(
    'stones',
    0,
    `....... .......
     000.000 000.000 000.000
     ....... .......
     .00000. .00000. .00000.
     ....... .......`,
  ),
  section(
    'steps',
    0,
    `....... .......
     .11111. .11111. .11111.
     .......
     ..222.. ..222.. ..222..
     ....... .......
     0000000 0000000
     ....... .......`,
  ),
  section(
    'fork',
    0,
    `00...00 00...00
     ....... .......
     00...00 00...00 00...00
     ....... .......
     .00.00. .00.00. .00.00.
     ....... .......`,
  ),
  section(
    'limbo',
    0,
    `0000000 bbbbbbb 0000000 0000000
     ....... .......
     0000000 0000000 bbb0bbb 0000000 0000000
     ....... .......`,
  ),
  section(
    'zigzag',
    1,
    `....... .......
     ..00... ..00... ..00...
     ....... .......
     ....00. ....00. ....00.
     ....... .......
     ..00... ..00... ..00...
     ....... .......`,
  ),
  section(
    'bounce',
    1,
    `....... .......
     .sssss. .sssss.
     ....... ....... ....... .......
     .22222. .22222. .22222. .22222.
     ....... .......`,
  ),
  section(
    'brittle',
    1,
    `....... .......
     .cc.cc. .cc.cc. .cc.cc. .cc.cc.
     ....... .......
     ..ccc.. ..ccc.. ..ccc.. ..ccc..
     ....... .......`,
  ),
  section(
    'side street',
    1,
    `....... .......
     ...W... ...W... ...W... ...W... ...W...
     ....... .......
     .00000. .00000. .00000.
     ....... .......`,
  ),
  section(
    'ducking',
    1,
    `..000.. ..000.. ..bbb.. ..000.. ..000..
     ....... .......
     ..000.. ..000.. ..bbb.. ..000.. ..000..
     ....... .......`,
  ),
  section(
    'long way',
    1,
    `....... ....... .......
     .00.00. .00.00. .00.00.
     ....... ....... .......
     ...0... ...0... ...0...
     ....... .......`,
  ),
  section(
    'posts',
    2,
    `....... .......
     .p.p.p. .p.p.p.
     ....... .......
     ..p.p.. ..p.p..
     ....... .......
     ...p... ...p...
     ....... .......`,
  ),
  section(
    'staircase',
    2,
    `....... .......
     .1...1. .1...1. .1...1.
     ....... .......
     ..2.2.. ..2.2.. ..2.2..
     ....... .......
     ...p... ...p...
     ....... .......`,
  ),
  section(
    'wall to wall',
    2,
    `....... .......
     .W...W. .W...W. .W...W. .W...W. .W...W.
     ....... .......
     ...W... ...W... ...W... ...W... ...W...
     ....... .......
     .00000. .00000. .00000.
     ....... .......`,
  ),
  section(
    'trampolines',
    2,
    `....... .......
     ..s.s.. ..s.s..
     ....... ....... ....... ....... .......
     .s...s. .s...s. .s...s.
     ....... ....... ....... ....... .......
     .00000. .00000. .00000. .00000.
     ....... .......`,
  ),
  section(
    'rotten bridge',
    2,
    `....... .......
     ...c... ...c... ...c... ...c...
     ....... .......
     .c...c. .c...c. .c...c. .c...c.
     ....... .......
     ...p... ...p...
     ....... .......`,
  ),
  section(
    'gauntlet',
    2,
    `...0... ...0... ...b... ...0... ...0...
     ....... .......
     ..c.c.. ..c.c.. ..c.c..
     ....... .......
     .s...s. .s...s.
     ....... ....... ....... .......
     ..222.. ..222.. ..222.. ..222..
     ....... .......`,
  ),
]

export function createCourse({ seed = 1, playlist, offset = 0 } = {}) {
  const random = randomStream(seed)
  // A stream of its own, so power-ups never change the layout.
  const luck = randomStream(seed + 7919)
  const rows = []
  let due = 70,
    lastPower
  let ids = 0,
    recent = []

  // Merge a lane's matching cells into one block, so a strip of crumble
  // gives way as a whole and an edge is only ever a real edge.
  function append(maps, mirror) {
    const length = stretch((rows.at(-1)?.z1 ?? 0) + offset)
    for (const map of maps) {
      const before = rows.at(-1)
      const z0 = before?.z1 ?? 0
      const row = { z0, z1: z0 + length, cells: [] }
      for (let lane = 0; lane < LANES; lane++) {
        const type = cells[map[mirror ? LANES - 1 - lane : lane]]
        const last = before?.cells[lane]
        const joined = type && last && last.kind === type.kind && last.top === type.top
        row.cells.push(type ? { ...type, id: joined ? last.id : ids++ } : null)
      }
      rows.push(row)
    }
  }
  function next() {
    if (playlist) return playlist.shift() ?? { rows: pad.trim().split(' ') }
    // Always open with plain gaps, to teach the jump.
    if (!recent.length) return (recent = [sections[0]])[0]
    const distance = rows.at(-1).z1
    const tier = distance < 170 ? 0 : distance < 560 ? 1 : 2
    // Keep a few easy sections in the late mix, as a breather.
    const pool = sections.filter(
      (s) => !recent.includes(s) && s.tier <= tier && (s.tier || !tier || random() < 0.4),
    )
    const pick = pool[Math.floor(random() * pool.length)]
    recent = [pick, ...recent].slice(0, 3)
    return pick
  }
  // Once one is due, float a power-up over some block of the newest section.
  function stock(from) {
    if (rows.at(-1).z1 < due) return
    const spots = []
    for (const row of rows.slice(from + 3))
      row.cells.forEach((cell, lane) => canHold(cell) && spots.push([row, lane]))
    const [row, lane] = spots[Math.floor(luck() * spots.length)]
    const kinds = POWERS.filter((kind) => kind !== lastPower)
    lastPower = kinds[Math.floor(luck() * kinds.length)]
    row.item = powerUp(row, lane, lastPower)
    due = row.z1 + 90 + luck() * 60
  }
  append(pad.trim().split(' '), false)
  append(pad.trim().split(' '), false)
  return {
    rows,
    extend(z) {
      while (rows.at(-1).z1 < z) {
        const from = rows.length
        append(next().rows, !playlist && random() < 0.5)
        if (playlist) continue
        stock(from)
        // The last pad row is where the first jump starts.
        if (luck() < 0.7) layCoins(rows.slice(from + 2), Math.floor(luck() * LANES))
      }
    },
  }
}
