import { STEP, duck, jump, newRun, release, steer, step, tempo } from './run.js'
import { createView } from './draw.js'
import { createRace } from './race.js'
import { trailColors } from '../../arcade/trails.js'

const LOCK = 0.3 // A panicked last press should not skip the result.
const SWIPE = 24
const powers = {
  wings: ['WINGS: JUMP IN MIDAIR', '#c9f6ff'],
  slow: ['SLOW-MO', '#a9b8ff'],
  fever: ['FEVER: DOUBLE SCORE', '#ffe773'],
  spare: ['SPARE LIFE', '#ff9dbb'],
  magnet: ['COIN MAGNET', '#ff8a7a'],
  moon: ['MOON GRAVITY', '#e4dcff'],
  bridge: ['SKYWALK: RUN ON AIR', '#a5ffe4'],
}
const directions = { ArrowLeft: -1, KeyA: -1, ArrowRight: 1, KeyD: 1 }
const jumps = ['Space', 'ArrowUp', 'KeyW', 'Enter']
const ducks = ['ArrowDown', 'KeyS']

export function createLedge(canvas, { note, read, store, party, look, wallet }) {
  const view = createView(canvas)
  const game = {
    mode: 'ready',
    best: Number(read('ledge')) || 0,
    touch: matchMedia('(pointer: coarse)').matches,
    particles: [],
    pulled: [],
    tags: [],
    rivals: [],
    table: null,
    wait: 0,
  }
  const held = new Set()
  // While in a lobby, every run is a race against whoever else is here.
  let race = null
  let run, swipe
  let time = 0,
    behind = 0,
    chain = 0,
    chained = 0

  function reset(mode, seed = Math.floor(Math.random() * 2 ** 31)) {
    run = newRun({ seed })
    Object.assign(game, { mode, dead: 0, record: false, particles: [], pulled: [], tags: [], fresh: true })
    held.clear()
    swipe = null
    behind = 0
  }
  reset('ready')

  function dust(count, color, power = 2) {
    for (let i = 0; i < count; i++)
      game.particles.push({
        x: run.x + (Math.random() - 0.5) * 0.7,
        y: run.y + 0.1,
        z: run.z,
        vx: (Math.random() - 0.5) * power * 2,
        vy: Math.random() * power * 1.6,
        vz: run.speed * (0.4 + Math.random() * 0.5),
        size: 0.04 + Math.random() * 0.06,
        life: 0.3 + Math.random() * 0.35,
        color,
      })
  }
  let puff = 0
  function trail(dt) {
    const colors = trailColors[look().trail]
    if (!colors || (puff -= dt) > 0) return
    puff = 0.03
    game.particles.push({
      x: run.x + (Math.random() - 0.5) * 0.5,
      y: run.y + 0.1 + Math.random() * 0.4,
      z: run.z,
      vx: (Math.random() - 0.5) * 0.6,
      vy: 0.8 + Math.random(),
      vz: run.speed * 0.6,
      size: 0.04 + Math.random() * 0.05,
      life: 0.5,
      color: colors[Math.floor(Math.random() * colors.length)],
    })
  }
  const tag = (text, color, life = 1) => (game.tags = [{ text, color, life }])
  function emit(kind, data) {
    if (kind === 'jump') {
      if (!data) return note(230, 400, 0.12, 0.03)
      // Climb a pentatonic scale, so a streak plays a tune.
      const n = run.flow - 1
      const hz = 392 * 2 ** (([0, 2, 4, 7, 9][n % 5] + 12 * Math.floor(n / 5)) / 12)
      note(hz, hz, 0.3, 0.045, 0, 'triangle')
      note(hz * 1.5, hz * 1.5, 0.35, 0.025, 0.06)
      dust(12, '#fffbe0', 3)
      tag('EDGE!', '#fffbe0')
    } else if (kind === 'land') {
      note(data ? 150 : 120, 60, 0.09, data ? 0.07 : 0.04)
      dust(data ? 12 : 5, '#d9f7b0', data ? 3 : 1.5)
    } else if (kind === 'bounce') {
      note(190, 760, 0.28, 0.05, 0, 'triangle')
      dust(14, '#ff8bd0', 3)
    } else if (kind === 'post') {
      note(988, 988, 0.12, 0.035)
      note(1319, 1319, 0.25, 0.035, 0.08)
      tag('+' + data, '#ffe773')
    } else if (kind === 'coin') {
      wallet.earn(1)
      // Coins in a row climb in pitch.
      chain = time - chained < 0.7 ? Math.min(chain + 1, 12) : 0
      chained = time
      const hz = 988 * 2 ** (chain / 12)
      note(hz, hz, 0.06, 0.018, 0, 'triangle')
      note(hz * 1.335, hz * 1.335, 0.14, 0.018, 0.05, 'triangle')
      if (data.z - run.z > 0.5 || Math.abs(data.x - run.x) > 0.7)
        game.pulled.push({ ...data, life: 1 })
      else dust(3, '#ffdf5a', 2)
    } else if (kind === 'power') {
      const [text, color] = powers[data]
      ;[523, 659, 784, 1047].forEach((hz, i) => note(hz, hz, 0.18, 0.04, i * 0.06, 'triangle'))
      dust(20, color, 4)
      tag(text, color, 2.2)
    } else if (kind === 'flap') {
      note(420, 840, 0.16, 0.04, 0, 'triangle')
      dust(10, '#c9f6ff', 3)
    } else if (kind === 'rescue') {
      note(130, 1040, 0.7, 0.06, 0, 'triangle')
      dust(26, '#ff9dbb', 4)
      tag('SAVED!', '#ff9dbb', 1.6)
    } else if (kind === 'wall') note(300, 520, 0.2, 0.025, 0, 'triangle')
    else if (kind === 'slide') note(420, 160, 0.22, 0.02, 0, 'triangle')
    else if (kind === 'slam') note(520, 110, 0.14, 0.035)
    else if (kind === 'bump') note(110, 80, 0.07, 0.04)
    else if (kind === 'over') {
      game.mode = 'over'
      note(data === 'MISSED IT' ? 330 : 180, 45, 0.55, 0.07, 0, 'triangle')
      if (data !== 'MISSED IT') dust(26, '#ff5470', 4)
      const score = Math.floor(run.score)
      if (score > game.best) {
        game.best = score
        game.record = true
        store('ledge', score)
      }
    }
  }

  // Returns true if the press was spent on a menu instead of a move.
  function advance() {
    if (game.mode === 'play') return false
    if (race) {
      if (game.finished && (game.mode !== 'over' || game.dead > LOCK)) race.start()
      return true
    }
    if (game.mode === 'paused') game.mode = 'play'
    else if (game.mode === 'ready') game.mode = 'play'
    else if (game.dead > LOCK) reset('play')
    return true
  }
  function pause() {
    if (game.mode !== 'play' && game.mode !== 'count') return
    held.clear()
    steer(run, 0)
    release(run)
    swipe = null
    if (!race) game.mode = 'paused'
    // A race cannot wait for a hidden tab, which no longer runs at all.
    else if (document.hidden) {
      run.over = 'LEFT THE RACE'
      emit('over', run.over)
    }
  }
  function follow() {
    if (Boolean(party?.active) !== Boolean(race)) {
      race = party?.active ? createRace(party) : null
      Object.assign(game, { table: null, rivals: [], finished: false })
      reset('ready')
    }
    if (!race) return
    const started = race.poll()
    if (started) {
      reset(started.entered ? 'count' : 'watch', started.seed)
      if (started.entered) run.lane = run.x = race.lane
    }
    if (game.mode === 'count') {
      const before = Math.ceil(game.wait)
      game.wait = race.wait
      if (game.wait <= 0) {
        game.mode = 'play'
        note(784, 784, 0.35, 0.05, 0, 'triangle')
      } else if (Math.ceil(game.wait) !== before) note(392, 392, 0.12, 0.04, 0, 'triangle')
    }
    Object.assign(game, race.look(run, Boolean(run.over), 'YOU'))
  }
  let watched = false

  return {
    key(code, down) {
      const dir = directions[code]
      if (!down) {
        held.delete(code)
        if (jumps.includes(code) && !jumps.some((k) => held.has(k))) release(run)
        if (dir && run.steer === dir) {
          run.steer = 0
          // Fall back to the other direction if that key is still down.
          const other = [...held].reverse().find((k) => directions[k])
          if (other) steer(run, directions[other], emit)
        }
        return
      }
      if (code === 'KeyP') return game.mode === 'paused' ? advance() : pause()
      const jumping = jumps.includes(code)
      if (!dir && !jumping && !ducks.includes(code)) return
      game.touch = false
      if (game.mode !== 'play') {
        if (jumping) advance()
        return
      }
      held.add(code)
      if (dir) steer(run, dir, emit)
      else if (jumping) jump(run, true, emit)
      else duck(run, emit)
    },
    press(e) {
      game.touch = e.pointerType !== 'mouse'
      if (!advance()) swipe = { x: e.clientX, y: e.clientY, used: false }
    },
    // Act during the swipe, not when it ends. One long drag crosses several lanes.
    move(e) {
      if (!swipe || game.mode !== 'play') return
      const dx = e.clientX - swipe.x,
        dy = e.clientY - swipe.y
      if (Math.max(Math.abs(dx), Math.abs(dy)) < (swipe.used ? SWIPE * 1.2 : SWIPE)) return
      Object.assign(swipe, { x: e.clientX, y: e.clientY, used: true })
      if (Math.abs(dx) > Math.abs(dy)) {
        steer(run, Math.sign(dx), emit)
        run.steer = 0
      } else if (dy < 0) jump(run, true, emit)
      else duck(run, emit)
    },
    release() {
      if (swipe && !swipe.used && game.mode === 'play') jump(run, false, emit)
      swipe = null
    },
    blur: pause,
    // What the others in the lobby get to see.
    report: () => race?.report(run, Boolean(run.over)) ?? null,
    draw(dt) {
      time += dt
      follow()
      if (game.mode === 'play') {
        behind += dt * tempo(run)
        while (behind >= STEP) {
          behind -= STEP
          step(run, emit)
        }
        run.course.extend(run.z + 100)
        trail(dt)
      } else if (game.mode === 'over') {
        game.dead += dt
        run.vy = Math.min(run.vy, 3) - 26 * dt
        run.y += run.vy * dt
      }
      if (game.mode !== 'paused') {
        for (const p of game.particles) {
          p.life -= dt
          p.x += p.vx * dt
          p.y += p.vy * dt
          p.z += p.vz * dt
          p.vy -= 9 * dt
        }
        for (const coin of game.pulled) coin.life -= dt * 5
        game.pulled = game.pulled.filter((coin) => coin.life > 0)
        for (const t of game.tags) t.life -= dt * 1.6
        game.particles = game.particles.filter((p) => p.life > 0)
        game.tags = game.tags.filter((t) => t.life > 0)
      }
      const watching =
        race && game.rivals.length && (game.mode === 'watch' || (game.mode === 'over' && game.dead > 1.6))
      if (watched && !watching) game.fresh = true
      watched = Boolean(watching)
      if (watching) {
        const { run: seen, member, changed } = race.watch(game.rivals, dt)
        const rivals = game.rivals.filter((m) => m !== member)
        const scene = { ...game, rivals, mode: 'watch', watching: member.name, fresh: changed || game.fresh }
        Object.assign(scene, { particles: [], pulled: [], tags: [], look: member.look })
        view.draw(seen, scene, time, dt, 0)
      } else {
        game.look = look()
        game.bank = wallet.coins
        view.draw(run, game, time, dt, game.mode === 'play' ? behind * run.speed : 0)
      }
      game.fresh = false
    },
  }
}
