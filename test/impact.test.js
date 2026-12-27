import assert from 'node:assert/strict'
import test from 'node:test'
import { newRun, step, STEP, terrain } from '../src/physics.js'

// End the next physics step at the same spot for each incoming velocity.
function land(x, vx, vy, overrides = {}) {
  const run = {
    ...newRun(),
    x: x - vx * STEP,
    y: terrain(x).y - vy * STEP,
    grounded: false,
    flight: 0.5,
    lift: 200,
    apex: -100,
    vx,
    vy,
    ...overrides,
  }
  let crash
  step(run, (kind, data) => {
    if (kind === 'crash') crash = data
  })
  assert.ok(run.over || run.grounded)
  assert.equal(run.over, Boolean(crash))
  return crash
}

test('a hard head-on impact gives the same outcome across altitude, launch and input states', () => {
  for (const apex of [-200, 30]) {
    for (const lift of [0, 200]) {
      for (const held of [false, true]) {
        const crash = land(360, 920, 1200, { apex, lift, held })
        assert.ok(crash.impact > crash.glide)
        assert.ok(crash.angle > 80 && crash.angle < 90)
        assert.equal(crash.slope, terrain(360).slope)
      }
    }
  }
})

test('a soft bump or fast glancing contact on the same uphill is survivable', () => {
  assert.equal(land(360, 460, 600), undefined)
  assert.equal(land(360, 2300, 140), undefined)
  assert.ok(land(360, 920, 1200))
})

test('high-speed dives can still land on a downhill or at the bowl bottom', () => {
  assert.equal(land(850, 1350, 3900), undefined)
  assert.equal(land(1114, 1350, 3900), undefined)
  assert.ok(land(1280, 1350, 3900))
})
