import assert from 'node:assert/strict'
import test from 'node:test'
import { machines } from '../src/arcade/cabinets.js'
import { createBonus } from '../src/games/bonus.js'
import { checkHeight } from '../src/milestones.js'
import { newRun, step } from '../src/physics.js'

test('every bonus cabinet has a game and a distinct route', () => {
  assert.equal(new Set(machines.map((m) => m.id)).size, machines.length)
  for (const m of machines) {
    if (['wipeout', 'dylan', 'ledge'].includes(m.id)) continue
    const game = createBonus(m, () => {})
    game.press(160)
    game.key('Space', true)
    game.release()
  }
})

test('height awards play once per threshold and get a longer chime at each level', () => {
  const state = { run: newRun(), level: 0, time: 0 }
  const notes = []
  const check = () => checkHeight(state, (hz) => notes.push(hz))
  state.run.grounded = false
  state.run.y = -249
  check()
  assert.equal(state.level, 0)
  for (const [index, height] of [250, 820, 1550, 2800].entries()) {
    state.run.y = -height
    check()
    check()
    assert.equal(state.level, index + 1)
    assert.equal(state.milestone.rank, index)
    assert.equal(notes.length, index + 2)
    notes.length = 0
  }
})

test('held acceleration changes the downhill push and dive, leaving coasting alone', () => {
  function simulate(acceleration, held, grounded) {
    const r = { ...newRun(), acceleration, held, grounded }
    if (!grounded) Object.assign(r, { vx: 700, y: -500 })
    for (let i = 0; i < 32; i++) step(r)
    return grounded ? r.speed : r.vy
  }
  for (const grounded of [true, false]) {
    assert.equal(simulate(0, false, grounded), simulate(3, false, grounded))
    const values = [0, 1, 2].map((a) => simulate(a, true, grounded))
    assert.ok(values[0] < values[1] && values[1] < values[2])
  }
})
