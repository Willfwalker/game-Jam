import { clamp } from './physics.js'
import { parseLook } from './arcade/look.js'

// A lobby is a relay topic named after its code. Everyone in it keeps saying
// who they are and where they are, so a lost or repeated message never matters.
export const HELLO = 2000
const QUICK = 150 // Between updates while something is changing.
const SEEN = 9000
const DELAY = 220 // Others are shown slightly in the past, so there is always a next position to move towards.
const COUNTDOWN = 3000
const CROWD = 11 // Other people, at most.
const LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789' // None that look alike.

const pick = (n, letters) =>
  Array.from(crypto.getRandomValues(new Uint8Array(n)), (v) => letters[v % letters.length]).join('')
const validId = (id) => typeof id === 'string' && /^[a-z0-9]{6,24}$/.test(id)
export function parseCode(value) {
  const code = String(value ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '')
  return code.length === 5 && [...code].every((l) => LETTERS.includes(l)) ? code : null
}
export const parseName = (value) =>
  String(value ?? '').toUpperCase().replace(/[^A-Z0-9 ]/g, '').trim().slice(0, 10).trim()

// Everything below comes from other people's browsers, so take only what fits.
const number = (v, low, high) => (Number.isFinite(v) ? clamp(v, low, high) : 0)
function parseRun(v) {
  if (!v || !Number.isInteger(v.r)) return null
  return {
    r: v.r,
    x: number(v.x, 0, 6),
    y: number(v.y, -60, 60),
    z: number(v.z, 0, 1e6),
    vy: number(v.vy, -60, 60),
    flow: Math.round(number(v.flow, 0, 10)),
    wall: Math.sign(number(v.wall, -1, 1)),
    grounded: v.grounded === true,
    slide: v.slide === true,
    out: v.out === true,
    score: Math.floor(number(v.score, 0, 1e9)),
    coins: Math.floor(number(v.coins, 0, 1e6)),
  }
}
const parseState = (v) => ({
  where: typeof v?.where === 'string' ? v.where.slice(0, 12) : 'arcade',
  x: number(v?.x, 0, 5000),
  y: number(v?.y, 0, 5000),
  facing: v?.facing === -1 ? -1 : 1,
  walking: v?.walking === true,
  back: v?.back === true,
  run: parseRun(v?.run),
})

const mix = (a, b, t, keys) => Object.fromEntries(keys.map((k) => [k, a[k] + (b[k] - a[k]) * t]))
function between(samples, time) {
  let i = samples.length - 1
  while (i > 0 && samples[i].t > time) i--
  const a = samples[i],
    b = samples[i + 1]
  if (!b || time <= a.t) return a.state
  const t = Math.min(1, (time - a.t) / (b.t - a.t))
  const state = { ...a.state, ...mix(a.state, b.state, t, ['x', 'y']) }
  if (a.state.run && b.state.run?.r === a.state.run.r)
    state.run = { ...a.state.run, ...mix(a.state.run, b.state.run, t, ['x', 'y', 'z']) }
  return state
}

export function createLobby({ net, mine, look, name, music, emit = () => {}, now = Date.now }) {
  const id = pick(12, 'abcdefghijkmnpqrstuvwxyz23456789')
  const members = new Map(),
    gone = new Map()
  let code = null,
    race = null,
    count = 0,
    greeted = 0,
    sent = 0,
    last = ''

  const topic = () => 'room/' + code
  function say(kind, state) {
    const t = now()
    net.publish(topic(), {
      id,
      kind,
      n: ++count,
      t,
      state,
      race: race && { r: race.r, seed: race.seed, by: race.by, age: t - race.start },
      ...(kind === 'hi' && { name: name(), look: look(), music: music?.share() }),
    })
  }
  function hello() {
    const state = mine()
    greeted = sent = now()
    last = JSON.stringify(state)
    say('hi', state)
  }
  // The newest race wins. If two people start one at once, everyone settles on the same one.
  function adopt(r) {
    if (!r || !Number.isInteger(r.r) || !Number.isInteger(r.seed) || !validId(r.by)) return
    if (r.r < 1 || r.r > 1e6 || r.seed < 0 || r.seed > 2 ** 31) return
    if (!Number.isFinite(r.age) || r.age < -COUNTDOWN || r.age > 36e5) return
    if (race && (r.r < race.r || (r.r === race.r && (r.by >= race.by || now() > race.start)))) return
    race = { r: r.r, seed: r.seed, by: r.by, start: now() - r.age }
  }
  net.listen((from, m) => {
    if (!code || from !== topic() || !validId(m.id) || m.id === id) return
    if (!Number.isInteger(m.n) || !Number.isFinite(m.t) || m.n <= (gone.get(m.id) ?? 0)) return
    let member = members.get(m.id)
    if (member && m.n <= member.n) return
    if (m.kind === 'bye') {
      gone.set(m.id, m.n)
      if (members.delete(m.id)) emit('leave', member)
      return
    }
    const t = now()
    if (!member) {
      if (m.kind !== 'hi' || members.size >= CROWD) return
      member = { id: m.id, samples: [], offset: Infinity }
      members.set(m.id, member)
      greeted = 0 // Introduce ourselves at the next tick.
    }
    member.n = m.n
    member.seen = t
    if (m.kind === 'hi') {
      member.name = parseName(m.name) || 'PLAYER'
      const style = JSON.stringify(m.look)
      if (style !== member.style) Object.assign(member, { style, look: parseLook(style) })
      music?.merge(m.music)
      if (!member.met) emit('join', member)
      member.met = true
    }
    // The fastest delivery so far says best how far apart the two clocks are.
    member.offset = Math.min(member.offset, t - m.t)
    member.samples.push({ t: m.t, state: parseState(m.state) })
    if (member.samples.length > 12) member.samples.shift()
    adopt(m.race)
    // Answering keeps us visible from a background tab, whose timers are throttled.
    if (t - greeted > HELLO * 1.5 && greeted) hello()
  })

  function leave() {
    if (!code) return
    say('bye')
    music?.clear()
    net.unsubscribe(topic())
    members.clear()
    gone.clear()
    code = race = null
  }
  return {
    id,
    // A new lobby keeps the music that is on. Otherwise the lobby decides.
    join(value, fresh = false) {
      const next = parseCode(value)
      if (!next) return false
      if (next === code) return true
      leave()
      if (!fresh) music?.clear()
      code = next
      net.subscribe(topic())
      hello()
      return true
    },
    create() {
      this.join(pick(5, LETTERS), true)
    },
    leave,
    // Tell the others about a new name or outfit right away.
    hello: () => code && hello(),
    tick() {
      if (!code) return
      const t = now()
      for (const [key, m] of members)
        if (t - m.seen > SEEN) {
          members.delete(key)
          emit('leave', m)
        }
      if (t - greeted >= HELLO) return hello()
      if (t - sent < QUICK) return
      const state = mine()
      const text = JSON.stringify(state)
      if (text === last) return
      last = text
      sent = t
      say('at', state)
    },
    start(wait = true) {
      if (!code) return
      const seed = crypto.getRandomValues(new Uint32Array(1))[0] >>> 1
      race = { r: (race?.r ?? 0) + 1, seed, by: id, start: now() + (wait ? COUNTDOWN : 0) }
      hello()
    },
    members() {
      const t = now() - DELAY
      return [...members.values()].map((m) => ({
        id: m.id,
        name: m.name,
        look: m.look,
        ...between(m.samples, t - m.offset),
      }))
    },
    get race() {
      return race && { key: race.r + race.by, r: race.r, seed: race.seed, age: now() - race.start }
    },
    get code() {
      return code
    },
    get active() {
      return Boolean(code)
    },
    get online() {
      return net.online
    },
  }
}
