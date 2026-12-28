import { clamp } from '../physics.js'
import { machines } from './cabinets.js'

export const hall = { w: 1248, h: 838, floor: 110, head: 24, row: 149, spawn: 206 }
const mid = hall.w / 2
// Positions are the centres of the cabinet bases, in world units.
const locations = {
  wipeout: [mid - 34, 159, 60],
  dylan: [mid + 34, 159, 60],
  stack: [mid - 166, 144, 55],
  prism: [mid + 166, 144, 55],
  turbo: [119, 215, 67],
  rush: [198, 215, 67],
  orbit: [1050, 215, 67],
  astro: [1129, 215, 67],
  frost: [301, 530, 69],
  ledge: [947, 530, 69],
  pulse: [509, 683, 67],
  nova: [739, 683, 67],
}
for (const m of machines) {
  const [x, y, w] = locations[m.id]
  Object.assign(m, { x, y, w, top: y - (w * 134) / 80 })
}

// Two seats by the main aisle, for playing against other visitors.
export const table = {
  id: 'chess',
  type: 'chess',
  name: 'CHESS',
  accent: '#58ffed',
  x: mid - 88,
  y: 312,
  w: 80,
  top: 258,
}
// Across the aisle, a mirror for changing how the player looks.
export const mirror = {
  id: 'closet',
  type: 'closet',
  name: 'CLOSET',
  accent: '#ff5fae',
  x: mid + 88,
  y: 312,
  w: 80,
  top: 246,
}
// The big counter in the corner, where coins are spent.
export const shop = {
  id: 'shop',
  type: 'prizes',
  name: 'SHOP',
  accent: '#ffbe46',
  x: 1091,
  y: 704,
  w: 206,
  top: 560,
}
// In the open floor of the speedway, for a faster kind of game against another visitor.
export const rink = {
  id: 'hockey',
  type: 'hockey',
  name: 'AIR HOCKEY',
  accent: '#b98bff',
  x: 151,
  y: 371,
  w: 120,
  top: 321,
}
export const stations = [...machines, table, mirror, shop, rink]

export const props = [
  { type: 'planet', x: 1097, y: 371, w: 136, h: 106 },
  { type: 'snacks', x: 157, y: 704, w: 206, h: 144 },
  { id: 'disco', type: 'booth', name: 'DISCO', accent: '#ef56da', x: mid, y: 678, w: 144, h: 123 },
  ...[mid - 202, mid + 202].flatMap((x) =>
    [350, 677].map((y) => ({ type: 'bench', x, y, w: 98, h: 45 })),
  ),
  ...[77, 1171].map((x) => ({ type: 'bench', x, y: 509, w: 98, h: 45 })),
  ...[224, 378, 870, 1024].map((x) => ({ type: 'plant', x, y: 519, w: 32, h: 48 })),
  ...[68, 248, 1000, 1180].map((x) => ({ type: 'plant', x, y: 209, w: 32, h: 48 })),
].map((o) => ({ ...o, top: o.y - o.h }))
// Where the music is chosen, without leaving the room.
export const disco = props.find((o) => o.id === 'disco')
export const coins = [
  { x: mid - 109, y: 202 },
  { x: 150, y: 278 },
  { x: 1098, y: 278 },
  { x: 274, y: 757 },
  { x: 974, y: 757 },
]
export const bounds = { left: 21, right: hall.w - 21, top: hall.row + 17, bottom: hall.h - 54 }
const obstacles = [...stations, ...props]
  .map((o) => ({
    left: o.x - o.w * 0.48 - 8,
    right: o.x + o.w * 0.48 + 8,
    top: o.y - 26,
    bottom: o.y + 6,
  }))
  .filter((o) => o.bottom > bounds.top)
function inside(p, b) {
  return p.x > b.left && p.x < b.right && p.y > b.top && p.y < b.bottom
}
export function walkable(p) {
  return (
    p.x >= bounds.left &&
    p.x <= bounds.right &&
    p.y >= bounds.top &&
    p.y <= bounds.bottom &&
    !obstacles.some((b) => inside(p, b))
  )
}
export function walk(p, dx, dy) {
  const x = clamp(p.x + dx, bounds.left, bounds.right)
  if (walkable({ x, y: p.y })) p.x = x
  const y = clamp(p.y + dy, bounds.top, bounds.bottom)
  if (walkable({ x: p.x, y })) p.y = y
}
const distance = (a, b) => Math.hypot(b.x - a.x, b.y - a.y)
// A segment crosses a base only if it is inside both axis intervals at once.
export function clearPath(a, b) {
  for (const box of obstacles) {
    let start = 0,
      end = 1
    for (const axis of ['x', 'y']) {
      const delta = b[axis] - a[axis]
      const low = axis === 'x' ? box.left : box.top
      const high = axis === 'x' ? box.right : box.bottom
      if (!delta) {
        if (a[axis] <= low || a[axis] >= high) end = 0
      } else {
        const t1 = (low - a[axis]) / delta,
          t2 = (high - a[axis]) / delta
        start = Math.max(start, Math.min(t1, t2))
        end = Math.min(end, Math.max(t1, t2))
      }
    }
    if (start < end) return false
  }
  return true
}
const corners = obstacles
  .flatMap((b) =>
    [b.left - 1, b.right + 1].flatMap((x) => [b.top - 1, b.bottom + 1].map((y) => ({ x, y }))),
  )
  .filter(walkable)
let links
export function route(start, tap) {
  const goal = { x: clamp(tap.x, bounds.left, bounds.right), y: clamp(tap.y, bounds.top, bounds.bottom) }
  for (const b of obstacles) if (inside(goal, b)) goal.y = b.bottom + 4
  if (clearPath(start, goal)) return [goal]
  // Cache the static visibility graph. Only the endpoints change between taps.
  links ??= new Map(corners.map((a) => [a, corners.filter((b) => b !== a && clearPath(a, b))]))
  const cost = new Map([[start, 0]])
  const previous = new Map()
  const open = new Set([start])
  while (open.size) {
    let current,
      best = Infinity
    for (const p of open) {
      const score = cost.get(p) + distance(p, goal)
      if (score < best) {
        best = score
        current = p
      }
    }
    if (clearPath(current, goal)) {
      const path = [goal]
      while (current !== start) {
        path.unshift(current)
        current = previous.get(current)
      }
      return path
    }
    open.delete(current)
    for (const next of links.get(current) ?? corners.filter((b) => clearPath(current, b))) {
      const value = cost.get(current) + distance(current, next)
      if (value >= (cost.get(next) ?? Infinity)) continue
      previous.set(next, current)
      cost.set(next, value)
      open.add(next)
    }
  }
  return []
}

export function createCamera(width, height) {
  // The viewport is independent of the map. Keep a close view in portrait too.
  const viewHeight = width / height < 1.4 ? 285 : 242
  const scale = Math.max(Math.min(height / viewHeight, width / 199), height / 457, width / hall.w)
  const w = width / scale,
    h = height / scale
  const overhead = h >= 280 && w < 400 ? 34 : 0
  const camera = {
    w,
    h,
    scale,
    x: 0,
    y: 0,
    follow(p, dt) {
      const blend = dt === undefined ? 1 : 1 - Math.exp(-dt * 12)
      const x = clamp(p.x - w / 2, 0, hall.w - w)
      // Show the sign and skyline at the entrance, ease toward centre down the aisle.
      const entrance = clamp((p.y - hall.spawn) / 163, 0, 1)
      const framing = Math.max(h * 0.57, 158 + 24 * clamp((p.y - 680) / 65, 0, 1))
      const offset = Math.max(framing, hall.spawn + overhead - entrance * (48 + overhead))
      const y = clamp(p.y - offset, -overhead, hall.h - h)
      camera.x += (x - camera.x) * blend
      camera.y += (y - camera.y) * blend
    },
    point(u, v) {
      return { x: camera.x + u * w, y: camera.y + v * h }
    },
  }
  return camera
}
