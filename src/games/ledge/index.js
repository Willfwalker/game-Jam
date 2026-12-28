import { STEP, duck, jump, newRun, release, steer, step } from './run.js'
import { createView } from './draw.js'

const LOCK = 0.3 // A panicked last press should not skip the result.
const SWIPE = 24
const directions = { ArrowLeft: -1, KeyA: -1, ArrowRight: 1, KeyD: 1 }
const jumps = ['Space', 'ArrowUp', 'KeyW', 'Enter']
const ducks = ['ArrowDown', 'KeyS']

export function createLedge(canvas, { note, read, store }) {
  const view = createView(canvas)
  const game = {
    mode: 'ready',
    best: Number(read('ledge')) || 0,
    touch: matchMedia('(pointer: coarse)').matches,
    particles: [],
    tags: [],
  }
  const held = new Set()
  let run, swipe
  let time = 0,
    behind = 0

  function reset(mode) {
    run = newRun({ seed: Math.floor(Math.random() * 2 ** 31) })
    Object.assign(game, { mode, dead: 0, record: false, particles: [], tags: [], fresh: true })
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
  const tag = (text, color) => (game.tags = [{ text, color, life: 1 }])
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
    if (game.mode === 'paused') game.mode = 'play'
    else if (game.mode === 'ready') game.mode = 'play'
    else if (game.dead > LOCK) reset('play')
    return true
  }
  function pause() {
    if (game.mode !== 'play') return
    game.mode = 'paused'
    held.clear()
    steer(run, 0)
    release(run)
    swipe = null
  }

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
      if (Math.max(Math.abs(dx), Math.abs(dy)) < (swipe.used ? SWIPE * 1.7 : SWIPE)) return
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
    draw(dt) {
      time += dt
      if (game.mode === 'play') {
        behind += dt
        while (behind >= STEP) {
          behind -= STEP
          step(run, emit)
        }
        run.course.extend(run.z + 100)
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
        for (const t of game.tags) t.life -= dt * 1.6
        game.particles = game.particles.filter((p) => p.life > 0)
        game.tags = game.tags.filter((t) => t.life > 0)
      }
      view.draw(run, game, time, dt, game.mode === 'play' ? behind * run.speed : 0)
      game.fresh = false
    },
  }
}
