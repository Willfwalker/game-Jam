import { Chess } from 'chess.js'
import { ink, light, text } from '../arcade/art.js'
import { piece } from './pieces.js'

const files = 'abcdefgh'
const opening = new Chess()

// Where everything goes, in CSS pixels. The header buttons stay clear.
export function layout(width, height) {
  if (width < height * 1.15) {
    const size = Math.floor(Math.min(width - 20, height - 250, 720) / 8) * 8
    const x = (width - size) / 2,
      y = Math.max(108, (height - size) / 2 - 20)
    return {
      size,
      x,
      y,
      px: x,
      pw: size,
      foe: y - 26,
      me: y + size + 26,
      status: y + size + 58,
      buttons: y + size + 78,
    }
  }
  const panel = Math.min(270, width * 0.27)
  const size = Math.floor(Math.min(height - 32, 720, width - panel - 190) / 8) * 8
  const total = size + 24 + panel
  const x = Math.max((width - total) / 2, Math.min(width * 0.035 + 146, width - total - 12))
  const y = (height - size) / 2,
    middle = height / 2 - (height < 500 ? 26 : 0)
  return {
    size,
    x,
    y,
    px: x + size + 24,
    pw: panel,
    foe: Math.max(y + 14, 88),
    status: middle - 18,
    buttons: middle + 22,
    me: y + size - 14,
  }
}
export function squareAt(view, x, y, flipped) {
  const cell = view.size / 8
  let i = Math.floor((x - view.x) / cell),
    j = Math.floor((y - view.y) / cell)
  if (i < 0 || j < 0 || i > 7 || j > 7) return null
  if (flipped) {
    i = 7 - i
    j = 7 - j
  }
  return files[i] + (8 - j)
}

export function createBoard(canvas, note, session) {
  const c = canvas.getContext('2d')
  let selected = null,
    promoting = null,
    cursor = null,
    confirm = 0,
    copied = 0,
    time = 0,
    view,
    buttons = [],
    choices = [],
    seen = null
  const flipped = () => session.game?.color === 'b'
  function corner(square) {
    let i = files.indexOf(square[0]),
      j = 8 - square[1]
    if (flipped()) {
      i = 7 - i
      j = 7 - j
    }
    return { x: view.x + (i * view.size) / 8, y: view.y + (j * view.size) / 8 }
  }
  const targets = () =>
    selected && session.myTurn ? session.game.chess.moves({ square: selected, verbose: true }) : []
  function pick(square) {
    if (!session.myTurn || !square) {
      selected = null
      return
    }
    const options = targets().filter((m) => m.to === square)
    if (options.length > 1) {
      promoting = { from: selected, to: square }
      return
    }
    if (options.length) {
      session.move(selected, square)
      selected = null
      return
    }
    const own = session.game.chess.get(square)?.color === session.game.color
    selected = own && square !== selected ? square : null
    if (selected) note(520, 620, 0.06, 0.025)
  }
  async function invite() {
    const url = location.href
    try {
      if (matchMedia('(pointer: coarse)').matches && navigator.share) await navigator.share({ url })
      else await navigator.clipboard.writeText(url)
      copied = time + 2
    } catch {
      /* Cancelled, or not allowed */
    }
  }
  function actions() {
    const { game } = session
    if (!game) return [{ label: time < copied ? 'LINK COPIED' : 'INVITE A FRIEND', run: invite }]
    if (game.result) {
      const next = { label: 'NEW OPPONENT', run: session.next }
      if (game.theirs.left || session.quiet) return [next]
      const label = game.mine.again ? 'WAITING...' : game.theirs.again ? 'ACCEPT REMATCH' : 'REMATCH'
      return [{ label, run: session.again, dim: game.mine.again }, next]
    }
    const list = []
    if (session.canClaim) list.push({ label: 'CLAIM WIN', run: () => session.claim() })
    if (session.drawOffered) list.push({ label: 'ACCEPT DRAW', run: session.acceptDraw })
    else {
      const sent = session.drawPending
      list.push({ label: sent ? 'DRAW OFFERED' : 'OFFER DRAW', run: sent ? () => {} : session.offerDraw, dim: sent })
    }
    list.push({
      label: time < confirm ? 'SURE? RESIGN' : 'RESIGN',
      danger: true,
      run() {
        if (time < confirm) session.resign()
        confirm = time < confirm ? 0 : time + 3
      },
    })
    return list
  }
  function status() {
    const { game } = session
    if (!session.online) return ['CONNECTING...', '#ffbe46']
    if (!game) return ['FINDING A PLAYER' + '.'.repeat(1 + (Math.floor(time * 2) % 3)), '#58ffed']
    if (game.result) {
      const { winner } = game.result
      return winner === null ? ['DRAW', '#ffe864'] : winner === game.color ? ['YOU WIN!', '#ffe864'] : ['YOU LOSE', '#ff7fae']
    }
    if (session.quiet) return ['PLAYER AWAY...', '#ffbe46']
    if (session.drawOffered) return ['DRAW OFFERED', '#ffe864']
    const check = game.chess.isCheck() ? 'CHECK! ' : ''
    return session.myTurn ? [check + 'YOUR MOVE', '#58ffed'] : [check + 'THEIR MOVE', '#b9a1ff']
  }
  function detail() {
    const { game } = session
    if (!game) {
      const playing = Math.ceil(session.count('play') / 2)
      return playing ? playing + (playing > 1 ? ' GAMES' : ' GAME') + ' IN PROGRESS' : 'SIT TIGHT'
    }
    if (game.result && game.theirs.left) return 'THEY LEFT THE TABLE'
    return game.result?.reason ?? ''
  }
  function fit(word, x, y, size, color) {
    text(c, word, x, y, Math.min(size, (view.pw - 12) / word.length), color)
  }
  function player(label, color, y, active) {
    const width = Math.min(view.pw, 230),
      x = view.px + (view.pw - width) / 2
    c.fillStyle = active ? '#4a2f8e' : '#1c1145'
    c.fillRect(x, y - 13, width, 26)
    if (active) {
      c.fillStyle = '#58ffed'
      c.fillRect(x, y - 13, 3, 26)
    }
    if (color) piece(c, color, 'k', x + 9, y - 10, 20)
    text(c, label, view.px + view.pw / 2 + 8, y, 10, active ? '#fff' : '#b9a1ff')
  }
  function draw(dt) {
    time += dt
    const ratio = canvas.width / canvas.clientWidth
    view = layout(canvas.clientWidth, canvas.clientHeight)
    const { game } = session
    // Start each game, and each new position, without a stale selection.
    const key = game && game.id + game.round + ':' + game.moves.length + Boolean(game.result)
    if (key !== seen) {
      seen = key
      selected = promoting = null
    }
    const chess = game?.chess ?? opening
    const cell = view.size / 8
    c.setTransform(ratio, 0, 0, ratio, 0, 0)
    c.fillStyle = '#0d0629'
    c.fillRect(0, 0, canvas.clientWidth, canvas.clientHeight)
    light(c, view.x + view.size / 2, view.y + view.size / 2, view.size, '#7a3df0', 0.4)
    c.fillStyle = ink
    c.fillRect(view.x - 8, view.y - 8, view.size + 16, view.size + 16)
    c.fillStyle = '#d58a4b'
    c.fillRect(view.x - 5, view.y - 5, view.size + 10, view.size + 10)
    const last = game?.moves.at(-1)
    const moves = targets()
    const king = game && chess.isCheck() ? chess.findPiece({ type: 'k', color: chess.turn() })[0] : null
    for (let j = 0; j < 8; j++)
      for (let i = 0; i < 8; i++) {
        const square = files[i] + (8 - j)
        const { x, y } = corner(square)
        const dark = (i + j) % 2
        c.fillStyle = dark ? '#7b5bc4' : '#e4d8ff'
        c.fillRect(x, y, cell, cell)
        if (last && (last.startsWith(square) || last.slice(2, 4) === square)) {
          c.fillStyle = '#ffd34c8c'
          c.fillRect(x, y, cell, cell)
        }
        if (square === selected) {
          c.fillStyle = '#2ff0d6b8'
          c.fillRect(x, y, cell, cell)
        }
        if (square === king) {
          c.fillStyle = '#ff2f5fb0'
          c.fillRect(x, y, cell, cell)
        }
        const p = chess.get(square)
        const inset = cell * 0.06
        if (p) piece(c, p.color, p.type, x + inset, y + inset, cell - inset * 2)
        if (moves.some((m) => m.to === square)) {
          c.fillStyle = '#12c9b4'
          if (p || moves.some((m) => m.to === square && m.isEnPassant())) {
            const w = cell * 0.09
            c.fillRect(x, y, cell, w)
            c.fillRect(x, y + cell - w, cell, w)
            c.fillRect(x, y, w, cell)
            c.fillRect(x + cell - w, y, w, cell)
          } else c.fillRect(x + cell * 0.38, y + cell * 0.38, cell * 0.24, cell * 0.24)
        }
        if (square === cursor) {
          c.strokeStyle = '#ff3d95'
          c.lineWidth = 3
          c.strokeRect(x + 2, y + 2, cell - 4, cell - 4)
        }
      }
    if (!game) {
      c.fillStyle = '#0d06298c'
      c.fillRect(view.x, view.y, view.size, view.size)
    }
    const turn = game && !game.result && chess.turn()
    if (game) player('OPPONENT', game.color === 'w' ? 'b' : 'w', view.foe, turn && turn !== game.color)
    else player('EMPTY SEAT', null, view.foe, false)
    player('YOU', game?.color, view.me, turn && turn === game.color)
    const [line, tint] = status(),
      centre = view.px + view.pw / 2
    fit(line, centre, view.status, 15, tint)
    const more = detail()
    if (more) fit(more, centre, view.status + (view.px > view.x ? 20 : 17), 8, '#b9a1ff')
    buttons = actions()
    const stacked = view.px > view.x
    buttons.forEach((b, i) => {
      const gap = 10
      b.w = stacked ? view.pw : (view.size - gap * (buttons.length - 1)) / buttons.length
      b.h = 40
      b.x = view.px + (stacked ? 0 : i * (b.w + gap))
      b.y = view.buttons + (stacked ? i * 48 : 8)
      c.fillStyle = '#0c072b'
      c.fillRect(b.x, b.y + 3, b.w, b.h)
      c.fillStyle = b.danger ? '#e0527f' : '#b9a1ff'
      c.globalAlpha = b.dim ? 0.45 : 1
      c.fillRect(b.x, b.y, b.w, b.h)
      c.fillStyle = b.danger ? '#4b1238' : '#241653'
      c.fillRect(b.x + 2, b.y + 2, b.w - 4, b.h - 4)
      text(c, b.label, b.x + b.w / 2, b.y + b.h / 2, Math.min(11, (b.w - 14) / b.label.length))
      c.globalAlpha = 1
    })
    choices = []
    if (promoting) {
      c.fillStyle = '#0d0629b0'
      c.fillRect(view.x, view.y, view.size, view.size)
      const y = view.y + view.size / 2 - cell / 2
      text(c, 'PROMOTE TO', view.x + view.size / 2, y - cell * 0.5, Math.min(16, view.size / 14), '#ffe864')
      for (const [i, type] of ['q', 'r', 'b', 'n'].entries()) {
        const x = view.x + cell * (2 + i)
        choices.push({ x, y, type })
        c.fillStyle = i % 2 ? '#7b5bc4' : '#e4d8ff'
        c.fillRect(x, y, cell, cell)
        piece(c, game.color, type, x + cell * 0.06, y + cell * 0.06, cell * 0.88)
      }
    }
  }
  function promote(type) {
    const { from, to } = promoting
    promoting = selected = null
    if (type) session.move(from, to, type)
  }
  return {
    press(e) {
      if (!view) return
      const box = canvas.getBoundingClientRect(),
        x = e.clientX - box.left,
        y = e.clientY - box.top,
        cell = view.size / 8
      cursor = null
      if (promoting)
        return promote(choices.find((o) => x >= o.x && x < o.x + cell && y >= o.y && y < o.y + cell)?.type)
      const button = buttons.find((b) => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h)
      if (button) {
        note(440, 660, 0.1, 0.03)
        return button.run()
      }
      pick(squareAt(view, x, y, flipped()))
    },
    release() {},
    key(code, down) {
      if (!down || !session.game) return
      if (promoting) {
        const type = { KeyQ: 'q', Enter: 'q', Space: 'q', KeyR: 'r', KeyB: 'b', KeyN: 'n' }[code]
        if (type) promote(type)
        return
      }
      const step = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[code]
      if (step) {
        cursor ??= flipped() ? 'e7' : 'e2'
        const side = flipped() ? -1 : 1
        const i = files.indexOf(cursor[0]) + step[0] * side,
          j = Number(cursor[1]) + step[1] * side
        if (i >= 0 && i < 8 && j > 0 && j < 9) cursor = files[i] + j
      } else if (cursor && ['Enter', 'Space', 'KeyE'].includes(code)) pick(cursor)
    },
    draw,
  }
}
