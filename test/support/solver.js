import assert from 'node:assert/strict'
import test from 'node:test'
import { LANES, canHold, layCoins, powerUp, sections } from '../../src/games/ledge/course.js'
import { duck, jump, newRun, steer, step } from '../../src/games/ledge/run.js'

const moves = [
  () => {},
  (r) => jump(r, true),
  (r) => steer(r, -1),
  (r) => steer(r, 1),
  duck,
  (r) => jump(r, false),
]
const TICK = 8 // Physics steps between inputs: a human 15 a second.

// Search depth first for a way through, trying every input at each tick.
// Each distinct situation is only explored once, so a dead end is final.
export function beatable(section, lane, offset, flow, { spot, trail, power } = {}) {
  const first = newRun({ playlist: [section], offset })
  first.course.extend(400)
  const start = first.course.rows[6].z0
  const goal = first.course.rows[6 + section.rows.length].z0 + 1
  // With a spot given, the way through must also pick up a power-up there.
  // Slow-mo is the one that changes nothing in the physics itself.
  if (spot) {
    const row = { ...first.course.rows[6 + spot.row] }
    row.item = powerUp(row, spot.lane, 'slow')
    first.course.rows[6 + spot.row] = row
  }
  // Or follow a trail of coins, and pick up the given one.
  const rows = first.course.rows
  let coin
  if (trail) {
    const copies = rows.map((row) => ({ ...row }))
    layCoins(copies.slice(8, 6 + section.rows.length), trail.lane)
    const laid = copies.flatMap((row, i) => (row.coins ? [i] : []))
    const at = laid[trail.coin]
    if (at === undefined) return null
    rows[at] = copies[at]
    coin = { row: at, target: copies[at].coins[0] }
  }
  if (power) first[power] = Infinity
  Object.assign(first, { lane, x: lane, z: start + 0.01, row: 6, flow, flowUntil: Infinity })
  first.speed *= 1 + 0.02 * flow
  const seen = new Set()
  const stack = [[first, 0]]
  while (stack.length) {
    const [state, tick] = stack.pop()
    for (let i = moves.length - 1; i >= 0; i--) {
      const r = { ...state, touched: new Map(state.touched), taken: new Set(state.taken) }
      moves[i](r)
      r.steer = 0
      for (let n = 0; n < TICK; n++) step(r)
      if (r.over || (spot && !r.got && r.row > 6 + spot.row)) continue
      if (coin && !r.taken.size && r.row > coin.row) continue
      if (r.z > goal && r.grounded && (!spot || r.got)) return true
      const key = [
        tick,
        r.lane,
        !!r.got,
        r.taken.size,
        Math.round(r.x * 3),
        Math.round(r.y * 4),
        Math.round(r.vy),
        r.wall,
        r.grounded,
        r.slide > 0,
        r.held && r.cut,
        r.wishUntil > r.time ? r.wish : 0,
      ].join()
      if (seen.has(key)) continue
      seen.add(key)
      stack.push([r, tick + 1])
    }
  }
  return false
}

export function proveSections(tier) {
  for (const s of sections.filter((s) => s.tier === tier))
    test(`${s.name} can be beaten from every lane, at any pace, with or without flow`, () => {
      const failed = []
      for (const offset of [0, 700, 6000])
        for (const flow of [0, 10])
          for (let lane = 0; lane < LANES; lane++)
            if (!beatable(s, lane, offset, flow)) failed.push({ offset, flow, lane })
      assert.deepEqual(failed, [])
    })
  for (const s of sections.filter((s) => s.tier === tier))
    test(`${s.name} can be beaten while picking up a power-up from any of its blocks`, () => {
      const course = newRun({ playlist: [s] }).course
      course.extend(400)
      const failed = []
      for (let row = 3; row < s.rows.length; row++)
        for (let lane = 0; lane < LANES; lane++)
          if (canHold(course.rows[6 + row].cells[lane]))
            for (const offset of [0, 6000])
              if (!beatable(s, 3, offset, 0, { spot: { row, lane } })) failed.push({ offset, row, lane })
      assert.deepEqual(failed, [])
    })
  for (const s of sections.filter((s) => s.tier === tier)) {
    test(`${s.name} never asks for an impossible coin`, () => {
      const failed = []
      for (const offset of [0, 6000])
        for (const lane of [0, 2, 3, 5]) {
          let coin = 0
          for (let found; (found = beatable(s, 3, offset, 0, { trail: { lane, coin } })) !== null; coin++)
            if (!found) failed.push({ offset, lane, coin })
          assert.ok(coin > 3)
        }
      assert.deepEqual(failed, [])
    })
    test(`${s.name} can be beaten on the moon and on a skywalk`, () => {
      const failed = []
      for (const power of ['moon', 'bridge'])
        for (const offset of [0, 6000])
          for (const flow of [0, 10])
            for (let lane = 0; lane < LANES; lane++)
              if (!beatable(s, lane, offset, flow, { power })) failed.push({ power, offset, flow, lane })
      assert.deepEqual(failed, [])
    })
  }
}
