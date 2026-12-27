import assert from 'node:assert/strict'
import test from 'node:test'
import { input, newRun, populate, step, STEP, terrain } from '../src/physics.js'

function play(seconds, held, stopAfterLanding = false) {
  const run = newRun()
  const events = []
  const record = (kind, data) => events.push({ kind, data, height: -run.apex })
  for (let i = 0; i < seconds / STEP; i++) {
    input(run, held(run.time))
    populate(run, run.x + 1500)
    step(run, record)
    assert.ok(run.y <= terrain(run.x).y + 1e-5)
    if (stopAfterLanding && run.grounded && run.flight > 0) break
  }
  return { run, events }
}

test('early and late first releases each launch once and land smoothly', () => {
  for (const release of [0.25, 0.3, 0.4, 0.45, 0.5]) {
    const { run, events } = play(4, (t) => t < release, true)
    assert.deepEqual(
      events.map((e) => e.kind).filter((k) => k !== 'gem'),
      ['launch', 'smooth'],
    )
    assert.ok(run.score > 0 && run.grounded)
  }
})
test('a well timed dive builds height on the next launch', () => {
  const { events, run } = play(6, (t) => t < 0.37 || (t >= 1.45 && t < 2.4))
  const landings = events.filter((e) => e.kind === 'smooth')
  assert.equal(run.chain, 2)
  assert.ok(landings[1].height > landings[0].height)
})
test('hitting an uphill hard ends the run and freezes the score', () => {
  const { run, events } = play(4, (t) => t < 0.49 || (t >= 1.08 && t < 1.52))
  assert.equal(events.at(-1).kind, 'crash')
  const last = { ...run }
  step(run)
  assert.deepEqual(run, last)
})
test('holding through crests sends the ball airborne until it crashes into an uphill', () => {
  const run = newRun()
  input(run, true)
  let launches = 0
  for (let i = 0; i < 8 / STEP && !run.over; i++) {
    populate(run, run.x + 1500)
    step(run, (kind) => {
      if (kind !== 'launch') return
      launches++
      const surface = terrain(run.x)
      assert.ok(run.held && !run.grounded && run.vy < 0)
      assert.ok(Math.abs(run.vy - surface.slope * run.vx) < 1e-6)
      assert.equal(run.lift, 0)
    })
  }
  assert.ok(launches > 0)
  assert.ok(run.over && terrain(run.x).uphill)
  assert.equal(run.score, 0)
})

test('releasing just after detachment adds lift only once without snapping velocity', () => {
  const run = newRun()
  input(run, true)
  while (run.grounded && run.time < 1) step(run)
  for (let i = 0; i < 6; i++) step(run)
  const { vx, vy } = run
  input(run, false)
  assert.deepEqual([run.vx, run.vy], [vx, vy])
  assert.ok(run.lift > 0)
  const start = run.liftStart
  input(run, true)
  step(run)
  input(run, false)
  assert.equal(run.liftStart, start)
})

test('takeoff preserves speed and direction from the ramp through the first airborne frame', () => {
  for (const release of [0.35, 0.4, 0.48, 0.55]) {
    const run = newRun()
    while (run.grounded && run.time < 1) {
      input(run, run.time < release)
      step(run)
    }
    assert.equal(run.grounded, false)
    if (release === 0.35) assert.ok(run.time < 0.55)
    const { vx, vy, x, speed } = run
    assert.ok(Math.abs(Math.hypot(vx, vy) - speed) < 1e-6)
    assert.ok(Math.abs(vy / vx - terrain(x).slope) < 1e-6)
    step(run)
    assert.ok(Math.hypot(run.vx - vx, run.vy - vy) < speed * 0.03)
  }
})

test('a free jump clears the opening gems and diving shortens the flight', () => {
  const free = play(2, (t) => t < 0.39)
  const dive = play(2, (t) => t < 0.39 || t >= 1.22)
  assert.equal(free.events.filter((e) => e.kind === 'gem' && e.data.x < 1000).length, 5)
  assert.ok(free.run.flight > 1.4)
  assert.ok(dive.run.grounded && dive.run.flight < free.run.flight - 0.15)
})

test('more speed on the same ramp carries the ball farther without midair braking', () => {
  let previous = 0
  for (const speed of [560, 750, 900, 1100, 1200, 1490, 1850, 2100, 2400]) {
    const run = { ...newRun(), x: 398, y: terrain(398).y, held: true, speed }
    input(run, false)
    step(run)
    assert.equal(run.grounded, false)
    const { x } = run
    while (!run.grounded && !run.over && run.time < 5) {
      const previousVx = run.vx
      step(run)
      assert.ok(run.vx >= previousVx)
    }
    assert.ok(run.grounded || run.over)
    assert.equal(run.jumpDistance, run.x - x)
    assert.ok(run.jumpDistance > previous)
    if (speed === 560) assert.ok(run.jumpDistance < 250)
    previous = run.jumpDistance
  }
  assert.ok(previous > 5000)
})

test('timing dives for successive downslopes builds a streak of progressively longer jumps', () => {
  const run = newRun()
  const distances = []
  // Delay the dive over long bowls and press sooner over shorter ones.
  const delays = [0.3, 0.35, 0.1, 0.5, 0.4]
  let diveAt = Infinity
  while (!run.over && run.time < 15 && distances.length < 5) {
    const ramp = terrain(run.x)
    if (!run.grounded && run.vy >= 0 && diveAt === Infinity) diveAt = run.time + delays[distances.length]
    input(run, run.grounded ? !(ramp.uphill && ramp.progress >= 0.42) : run.time >= diveAt)
    step(run, (kind) => {
      if (kind === 'launch') diveAt = Infinity
      if (kind === 'smooth') distances.push(run.jumpDistance)
    })
  }
  assert.equal(run.chain, 5)
  assert.ok(distances.every((distance, i) => i === 0 || distance > distances[i - 1]))
  assert.ok(distances[4] > 3 * distances[0])
})

test('launch lips join continuously and send a same-speed release much higher', () => {
  let x = 0
  while (x < 5000 && !terrain(x).kicker) x += 10
  const { start, width, kicker } = terrain(x)
  assert.ok(kicker)
  for (const fraction of [0, 0.52, 0.87, 1]) {
    const x = start + fraction * width
    const left = terrain(x - 0.001)
    const right = terrain(x + 0.001)
    assert.ok(Math.abs(left.y - right.y) < 0.005)
    assert.ok(Math.abs(left.slope - right.slope) < 0.001)
  }

  function rise(x) {
    const run = { ...newRun(), x, y: terrain(x).y, speed: 2100, held: true }
    input(run, false)
    step(run)
    assert.ok(!run.grounded)
    const launchY = run.y
    while (run.vy < 0 && run.time < 4) step(run)
    return launchY - run.apex
  }
  assert.ok(rise(start + width / 2) > 2 * rise(398))
})

test('the course includes short and long bowls, steep climbs, and occasional launch lips', () => {
  let maxSlope = 0
  let kickers = 0
  const peaks = []
  for (let x = 0; x < 30000; x += 2) {
    const surface = terrain(x)
    if (!surface.uphill) continue
    maxSlope = Math.max(maxSlope, -surface.slope)
    if (!terrain(x - 2).uphill) {
      if (surface.kicker) kickers++
      peaks.push(x)
    }
  }
  const spans = peaks.slice(1).map((x, i) => x - peaks[i])
  assert.ok(maxSlope > 1.4)
  assert.ok(Math.max(...spans) > Math.min(...spans) * 1.5)
  assert.ok(kickers >= 3 && kickers < peaks.length / 3)
})

test('a timed release accelerates forward and coasts across the apex until a dive', () => {
  const glide = newRun()
  while (glide.time < 2 && (glide.grounded || glide.vy < 0)) {
    input(glide, glide.time < 0.39)
    step(glide)
  }
  assert.ok(!glide.grounded && glide.vy >= 0)
  const { x, y } = glide
  const dive = { ...glide }
  input(dive, true)
  for (let i = 0; i < 96; i++) {
    step(glide)
    step(dive)
  }
  // In the first 400 ms after the apex, travel at least six times as
  // far forward as down, while keeping the dive usable at the same speed.
  assert.ok(glide.x - x > 600)
  assert.ok(glide.y > y && glide.y - y < (glide.x - x) / 6)
  assert.ok(dive.y - glide.y > 150)
  assert.equal(dive.x, glide.x)
  assert.equal(dive.vx, glide.vx)
})
