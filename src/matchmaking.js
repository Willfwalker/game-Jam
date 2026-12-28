// Pairs up visitors who sit down at the same table. Messages can be lost,
// repeated or reordered, so everyone keeps saying what they are doing.
export const BEAT = 2000
const SEEN = 7000 // A player is gone from the lobby after this long without a message.
const OFFER = 5000
const JOIN = 9000

export const random = () =>
  Array.from(crypto.getRandomValues(new Uint8Array(9)), (n) => n.toString(36).padStart(2, '0')).join('')
export const validId = (id) => typeof id === 'string' && /^[a-z0-9]{6,24}$/.test(id)

// `lobby` is the topic everyone at this kind of table shares, and `prefix` starts the topic of each game.
// `begin` gets the game, the opponent, whether we go first, and whether the opponent is known to be there.
export function createMatchmaker({ net, id, lobby, prefix, now, begin }) {
  let phase = 'idle',
    pending = null, // Our offer to another player.
    joining = null, // An offer we accepted but have not seen start.
    beat = 0
  const players = new Map()
  const snubbed = new Map()

  function say(kind, extra) {
    net.publish(lobby, { kind, id, ...extra })
  }
  function start({ game, foe, first }, met) {
    pending = joining = null
    phase = 'playing'
    players.delete(foe)
    begin(game, foe, first, met)
    say('play')
  }
  // The lower id makes the offer, so two players never wait on each other.
  function match() {
    if (phase !== 'seeking' || pending || joining) return
    const t = now()
    for (const [foe, p] of players) {
      if (p.kind !== 'seek' || foe <= id || t - p.seen > SEEN || (snubbed.get(foe) ?? 0) > t) continue
      const game = random()
      pending = { foe, game, until: t + OFFER, first: Math.random() < 0.5 }
      // Listen before the other player can answer.
      net.subscribe(prefix + game)
      say('offer', { to: foe, game, white: !pending.first })
      return
    }
  }
  function hear(m) {
    if (m.kind === 'seek' || m.kind === 'play') {
      if (players.size < 200 || players.has(m.id)) players.set(m.id, { kind: m.kind, seen: now() })
      match()
    } else if (m.kind === 'gone') players.delete(m.id)
    else if (m.to !== id || !validId(m.game)) return
    else if (m.kind === 'offer') {
      if (phase !== 'seeking' || pending || (joining && joining.game !== m.game)) return
      joining ??= { foe: m.id, game: m.game, first: Boolean(m.white), until: now() + JOIN }
      net.subscribe(prefix + m.game)
      say('accept', { to: m.id, game: m.game })
    } else if (m.kind === 'accept' && pending?.game === m.game && pending.foe === m.id) start(pending, false)
  }
  net.subscribe(lobby)

  return {
    // Takes every message that is not from ourselves. Returns whether it was meant for the lobby.
    receive(topic, m) {
      if (topic === lobby) {
        hear(m)
        return true
      }
      if (joining && topic === prefix + joining.game && m.id === joining.foe) start(joining, true)
      return false
    },
    seek() {
      phase = 'seeking'
      pending = joining = null
      snubbed.clear()
      beat = now()
      say('seek')
      match()
    },
    resume() {
      phase = 'playing'
    },
    stop() {
      if (phase === 'seeking') say('gone')
      if (pending) net.unsubscribe(prefix + pending.game)
      if (joining) net.unsubscribe(prefix + joining.game)
      pending = joining = null
      phase = 'idle'
    },
    tick(busy) {
      const t = now()
      for (const [key, p] of players) if (t - p.seen > SEEN) players.delete(key)
      if (pending && t > pending.until) {
        net.unsubscribe(prefix + pending.game)
        snubbed.set(pending.foe, t + OFFER * 2)
        pending = null
      }
      if (joining && t > joining.until) {
        net.unsubscribe(prefix + joining.game)
        joining = null
      }
      match()
      if (t - beat < BEAT - 100) return
      beat = t
      if (phase === 'seeking') {
        say('seek')
        if (joining) say('accept', { to: joining.foe, game: joining.game })
      } else if (busy) say('play')
    },
    get phase() {
      return phase
    },
    // How many other people are waiting for or playing a game.
    count(kind) {
      let n = 0
      for (const p of players.values()) if (p.kind === kind) n++
      return n
    },
  }
}
