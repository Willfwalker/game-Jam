import assert from 'node:assert/strict'
import test from 'node:test'
import { LANES, sections } from '../src/games/ledge/course.js'
import { FUSE, STEP, duck, jump, newRun, release, steer, step } from '../src/games/ledge/run.js'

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

test('only two lanes can be crossed in the air', () => {
  const run = newRun({ playlist: [flat] })
  jump(run)
  for (let i = 0; i < 4; i++) steer(run, 1)
  assert.equal(run.lane, 5)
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
