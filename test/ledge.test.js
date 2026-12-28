import assert from 'node:assert/strict'
import test from 'node:test'
import { LANES, POWERS, canHold, powerUp, sections } from '../src/games/ledge/course.js'
import {
  FUSE,
  LASTS,
  MAX_FLOW,
  STEP,
  duck,
  jump,
  multiplier,
  newRun,
  release,
  steer,
  step,
  tempo,
} from '../src/games/ledge/run.js'

const flat = { rows: Array(40).fill('0000000') }
const course = (map) => ({ playlist: [{ rows: map.split(/\s+/) }] })
function until(run, done, log = []) {
  for (let i = 0; i < 2000 && !run.over && !done(run); i++) step(run, (...e) => log.push(e))
  return log
}

test('every section is well formed', () => {
  for (const s of sections)
    for (const row of s.rows) assert.match(row, new RegExp(`^[.012cspbW]{${LANES}}$`), s.name)
})

test('the endless course only repeats after a break and never runs out', () => {
  const run = newRun({ seed: 5 })
  run.course.extend(3000)
  assert.ok(run.course.rows.at(-1).z1 >= 3000)
  run.course.rows.reduce((a, b) => (assert.equal(a.z1, b.z0), b))
})

test('a tap hops, a hold jumps higher, and a duck cuts either short', () => {
  const peak = (act) => {
    const run = newRun({ playlist: [flat] })
    act(run)
    let top = 0
    until(run, (r) => ((top = Math.max(top, r.y)), r.grounded))
    return { top, time: run.time }
  }
  const hop = peak((r) => jump(r, false))
  const full = peak((r) => jump(r, true))
  assert.ok(hop.top > 0.5 && full.top > hop.top * 2)
  const cut = peak((r) => {
    jump(r, true)
    until(r, (r) => r.time > 0.2)
    release(r)
    duck(r)
  })
  assert.ok(cut.time < full.time / 2)
})

test('a single jump can cross the whole course', () => {
  const run = newRun({ playlist: [flat] })
  jump(run)
  Object.assign(run, { lane: 0, x: 0 })
  steer(run, 1)
  until(run, (r) => r.x === LANES - 1)
  assert.ok(!run.grounded)
})

test('only a jump from the lip builds flow', () => {
  const map = '....... ....... 0000000 0000000 0000000'
  for (const [margin, flow] of [
    [3, 0],
    [0.6, 1],
  ]) {
    const run = newRun(course(map))
    const lip = run.course.rows[5].z1
    until(run, (r) => r.z > lip - margin)
    jump(run)
    assert.equal(run.flow, flow)
    until(run, (r) => r.grounded)
    assert.equal(run.over, null)
  }
})

test('bars stop a standing runner but not a sliding one', () => {
  for (const slides of [false, true]) {
    const run = newRun(course('bbbbbbb 0000000 0000000'))
    const bar = run.course.rows[6].z0
    until(run, (r) => r.z > bar - 1)
    if (slides) duck(run)
    until(run, (r) => r.z > bar + 1)
    assert.equal(run.over, slides ? null : 'BONK')
  }
})

test('crumble drops a runner who stays on it', () => {
  const run = newRun(course(Array(8).fill('ccccccc').join(' ')))
  until(run, (r) => r.z > r.course.rows[6].z0)
  const lit = run.time
  until(run, (r) => !r.grounded)
  assert.ok(Math.abs(run.time - lit - FUSE) < 3 * STEP)
  until(run, () => false)
  assert.equal(run.over, 'MISSED IT')
})

test('a wall carries the runner over a gap that no jump clears', () => {
  const run = newRun(course('....... ' + '...W... '.repeat(6) + '0000000 0000000 0000000'))
  steer(run, -1)
  steer(run, 0)
  const lip = run.course.rows[5].z1
  until(run, (r) => r.z > lip - 0.5)
  jump(run)
  until(run, (r) => r.time > 1.2)
  steer(run, 1)
  steer(run, 0)
  const log = until(run, (r) => r.z > lip + 11)
  assert.ok(log.some(([kind]) => kind === 'wall') || run.wall)
  jump(run)
  assert.equal(run.lane, 1)
  until(run, (r) => r.grounded)
  assert.equal(run.over, null)
})

function give(run, kind) {
  const row = run.course.rows[run.row + 1]
  row.item = powerUp(row, run.lane, kind)
  until(run, (r) => r.got)
  assert.ok(run.got)
}

test('power-ups turn up steadily, on real blocks', () => {
  const { course } = newRun({ seed: 9 })
  course.extend(4000)
  const items = course.rows.filter((row) => row.item)
  assert.deepEqual(new Set(items.map((row) => row.item.kind)), new Set(POWERS))
  items.forEach(({ item, cells }, i) => {
    assert.ok(canHold(cells[item.lane]))
    if (!i) return assert.ok(item.z < 150)
    const gap = item.z - items[i - 1].item.z
    assert.ok(gap > 50 && gap < 240, `gap of ${gap}`)
  })
})

test('wings give one more jump per leap, but not to a press meant for the landing', () => {
  const run = newRun({ playlist: [flat] })
  give(run, 'wings')
  jump(run)
  until(run, (r) => r.vy < 0)
  jump(run)
  assert.ok(run.vy > 0)
  until(run, (r) => r.vy < 0)
  jump(run)
  assert.ok(run.vy < 0)
  until(run, (r) => r.grounded)
  run.buffer = 0
  jump(run)
  until(run, (r) => r.vy < 0 && r.y < 0.5)
  jump(run)
  assert.ok(run.vy < 0 && run.buffer > 0 && run.flaps === 1)
})

test('fever fills flow and doubles the score, then both wear off', () => {
  const run = newRun({ playlist: [flat] })
  give(run, 'fever')
  assert.equal(multiplier(run), 12)
  run.course.extend(400)
  until(run, (r) => r.time > r.fever + 0.1)
  assert.ok(multiplier(run) <= 6 && run.flow < MAX_FLOW)
})

test('slow-mo eases back to full speed', () => {
  const run = newRun({ playlist: [flat] })
  assert.equal(tempo(run), 1)
  give(run, 'slow')
  assert.ok(Math.abs(tempo(run) - 0.6) < 1e-9)
  until(run, (r) => r.slow - r.time < 0.3)
  assert.ok(tempo(run) > 0.75 && tempo(run) < 0.85)
})

test('a spare life saves any crash once, and lands on safe ground', () => {
  for (const [map, reason] of [
    ['....... '.repeat(9), 'MISSED IT'],
    ['0000000 2222222 2222222 2222222', 'SPLAT'],
    ['0000000 bbbbbbb 0000000', 'BONK'],
  ]) {
    const run = newRun({ playlist: [1, 2, 3, 4, 5].map(() => ({ rows: ('0000000 '.repeat(3) + map).trim().split(/\s+/) })) })
    run.course.extend(300)
    give(run, 'spare')
    const log = until(run, (r) => r.rescue)
    assert.ok(log.some(([kind]) => kind === 'rescue'))
    const { score } = run
    until(run, (r) => !r.rescue)
    assert.equal(run.over, null)
    assert.equal(run.score, score)
    assert.ok(run.grounded && run.y === 0 && !run.spare)
    until(run, () => false)
    assert.equal(run.over, reason)
  }
})

test('a random player who is saved over and over never gets stuck', () => {
  for (let seed = 1; seed <= 20; seed++) {
    const run = newRun({ seed })
    let saves = 0
    for (let i = 0; i < 12000; i++) {
      run.spare = true
      if (i % 9 === 0) [jump, duck, (r) => steer(r, 1), (r) => steer(r, -1)][(i * seed * 7 + (i >> 5)) % 4](run)
      step(run, (kind) => kind === 'rescue' && saves++)
      run.course.extend(run.z + 100)
      assert.equal(run.over, null)
    }
    assert.ok(saves && run.z > 600)
  }
})

test('coins count and score, and a hundred buy a spare life', () => {
  const run = newRun({ playlist: [flat] })
  run.course.extend(700)
  for (const row of run.course.rows) row.coins = [{ x: 3, y: 0.5, z: (row.z0 + row.z1) / 2 }]
  until(run, (r) => r.coins === 99)
  assert.ok(!run.spare)
  const log = until(run, (r) => r.coins === 100)
  assert.ok(run.spare && run.taken.size === 100)
  assert.ok(log.some(([kind, data]) => kind === 'power' && data === 'spare'))
})

test('coins out of reach need a magnet', () => {
  for (const kind of ['slow', 'magnet']) {
    const run = newRun({ playlist: [flat] })
    give(run, kind)
    run.course.rows[run.row + 3].coins = [{ x: 6, y: 2.5, z: run.course.rows[run.row + 3].z0 + 1 }]
    until(run, (r) => r.z > r.course.rows[8].z0)
    assert.equal(run.coins, kind === 'magnet' ? 1 : 0)
  }
})

test('the moon makes jumps longer', () => {
  const airtime = (moon) => {
    const run = Object.assign(newRun({ playlist: [flat] }), { moon })
    jump(run)
    until(run, (r) => r.grounded)
    return run.time
  }
  assert.ok(airtime(9) > airtime(0) * 1.5)
})

test('a skywalk floors the void, and waits for real floor before it goes', () => {
  const run = newRun(course('....... '.repeat(40) + '0000000 0000000 0000000 .......'))
  run.course.extend(200)
  give(run, 'bridge')
  const void0 = run.course.rows[46].z0
  until(run, (r) => r.z > void0 - 1)
  assert.ok(run.time > LASTS.bridge + 1 && run.grounded && run.y === 0)
  until(run, (r) => !r.bridge)
  assert.equal(run.over, null)
  assert.ok(run.z >= void0)
})
