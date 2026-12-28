import { clamp } from '../physics.js'

// Each player sees their own goal at the bottom, so everything here is in the
// frame of the player whose half is y > H / 2.
export const W = 100
export const H = 170
export const PUCK = 5
export const MALLET = 7.5
export const GOAL = 38
export const CORNER = 15
export const SPOT = { x: W / 2, y: H * 0.69 }
const TOP_SPEED = 205
const HAND_SPEED = 460
const STEP = 1 / 240

export const flip = (p) => ({ x: W - p.x, y: H - p.y, vx: -p.vx, vy: -p.vy })
export const reach = (p) => ({
  x: clamp(p.x, MALLET, W - MALLET),
  y: clamp(p.y, H / 2 + MALLET, H - MALLET),
})

function bounce(p, nx, ny, keep) {
  const into = p.vx * nx + p.vy * ny
  if (into >= 0) return 0
  p.vx -= (1 + keep) * into * nx
  p.vy -= (1 + keep) * into * ny
  return -into
}
// Keeps the puck on the table and returns how hard it hit the side.
// The far end is always closed: only the player defending a goal can say it was scored in.
function walls(p) {
  let hit = 0
  const mouth = Math.abs(p.x - W / 2) < GOAL / 2 && p.y > H / 2
  if (mouth) {
    // Between the posts there is no end wall, only the two posts.
    for (const x of [W / 2 - GOAL / 2, W / 2 + GOAL / 2]) {
      const post = p.y > H ? { x, y: p.y } : { x, y: H }
      const dx = p.x - post.x,
        dy = p.y - post.y,
        d = Math.hypot(dx, dy)
      if (d >= PUCK || !d) continue
      p.x = post.x + (dx / d) * PUCK
      p.y = post.y + (dy / d) * PUCK
      hit = Math.max(hit, bounce(p, dx / d, dy / d, 0.8))
    }
    return hit
  }
  // Rounded corners, so the puck cannot get stuck in one.
  const cx = clamp(p.x, CORNER, W - CORNER),
    cy = clamp(p.y, CORNER, H - CORNER)
  const dx = p.x - cx,
    dy = p.y - cy,
    d = Math.hypot(dx, dy)
  if (d > CORNER - PUCK) {
    p.x = cx + (dx / d) * (CORNER - PUCK)
    p.y = cy + (dy / d) * (CORNER - PUCK)
    hit = bounce(p, -dx / d, -dy / d, 0.9)
  }
  return hit
}
function strike(p, m) {
  let dx = p.x - m.x,
    dy = p.y - m.y,
    d = Math.hypot(dx, dy)
  if (d >= PUCK + MALLET) return 0
  if (d < 0.001) [dx, dy, d] = [0, -1, 1]
  const nx = dx / d,
    ny = dy / d
  p.x = m.x + nx * (PUCK + MALLET)
  p.y = m.y + ny * (PUCK + MALLET)
  const v = { vx: p.vx - m.vx, vy: p.vy - m.vy }
  const hit = bounce(v, nx, ny, 0.75)
  p.vx = v.vx + m.vx
  p.vy = v.vy + m.vy
  return hit
}
function limit(p, most) {
  const speed = Math.hypot(p.vx, p.vy)
  if (speed <= most) return
  p.vx *= most / speed
  p.vy *= most / speed
}

// The hand pulls the mallet along, which gives it a real speed to hit with.
export function pull(m, target, dt) {
  const goal = reach(target)
  const before = { x: m.x, y: m.y }
  const v = { vx: (goal.x - m.x) * 38, vy: (goal.y - m.y) * 38 }
  limit(v, HAND_SPEED)
  Object.assign(m, reach({ x: m.x + v.vx * dt, y: m.y + v.vy * dt }))
  m.vx = (m.x - before.x) / dt
  m.vy = (m.y - before.y) / dt
}

// Slides the puck, hitting the mallet if there is one. Stops early at a goal or
// when the puck leaves for the other half, and says which.
export function slide(p, m, target, dt, touch = () => {}) {
  const n = Math.max(1, Math.ceil(dt / STEP)),
    h = dt / n
  for (let i = 0; i < n; i++) {
    if (m) pull(m, target, h)
    const drag = Math.exp(-0.2 * h)
    p.vx *= drag
    p.vy *= drag
    p.x += p.vx * h
    p.y += p.vy * h
    const hit = m ? strike(p, m) : 0
    limit(p, TOP_SPEED)
    if (hit > 8) touch('hit', hit)
    const wall = walls(p)
    if (wall > 8) touch('wall', wall)
    if (m) {
      // A puck pinned to the side pushes the mallet back.
      const dx = m.x - p.x,
        dy = m.y - p.y,
        d = Math.hypot(dx, dy)
      if (d > 0.001 && d < PUCK + MALLET)
        Object.assign(m, reach({ x: p.x + (dx / d) * (PUCK + MALLET), y: p.y + (dy / d) * (PUCK + MALLET) }))
      if (p.y > H + PUCK) return 'goal'
      if (p.y < H / 2) return 'away'
    }
  }
  return null
}
