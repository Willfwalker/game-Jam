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
  const rows = []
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
  append(pad.trim().split(' '), false)
  append(pad.trim().split(' '), false)
  return {
    rows,
    extend(z) {
      while (rows.at(-1).z1 < z) append(next().rows, !playlist && random() < 0.5)
    },
  }
}
