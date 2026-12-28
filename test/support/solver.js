import assert from 'node:assert/strict'
import test from 'node:test'
import { LANES, sections } from '../../src/games/ledge/course.js'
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
export function beatable(section, lane, offset, flow) {
  const first = newRun({ playlist: [section], offset })
  first.course.extend(400)
  const start = first.course.rows[6].z0
  const goal = first.course.rows[6 + section.rows.length].z0 + 1
  Object.assign(first, { lane, x: lane, z: start + 0.01, row: 6, flow, flowUntil: Infinity })
  first.speed *= 1 + 0.02 * flow
  const seen = new Set()
  const stack = [[first, 0]]
  while (stack.length) {
    const [state, tick] = stack.pop()
    for (let i = moves.length - 1; i >= 0; i--) {
      const r = { ...state, touched: new Map(state.touched) }
      moves[i](r)
      r.steer = 0
      for (let n = 0; n < TICK; n++) step(r)
      if (r.over) continue
      if (r.z > goal && r.grounded) return true
      const key = [
        tick,
        r.lane,
        Math.round(r.x * 3),
        Math.round(r.y * 4),
        Math.round(r.vy),
        r.shifts,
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
}
