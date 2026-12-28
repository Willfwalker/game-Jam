import { createMatchmaker, random, validId } from '../matchmaking.js'
import { clamp } from '../physics.js'
import { H, SPOT, W, flip, pull, reach, slide } from './rink.js'

// The puck belongs to the player whose half it is in. Only they move it, hit it
// and say whether it went in, so your own shots and saves never lag, and both
// sides always agree on the score. `k` counts the times it has changed hands,
// which also says who has it now.
export const WIN = 7
export const POSSESSION = 10 // Seconds to shoot before the puck goes to the other side.
const SEND = 50
const VANISHED = 20000 // Silence before the opponent forfeits.
const LEAD = 0.15 // Longest delay, in seconds, to make up for by guessing ahead.

const fresh = () => ({ lost: 0, claim: false, again: false, left: false })
const number = (v, low, high) => (Number.isFinite(v) ? clamp(v, low, high) : 0)
const round = (v) => Math.round(v * 100) / 100
const flags = ['claim', 'again', 'left']

// Both sides compute the same result from the same two sets of flags.
export function outcome(mine, theirs) {
  if (mine.lost >= WIN || theirs.lost >= WIN) return { won: theirs.lost >= WIN, reason: '' }
  if (mine.left || theirs.left) return { won: mine.left && theirs.left ? null : theirs.left, reason: 'WALKED AWAY' }
  if (mine.claim || theirs.claim)
    return { won: mine.claim && theirs.claim ? null : mine.claim, reason: 'CONNECTION LOST' }
  return null
}

export function createHockey({ net, emit = () => {}, now = () => performance.now() }) {
  const id = random()
  const target = { ...SPOT, y: H * 0.86 }
  let game = null,
    moved = now()
  const matchmaker = createMatchmaker({ net, id, lobby: 'hockey', prefix: 'h/', now, begin })

  const owned = () => (game.k % 2 === 0) === game.first
  // A puck about to be played from the spot in front of our goal, or theirs.
  const serve = (hold, ours = true) => {
    const p = { ...SPOT, vx: 0, vy: 0 }
    return { ...(ours ? p : flip(p)), hold }
  }
  function publish() {
    if (!game) return
    game.sent = now()
    game.s++
    game.times[game.s % 64] = game.sent
    const { puck: p, mallet: m } = game
    // Until they answer for the puck, keep handing it over exactly as it left.
    const puck = owned() ? p : game.passed
    net.publish('h/' + game.id, {
      id,
      n: game.round,
      s: game.s,
      e: game.heard,
      k: game.k,
      m: [round(m.x), round(m.y)],
      p: puck && [puck.x, puck.y, puck.vx, puck.vy, puck.hold].map(round),
      ...game.mine,
    })
  }
  function setup(first) {
    Object.assign(game, {
      first,
      k: 0,
      mine: fresh(),
      theirs: fresh(),
      result: null,
      puck: serve(3, first),
      passed: null, // The puck as we handed it over, until they take it.
      held: 0, // How long we have had it.
      off: { x: 0, y: 0 }, // From where the puck is to where it is shown, fading out.
      mallet: { x: SPOT.x, y: H * 0.86, vx: 0, vy: 0 },
      rival: { x: SPOT.x, y: H * 0.14 },
      reach: { x: SPOT.x, y: H * 0.14 },
    })
  }
  function begin(gameId, foe, first, met) {
    game = { id: gameId, foe, round: 0, met, silence: 0, s: 0, heard: 0, times: [], lag: null, sent: 0 }
    setup(first)
    net.subscribe('h/' + gameId)
    moved = now()
    publish()
    emit('start')
  }
  function rematch() {
    game.round++
    setup(!game.first)
    publish()
    emit('start')
  }
  function drop() {
    if (game) net.unsubscribe('h/' + game.id)
    game = null
  }
  function seek() {
    drop()
    matchmaker.seek()
  }
  function refresh() {
    const before = game.result
    // If both sides lost sight of each other, neither wins.
    if (before && !(game.mine.claim && game.theirs.claim)) return
    game.result = outcome(game.mine, game.theirs)
    if (game.result && !before) emit('over', game.result)
  }
  // Moves the puck without a visible jump.
  function place(puck) {
    const { puck: old, off } = game
    game.off = puck.hold ? { x: 0, y: 0 } : { x: old.x + off.x - puck.x, y: old.y + off.y - puck.y }
    game.puck = puck
  }
  function pass(puck) {
    game.k++
    game.passed = { ...puck }
    game.puck = puck
    publish()
  }

  function advance() {
    const t = now()
    // A sleeping tab wakes up to a short step, not to everything it missed.
    const dt = Math.min(1.1, (t - moved) / 1000)
    if (dt <= 0) return
    moved = t
    if (!game) return
    const fade = Math.exp(-dt * 11)
    game.off.x *= fade
    game.off.y *= fade
    const near = 1 - Math.exp(-dt * 24)
    game.rival.x += (game.reach.x - game.rival.x) * near
    game.rival.y += (game.reach.y - game.rival.y) * near
    const { puck, mallet } = game
    if (game.result || !game.met) return pull(mallet, target, dt)
    if (puck.hold > 0) {
      pull(mallet, target, dt)
      puck.hold = Math.max(0, puck.hold - dt)
    } else if (!owned()) {
      pull(mallet, target, dt)
      slide(puck, null, null, dt, emit)
    } else {
      game.held += dt
      const event = slide(puck, mallet, target, dt, emit)
      if (event === 'goal') {
        game.mine.lost++
        game.held = 0
        place(serve(1.6))
        emit('goal', false)
        refresh()
        publish()
      } else if (event === 'away') pass(puck)
      else if (game.held > POSSESSION) {
        game.off = { x: 0, y: 0 }
        pass(serve(1, false))
        emit('late')
      }
    }
    if (now() - game.sent >= SEND) publish()
  }

  function merge(m) {
    const { theirs } = game
    if (Number.isInteger(m.lost) && m.lost > theirs.lost && m.lost <= WIN) {
      theirs.lost = m.lost
      if (!game.result) emit('goal', true)
    }
    for (const flag of flags) theirs[flag] ||= m[flag] === true
    if (Array.isArray(m.m)) {
      // Their half is the far one here, whatever they say.
      const { x, y } = reach({ x: number(m.m[0], 0, W), y: number(m.m[1], 0, H) })
      game.reach = { x: W - x, y: H - y }
    }
    if (game.result || !Array.isArray(m.p) || owned() || (m.k !== game.k && m.k !== game.k + 1)) return
    const [x, y, vx, vy, hold] = m.p
    const taking = m.k > game.k
    const puck = {
      ...flip({ x: number(x, 0, W), y: number(y, 0, H), vx: number(vx, -300, 300), vy: number(vy, -300, 300) }),
      hold: number(hold, 0, 3),
    }
    const speed = Math.hypot(puck.vx - game.puck.vx, puck.vy - game.puck.vy)
    if (!taking && !puck.hold && speed > 45 && Math.abs(puck.vy - game.puck.vy) > 30) emit('hit', speed / 2)
    // Catch up with where the other player already sees it.
    const lead = puck.hold ? 0 : Math.min(LEAD, (game.lag ?? 0) / 2000)
    if (taking) puck.y = Math.max(puck.y, H / 2)
    const event = lead && slide(puck, taking ? game.mallet : null, target, lead)
    place(puck)
    game.passed = null
    if (!taking) return
    game.k = m.k
    game.held = 0
    if (event === 'away') return pass(puck)
    publish()
  }
  net.listen((topic, m) => {
    if (!validId(m.id) || m.id === id) return
    if (matchmaker.receive(topic, m)) return
    if (!game || topic !== 'h/' + game.id || m.id !== game.foe) return
    // The relays repeat and reorder. Only the newest message matters.
    if (![m.n, m.s, m.k].every(Number.isInteger) || m.s <= game.heard) return
    game.heard = m.s
    game.met = true
    game.silence = 0
    const echo = Number.isInteger(m.e) && m.e > game.s - 64 && game.times[m.e % 64]
    if (echo) {
      // The quickest round trips say most about the connection; the rest waited to be sent.
      const lag = now() - echo
      game.lag = game.lag === null || lag < game.lag ? lag : game.lag + (lag - game.lag) * 0.03
    }
    // Their rematch may start before ours when the confirmation is lost.
    if (m.n === game.round + 1 && game.result && game.mine.again) rematch()
    if (m.n !== game.round) return
    merge(m)
    refresh()
    if (game.result && game.mine.again && game.theirs.again) return rematch()
    // Answering keeps the game alive in background tabs, whose timers are throttled.
    if (now() - game.sent > 400) {
      advance()
      if (now() - game.sent > 400) publish()
    }
  })

  let ticked = now()
  return {
    advance,
    // Called about once a second, also while the table is not on screen.
    tick() {
      const t = now(),
        dt = Math.min(2000, t - ticked)
      ticked = t
      if (game) {
        if (net.online) game.silence += dt
        else game.silence = 0
        if (!game.met && game.silence > 12000) return seek()
        if (game.silence > VANISHED && !game.result) {
          game.mine.claim = true
          refresh()
          publish()
        }
        advance()
        if (now() - game.sent > 900) publish()
      }
      matchmaker.tick(Boolean(game && !game.result))
    },
    aim(point) {
      Object.assign(target, reach(point))
    },
    get target() {
      return target
    },
    sit() {
      if (matchmaker.phase === 'idle') seek()
    },
    // Nobody can defend an empty goal, so walking away gives up the game.
    stand() {
      if (game) {
        game.mine.left = true
        publish()
      }
      matchmaker.stop()
      drop()
    },
    again() {
      if (!game?.result || game.theirs.left) return
      game.mine.again = true
      if (game.theirs.again) return rematch()
      publish()
    },
    next() {
      if (!game?.result) return
      game.mine.left = true
      publish()
      seek()
    },
    // Whether the puck is ours to play, and how long we have left to shoot.
    get mine() {
      return Boolean(game && !game.result && owned())
    },
    get clock() {
      return POSSESSION - (game?.held ?? 0)
    },
    get quiet() {
      return Boolean(game && game.silence > 3000)
    },
    get online() {
      return net.online
    },
    get phase() {
      return matchmaker.phase
    },
    get game() {
      return game
    },
    count: matchmaker.count,
  }
}
