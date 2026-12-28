import { ink, light, text } from '../arcade/art.js'
import { CORNER, GOAL, H, MALLET, PUCK, W } from './rink.js'
import { WIN } from './session.js'

const YOU = '#58ffed',
  FOE = '#ff5fae',
  GOLD = '#ffe864',
  PALE = '#b9a1ff'
export const RIM = 7

// Where everything goes, in CSS pixels. The header buttons stay clear.
export function layout(width, height) {
  if (width < height * 1.05) {
    const s = Math.min((width - 16) / (W + RIM * 2), (height - 262) / (H + RIM * 2), 5.4)
    const w = s * W,
      h = s * H,
      rim = RIM * s,
      x = (width - w) / 2,
      y = Math.max(122 + rim, (height - h) / 2 - 8)
    const pw = Math.min(width - 24, Math.max(w, 300))
    return {
      s, x, y, w, h, pw,
      px: (width - pw) / 2,
      foe: y - rim - 21,
      me: y + h + rim + 21,
      status: y + h + rim + 53,
      buttons: y + h + rim + 84,
      stacked: false,
    }
  }
  const pw = Math.min(270, width * 0.27)
  const s = Math.min((height - 24) / (H + RIM * 2), (width - pw - 200) / (W + RIM * 2), 5.4)
  const w = s * W,
    h = s * H,
    rim = RIM * s,
    gap = rim + 26,
    total = w + gap + pw
  const x = Math.max((width - total) / 2, Math.min(width * 0.035 + 146 + rim, width - total - 12)),
    y = (height - h) / 2,
    middle = height / 2 - (height < 500 ? 26 : 0)
  return {
    s, x, y, w, h, pw,
    px: x + w + gap,
    foe: Math.max(y + 14, 102),
    status: middle - 18,
    buttons: middle + 24,
    me: y + h - 14,
    stacked: true,
  }
}
export const toRink = (view, x, y) => ({ x: (x - view.x) / view.s, y: (y - view.y) / view.s })

export function createRink(canvas, note, session) {
  const c = canvas.getContext('2d')
  const keys = new Set()
  let view,
    buttons = [],
    time = 0,
    copied = 0,
    pressed = false,
    trail = [],
    sparks = [],
    seen = null,
    score = [0, 0],
    flash = null
  const local = (e) => {
    const box = canvas.getBoundingClientRect()
    return { x: e.clientX - box.left, y: e.clientY - box.top }
  }
  const over = ({ x, y }) => buttons.find((b) => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h)
  function aim(e) {
    const { x, y } = local(e)
    const p = toRink(view, x, y)
    // Keep the mallet in sight above a finger.
    if (e.pointerType === 'touch') p.y -= MALLET * 1.2
    session.aim(p)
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
    if (!game.result) return []
    const next = { label: 'NEW OPPONENT', run: session.next }
    if (game.theirs.left || session.quiet) return [next]
    const label = game.mine.again ? 'WAITING...' : game.theirs.again ? 'ACCEPT REMATCH' : 'REMATCH'
    return [{ label, run: session.again, dim: game.mine.again }, next]
  }
  function status() {
    const { game } = session
    if (!session.online) return ['CONNECTING...', '#ffbe46']
    if (!game) return ['FINDING A PLAYER' + '.'.repeat(1 + (Math.floor(time * 2) % 3)), YOU]
    if (game.result) {
      const { won } = game.result
      return won === null ? ['DRAW', GOLD] : won ? ['YOU WIN!', GOLD] : ['YOU LOSE', '#ff7fae']
    }
    if (session.quiet) return ['PLAYER AWAY...', '#ffbe46']
    if (!game.met || game.puck.hold) return ['GET READY', GOLD]
    if (session.mine) return session.clock < 4 ? ['SHOOT! ' + Math.max(1, Math.ceil(session.clock)), '#ffbe46'] : ['YOUR PUCK', YOU]
    return ['DEFEND!', FOE]
  }
  function detail() {
    const { game } = session
    if (!game) {
      const playing = Math.ceil(session.count('play') / 2)
      return playing ? playing + (playing > 1 ? ' GAMES' : ' GAME') + ' IN PROGRESS' : 'SIT TIGHT'
    }
    if (game.result) return game.theirs.left && !game.result.reason ? 'THEY LEFT THE TABLE' : game.result.reason
    return 'FIRST TO ' + WIN
  }

  function burst(x, y, color, count, speed) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2,
        v = speed * (0.3 + Math.random() * 0.7)
      sparks.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, color, life: 0.3 + Math.random() * 0.4 })
    }
  }
  function disc(x, y, r, color) {
    c.fillStyle = color
    c.beginPath()
    c.arc(x, y, r, 0, Math.PI * 2)
    c.fill()
  }
  function ring(x, y, r, color, width) {
    c.strokeStyle = color
    c.lineWidth = width
    c.beginPath()
    c.arc(x, y, r, 0, Math.PI * 2)
    c.stroke()
  }
  function shape(grow) {
    c.beginPath()
    c.roundRect(-grow, -grow, W + grow * 2, H + grow * 2, CORNER + grow)
  }
  function table() {
    c.fillStyle = ink
    shape(RIM + 0.8)
    c.fill()
    const rim = c.createLinearGradient(0, -RIM, 0, H + RIM)
    rim.addColorStop(0, FOE)
    rim.addColorStop(0.47, '#7a3df0')
    rim.addColorStop(0.53, '#7a3df0')
    rim.addColorStop(1, '#00b8c4')
    c.fillStyle = rim
    shape(RIM)
    c.fill()
    c.fillStyle = '#ffffff38'
    shape(RIM - 1.2)
    c.fill()
    c.fillStyle = '#2a1a5e'
    shape(RIM - 2.2)
    c.fill()
    c.fillStyle = '#efe9ff'
    shape(0)
    c.fill()
    c.save()
    c.clip()
    // Air holes.
    c.fillStyle = '#c9bdf0'
    for (let y = 5; y < H; y += 10) for (let x = 5; x < W; x += 10) c.fillRect(x - 0.4, y - 0.4, 0.8, 0.8)
    c.fillStyle = '#7a3df0'
    c.fillRect(0, H / 2 - 0.6, W, 1.2)
    ring(W / 2, H / 2, 17, '#7a3df0', 1.2)
    ring(W / 2, 0, GOAL / 2 + 5, FOE, 1.2)
    ring(W / 2, H, GOAL / 2 + 5, '#00a9b5', 1.2)
    if (flash) {
      c.globalAlpha = flash.life * 0.45
      c.fillStyle = flash.color
      c.fillRect(0, flash.won ? 0 : H / 2, W, H / 2)
      c.globalAlpha = 1
    }
    c.restore()
    for (const y of [-RIM + 1.6, H]) {
      c.fillStyle = ink
      c.fillRect(W / 2 - GOAL / 2, y, GOAL, RIM - 1.6)
    }
  }
  function mallet({ x, y }, color, dark) {
    disc(x + 0.6, y + 1.6, MALLET, '#1a0d4440')
    disc(x, y, MALLET, ink)
    disc(x, y, MALLET - 0.7, dark)
    disc(x, y - 0.4, MALLET - 1.5, color)
    ring(x, y - 0.4, MALLET - 3, dark, 0.8)
    disc(x, y - 0.8, 2.9, ink)
    disc(x, y - 1.1, 2.3, color)
    disc(x - 0.7, y - 1.9, 0.8, '#ffffffc0')
  }
  function puck(p) {
    if (p.hold > 0) ring(p.x, p.y, PUCK + 1 + p.hold * 6, '#ff7a1a', 0.8)
    disc(p.x + 0.4, p.y + 1.1, PUCK, '#1a0d4440')
    disc(p.x, p.y, PUCK, ink)
    disc(p.x, p.y, PUCK - 0.6, '#ff7a1a')
    ring(p.x, p.y, PUCK - 2, '#ffd34c', 0.9)
  }
  function effects(dt) {
    const { game } = session
    const key = game && game.id + game.round
    if (key !== seen) {
      seen = key
      score = [0, 0]
      trail = []
      sparks = []
      flash = null
    }
    if (game) {
      const now = [game.theirs.lost, game.mine.lost]
      const won = now[0] > score[0]
      if (won || now[1] > score[1]) {
        flash = { life: 1.4, won, color: won ? YOU : FOE }
        burst(W / 2, won ? 2 : H - 2, won ? YOU : FOE, 46, 95)
        trail = []
      }
      score = now
    }
    if (flash && (flash.life -= dt) <= 0) flash = null
    for (const s of sparks) {
      s.life -= dt
      s.x += s.vx * dt
      s.y += s.vy * dt
    }
    sparks = sparks.filter((s) => s.life > 0)
    for (const t of trail) t.life -= dt * 5
    trail = trail.filter((t) => t.life > 0)
  }
  function steer(dt) {
    const on = (...codes) => codes.some((code) => keys.has(code))
    const x = on('ArrowRight', 'KeyD') - on('ArrowLeft', 'KeyA'),
      y = on('ArrowDown', 'KeyS') - on('ArrowUp', 'KeyW')
    if (!x && !y) return
    const step = (dt * 165) / Math.hypot(x, y)
    session.aim({ x: session.target.x + x * step, y: session.target.y + y * step })
  }
  function fit(word, x, y, size, color) {
    text(c, word, x, y, Math.min(size, (view.pw - 12) / word.length), color)
  }
  function player(label, points, color, y, active) {
    const width = Math.min(view.pw, 230),
      x = view.px + (view.pw - width) / 2
    c.fillStyle = active ? '#4a2f8e' : '#1c1145'
    c.fillRect(x, y - 15, width, 30)
    c.fillStyle = color
    c.fillRect(x, y - 15, 4, 30)
    text(c, label, x + (points === null ? width / 2 : width * 0.4), y, 10, active ? '#fff' : PALE)
    if (points !== null) text(c, String(points), x + width - 26, y, 18, color)
  }
  function draw(dt) {
    time += dt
    steer(dt)
    session.advance()
    effects(dt)
    const ratio = canvas.width / canvas.clientWidth
    view = layout(canvas.clientWidth, canvas.clientHeight)
    const { game } = session
    c.setTransform(ratio, 0, 0, ratio, 0, 0)
    c.fillStyle = '#0d0629'
    c.fillRect(0, 0, canvas.clientWidth, canvas.clientHeight)
    light(c, view.x + view.w / 2, view.y + view.h / 2, view.h * 0.8, '#7a3df0', 0.4)
    c.save()
    c.translate(view.x, view.y)
    c.scale(view.s, view.s)
    table()
    const mine = game?.mallet ?? { x: W / 2, y: H * 0.86 }
    mallet(game?.rival ?? { x: W / 2, y: H * 0.14 }, FOE, '#8d2470')
    mallet(mine, YOU, '#0f7f91')
    const p = game
      ? { x: game.puck.x + game.off.x, y: game.puck.y + game.off.y, hold: game.puck.hold }
      : { x: W / 2, y: H / 2, hold: 0 }
    if (game && !game.result && !p.hold) trail.push({ x: p.x, y: p.y, life: 1 })
    for (const t of trail) disc(t.x, t.y, PUCK * t.life * 0.85, `rgb(255 122 26 / ${t.life * 0.22})`)
    if (!game?.result) puck(p)
    for (const s of sparks) {
      c.globalAlpha = Math.min(1, s.life * 3)
      c.fillStyle = s.color
      c.fillRect(s.x - 0.9, s.y - 0.9, 1.8, 1.8)
    }
    c.globalAlpha = 1
    if (!game) {
      c.fillStyle = '#0d06298c'
      shape(0)
      c.fill()
    }
    const big = game?.result
      ? status()
      : flash
        ? ['GOAL!', flash.color]
        : game && !game.k && !game.mine.lost && !game.theirs.lost && game.puck.hold
          ? [String(Math.ceil(game.puck.hold)), GOLD]
          : null
    if (big) {
      c.fillStyle = '#0d0629d0'
      c.fillRect(0, H / 2 - 12, W, 24)
      text(c, big[0], W / 2, H / 2, 10, big[1])
    }
    c.restore()
    const live = game && !game.result && !game.puck.hold
    player(game ? 'OPPONENT' : 'EMPTY SIDE', game ? game.mine.lost : null, FOE, view.foe, live && !session.mine)
    player('YOU', game ? game.theirs.lost : null, YOU, view.me, live && session.mine)
    const [line, tint] = status(),
      centre = view.px + view.pw / 2
    fit(line, centre, view.status, 15, tint)
    const more = detail()
    if (more) fit(more, centre, view.status + 19, 8, PALE)
    buttons = actions()
    buttons.forEach((b, i) => {
      const gap = 10
      b.w = view.stacked ? view.pw : (view.pw - gap * (buttons.length - 1)) / buttons.length
      b.h = 40
      b.x = view.px + (view.stacked ? 0 : i * (b.w + gap))
      b.y = view.buttons + (view.stacked ? i * 48 : 0)
      c.fillStyle = '#0c072b'
      c.fillRect(b.x, b.y + 3, b.w, b.h)
      c.globalAlpha = b.dim ? 0.45 : 1
      c.fillStyle = PALE
      c.fillRect(b.x, b.y, b.w, b.h)
      c.fillStyle = '#241653'
      c.fillRect(b.x + 2, b.y + 2, b.w - 4, b.h - 4)
      text(c, b.label, b.x + b.w / 2, b.y + b.h / 2, Math.min(11, (b.w - 14) / b.label.length))
      c.globalAlpha = 1
    })
  }
  return {
    press(e) {
      if (!view) return
      const button = over(local(e))
      if (button) {
        note(440, 660, 0.1, 0.03)
        return button.run()
      }
      pressed = true
      aim(e)
    },
    move(e) {
      if (!view || !e.isPrimary) return
      if (e.pointerType === 'mouse' || pressed) aim(e)
      const { x, y } = toRink(view, local(e).x, local(e).y)
      const inside = x > -RIM && x < W + RIM && y > -RIM && y < H + RIM
      const live = session.game && !session.game.result
      canvas.style.cursor = over(local(e)) ? 'pointer' : live && inside ? 'none' : 'default'
    },
    release() {
      pressed = false
    },
    key(code, down) {
      if (down) keys.add(code)
      else keys.delete(code)
    },
    blur() {
      keys.clear()
      pressed = false
    },
    draw,
  }
}
