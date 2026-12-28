import { parseName } from '../lobby.js'
import { LONGEST } from './search.js'

// One queue for everyone in the lobby. Each copy merges what the others say, so
// a lost message never matters. Songs have a fixed order, and playback only ever
// moves forward through it: everyone who skips the same song lands on the next.
export const FULL = 12

const order = (a, b) => a.n - b.n || (a.by < b.by ? -1 : a.by > b.by ? 1 : 0)
const line = (value) =>
  typeof value === 'string' ? value.replace(/[\p{C}\s]+/gu, ' ').trim().slice(0, 80) : ''
const validKey = (v) =>
  Number.isInteger(v?.n) && v.n > 0 && v.n < 1e9 && typeof v.by === 'string' && /^[a-z0-9]{6,24}$/.test(v.by)

// Songs come from other people's browsers, so take only what fits.
export function parseSong(v) {
  if (typeof v?.id !== 'string' || !/^[\w-]{11}$/.test(v.id)) return null
  if (!Number.isInteger(v.length) || v.length < 1 || v.length > LONGEST) return null
  return { id: v.id, title: line(v.title) || 'SONG', artist: line(v.artist), length: v.length }
}
function parseEntry(v) {
  const song = validKey(v) && parseSong(v)
  return song ? { ...song, n: v.n, by: v.by, who: parseName(v.who) || 'PLAYER' } : null
}

export function createJukebox({ name, changed = () => {}, now = Date.now }) {
  const id = Array.from(crypto.getRandomValues(new Uint8Array(6)), (v) => v.toString(16).padStart(2, '0')).join('')
  let list = [], // Starts with the song that is playing, or the last one that did.
    at = null // Which song that is, and when it started.

  const ends = () => at.start + list[0].length * 1000
  const trim = () => (list = list.filter((e) => order(e, at) >= 0))
  function advance() {
    while (at && list.length > 1 && now() >= ends()) {
      at = { n: list[1].n, by: list[1].by, start: ends() }
      list.shift()
    }
  }
  const playing = () => {
    advance()
    return Boolean(at) && now() < ends()
  }
  return {
    get current() {
      return playing() ? { ...list[0], key: at.n + at.by, mine: at.by === id, age: (now() - at.start) / 1000 } : null
    },
    get next() {
      return playing() ? list.slice(1) : []
    },
    add(value) {
      const song = parseSong(value)
      const busy = playing()
      if (!song || (busy && list.length >= FULL)) return false
      const entry = { ...song, n: (list.at(-1)?.n ?? 0) + 1, by: id, who: name() }
      if (busy) list.push(entry)
      else {
        list = [entry]
        at = { n: entry.n, by: id, start: now() }
      }
      changed()
      return true
    },
    // Only skips the song the caller saw, not one that has just taken its place.
    skip(key) {
      if (!playing() || key !== at.n + at.by) return
      if (list.length > 1) {
        list.shift()
        at = { n: list[0].n, by: list[0].by, start: now() }
      } else at.start = now() - list[0].length * 1000
      changed()
    },
    clear() {
      list = []
      at = null
    },
    share() {
      advance()
      return at && { n: at.n, by: at.by, age: now() - at.start, list }
    },
    merge(v) {
      if (!validKey(v) || !Number.isFinite(v.age) || v.age < 0 || !Array.isArray(v.list)) return
      const theirs = v.list.slice(0, FULL).map(parseEntry).filter(Boolean)
      if (!theirs.some((e) => order(e, v) === 0)) return
      advance()
      const start = now() - v.age
      const step = at ? order(v, at) : 1
      if (step > 0) at = { n: v.n, by: v.by, start }
      // Messages only ever arrive late, so the earliest start is the most exact.
      else if (step === 0) at.start = Math.min(at.start, start)
      for (const e of theirs) if (!list.some((own) => order(own, e) === 0)) list.push(e)
      list.sort(order)
      trim()
      list.length = Math.min(list.length, FULL) // Relays refuse long messages.
    },
  }
}
