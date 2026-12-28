import { Chess } from 'chess.js'
import { BEAT, createMatchmaker, random, validId } from '../matchmaking.js'

// Game sync. Messages can be lost, repeated or reordered, so nothing depends on
// a single delivery: each player keeps publishing their whole side of the game,
// and the receiver merges it.
const VANISHED = 60000 // Silence before the opponent forfeits.
const STALLED = 180000 // Thinking time before the opponent can claim the game.

const other = (color) => (color === 'w' ? 'b' : 'w')
const fresh = () => ({ offer: 0, accept: 0, resign: false, claim: false, again: false, left: false })

// Both sides compute the same result from the same two sets of flags,
// even when a resignation crosses a draw or a mating move in flight.
export function outcome(chess, mine, theirs, color) {
  if (chess.isCheckmate()) return { winner: other(chess.turn()), reason: 'CHECKMATE' }
  if (chess.isStalemate()) return { winner: null, reason: 'STALEMATE' }
  if (chess.isInsufficientMaterial()) return { winner: null, reason: 'NOT ENOUGH PIECES' }
  if (chess.isThreefoldRepetition()) return { winner: null, reason: 'REPETITION' }
  if (chess.isDrawByFiftyMoves()) return { winner: null, reason: '50 QUIET MOVES' }
  if ((mine.accept && mine.accept === theirs.offer) || (theirs.accept && theirs.accept === mine.offer))
    return { winner: null, reason: 'DRAW AGREED' }
  for (const [flag, sign, reason] of [
    ['resign', -1, 'RESIGNATION'],
    ['claim', 1, 'TIME OUT'],
  ])
    if (mine[flag] || theirs[flag]) {
      if (mine[flag] && theirs[flag]) return { winner: null, reason }
      return { winner: mine[flag] === (sign > 0) ? color : other(color), reason }
    }
  return null
}

export function createSession({ net, emit = () => {}, now = Date.now, save = () => {}, saved = null }) {
  const id = saved && validId(saved.me) && saved.game ? saved.me : random()
  let game = null,
    ticked = now()
  const matchmaker = createMatchmaker({ net, id, lobby: 'lobby', prefix: 'g/', now, begin })

  function publish() {
    if (!game) return
    game.sent = now()
    net.publish('g/' + game.id, { id, n: game.round, moves: game.moves.join(' '), ...game.mine })
  }
  function persist() {
    save(
      game && {
        me: id,
        game: { ...game, chess: undefined, result: undefined },
      },
    )
  }
  function refresh() {
    const before = game.result
    game.result = outcome(game.chess, game.mine, game.theirs, game.color)
    if (game.result && !before) emit('over', game.result)
  }
  function begin(gameId, foe, first, met) {
    game = {
      id: gameId,
      foe,
      color: first ? 'w' : 'b',
      round: 0,
      moves: [],
      mine: fresh(),
      theirs: fresh(),
      met,
      silence: 0,
      since: now(),
      sent: 0,
      chess: new Chess(),
      result: null,
    }
    net.subscribe('g/' + gameId)
    publish()
    persist()
    emit('start')
  }
  function rematch() {
    Object.assign(game, {
      round: game.round + 1,
      color: other(game.color),
      moves: [],
      mine: fresh(),
      theirs: fresh(),
      since: now(),
      chess: new Chess(),
      result: null,
    })
    publish()
    persist()
    emit('start')
  }
  function drop() {
    if (game) net.unsubscribe('g/' + game.id)
    game = null
    persist()
  }
  function seek() {
    drop()
    matchmaker.seek()
  }
  function merge(m) {
    const { theirs } = game
    theirs.offer = Math.max(theirs.offer, Number.isInteger(m.offer) ? m.offer : 0)
    theirs.accept = Math.max(theirs.accept, Number.isInteger(m.accept) ? m.accept : 0)
    for (const flag of ['resign', 'claim', 'again', 'left']) theirs[flag] ||= m[flag] === true
    const moves = m.moves ? m.moves.split(' ') : []
    const next = moves.length === game.moves.length + 1 && game.chess.turn() !== game.color
    if (next && game.moves.every((move, i) => move === moves[i])) apply(moves.at(-1), true)
  }
  function apply(move, foe) {
    let made
    try {
      made = game.chess.move({ from: move.slice(0, 2), to: move.slice(2, 4), promotion: move[4] })
    } catch {
      return false
    }
    game.moves.push(made.from + made.to + (made.promotion ?? ''))
    game.since = now()
    emit('move', { foe, capture: Boolean(made.captured), check: game.chess.isCheck() })
    return true
  }
  net.listen((topic, m) => {
    if (!validId(m.id) || m.id === id) return
    if (matchmaker.receive(topic, m)) return
    if (!game || topic !== 'g/' + game.id || m.id !== game.foe) return
    if (typeof m.moves !== 'string' || m.moves.length > 9000 || !Number.isInteger(m.n)) return
    game.met = true
    game.silence = 0
    // Their rematch may start before ours when the confirmation is lost.
    if (m.n === game.round + 1 && game.result && game.mine.again) rematch()
    if (m.n !== game.round) return
    const before = JSON.stringify([game.theirs, game.moves.length])
    const offered = game.theirs.offer
    merge(m)
    refresh()
    if (game.theirs.offer > offered && canAccept()) emit('offer')
    if (game.result && game.mine.again && game.theirs.again) return rematch()
    if (before !== JSON.stringify([game.theirs, game.moves.length])) persist()
    // Answering keeps the game alive in background tabs, whose timers are throttled.
    if (now() - game.sent > BEAT * 0.75) publish()
  })

  // An offer names the ply it was made on and lapses when the other side moves.
  const live = (offer, by) => {
    if (!offer || game.result) return false
    const ply = offer - 1,
      played = game.moves.length
    const answered = played - ply > 1 || (played - ply === 1 && (ply % 2 ? 'b' : 'w') !== by)
    return !answered
  }
  const canAccept = () => live(game.theirs.offer, other(game.color))

  function tick() {
    const t = now()
    // Do not count time this tab was asleep as silence from the opponent.
    const dt = Math.min(BEAT, t - ticked)
    ticked = t
    if (game) {
      if (net.online) game.silence += dt
      else game.silence = 0
      if (!game.met && game.silence > 12000) return seek()
      if (game.silence > VANISHED && !game.result) {
        game.mine.claim = true
        refresh()
        persist()
        publish()
      }
      if (t - game.sent >= BEAT - 100) publish()
    }
    matchmaker.tick(Boolean(game && !game.result))
  }
  function act(change) {
    if (!game || game.result) return
    Object.assign(game.mine, change)
    refresh()
    persist()
    publish()
  }

  if (id === saved?.me) {
    game = { ...saved.game, silence: 0, sent: 0, chess: new Chess(), result: null }
    try {
      for (const m of game.moves) game.chess.move({ from: m.slice(0, 2), to: m.slice(2, 4), promotion: m[4] })
      matchmaker.resume()
      game.result = outcome(game.chess, game.mine, game.theirs, game.color)
      net.subscribe('g/' + game.id)
    } catch {
      drop()
    }
  }

  return {
    tick,
    // Sitting down again returns to a game in progress.
    sit() {
      if (matchmaker.phase === 'idle') seek()
    },
    // Walking away keeps a live game, but gives up a search or a finished game.
    stand() {
      if (game && !game.result) return
      if (game) {
        game.mine.left = true
        publish()
      }
      matchmaker.stop()
      drop()
    },
    move(from, to, promotion) {
      if (!game || game.result || game.chess.turn() !== game.color) return false
      if (!apply(from + to + (promotion ?? ''), false)) return false
      refresh()
      persist()
      publish()
      return true
    },
    resign: () => act({ resign: true }),
    offerDraw: () => game && act({ offer: game.moves.length + 1 }),
    acceptDraw: () => game && canAccept() && act({ accept: game.theirs.offer }),
    claim() {
      if (this.canClaim) act({ claim: true })
    },
    again() {
      if (!game?.result || game.theirs.left) return
      game.mine.again = true
      if (game.theirs.again) return rematch()
      persist()
      publish()
    },
    next() {
      if (!game?.result) return
      game.mine.left = true
      publish()
      seek()
    },
    get canClaim() {
      return Boolean(
        game && !game.result && game.chess.turn() !== game.color && now() - game.since > STALLED,
      )
    },
    get drawOffered() {
      return Boolean(game && canAccept())
    },
    get drawPending() {
      return Boolean(game && live(game.mine.offer, game.color))
    },
    get quiet() {
      return Boolean(game && game.silence > 9000)
    },
    get myTurn() {
      return Boolean(game && !game.result && game.chess.turn() === game.color)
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
