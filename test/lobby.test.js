import assert from 'node:assert/strict'
import test from 'node:test'
import { createLobby, parseCode, parseName } from '../src/lobby.js'
import { createRace } from '../src/games/ledge/race.js'
import { newRun } from '../src/games/ledge/run.js'
import { original } from '../src/arcade/look.js'

// A shared clock and relay. Each message can be lost, repeated or delayed.
function world({ loss = 0, repeat = 0, delay = 0, seed = 3 } = {}) {
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  const w = { time: 1e6, queue: [], people: [], sent: 0 }
  w.person = (name, skew = 0) => {
    const topics = new Set(),
      events = [],
      state = { where: 'arcade', x: 100, y: 200, facing: 1, walking: false, back: false, run: null }
    let handler
    const net = {
      online: true,
      listen: (fn) => (handler = fn),
      subscribe: (t) => topics.add(t),
      unsubscribe: (t) => topics.delete(t),
      publish(topic, m) {
        w.sent++
        const data = JSON.stringify(m)
        for (let n = random() < repeat ? 2 : 1; n--; )
          if (random() >= loss) w.queue.push({ at: w.time + random() * delay, topic, data })
      },
    }
    const p = { state, events, topics, net, deliver: (t, m) => handler(t, m) }
    p.lobby = createLobby({
      net,
      name: () => name,
      look: () => original,
      mine: () => structuredClone(state),
      emit: (kind, m) => events.push([kind, m.name]),
      now: () => w.time + skew,
    })
    w.people.push(p)
    return p
  }
  w.run = (seconds, each = () => {}) => {
    for (let i = 0; i < seconds * 20; i++) {
      w.time += 50
      each()
      for (const p of w.people) if (!p.frozen) p.lobby.tick()
      const due = w.queue.filter((m) => m.at <= w.time)
      w.queue = w.queue.filter((m) => m.at > w.time)
      for (const m of due)
        for (const p of w.people) if (p.topics.has(m.topic)) p.deliver(m.topic, JSON.parse(m.data))
    }
  }
  return w
}
const names = (p) => p.lobby.members().map((m) => m.name).sort()

test('codes and names are cleaned up', () => {
  assert.equal(parseCode(' ab-c2d '), 'ABC2D')
  for (const bad of ['', null, 'ABCD', 'ABCDEF', 'ABCD0', '<b>']) assert.equal(parseCode(bad), null)
  assert.equal(parseName(' <Sam> the great one'), 'SAM THE GR')
})

test('people in a lobby see each other, and nobody else, even over a bad connection', () => {
  const w = world({ loss: 0.3, repeat: 0.5, delay: 300 })
  const [a, b, c, d] = ['ANN', 'BOB', 'CAT', 'DAN'].map((n, i) => w.person(n, i * 90000))
  a.lobby.create()
  b.lobby.join(a.lobby.code.toLowerCase())
  w.run(3)
  c.lobby.join(a.lobby.code)
  d.lobby.create()
  w.run(8)
  assert.deepEqual(names(a), ['BOB', 'CAT'])
  assert.deepEqual(names(c), ['ANN', 'BOB'])
  assert.deepEqual(names(d), [])
  assert.deepEqual(a.events, [
    ['join', 'BOB'],
    ['join', 'CAT'],
  ])
})

test('leaving is seen at once and a late message does not undo it; a lost tab fades', () => {
  const w = world()
  const [a, b, c] = ['ANN', 'BOB', 'CAT'].map((n) => w.person(n))
  a.lobby.create()
  b.lobby.join(a.lobby.code)
  c.lobby.join(a.lobby.code)
  w.run(3)
  const late = { ...JSON.parse(JSON.stringify({ id: b.lobby.id, kind: 'hi', n: 1, t: w.time, name: 'BOB' })) }
  const topic = 'room/' + a.lobby.code
  b.lobby.leave()
  w.run(0.2)
  a.deliver(topic, late)
  assert.deepEqual(names(a), ['CAT'])
  c.frozen = true
  c.topics.clear()
  w.run(12)
  assert.deepEqual(names(a), [])
})

test('movement arrives smoothly, whatever the other clock says', () => {
  const w = world({ delay: 40, repeat: 0.5 })
  const a = w.person('ANN'),
    b = w.person('BOB', -5e8)
  a.lobby.create()
  b.lobby.join(a.lobby.code)
  w.run(3)
  let last = b.state.x,
    biggest = 0
  w.run(4, () => {
    b.state.x += 8
    const { x } = a.lobby.members()[0]
    assert.ok(x >= last - 0.001)
    biggest = Math.max(biggest, x - last)
    last = x
  })
  assert.ok(biggest <= 14, `jumped ${biggest}`)
  assert.ok(b.state.x - last < 80)
})

test('standing still is quiet', () => {
  const w = world()
  const a = w.person('ANN'),
    b = w.person('BOB')
  a.lobby.create()
  b.lobby.join(a.lobby.code)
  w.run(3)
  w.sent = 0
  w.run(20)
  assert.ok(w.sent <= 24, `${w.sent} messages`)
})

test('everyone settles on one race, even if two are started at once', () => {
  const w = world({ loss: 0.2, delay: 100 })
  const [a, b, c] = ['ANN', 'BOB', 'CAT'].map((n, i) => w.person(n, i * 7000))
  a.lobby.create()
  b.lobby.join(a.lobby.code)
  c.lobby.join(a.lobby.code)
  w.run(5)
  a.lobby.start()
  b.lobby.start()
  w.run(2.5)
  const races = [a, b, c].map((p) => p.lobby.race)
  assert.equal(new Set(races.map((r) => r.key + r.seed)).size, 1)
  assert.ok(Math.max(...races.map((r) => r.age)) - Math.min(...races.map((r) => r.age)) < 250)
  assert.ok(races[0].age < 0)
  w.run(6)
  c.lobby.start()
  w.run(2)
  assert.ok([a, b, c].every((p) => p.lobby.race.r === 2))
})

test('nonsense from the relay is ignored or tamed', () => {
  const w = world()
  const a = w.person('ANN')
  a.lobby.create()
  const topic = 'room/' + a.lobby.code
  const send = (m) => a.deliver(topic, { id: 'aaaaaaaa', n: 1, t: 1, kind: 'hi', ...m })
  for (const m of [{ id: 5 }, { id: a.lobby.id }, { n: 'x' }, { t: null }, { kind: 'at' }]) send(m)
  assert.equal(a.lobby.members().length, 0)
  send({ name: { a: 1 }, look: [7], state: { x: 'q', y: 1e99, run: { r: 1, z: -5, out: 3 } }, race: { r: 1 } })
  const [m] = a.lobby.members()
  assert.deepEqual([m.x, m.y, m.run.z, m.run.out, m.look], [0, 5000, 0, false, original])
  assert.equal(a.lobby.race, null)
  send({ id: 'bbbbbbbb' })
  for (let i = 0; i < 50; i++) send({ id: 'cccccc' + i })
  assert.equal(a.lobby.members().length, 11)
})

test('a race has one course, lasts until everyone is out, and latecomers watch', () => {
  const w = world({ delay: 60 })
  const ps = ['ANN', 'BOB', 'CAT'].map((n) => w.person(n))
  ps[0].lobby.create()
  for (const p of ps) {
    p.lobby.join(ps[0].lobby.code)
    p.state.where = 'ledge'
    p.race = createRace(p.lobby)
    p.run = newRun({ seed: 1 })
  }
  const [a, b, c] = ps
  c.state.where = 'arcade'
  const frame = () => {
    for (const p of ps) {
      if (p.state.where !== 'ledge') continue
      const started = p.race.poll()
      if (started) p.run = newRun({ seed: started.seed })
      if (p.race.entered && p.race.wait <= 0 && !p.run.over) {
        p.run.z += 0.5
        p.run.score += p === a ? 2 : 1
      }
      p.state.run = p.race.report(p.run, Boolean(p.run.over))
      p.view = p.race.look(p.run, Boolean(p.run.over), 'ME')
    }
  }
  w.run(3, frame)
  assert.ok(a.view.finished)
  a.race.start()
  w.run(6, frame)
  assert.ok(a.run.z > 10 && b.run.z > 10)
  assert.notEqual(a.race.lane, b.race.lane)
  assert.deepEqual(a.run.course.rows.map((r) => r.cells), b.run.course.rows.map((r) => r.cells))
  assert.deepEqual(b.view.table.map((r) => r.name), ['ANN', 'ME'])
  assert.equal(b.view.rivals.length, 1)
  c.state.where = 'ledge'
  w.run(1, frame)
  assert.ok(!c.race.entered && !c.view.finished && c.view.rivals.length === 2)
  const seen = c.race.watch(c.view.rivals, 0.05)
  const row = seen.run.course.rows[seen.run.row]
  assert.ok(row.z0 <= seen.run.z && seen.run.z < row.z1)
  b.run.over = 'SPLAT'
  w.run(1, frame)
  assert.ok(!b.view.finished && b.view.rivals.length === 1)
  a.run.over = 'SPLAT'
  w.run(1, frame)
  assert.ok(ps.every((p) => p.view.finished))
  assert.equal(b.view.table[0].name, 'ANN')
  c.race.start()
  w.run(5, frame)
  assert.ok(ps.every((p) => p.race.entered && p.view.rivals.length === 2))
})
