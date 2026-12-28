import { approach, clamp } from '../../physics.js'
import { LANES, createCourse, pace } from './course.js'

export const STEP = 1 / 120
export const MAX_FLOW = 10
export const BAR = { bottom: 0.85, top: 2.7 }
const GRAVITY = 26
const JUMP = 10.5
const HOP = 6
const BOUNCE = 16
const SLAM = -22
const GRAB = 0.55 // How far below a lip the runner can still scramble up.
const FOOT = 0.2
const COYOTE = 0.09
const BUFFER = 0.13
const EDGE = 0.13 // Seconds before the lip that count as an edge jump.
export const FUSE = 0.6
const REPEAT = 0.07
const HOLD = 0.16 // How long a tap can last and still move just one lane.
const STRAFE = 18 // Lanes a second.
export const LASTS = { wings: 9, slow: 4, fever: 8, magnet: 10, moon: 7, bridge: 5 } // Seconds of game time.
const SLOWEST = 0.6
const MOON = 15 // Gravity on the moon.
export const LIFE = 100 // Coins that buy a spare life.
const GLASS = { kind: 'glass', top: 0, id: -1 }

export function newRun(options = {}) {
  const course = createCourse(options)
  const run = {
    course,
    offset: options.offset ?? 0,
    time: 0,
    lane: 3,
    x: 3,
    y: 0,
    z: 3,
    vy: 0,
    row: 0,
    speed: pace(options.offset ?? 0),
    grounded: true,
    cut: false,
    held: false,
    steer: 0,
    steerAt: 0,
    wish: 0,
    wishUntil: 0,
    slide: 0,
    slammed: false,
    coyote: 0,
    buffer: 0,
    wall: 0,
    flow: 0,
    flowUntil: 0,
    score: 0,
    perfects: 0,
    touched: new Map(),
    // Timed power-ups hold the time they run out.
    wings: 0,
    slow: 0,
    fever: 0,
    magnet: 0,
    moon: 0,
    bridge: 0,
    coins: 0,
    taken: new Set(),
    flaps: 0,
    spare: false,
    rescue: null, // The row a spare life is carrying the runner to.
    got: null,
    over: null,
  }
  course.extend(run.z + 90)
  return run
}

export const left = (run, power) => Math.max(0, run[power] - run.time)
export const multiplier = (run) => (1 + Math.floor(run.flow / 2)) * (left(run, 'fever') ? 2 : 1)
// How fast time passes. It eases back up, so slow-mo never ends with a jolt.
export const tempo = (run) => 1 - (1 - SLOWEST) * Math.min(1, left(run, 'slow') / 0.6)
export const fallen = (run, cell) =>
  cell.kind === 'crumble' && run.time - (run.touched.get(cell.id) ?? Infinity) > FUSE

function blockAt(run, lane, row = run.row) {
  const cell = run.course.rows[row]?.cells[lane]
  return cell && !fallen(run, cell) ? cell : null
}
// While a skywalk lasts, every hole is floored with glass.
const cellAt = (run, lane, row) =>
  blockAt(run, lane, row) ?? (left(run, 'bridge') && lane >= 0 && lane < LANES ? GLASS : null)
function under(run) {
  const a = Math.floor(run.x - FOOT + 0.5),
    b = Math.floor(run.x + FOOT + 0.5)
  return a === b ? [cellAt(run, a)] : [cellAt(run, a), cellAt(run, b)]
}
export function support(run, reach = GRAB) {
  let best = null
  for (const cell of under(run))
    if (cell && cell.top <= run.y + reach && (!best || cell.top > best.top)) best = cell
  return best
}

// Seconds until the floor (or the wall being run on) gives out.
function edgeTime(run) {
  const lane = run.wall ? run.lane + run.wall : Math.round(run.x)
  const first = cellAt(run, lane)
  if (!first) return 0
  let end = run.row
  while (end < run.row + 4) {
    const next = cellAt(run, lane, end + 1)
    if (!next || (run.wall ? next.kind !== 'wall' : Math.abs(next.top - first.top) > GRAB)) break
    end++
  }
  const time = (run.course.rows[end].z1 - run.z) / run.speed
  const lit = run.touched.get(first.id)
  return first.kind === 'crumble' && lit !== undefined
    ? Math.min(time, lit + FUSE - run.time)
    : time
}

function shift(run, dir, emit) {
  const lane = run.lane + dir
  if (lane < 0 || lane >= LANES) return
  if (run.rescue) {
    run.lane = lane
    return emit('shift', dir)
  }
  if (run.wall) {
    if (dir === run.wall) return
    run.wall = 0
  }
  if (!run.grounded) {
    // Reaching for a wall that is alongside, or just ahead, never steers into its face.
    for (let i = run.row; run.course.rows[i]?.z0 < run.z + run.speed * 0.45; i++) {
      if (cellAt(run, lane, i)?.kind === 'wall') {
        run.wish = dir
        run.wishUntil = run.time + 0.5
        return
      }
    }
  }
  const cell = cellAt(run, lane)
  if (cell && cell.top > run.y + GRAB) return emit('bump')
  run.lane = lane
  emit('shift', dir)
}
export function steer(run, dir, emit = () => {}) {
  run.steer = dir
  run.steerAt = run.time + HOLD
  if (dir) shift(run, dir, emit)
}

function leap(run, emit) {
  const perfect = edgeTime(run) < EDGE
  const wall = run.wall
  run.buffer = run.coyote = run.slide = 0
  run.grounded = run.slammed = false
  run.vy = JUMP
  run.cut = true
  run.flaps = 1
  if (wall) {
    run.wall = 0
    shift(run, -wall, emit)
  }
  if (perfect) {
    run.flow = Math.min(MAX_FLOW, run.flow + 1)
    run.flowUntil = Math.max(run.flowUntil, run.time + 6)
    run.perfects++
    run.score += 10 * multiplier(run)
  }
  emit('jump', perfect)
}
// About to touch down: a press now is meant for the landing, not the wings.
function landing(run) {
  const floor = run.vy < 0 && support(run)
  return floor && floor.top > run.y + run.vy * BUFFER
}
function flap(run, emit) {
  run.flaps--
  run.vy = JUMP
  run.cut = true
  run.slammed = false
  emit('flap')
}
export function jump(run, held = true, emit = () => {}) {
  if (run.rescue) return
  run.held = held
  if (run.grounded || run.wall || run.coyote > 0) leap(run, emit)
  else if (left(run, 'wings') && run.flaps > 0 && !landing(run)) flap(run, emit)
  else run.buffer = BUFFER
}
export function release(run) {
  run.held = false
}
export function duck(run, emit = () => {}) {
  if (run.rescue) return
  if (run.grounded) {
    run.slide = 0.55
    emit('slide')
  } else {
    run.wall = 0
    run.coyote = run.buffer = 0
    run.vy = SLAM
    run.slammed = true
    emit('slam')
  }
}

function land(run, cell, emit) {
  run.y = cell.top
  run.wall = 0
  run.cut = false
  run.flaps = 1
  if (!run.touched.has(cell.id)) {
    run.touched.set(cell.id, run.time)
    if (cell.kind === 'post') {
      run.score += 25 * multiplier(run)
      emit('post', 25 * multiplier(run))
    }
  }
  if (cell.kind === 'slime') {
    run.vy = left(run, 'moon') ? BOUNCE * 0.8 : BOUNCE
    run.grounded = run.slammed = false
    return emit('bounce')
  }
  run.grounded = true
  run.vy = 0
  emit('land', run.slammed)
  if (run.slammed) run.slide = 0.25
  run.slammed = false
  if (run.buffer > 0) leap(run, emit)
}
function spareLife(run) {
  if (run.spare) run.score += 100 * multiplier(run)
  run.spare = true
}
function pocket(run, emit) {
  const pull = left(run, 'magnet')
  const { rows } = run.course
  for (let i = run.row; rows[i]?.z0 < run.z + (pull ? 5 : 0.4); i++)
    for (const coin of rows[i].coins ?? []) {
      const ahead = coin.z - run.z,
        up = coin.y - run.y,
        aside = Math.abs(coin.x - run.x)
      const close = pull
        ? ahead < 5 && aside < 3.5
        : Math.abs(ahead) < 0.4 && aside < 0.6 && up > -0.4 && up < 1.9
      if (!close || run.taken.has(coin)) continue
      run.taken.add(coin)
      run.coins++
      run.score += 5 * multiplier(run)
      emit('coin', coin)
      if (run.coins % LIFE) continue
      spareLife(run)
      emit('power', 'spare')
    }
}
// A skywalk holds on past its time until there is a real floor to run on.
function holdBridge(run) {
  if (!run.bridge || run.bridge - run.time > 2 * STEP) return
  const lane = Math.round(run.x)
  const { rows } = run.course
  let ahead = run.row
  while (rows[ahead + 1]?.z0 < run.z + run.speed * 0.35) ahead++
  if (blockAt(run, lane) && blockAt(run, lane, ahead)) run.bridge = 0
  else run.bridge = run.time + 2 * STEP
}
function collect(run, emit) {
  const item = run.course.rows[run.row].item
  if (!item || item === run.got || Math.abs(run.z - item.z) > 0.6) return
  if (Math.abs(run.x - item.lane) > 0.6 || Math.abs(run.y + 0.7 - item.y) > 1.2) return
  run.got = item
  const { kind } = item
  if (kind === 'spare') {
    spareLife(run)
  } else run[kind] = run.time + LASTS[kind]
  if (kind === 'fever') {
    run.flow = MAX_FLOW
    run.flowUntil = run.fever
  }
  if (kind === 'bridge') run.y = Math.max(run.y, 0)
  emit('power', kind)
}

// Every section opens on full-width floor, so there is always one ahead.
function refuge(run) {
  const open = (row) => row?.cells.every((cell) => cell?.kind === 'solid' && !cell.top)
  const { rows } = run.course
  for (let i = run.row; i < rows.length; i++)
    if (rows[i].z0 > run.z + 12 && open(rows[i]) && open(rows[i + 1])) return rows[i]
  return null
}
// A spare life flies the runner over the rest of the section. No points for it.
function fly(run, emit) {
  run.z += run.speed * 1.8 * STEP
  while (run.course.rows[run.row].z1 <= run.z) run.row++
  run.y = Math.min(run.y + 15 * STEP, 3.4, Math.max(0, (run.rescue.z0 - run.z) * 0.7))
  if (run.z < run.rescue.z0) return
  run.rescue = null
  land(run, cellAt(run, run.lane), emit)
}
function crash(run, reason, emit) {
  const rescue = run.spare && refuge(run)
  if (rescue) {
    Object.assign(run, { rescue, spare: false, grounded: false, slammed: false })
    Object.assign(run, { wall: 0, slide: 0, vy: 0, coyote: 0, buffer: 0, flow: 0, fever: 0, wish: 0 })
    return emit('rescue')
  }
  run.over = reason
  emit('over', reason)
}

// Test everything the runner just ran into, one row at a time.
function enter(run, emit) {
  for (const cell of under(run)) {
    if (!cell) continue
    const rise = cell.top - run.y
    if (rise > GRAB && rise < 5) return crash(run, 'SPLAT', emit)
    if (cell.kind === 'bar') {
      const head = run.y + (run.slide > 0 ? 0.7 : 1.5)
      if (head > cell.top + BAR.bottom && run.y < cell.top + BAR.top)
        return crash(run, 'BONK', emit)
    }
    if (rise > 0 && !run.grounded) land(run, cell, emit)
  }
}

export function step(run, emit = () => {}) {
  if (run.over) return
  const dt = STEP
  run.time += dt
  run.speed = approach(run.speed, pace(run.z + run.offset) * (1 + 0.02 * run.flow), 3, dt)
  if (run.flow && run.time > run.flowUntil) {
    run.flow--
    run.flowUntil = run.time + 1.5
  }
  if (run.steer && run.time >= run.steerAt) {
    run.steerAt = run.time + REPEAT
    shift(run, run.steer, emit)
  }
  run.slide = Math.max(0, run.slide - dt)
  run.buffer = Math.max(0, run.buffer - dt)
  run.coyote = Math.max(0, run.coyote - dt)
  run.x += clamp(run.lane - run.x, -STRAFE * dt, STRAFE * dt)
  if (run.rescue) return fly(run, emit)

  const distance = run.speed * dt
  run.z += distance
  run.score += distance * multiplier(run)
  while (run.course.rows[run.row].z1 <= run.z) {
    run.row++
    enter(run, emit)
    if (run.over || run.rescue) return
  }
  collect(run, emit)
  pocket(run, emit)
  holdBridge(run)

  if (run.grounded) {
    const floor = support(run)
    if (floor && floor.top > run.y - 0.05) {
      if (floor.kind === 'slime') return land(run, floor, emit)
      run.y = floor.top
      if (!run.touched.has(floor.id)) run.touched.set(floor.id, run.time)
      return
    }
    run.grounded = false
    run.coyote = COYOTE
    run.vy = 0
  }

  if (run.wall) {
    if (cellAt(run, run.lane + run.wall)?.kind !== 'wall') {
      run.wall = 0
      run.coyote = COYOTE
    }
  } else if (run.y > -1.5 && !run.slammed && run.coyote <= 0) {
    const dir = run.wishUntil > run.time ? run.wish : run.steer
    if (dir && Math.abs(run.x - run.lane) < 0.3 && cellAt(run, run.lane + dir)?.kind === 'wall') {
      run.wall = dir
      run.wishUntil = 0
      run.vy = clamp(run.vy, 1.5, 4)
      run.cut = false
      emit('wall', dir)
      if (run.buffer > 0) return leap(run, emit)
    }
  }
  if (run.cut && !run.held && run.vy > HOP) run.vy = HOP
  run.vy -= (run.wall ? 4 : left(run, 'moon') && !run.slammed ? MOON : GRAVITY) * dt
  const before = run.y
  run.y += run.vy * dt
  if (run.vy <= 0) {
    const floor = support(run, before - run.y + 0.001)
    if (floor && floor.top >= run.y) return land(run, floor, emit)
  }
  if (run.y < -4) crash(run, 'MISSED IT', emit)
}
