import test from 'node:test'
import assert from 'node:assert/strict'
import { createLobby } from '../src/lobby.js'
import { original } from '../src/arcade/look.js'
import { arrive, moveToLocalhost } from '../src/music/address.js'
import { parseResults, search, seconds } from '../src/music/search.js'
import { createJukebox, parseSong, FULL } from '../src/music/jukebox.js'

const row = (id, title, about) => ({
  musicResponsiveListItemRenderer: {
    playlistItemData: { videoId: id },
    flexColumns: [title, about].map((text) => ({
      musicResponsiveListItemFlexColumnRenderer: { text: { runs: text.split(/(?<= • )|(?= • )/).map((t) => ({ text: t })) } },
    })),
  },
})
const song = (i, length = 100) => ({ id: 'video' + String(i).padStart(6, '0'), title: 'Song ' + i, artist: 'Band', length })

test('search results keep songs that can be queued', async () => {
  assert.equal(seconds('5:21'), 321)
  assert.equal(seconds('1:00:01'), 3601)
  assert.equal(seconds('869M plays'), 0)
  const data = {
    contents: [
      row('aaaaaaaaaaa', 'One', 'A & B • Album • 3:05'),
      row('aaaaaaaaaaa', 'One', 'A & B • Album • 3:05'),
      row('bbbbbbbbbbb', 'Mix', 'C • Album • 2:00:00'),
      row('ccccccccccc', 'Artist page', 'Artist'),
    ],
  }
  const expected = [{ id: 'aaaaaaaaaaa', title: 'One', artist: 'A & B', length: 185 }]
  assert.deepEqual(parseResults(data), expected)
  assert.deepEqual(await search('one', async () => Response.json(data)), expected)
  assert.deepEqual(parseResults({}), [])
  await assert.rejects(search('one', async () => new Response('', { status: 429 })))
})

test('songs play in turn and the queue has a limit', () => {
  let time = 1e6
  const box = createJukebox({ name: () => 'ANN', now: () => time })
  assert.equal(box.current, null)
  for (let i = 0; i < FULL; i++) assert.ok(box.add(song(i)))
  assert.equal(box.add(song(99)), false)
  assert.equal(box.current.title, 'Song 0')
  time += 250e3
  assert.equal(box.current.title, 'Song 2')
  assert.equal(box.current.age, 50)
  time += 1e9
  assert.equal(box.current, null)
  assert.ok(box.add(song(20)))
  assert.equal(box.current.title, 'Song 20')
  assert.equal(box.current.age, 0)
  box.skip(box.current.key)
  assert.equal(box.current, null)
})

test('everyone hears the same song at the same moment, whatever their clocks say', () => {
  let time = 1e6
  const send = (from, to) => to.merge(JSON.parse(JSON.stringify(from.share())))
  const a = createJukebox({ name: () => 'ANN', now: () => time })
  const b = createJukebox({ name: () => 'BOB', now: () => time + 5e8 })
  a.add(song(1))
  time += 20e3
  send(a, b)
  assert.equal(b.current.title, 'Song 1')
  assert.equal(b.current.age, 20)
  assert.equal(b.current.who, 'ANN')
  assert.equal(b.current.mine, false)
  // Both add a song before hearing from each other. Neither is lost.
  a.add(song(2))
  b.add(song(3))
  send(a, b)
  send(b, a)
  assert.equal(a.next.length, 2)
  assert.deepEqual(a.next, b.next)
  // Both skip the same song at once. Only that one goes.
  const { key } = a.current
  a.skip(key)
  b.skip(key)
  send(a, b)
  send(b, a)
  assert.equal(a.next.length, 1)
  assert.equal(a.current.key, b.current.key)
  b.skip(key)
  assert.equal(b.next.length, 1)
  // An old message does not bring anything back.
  const old = JSON.parse(JSON.stringify(a.share()))
  a.skip(a.current.key)
  a.merge(old)
  assert.equal(a.next.length, 0)
  a.skip(a.current.key)
  send(a, b)
  assert.equal(b.current, null)
})

test('a lobby shares its music with people who arrive later, and leaving stops it', () => {
  const people = []
  const person = (name) => {
    const topics = new Set()
    const p = { jukebox: createJukebox({ name: () => name, changed: () => p.lobby.hello() }) }
    p.lobby = createLobby({
      net: {
        listen: (fn) => (p.hear = (topic, m) => topics.has(topic) && fn(topic, m)),
        subscribe: (t) => topics.add(t),
        unsubscribe: (t) => topics.delete(t),
        publish: (topic, m) => people.forEach((q) => q.hear(topic, JSON.parse(JSON.stringify(m)))),
      },
      name: () => name,
      look: () => original,
      mine: () => ({ where: 'arcade', x: 1, y: 1 }),
      music: p.jukebox,
    })
    people.push(p)
    return p
  }
  const ann = person('ANN'),
    bob = person('BOB')
  ann.jukebox.add(song(1))
  bob.jukebox.add(song(2))
  ann.lobby.create()
  assert.equal(ann.jukebox.current.title, 'Song 1')
  bob.lobby.join(ann.lobby.code)
  ann.lobby.tick()
  assert.equal(bob.jukebox.current.title, 'Song 1')
  assert.equal(ann.jukebox.current.title, 'Song 1')
  bob.jukebox.add(song(3))
  assert.equal(ann.jukebox.next[0].who, 'BOB')
  bob.lobby.leave()
  assert.equal(bob.jukebox.current, null)
  assert.equal(ann.jukebox.current.title, 'Song 1')
})

test('messages that make no sense are ignored', () => {
  const box = createJukebox({ name: () => 'ANN' })
  const good = { ...song(1), n: 1, by: 'abcdef', who: 'BOB' }
  for (const bad of [
    null,
    {},
    { n: 1, by: 'abcdef', age: 0, list: [] },
    { n: 1, by: 'abcdef', age: null, list: [good] },
    { n: 1, by: 'abcdef', age: 0, list: [{ ...good, id: '"><script>' }] },
    { n: 1, by: 'abcdef', age: 0, list: [{ ...good, length: 1e9 }] },
  ])
    box.merge(bad)
  assert.equal(box.current, null)
  assert.equal(parseSong({ ...song(1), title: 'x\n'.repeat(200) }).title.length, 80)
  box.merge({ n: 1, by: 'abcdef', age: 0, list: [good] })
  assert.equal(box.current.title, 'Song 1')
})

test('moving to localhost brings what was saved, without replacing anything there', () => {
  const storage = (items) =>
    Object.defineProperties({ ...items }, {
      getItem: { value(key) { return this[key] ?? null } },
      setItem: { value(key, value) { this[key] = value } },
    })
  let target
  const page = {
    name: '',
    location: { hostname: '127.0.0.1', href: 'http://127.0.0.1:5199/?lobby=ABCDE', replace: (url) => (target = url) },
  }
  assert.ok(moveToLocalhost({ page, saved: storage({ 'airwave.coins': '40', 'airwave.best': '9', other: 'x' }) }))
  assert.equal(target, 'http://localhost:5199/?lobby=ABCDE')
  page.location.hostname = 'localhost'
  const saved = storage({ 'airwave.best': '12' })
  assert.ok(arrive({ page, saved }))
  assert.deepEqual({ ...saved }, { 'airwave.best': '12', 'airwave.coins': '40' })
  assert.equal(arrive({ page, saved }), false)
  assert.equal(moveToLocalhost({ page, saved }), false)
})
