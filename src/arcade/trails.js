import { heart, sprite } from './art.js'

export const trailColors = {
  sparkle: ['#fff6b8', '#ffdc47', '#ffffff'],
  bubbles: ['#8fe9ff', '#c9f6ff', '#59cbff'],
  hearts: ['#ff487d', '#ff8bd0', '#ff5fae'],
  fire: ['#ffe45c', '#ff9136', '#ff304f'],
  rainbow: ['#ff4d6d', '#ff9d2e', '#ffe45c', '#4be08a', '#4aa8ff', '#a56dff'],
}
const EVERY = { sparkle: 0.035, bubbles: 0.08, hearts: 0.11, fire: 0.025, rainbow: 0.03 }

// Whatever people leave behind them while they walk.
export function createTrails() {
  let puffs = []
  const waits = new WeakMap()
  return {
    // Call every frame for someone who is moving. `drift` moves the puffs sideways.
    leave(who, x, y, kind, dt, drift = 0) {
      const colors = trailColors[kind]
      if (!colors || puffs.length > 500) return
      const wait = (waits.get(who) ?? 0) - dt
      waits.set(who, wait > 0 ? wait : EVERY[kind])
      if (wait > 0) return
      const spread = (n) => (Math.random() - 0.5) * n
      if (kind === 'rainbow') {
        colors.forEach((color, i) =>
          puffs.push({ kind, x, y: y - 14 + i * 2.2, vx: drift, vy: 0, life: 0.55, size: 6.5, color }),
        )
        return
      }
      const rise = { sparkle: -8, bubbles: -16, hearts: -13, fire: -30 }[kind]
      puffs.push({
        kind,
        x: x + spread(12),
        y: y - 3 + spread(kind === 'sparkle' ? 14 : 4),
        vx: drift + spread(12),
        vy: rise + spread(8),
        life: kind === 'fire' ? 0.5 : 0.8,
        size: 2 + Math.random() * 2,
        color: colors[Math.floor(Math.random() * colors.length)],
      })
    },
    update(dt) {
      puffs = puffs.filter((p) => (p.life -= dt) > 0)
      for (const p of puffs) {
        p.x += p.vx * dt
        p.y += p.vy * dt
      }
    },
    draw(c) {
      for (const { kind, x, y, size, color, life } of puffs) {
        c.globalAlpha = Math.min(1, life * 2.5)
        if (kind === 'hearts') sprite(c, heart, { x: color }, x - 3, y - 3, 0.6)
        else if (kind === 'bubbles') {
          c.strokeStyle = color
          c.lineWidth = 1
          c.strokeRect(x - size / 2, y - size / 2, size, size)
        } else {
          c.fillStyle = color
          const s = kind === 'fire' ? size * (0.5 + life) * 1.5 : size
          c.fillRect(x - s / 2, y - s / 2, s, kind === 'rainbow' ? 2.3 : s)
        }
      }
      c.globalAlpha = 1
    },
  }
}
