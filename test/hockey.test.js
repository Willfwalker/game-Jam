import test from 'node:test'
import assert from 'node:assert/strict'
import { WIN, createHockey } from '../src/hockey/session.js'
import { CORNER, GOAL, H, MALLET, PUCK, W, flip, slide } from '../src/hockey/rink.js'
import { RIM, layout, toRink } from '../src/hockey/play.js'

// A shared clock and relay. Each message can be lost, repeated or delayed.
function arena({ loss = 0, repeat = 0, delay = 0, jitter = 0, seed = 1 } = {}) {
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  const world = { time: 1e6, queue: [], people: [], random }
  world.join = () => {
    const topics = new Set(),
      events = []
    const net = {
      online: true,
      listen: (fn) => (net.handler = fn),
      subscribe: (t) => topics.add(t),
      unsubscribe: (t) => topics.delete(t),
      publish(topic, m) {
        if (!net.online) return
        const data = JSON.stringify(m)
        for (let n = random() < repeat ? 2 : 1; n--; )
          if (random() >= loss) world.queue.push({ at: world.time + delay + random() * jitter, topic, data })
      },
      topics,
    }
    const p = { net, events, bot: null, shown: true }
    p.table = createHockey({ net, now: () => world.time, emit: (kind, data) => events.push([kind, data]) })
    world.people.push(p)
    return p
  }
  world.run = (seconds, each = () => {}) => {
    for (let i = 0; i < seconds * 60; i++) {
      world.time += 1000 / 60
      const due = world.queue.filter((m) => m.at <= world.time)
      world.queue = world.queue.filter((m) => m.at > world.time)
      for (const m of due)
        for (const { net } of world.people)
          if (net.online && net.topics.has(m.topic)) net.handler(m.topic, JSON.parse(m.data))
      for (const p of world.people) {
        if (i % 60 === 0) p.table.tick()
        if (!p.shown) continue
        if (p.bot && p.table.game) p.table.aim(p.bot(p.table.game))
        p.table.advance()
      }
      each()
    }
  }
  return world
}
function pair(options) {
  const world = arena(options)
  const a = world.join(),
    b = world.join()
  a.table.sit()
  world.run(1)
  b.table.sit()
  world.run(options?.loss ? 40 : 4)
  assert.ok(a.table.game && b.table.game, 'paired')
  return { world, a, b }
}
// Swings through the puck when it is near, and otherwise waits in front of the goal.
const striker = (skill, random) => (g) => {
  const { x, y } = g.puck
  if (y < H / 2 || random() > skill) return { x: W / 2, y: H * 0.88 }
  return g.mallet.y > y + 4 ? { x: x + (random() - 0.5) * 8, y: y - 12 } : { x: x < W / 2 ? x + 20 : x - 20, y: H }
}
const score = (p) => [p.table.game.theirs.lost, p.table.game.mine.lost]

test('two visitors meet, and the puck has exactly one owner', () => {
  const { world, a, b } = pair()
  assert.equal(a.table.game.id, b.table.game.id)
  assert.notEqual(a.table.mine, b.table.mine)
  const server = a.table.mine ? a : b,
    other = server === a ? b : a
  server.bot = striker(1, world.random)
  world.run(4)
  assert.ok(server.table.game.k > 0 || other.table.game.theirs.lost > 0)
})

test('a whole game ends the same way on both sides, however bad the connection', () => {
  for (const [i, options] of [
    {},
    { delay: 60, jitter: 60, repeat: 1 },
    { delay: 150, jitter: 200, loss: 0.2, repeat: 0.6 },
    { delay: 350, jitter: 400, loss: 0.3, repeat: 0.5 },
  ].entries())
    for (let seed = 1; seed < 5; seed++) {
      const { world, a, b } = pair({ ...options, seed: seed * 97 })
      a.bot = striker(0.95, world.random)
      b.bot = striker(0.6, world.random)
      const label = `connection ${i}, seed ${seed}`
      let last = [0, 0],
        both = 0,
        seconds = 0
      while (!a.table.game.result && seconds++ < 900)
        world.run(1, () => {
          if (a.table.mine && b.table.mine) both++
          const now = score(a)
          assert.ok(now[0] >= last[0] && now[1] >= last[1])
          last = now
        })
      world.run(5)
      assert.ok(a.table.game.result, `finished: ${label}, ${score(a)}`)
      assert.equal(both, 0, 'two owners: ' + label)
      assert.deepEqual(score(a), score(b).reverse(), label)
      assert.equal(Math.max(...score(a)), WIN)
      assert.equal(a.table.game.result.won, !b.table.game.result.won)
    }
})

test('the puck is never shown jumping while it is in play', () => {
  const { world, a, b } = pair({ delay: 50, jitter: 30 })
  a.bot = striker(1, world.random)
  b.bot = striker(1, world.random)
  const seen = new Map()
  let worst = 0
  world.run(60, () => {
    for (const p of [a, b]) {
      const { puck, off } = p.table.game,
        last = seen.get(p),
        at = { x: puck.x + off.x, y: puck.y + off.y, hold: puck.hold }
      if (last && !at.hold && !last.hold && !p.table.game.result)
        worst = Math.max(worst, Math.hypot(at.x - last.x, at.y - last.y))
      seen.set(p, at)
    }
  })
  assert.ok(worst < 16, 'jumped ' + worst)
})

test('holding on to the puck gives it away, even from a hidden tab', () => {
  const { world, a, b } = pair()
  const [server, other] = a.table.mine ? [a, b] : [b, a]
  server.shown = false
  world.run(16)
  assert.ok(other.table.mine)
  assert.ok(!server.table.mine)
})

test('a rematch starts over with the other player serving', () => {
  const { world, a, b } = pair({ delay: 40 })
  const { first } = a.table.game
  for (const p of [a, b]) p.table.game.theirs.lost = p === a ? WIN : 0
  b.table.game.mine.lost = WIN
  world.run(1)
  assert.equal(a.table.game.result.won, true)
  assert.equal(b.table.game.result.won, false)
  a.table.again()
  world.run(2)
  assert.ok(b.table.game.theirs.again)
  b.table.again()
  world.run(2)
  for (const p of [a, b]) {
    assert.equal(p.table.game.round, 1)
    assert.deepEqual(score(p), [0, 0])
    assert.equal(p.table.game.result, null)
  }
  assert.equal(a.table.game.first, !first)
})

test('walking away or vanishing gives up the game, but losing your own connection does not win', () => {
  const one = pair()
  one.a.table.stand()
  one.world.run(1)
  assert.deepEqual(one.b.table.game.result, { won: true, reason: 'WALKED AWAY' })
  one.b.table.next()
  assert.equal(one.b.table.phase, 'seeking')

  const two = pair()
  two.a.net.online = false
  two.world.run(15)
  assert.ok(two.b.table.quiet)
  assert.equal(two.b.table.game.result, null)
  two.world.run(10)
  assert.equal(two.a.table.game.result, null)
  assert.equal(two.b.table.game.result.won, true)
  two.a.net.online = true
  two.world.run(3)
  assert.equal(two.a.table.game.result.won, false)
})

test('nonsense and impostors are ignored', () => {
  const { a } = pair()
  const { game } = a.table
  const topic = 'h/' + game.id
  const good = { id: game.foe, n: 0, s: 1e6, k: game.k, m: [50, 50], p: null, lost: 0 }
  a.net.handler(topic, { ...good, id: 'someoneelse', lost: 7 })
  a.net.handler(topic, { ...good, s: 'x', lost: 7 })
  a.net.handler(topic, { ...good, n: 4, lost: 7 })
  a.net.handler(topic, { ...good, s: 1e6 + 1, k: game.k + 50, lost: 9999, m: ['a', 1e9], p: [NaN, 1e9, 'q', {}, -4] })
  assert.equal(game.result, null)
  assert.equal(game.theirs.lost, 0)
  assert.ok([game.puck.x, game.puck.y, game.reach.x, game.reach.y].every(Number.isFinite))
})

test('the puck stays on the table and only leaves through the goal', () => {
  let goals = 0
  for (let i = 0; i < 400; i++) {
    const a = (i / 400) * Math.PI * 2
    const p = { x: 15 + (i % 70), y: H / 2 + 12, vx: Math.cos(a) * 200, vy: Math.sin(a) * 200 }
    const mallet = { x: 50, y: H - MALLET, vx: 0, vy: 0 }
    const target = { x: MALLET + ((i * 37) % 85), y: H - MALLET - (i % 40) }
    for (let n = 0; n < 240; n++) {
      const event = slide(p, mallet, target, 1 / 60)
      if (event === 'goal') {
        goals++
        assert.ok(Math.abs(p.x - W / 2) < GOAL / 2)
      }
      if (event) break
      assert.ok(p.x > PUCK - 0.01 && p.x < W - PUCK + 0.01, `x ${p.x}`)
      assert.ok(p.y < H - PUCK + 0.01 || Math.abs(p.x - W / 2) < GOAL / 2 + 0.01, `y ${p.y} at ${p.x}`)
    }
  }
  assert.ok(goals > 10)
  assert.ok(CORNER > PUCK)
  assert.deepEqual(flip(flip({ x: 3, y: 4, vx: 5, vy: 6 })), { x: 3, y: 4, vx: 5, vy: 6 })
})

test('the table fits common screens and maps taps back to it', () => {
  for (const [w, h] of [[1280, 720], [390, 844], [844, 390], [768, 1024], [320, 568], [1920, 1080]]) {
    const v = layout(w, h)
    const rim = RIM * v.s
    assert.ok(v.x >= rim && v.y >= rim && v.x + v.w + rim <= w && v.y + v.h + rim <= h, w + 'x' + h)
    assert.ok(v.px >= 0 && v.px + v.pw <= w && v.buttons + 48 <= h, 'panel ' + w + 'x' + h)
    const p = toRink(v, v.x + v.w / 2, v.y + v.h)
    assert.ok(Math.abs(p.x - W / 2) < 0.001 && Math.abs(p.y - H) < 0.001)
  }
})
