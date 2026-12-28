import test from 'node:test'
import assert from 'node:assert/strict'
import { createSession } from '../src/chess/session.js'
import { createNet, createParser, packet } from '../src/chess/net.js'
import { layout, squareAt } from '../src/chess/board.js'

// A shared clock and relay. Each message can be lost, repeated or delayed.
function arcade({ loss = 0, repeat = 0, delay = 0, seed = 1 } = {}) {
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  const world = { time: 1e6, loss, queue: [], people: [] }
  world.join = (options = {}) => {
    const topics = new Set()
    const net = {
      online: true,
      handler: null,
      listen: (fn) => (net.handler = fn),
      subscribe: (t) => topics.add(t),
      unsubscribe: (t) => topics.delete(t),
      publish(topic, m) {
        if (!net.online) return
        const data = JSON.stringify(m)
        for (let n = random() < repeat ? 2 : 1; n--; )
          if (random() >= world.loss)
            world.queue.push({ at: world.time + random() * delay, topic, data })
      },
      topics,
    }
    const events = []
    const person = { net, events, saved: null }
    person.session = createSession({
      net,
      now: () => world.time,
      emit: (kind, data) => events.push([kind, data]),
      save: (value) => (person.saved = value && JSON.stringify(value)),
      saved: options.saved,
    })
    world.people.push(person)
    return person
  }
  world.flush = () => {
    for (let n = 0; n < 2000; n++) {
      const i = world.queue.findIndex((m) => m.at <= world.time)
      if (i < 0) return
      const [m] = world.queue.splice(i, 1)
      for (const { net } of world.people)
        if (net.online && net.topics.has(m.topic)) net.handler(m.topic, JSON.parse(m.data))
    }
    assert.fail('Players are answering each other endlessly')
  }
  world.run = (seconds) => {
    for (let i = 0; i < seconds * 4; i++) {
      world.time += 250
      world.flush()
      if (i % 4 === 3) for (const { session } of world.people) session.tick()
      world.flush()
    }
  }
  return world
}
function pair(options) {
  const world = arcade(options)
  const a = world.join(),
    b = world.join()
  a.session.sit()
  world.run(3)
  b.session.sit()
  world.run(options?.loss ? 60 : 5)
  const white = a.session.game?.color === 'w' ? a : b
  return { world, white, black: white === a ? b : a }
}
function play(world, white, black, moves, wait = 1) {
  for (const [i, m] of moves.entries()) {
    const { session } = i % 2 ? black : white
    assert.ok(session.move(m.slice(0, 2), m.slice(2, 4), m[4]), m)
    world.run(wait)
  }
}

test('two visitors are paired with opposite colors, and only the side to move can move', () => {
  const { world, white, black } = pair()
  assert.equal(white.session.game.id, black.session.game.id)
  assert.equal(black.session.game.color, 'b')
  assert.equal(black.session.move('e7', 'e5'), false)
  assert.equal(white.session.move('e2', 'e5'), false)
  play(world, white, black, ['e2e4'])
  assert.deepEqual(black.session.game.moves, ['e2e4'])
  assert.ok(black.session.myTurn)
  assert.equal(white.session.move('d2', 'd4'), false)
})

test('a crowd pairs off without sharing opponents, and visitors see who is waiting', () => {
  const world = arcade()
  const people = Array.from({ length: 7 }, () => world.join())
  const visitor = world.join()
  for (const p of people) p.session.sit()
  world.run(40)
  const games = new Map()
  for (const { session } of people)
    if (session.game) games.set(session.game.id, (games.get(session.game.id) ?? 0) + 1)
  assert.equal(games.size, 3)
  assert.ok([...games.values()].every((n) => n === 2))
  assert.equal(visitor.session.count('seek'), 1)
  assert.equal(visitor.session.count('play'), 6)
})

test('checkmate is the same on both sides and a rematch swaps colors', () => {
  const { world, white, black } = pair()
  play(world, white, black, ['f2f3', 'e7e5', 'g2g4', 'd8h4'])
  for (const p of [white, black])
    assert.deepEqual(p.session.game.result, { winner: 'b', reason: 'CHECKMATE' })
  white.session.again()
  world.run(3)
  assert.ok(black.session.game.theirs.again)
  black.session.again()
  world.run(3)
  assert.equal(white.session.game.color, 'b')
  play(world, black, white, ['e2e4', 'c7c5'])
  assert.equal(black.session.game.result, null)
})

test('games survive lost, repeated and reordered messages', () => {
  for (let seed = 1; seed < 25; seed++) {
    const { world, white, black } = pair({ loss: 0.3, repeat: 0.4, delay: 3000, seed })
    assert.ok(white.session.game && black.session.game, 'paired, seed ' + seed)
    play(world, white, black, ['e2e4', 'd7d5', 'e4d5', 'c7c6', 'd5c6', 'd8d4', 'c6b7', 'd4e5', 'g1e2', 'a7a5', 'b7a8n'], 30)
    assert.equal(black.session.game.moves.at(-1), 'b7a8n')
    assert.equal(black.session.game.chess.fen(), white.session.game.chess.fen())
    white.session.resign()
    world.run(30)
    assert.deepEqual(black.session.game.result, { winner: 'b', reason: 'RESIGNATION' })
    black.session.again()
    white.session.again()
    world.run(40)
    assert.equal(white.session.game.round, 1)
    assert.equal(black.session.game.round, 1)
  }
})

test('a draw offer lapses when it is answered with a move', () => {
  const { world, white, black } = pair()
  white.session.offerDraw()
  play(world, white, black, ['e2e4'])
  assert.ok(black.session.drawOffered)
  assert.ok(white.session.drawPending)
  play(world, black, white, ['e7e5'])
  assert.equal(black.session.drawOffered, false)
  assert.equal(white.session.drawPending, false)
  black.session.offerDraw()
  world.run(1)
  white.session.acceptDraw()
  world.run(1)
  for (const p of [white, black]) assert.equal(p.session.game.result.reason, 'DRAW AGREED')
})

test('crossed resignations give both sides the same result', () => {
  const { world, white, black } = pair()
  white.session.resign()
  black.session.resign()
  world.run(3)
  assert.deepEqual(white.session.game.result, black.session.game.result)
  assert.equal(white.session.game.result.winner, null)
})

test('a reload resumes the game, a disappearance forfeits it, and losing your own connection does not win', () => {
  const { world, white, black } = pair()
  play(world, white, black, ['e2e4', 'e7e5'])
  const saved = JSON.parse(white.saved)
  world.people.splice(world.people.indexOf(white), 1)
  world.run(20)
  assert.ok(black.session.quiet)
  const back = world.join({ saved })
  world.run(3)
  assert.equal(black.session.quiet, false)
  play(world, back, black, ['g1f3'])
  assert.equal(black.session.game.moves.length, 3)

  black.net.online = false
  world.run(50)
  back.net.online = false
  world.run(120)
  assert.equal(black.session.game.result, null)
  black.net.online = true
  world.run(70)
  assert.deepEqual(black.session.game.result, { winner: 'b', reason: 'TIME OUT' })
})

test('walking away keeps a live game, cancels a search and ends a finished game', () => {
  const { world, white, black } = pair()
  white.session.stand()
  play(world, white, black, ['e2e4', 'e7e5'])
  white.session.sit()
  assert.ok(white.session.myTurn)
  world.run(185)
  assert.ok(black.session.canClaim)
  assert.equal(white.session.canClaim, false)
  black.session.claim()
  world.run(2)
  assert.equal(white.session.game.result.winner, 'b')
  white.session.stand()
  world.run(1)
  assert.equal(white.session.phase, 'idle')
  assert.ok(black.session.game.theirs.left)
  black.session.next()
  world.run(1)
  assert.equal(white.session.count('seek'), 1)
  black.session.stand()
  world.run(1)
  assert.equal(white.session.count('seek'), 0)
})

test('malformed and impostor messages are ignored', () => {
  const { world, white, black } = pair()
  const topic = 'g/' + white.session.game.id
  const id = black.session.game.foe
  for (const m of [
    { id: 'someoneelse', n: 0, moves: 'e2e4', resign: true },
    { id, n: 0, moves: 'e2e5' },
    { id, n: 0, moves: 'zz' },
    { id, n: 0, moves: 7, resign: true },
    { id: 4 },
    { id, n: 'x', moves: '', resign: true },
  ])
    black.net.handler(topic, m)
  assert.equal(black.session.game.moves.length, 0)
  assert.equal(black.session.game.result, null)
  world.run(2)
})

test('packets survive any framing and oversized ones are rejected', () => {
  const body = Array.from({ length: 300 }, (_, i) => i % 256)
  const bytes = [...packet(0x30, body), ...packet(0xd0), ...packet(0x30, [1])]
  for (const size of [1, 2, 7, 1000]) {
    const got = []
    const parse = createParser((type, data) => got.push([type, [...data]]))
    for (let i = 0; i < bytes.length; i += size) parse(new Uint8Array(bytes.slice(i, i + size)))
    assert.deepEqual(got, [[0x30, body], [0xd0, []], [0x30, [1]]])
  }
  assert.throws(() => createParser(() => {})(new Uint8Array([0x30, 255, 255, 255, 127])))
})

test('the relay client subscribes after connecting and drops foreign or broken messages', () => {
  let socket
  class Socket {
    sent = []
    constructor() {
      socket = this
    }
    send(data) {
      this.sent.push(data)
    }
    close() {}
  }
  const intervals = []
  const real = globalThis.setInterval
  globalThis.setInterval = (...args) => (intervals.push(real(...args)), intervals.at(-1))
  try {
    const net = createNet({ urls: ['wss://relay.test'], prefix: 'x/', Socket })
    const got = []
    net.listen((topic, m) => got.push([topic, m]))
    net.subscribe('lobby')
    socket.onopen()
    assert.equal(net.online, false)
    socket.onmessage({ data: new Uint8Array([0x20, 2, 0, 0]).buffer })
    assert.ok(net.online)
    assert.equal(socket.sent.at(-1)[0], 0x82)
    net.publish('lobby', { hi: 'é' })
    const echo = socket.sent.at(-1)
    socket.onmessage({ data: echo.buffer })
    const text = (s) => [...new TextEncoder().encode(s)]
    socket.onmessage({ data: packet(0x30, [0, 3, ...text('y/z'), ...text('{}')]).buffer })
    socket.onmessage({ data: packet(0x30, [0, 3, ...text('x/z'), ...text('{oops')]).buffer })
    assert.deepEqual(got, [['lobby', { hi: 'é' }]])
  } finally {
    globalThis.setInterval = real
    intervals.forEach(clearInterval)
  }
})

test('the board fits common screens and taps map to the right squares for both colors', () => {
  for (const [w, h] of [[1280, 720], [390, 844], [844, 390], [768, 1024], [320, 568], [1920, 1080]]) {
    const v = layout(w, h)
    assert.ok(v.x >= 0 && v.y >= 0 && v.x + v.size <= w && v.y + v.size <= h, w + 'x' + h)
    assert.ok(v.px + v.pw <= w && v.buttons + 48 <= h, 'panel ' + w + 'x' + h)
    assert.equal(squareAt(v, v.x + 1, v.y + v.size - 1, false), 'a1')
    assert.equal(squareAt(v, v.x + 1, v.y + v.size - 1, true), 'h8')
    assert.equal(squareAt(v, v.x - 2, v.y, false), null)
  }
})
