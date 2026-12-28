import { checkHeight } from './milestones.js'
import { createRoom } from './arcade/room.js'
import { disco, stations } from './arcade/world.js'
import { createMachine } from './arcade/machine.js'
import { createCloset } from './arcade/closet.js'
import { createShop } from './arcade/shop.js'
import { parseLook } from './arcade/look.js'
import { createBoard } from './chess/board.js'
import { createNet } from './chess/net.js'
import { createSession } from './chess/session.js'
import { createHockey } from './hockey/session.js'
import { createRink } from './hockey/play.js'
import { createLedge } from './games/ledge/index.js'
import { createLobby, parseName } from './lobby.js'
import { lobbyPanel } from './lobby-panel.js'
import { arrive, moveToLocalhost } from './music/address.js'
import { createJukebox } from './music/jukebox.js'
import { musicPanel } from './music/panel.js'
import { createWallet } from './wallet.js'
import { physicsPanel } from './debug.js'
import { createScene } from './scene.js'
import { STEP, GRAVITY, approach, clamp, input, newRun, populate, step, terrain } from './physics.js'

const el = (id) => document.getElementById(id)
const canvas = el('game')
const scene = createScene(canvas)
const hints = el('hints')

function read(key) {
  try {
    return localStorage.getItem('airwave.' + key)
  } catch {
    return null
  }
}
function store(key, value) {
  try {
    localStorage.setItem('airwave.' + key, value)
  } catch {
    /* Private browsing */
  }
}
const moved = import.meta.env.DEV && arrive()
let best = Number(read('best')) || 0
let muted = read('muted') === 'true'
const wallet = createWallet({ read, store })
let look = wallet.allowed(parseLook(read('look')))
function wear(value) {
  look = value
  store('look', JSON.stringify(look))
  lobby.hello()
}
// Initialize the audio device before the timing-sensitive first press.
let audio = !muted && window.AudioContext ? new AudioContext() : null
function unlock() {
  if (muted || !window.AudioContext) return
  audio ??= new AudioContext()
  if (audio.state === 'suspended') audio.resume()
}
function note(hz, end, duration, volume = 0.04, delay = 0, type = 'sine') {
  if (!audio || muted) return
  const osc = audio.createOscillator()
  const gain = audio.createGain()
  const t = audio.currentTime + delay
  osc.type = type
  osc.frequency.setValueAtTime(hz, t)
  osc.frequency.exponentialRampToValueAtTime(end, t + duration)
  gain.gain.setValueAtTime(0.0001, t)
  gain.gain.exponentialRampToValueAtTime(volume, t + 0.008)
  gain.gain.exponentialRampToValueAtTime(0.0001, t + duration)
  osc.connect(gain).connect(audio.destination)
  osc.start(t)
  osc.stop(t + duration)
}

const debug = physicsPanel(read, store)
// Reloading the tab returns to the same chess game. Other tabs are other players.
function savedGame() {
  try {
    return JSON.parse(sessionStorage.getItem('airwave.chess'))
  } catch {
    return null
  }
}
// Local development has its own lobby, away from the live arcade.
const net = createNet({ prefix: 'tbl-6f1e93c2ab/' + (import.meta.env.DEV ? 'dev/' : 'v1/') })
const chess = createSession({
  net,
  saved: savedGame(),
  save(value) {
    try {
      if (value) sessionStorage.setItem('airwave.chess', JSON.stringify(value))
      else sessionStorage.removeItem('airwave.chess')
    } catch {
      /* Private browsing */
    }
  },
  emit(kind, data) {
    if (kind === 'start') {
      note(523, 523, 0.18)
      note(784, 784, 0.25, 0.04, 0.12)
    } else if (kind === 'move') {
      note(data.capture ? 210 : 330, data.capture ? 90 : 250, 0.12, 0.06, 0, 'triangle')
      if (data.check) note(988, 988, 0.2, 0.035, 0.09)
    } else if (kind === 'offer') note(659, 880, 0.2)
    else if (data.winner === null) note(440, 440, 0.4)
    else {
      const won = data.winner === chess.game?.color
      for (const [i, hz] of (won ? [523, 659, 784, 1047] : [392, 330, 262]).entries())
        note(hz, hz, 0.28, 0.04, i * 0.13)
    }
  },
})
setInterval(chess.tick, 1000)
const hockey = createHockey({
  net,
  emit(kind, data) {
    if (kind === 'hit') note(260 + data, 130, 0.09, Math.min(0.09, 0.03 + data / 4000), 0, 'triangle')
    else if (kind === 'wall') note(620, 380, 0.05, Math.min(0.035, 0.01 + data / 8000), 0, 'triangle')
    else if (kind === 'late') note(220, 160, 0.3, 0.05)
    else {
      const tune =
        kind === 'start'
          ? [523, 784]
          : kind === 'goal'
            ? data ? [659, 880, 1175] : [330, 247]
            : data.won === null ? [440] : data.won ? [523, 659, 784, 1047] : [392, 330, 262]
      for (const [i, hz] of tune.entries()) note(hz, hz, 0.25, 0.045, i * 0.12)
    }
  },
})
setInterval(hockey.tick, 1000)
// What the tables in the room show: who is there, and why to walk over.
function tableState() {
  const waiting = hockey.count('seek') > 0
  return {
    chess: chessState(),
    hockey: waiting ? { seats: 1, label: 'PLAY ME!' } : { seats: hockey.count('play') > 1 ? 2 : 0 },
  }
}
function chessState() {
  const { game } = chess
  if (game) return { seats: 1, label: game.result ? 'RESULT' : chess.myTurn ? 'YOUR MOVE' : 'THEIR MOVE' }
  if (chess.count('seek')) return { seats: 1, label: 'PLAY ME!' }
  return { seats: chess.count('play') > 1 ? 2 : 0 }
}
let playerName = parseName(read('name')) || 'PLAYER ' + Math.floor(10 + Math.random() * 90)
const jukebox = createJukebox({ name: () => playerName, changed: () => lobby.hello() })
const lobby = createLobby({
  net,
  music: jukebox,
  name: () => playerName,
  look: () => look,
  mine() {
    const { x, y, facing, walking, back } = room.player
    return {
      where: screen,
      x: Math.round(x),
      y: Math.round(y),
      facing,
      walking: walking && screen === 'arcade',
      back: Boolean(back),
      run: machine?.report?.() ?? null,
    }
  },
  emit(kind) {
    const [from, to] = kind === 'join' ? [523, 784] : [440, 294]
    note(from, from, 0.12, 0.03)
    note(to, to, 0.2, 0.03, 0.1)
  },
})
let control = null
let screen = 'arcade'
let currentHash
let machine
const room = createRoom(
  canvas,
  (m) => {
    unlock()
    note(392, 784, 0.22)
    if (m === disco) {
      if (import.meta.env.DEV && moveToLocalhost()) return
      lobbyBox.toggle(false)
      return music.toggle(true)
    }
    music.toggle(false)
    location.hash = m.id
    navigate()
  },
  (count) => {
    unlock()
    if (!count) {
      note(880, 1175, 0.15, 0.025)
      note(1175, 587, 0.21, 0.025, 0.11)
      return
    }
    const pitch = [0, 523, 659, 784, 988, 1047][count]
    note(pitch, pitch, 0.21, 0.04)
    note(pitch * 1.5, pitch * 1.5, 0.26, 0.034, 0.07)
    if (count === 5) note(2093, 2093, 0.6, 0.028, 0.16)
  },
  tableState,
  () => look,
  () => (lobby.active ? lobby.members() : []),
  () => wallet.coins,
  () => jukebox.current?.title,
)
const state = { time: 0, mode: 'ready' }
function reset() {
  const run = newRun()
  const trail = []
  for (let x = -162; x < 0; x += 3) trail.push({ x, y: terrain(x).y })
  Object.assign(state, {
    run,
    mode: 'ready',
    crash: null,
    level: 0,
    milestone: null,
    trail,
    particles: [],
    tags: [],
    framing: 1,
    zoom: 1,
    shift: 0,
    distanceUntil: 0,
    cameraX: 0,
    prev: { x: 0, y: run.y, zoom: 1, shift: 0, cameraX: 0 },
  })
  populate(run, scene.span + 300)
}
reset()

const icons = {
  Fullscreen: el('view-icon').getAttribute('d'),
  'Exit fullscreen': 'M5 1h3v7H1V5h4zm7 0h3v4h4v3h-7zM1 12h7v7H5v-4H1zm11 0h7v3h-4v4h-3z',
  Pause: 'M3 2h5v16H3zm9 0h5v16h-5z',
  Resume: 'M4 1v18l14-9z',
}
function syncHud() {
  el('best').textContent = String(best).padStart(5, '0')
  el('sound').setAttribute('aria-label', muted ? 'Enable sound' : 'Mute sound')
  el('waves').classList.toggle('hidden', muted)
  el('mute').classList.toggle('hidden', !muted)
  const wipeout = screen === 'wipeout'
  const mode = wipeout ? state.mode : 'ready'
  el('back').hidden = screen === 'arcade'
  el('record').classList.toggle('invisible', !wipeout)
  el('tune').hidden = !wipeout
  hints.hidden = !wipeout || mode !== 'ready'
  const action =
    mode === 'playing'
      ? 'Pause'
      : mode === 'paused'
        ? 'Resume'
        : document.fullscreenElement
          ? 'Exit fullscreen'
          : 'Fullscreen'
  el('view').classList.toggle('hidden', !document.fullscreenEnabled && action === 'Fullscreen')
  el('view').setAttribute('aria-label', action)
  el('view-icon').setAttribute('d', icons[action])
}
syncHud()

function burst(x, y, color, count, speed) {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2
    const v = speed * (0.35 + Math.random() * 0.65)
    state.particles.push({
      x,
      y,
      vx: Math.cos(a) * v,
      vy: Math.sin(a) * v - speed * 0.42,
      color,
      life: 0.33 + Math.random() * 0.52,
      size: 3 + Math.random() * 6,
    })
  }
}
function event(kind, data) {
  const r = state.run
  if (kind === 'gem') {
    burst(data.x, data.y, '#ffef67', 9, 116)
    const hz = [659, 784, 988, 1175, 1319][data.j]
    note(hz, hz, 0.29, 0.042, 0, 'triangle')
  } else if (kind === 'launch') {
    state.level = 0
    state.milestone = null
    if (r.lift && terrain(r.x).kicker) {
      burst(r.x, r.y, '#59ffdf', 26, 390)
      burst(r.x, r.y, '#fffee5', 14, 240)
    } else if (r.lift) burst(r.x, r.y, '#6cfcff', 12, 143)
    if (r.lift) note(245, 680, 0.32, 0.042)
  } else if (kind === 'crash') {
    burst(r.x, r.y, '#ff6cb6', 35, 355)
    burst(r.x, r.y, '#8affff', 28, 420)
    note(217, 38, 0.6, 0.09, 0, 'triangle')
    state.crash = { ...data, time: state.time }
    state.mode = 'over'
    syncHud()
  } else {
    const good = kind === 'smooth'
    state.distanceUntil = state.time + 0.7
    const color = good ? '#7affff' : '#fff3be'
    state.tags.push({ x: r.x, y: r.y, life: 1, text: (good ? 'SMOOTH ' : '') + '+' + data, color })
    burst(r.x, r.y, color, good ? 21 : 10, 195)
    note(155, 58, 0.18, 0.07)
    if (good) {
      note(523, 523, 0.24, 0.04)
      note(784, 784, 0.28, 0.04, 0.08)
    }
  }
}

function navigate() {
  if (currentHash === location.hash) return
  currentHash = location.hash
  const m = stations.find((m) => m.id === location.hash.slice(1))
  control = null
  debug.toggle(false)
  room.clear()
  screen = m?.id ?? 'arcade'
  if (screen === 'chess') chess.sit()
  else chess.stand()
  if (screen === 'hockey') hockey.sit()
  else hockey.stand()
  machine = null
  if (screen === 'chess') machine = createBoard(canvas, note, chess)
  else if (screen === 'hockey') machine = createRink(canvas, note, hockey)
  else if (screen === 'ledge') machine = createLedge(canvas, { note, read, store, party: lobby, look: () => look, wallet })
  else if (screen === 'closet')
    machine = createCloset(canvas, note, { get: () => look, set: wear, done: back })
  else if (screen === 'shop')
    machine = createShop(canvas, note, { wallet, get: () => look, set: wear, done: back })
  else if (m && screen !== 'wipeout') machine = createMachine(m, canvas, note, { read, store })
  if (screen === 'wipeout') reset()
  if (screen === 'arcade' && document.fonts.check('16px "Press Start 2P"'))
    room.draw(0, performance.now() / 1000)
  canvas.style.cursor = 'pointer'
  document.title = m ? m.name + ' — Arcade' : 'Arcade'
  canvas.setAttribute(
    'aria-label',
    !m
      ? 'Arcade. Use WASD or arrows to walk, E to play, or click a cabinet. Drag to move or tap the map to walk. Collect five coins for a crown. Tap the sky for fireworks. The disco booth plays music.'
      : screen === 'wipeout'
        ? 'Wipeout. Hold to dive, release uphill to fly. P pauses. Escape returns to arcade.'
        : screen === 'ledge'
          ? 'Ledge. Arrows or WASD move, jump and slide. Hold jump to go farther. P pauses. Escape returns to arcade.'
          : screen === 'chess'
            ? 'Chess against another visitor. Click a piece and then a square, or use the arrows and Enter. Escape returns to arcade and keeps your game.'
            : screen === 'hockey'
              ? 'Air hockey against another visitor. Move your mallet with the mouse, a finger, or WASD or arrows. First to seven wins. Escape gives up the game and returns to arcade.'
            : screen === 'closet'
              ? 'Closet. Click to change how your character looks, or use the arrows. R picks a random look. Enter or Escape returns to arcade.'
              : screen === 'shop'
                ? 'Shop. Spend coins from Ledge on pets, skins and trails. Arrows choose, Enter buys or uses. Escape returns to arcade.'
                : m.name + '. Escape returns to arcade.',
  )
  syncHud()
}
function back() {
  location.hash = 'arcade'
  navigate()
}
el('back').onclick = back
window.addEventListener('hashchange', navigate)
navigate()
const lobbyBox = lobbyPanel({
  lobby,
  name: () => playerName,
  rename(value) {
    if (!value || value === playerName) return
    playerName = value
    store('name', value)
    lobby.hello()
  },
})
const music = musicPanel({
  jukebox,
  // Games have their own sounds, and need the whole screen.
  audible: () => screen === 'arcade' && !muted,
  shared: () => lobby.active,
  read,
  store,
})
if (moved) music.toggle(true)
el('lobby-open').addEventListener('click', () => music.toggle(false))
// Guests do not all arrive on the same spot.
if (lobby.active) room.player.x += (Math.random() - 0.5) * 170
setInterval(lobby.tick, 75)
window.addEventListener('pagehide', lobby.leave)
window.addEventListener('pagehide', hockey.stand)
// Coming back from the browser's page cache, after leaving on the way out.
window.addEventListener('pageshow', (e) => {
  if (!e.persisted) return
  lobby.join(new URLSearchParams(location.search).get('lobby'))
  if (screen === 'hockey') hockey.sit()
})

function press(id) {
  // The previous press must be released, but a fresh press can retry immediately.
  if (control !== null) return
  unlock()
  control = id
  if (state.mode === 'over') reset()
  state.mode = 'playing'
  input(state.run, true)
  syncHud()
}
function release(id) {
  if (control !== id) return
  control = null
  input(state.run, false)
}
function pause() {
  if (state.mode === 'playing') {
    state.mode = 'paused'
    state.run.held = false
    control = null
  } else if (state.mode === 'paused') state.mode = 'playing'
  syncHud()
}
canvas.addEventListener('pointermove', (e) => {
  if (screen === 'arcade') room.move(e)
  else machine?.move?.(e)
})
canvas.addEventListener('pointerdown', (e) => {
  if (e.button !== 0 || !e.isPrimary) return
  e.preventDefault()
  document.activeElement?.blur()
  canvas.setPointerCapture(e.pointerId)
  lobbyBox.toggle(false)
  music.toggle(false)
  if (screen === 'arcade') return room.pointer(e)
  if (machine) {
    unlock()
    machine.press(e)
    return
  }
  press(e.pointerId)
})
for (const name of ['pointerup', 'pointercancel']) {
  canvas.addEventListener(name, (e) => {
    if (screen === 'arcade') return room.release(e)
    if (machine) machine.release()
    if (screen === 'wipeout') release(e.pointerId)
  })
}
canvas.addEventListener('lostpointercapture', (e) => release(e.pointerId))
canvas.addEventListener('contextmenu', (e) => e.preventDefault())
window.addEventListener('keydown', (e) => {
  if (e.altKey || e.metaKey || e.ctrlKey) return
  if (e.code === 'Escape') {
    if (lobbyBox.visible()) lobbyBox.toggle(false)
    else if (music.visible()) music.toggle(false)
    else if (debug.visible()) debug.toggle(false)
    else if (screen !== 'arcade') back()
    return
  }
  if (e.target instanceof HTMLInputElement && (e.target.type === 'text' || e.code.startsWith('Arrow')))
    return
  if (e.target instanceof HTMLButtonElement && e.code === 'Enter') return
  if (e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault()
  if (e.repeat) return
  if (e.code === 'KeyM') return el('sound').click()
  if (screen === 'arcade') return room.key(e.code, true)
  if (machine) {
    unlock()
    return machine.key(e.code, true)
  }
  if (e.code === 'Space') press('key')
  if (e.code === 'KeyP') pause()
  if (e.code === 'Backquote' || e.code === 'F2') {
    e.preventDefault()
    debug.toggle()
  }
})
window.addEventListener('keyup', (e) => {
  room.key(e.code, false)
  machine?.key(e.code, false)
  if (e.code === 'Space') release('key')
})
function leaveWindow() {
  room.clear()
  if (screen === 'wipeout' && state.mode === 'playing') pause()
  machine?.blur?.()
  control = null
}
window.addEventListener('blur', leaveWindow)
document.addEventListener('visibilitychange', () => {
  if (document.hidden) leaveWindow()
})
el('sound').onclick = () => {
  muted = !muted
  store('muted', muted)
  unlock()
  note(660, 880, 0.16)
  syncHud()
}
el('view').onclick = async () => {
  if (screen === 'wipeout' && (state.mode === 'playing' || state.mode === 'paused')) return pause()
  if (document.fullscreenElement) await document.exitFullscreen()
  else await document.documentElement.requestFullscreen()
}
document.addEventListener('fullscreenchange', syncHud)
window.addEventListener('resize', scene.resize)

function update() {
  const r = state.run
  if (state.mode === 'paused') return
  state.time += STEP
  if (state.mode === 'playing') {
    const prev = state.prev
    prev.x = r.x
    prev.y = r.y
    prev.zoom = state.zoom
    prev.shift = state.shift
    prev.cameraX = state.cameraX
    r.acceleration = debug.controls.acceleration
    step(r, event)
    checkHeight(state, note)
    state.cameraX = approach(state.cameraX, r.x, 15, STEP)
    const last = state.trail.at(-1)
    if (r.x - last.x >= 3) state.trail.push({ x: r.x, y: r.y })
    const trailLength = Math.max(165, r.speed * 0.21, 104 / state.zoom)
    while (state.trail.length > 2 && state.trail[0].x < r.x - trailLength) state.trail.shift()
    // Keep the landing in view. The predicted peak stays stable on ascent
    // and follows the ball back down, even if the player dives early.
    const peak = r.grounded ? 0 : Math.max(0, -r.y + Math.min(0, r.vy) ** 2 / (2 * GRAVITY))
    const panAt = (height) => Math.max(0, height - scene.ceiling * 0.45) * 0.45
    const shift = panAt(peak)
    const heightZoom = scene.ceiling / Math.max(scene.ceiling, peak - shift)
    const speedZoom = clamp(scene.span / r.speed, 0.42, 1)
    const zoom = Math.min(heightZoom, speedZoom)
    state.framing = approach(state.framing, zoom, 7, STEP)
    state.zoom = approach(state.zoom, state.framing, state.framing < state.zoom ? 7 : 3, STEP)
    state.shift = approach(state.shift, panAt(-r.y), 8, STEP)
  }
  for (const p of state.particles) {
    p.life -= STEP
    p.x += p.vx * STEP
    p.y += p.vy * STEP
    p.vy += STEP * 494
  }
  for (const t of state.tags) t.life -= STEP
}

let lastTime,
  accumulator = 0
function frame(now) {
  const dt = clamp((now - (lastTime ?? now)) / 1000, 0, 0.067)
  lastTime = now
  requestAnimationFrame(frame)
  if (screen === 'arcade') return room.draw(dt, now / 1000)
  if (machine) return machine.draw(dt)
  // Advance the fixed physics clock faster or slower without changing its precision.
  accumulator += dt * debug.controls.speed
  while (accumulator >= STEP) {
    update()
    accumulator -= STEP
  }
  state.particles = state.particles.filter((p) => p.life > 0)
  state.tags = state.tags.filter((t) => t.life > 0)
  if (state.run.score > best) {
    best = state.run.score
    store('best', best)
    el('best').textContent = String(best).padStart(5, '0')
  }
  populate(state.run, state.run.x + scene.span / state.zoom + 100)
  scene.draw(state, state.mode === 'playing' ? accumulator / STEP : 1)
}
document.fonts.load('16px "Press Start 2P"').finally(() => requestAnimationFrame(frame))
