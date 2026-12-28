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
const AIR_SHIFTS = 2
const REPEAT = 0.15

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
    shifts: AIR_SHIFTS,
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
    over: null,
  }
  course.extend(run.z + 90)
  return run
}

export const multiplier = (run) => 1 + Math.floor(run.flow / 2)
export const fallen = (run, cell) =>
  cell.kind === 'crumble' && run.time - (run.touched.get(cell.id) ?? Infinity) > FUSE

function cellAt(run, lane, row = run.row) {
  const cell = run.course.rows[row]?.cells[lane]
  return cell && !fallen(run, cell) ? cell : null
}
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
    if (run.shifts <= 0) return
  }
  const cell = cellAt(run, lane)
  if (cell && cell.top > run.y + GRAB) return emit('bump')
  if (!run.grounded) run.shifts--
  run.lane = lane
  emit('shift', dir)
}
export function steer(run, dir, emit = () => {}) {
  run.steer = dir
  run.steerAt = run.time + REPEAT * 1.25
  if (dir) shift(run, dir, emit)
}

function leap(run, emit) {
  const perfect = edgeTime(run) < EDGE
  const wall = run.wall
  run.buffer = run.coyote = run.slide = 0
  run.grounded = run.slammed = false
  run.vy = JUMP
  run.cut = true
  run.shifts = AIR_SHIFTS
  if (wall) {
    run.wall = 0
    shift(run, -wall, emit)
    run.shifts = AIR_SHIFTS
  }
  if (perfect) {
    run.flow = Math.min(MAX_FLOW, run.flow + 1)
    run.flowUntil = run.time + 6
    run.perfects++
    run.score += 10 * multiplier(run)
  }
  emit('jump', perfect)
}
export function jump(run, held = true, emit = () => {}) {
  run.held = held
  if (run.grounded || run.wall || run.coyote > 0) leap(run, emit)
  else run.buffer = BUFFER
}
export function release(run) {
  run.held = false
}
export function duck(run, emit = () => {}) {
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
  run.shifts = AIR_SHIFTS
  run.cut = false
  if (!run.touched.has(cell.id)) {
    run.touched.set(cell.id, run.time)
    if (cell.kind === 'post') {
      run.score += 25 * multiplier(run)
      emit('post', 25 * multiplier(run))
    }
  }
  if (cell.kind === 'slime') {
    run.vy = BOUNCE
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
function crash(run, reason, emit) {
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
  run.x += clamp(run.lane - run.x, -9 * dt, 9 * dt)

  const distance = run.speed * dt
  run.z += distance
  run.score += distance * multiplier(run)
  while (run.course.rows[run.row].z1 <= run.z) {
    run.row++
    enter(run, emit)
    if (run.over) return
  }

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
  run.vy -= (run.wall ? 4 : GRAVITY) * dt
  const before = run.y
  run.y += run.vy * dt
  if (run.vy <= 0) {
    const floor = support(run, before - run.y + 0.001)
    if (floor && floor.top >= run.y) return land(run, floor, emit)
  }
  if (run.y < -4) crash(run, 'MISSED IT', emit)
}
