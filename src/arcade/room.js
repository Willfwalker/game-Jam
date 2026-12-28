import { character, ink, text } from './art.js'
import { roomBackground, nightLights } from './rooftop.js'
import { createCat, regular } from './guests.js'
import { createHunt } from './tokens.js'
import { cabinet } from './cabinets.js'
import { closet } from './closet.js'
import { original, outfit } from './look.js'
import { chessTable, chessBadge } from '../chess/table.js'
import { decorate, dance, prop, rovers } from './districts.js'
import { hall, coins, props, stations, table, mirror, route, walk, createCamera } from './world.js'

const axes = [
  ['ArrowLeft', 'KeyA', -1, 0],
  ['ArrowRight', 'KeyD', 1, 0],
  ['ArrowUp', 'KeyW', 0, -1],
  ['ArrowDown', 'KeyS', 0, 1],
]
const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y)
const locations = [...stations, ...props].sort((a, b) => a.y - b.y)
const messages = {
  snacks: 'SODA POP!',
  prizes: 'JACKPOT!',
  booth: 'DANCE!',
  car: 'VROOM!',
  planet: 'BLAST OFF!',
}

function badge(c, m, t) {
  const x = m.x,
    y = m.top - 9 + Math.sin(t * 4)
  c.fillStyle = ink
  c.fillRect(x - 17, y - 6, 34, 12)
  c.fillStyle = '#ffe864'
  c.fillRect(x - 16, y - 5, 32, 10)
  c.fillRect(x - 3, y + 5, 6, 2)
  c.fillRect(x - 1, y + 7, 2, 2)
  text(c, { dylan: 'SOON', closet: 'STYLE' }[m.type] ?? 'PLAY', x, y, 6, '#301043')
}

function minimap(c, map, player, camera, remaining, path, others) {
  const { x, y, w, h } = map
  c.save()
  c.translate(x, y)
  c.fillStyle = ink
  c.fillRect(-2, -2, w + 4, h + 4)
  c.fillStyle = '#26194c'
  c.fillRect(0, 0, w, h)
  c.strokeStyle = '#8c74d9'
  c.lineWidth = 1
  c.strokeRect(0, 0, w, h)
  const sx = w / hall.w,
    sy = h / hall.h
  c.fillStyle = '#48326c'
  for (const o of props) c.fillRect((o.x - o.w / 2) * sx, (o.y - 40) * sy, o.w * sx, 4)
  c.fillStyle = '#d1beff13'
  c.fillRect(camera.x * sx, camera.y * sy, camera.w * sx, camera.h * sy)
  c.strokeStyle = '#cab9ff97'
  c.lineWidth = 0.6
  c.strokeRect(camera.x * sx, camera.y * sy, camera.w * sx, camera.h * sy)
  for (const m of stations) {
    c.fillStyle = m.accent
    c.fillRect(m.x * sx - 1.7, m.y * sy - 3, 3.4, 2.8)
  }
  c.fillStyle = '#ffdc47'
  for (const o of remaining) c.fillRect(o.x * sx - 1, o.y * sy - 1, 2.2, 2.2)
  if (path.length) {
    const goal = path.at(-1)
    c.strokeStyle = '#58ffed'
    c.lineWidth = 1.1
    c.beginPath()
    c.moveTo(player.x * sx, player.y * sy)
    for (const p of path) c.lineTo(p.x * sx, p.y * sy)
    c.stroke()
    c.beginPath()
    c.arc(goal.x * sx, goal.y * sy, 2.3, 0, 2 * Math.PI)
    c.stroke()
  }
  c.fillStyle = '#ff7ac8'
  for (const o of others) c.fillRect(o.x * sx - 1.5, o.y * sy - 1.5, 3, 3)
  c.fillStyle = ink
  c.beginPath()
  c.arc(player.x * sx, player.y * sy, 3.4, 0, 2 * Math.PI)
  c.fill()
  c.fillStyle = 'white'
  c.beginPath()
  c.arc(player.x * sx, player.y * sy, 2.1, 0, 2 * Math.PI)
  c.fill()
  c.restore()
}

export function createRoom(
  canvas,
  open,
  chime,
  chess = () => ({ seats: 0 }),
  look = () => original,
  friends = () => [],
) {
  const c = canvas.getContext('2d')
  const player = { x: hall.w / 2, y: hall.spawn, facing: 1, walking: false }
  const keys = new Set()
  const cat = createCat(),
    hunt = createHunt(chime)
  hunt.arrange(coins)
  cat.place(player, hall)
  let background,
    camera,
    hud,
    mouse,
    touch,
    hover,
    path = [],
    reaction
  function resize() {
    const { width, height } = canvas
    camera = createCamera(width, height)
    camera.follow(player)
    const small = width < height
    const scale = Math.max(width / 905, Math.min(width / (small ? 335 : 620), height / 358))
    const w = width / scale,
      h = height / scale
    const mw = small ? 74 : 86,
      mh = (mw * hall.h) / hall.w
    hud = { width, height, w, h, scale, small, map: { x: w - mw - 13, y: h - mh - 13, w: mw, h: mh } }
    mouse = touch = null
  }
  function local(e) {
    const box = canvas.getBoundingClientRect()
    const u = (e.clientX - box.left) / box.width,
      v = (e.clientY - box.top) / box.height
    return { u, v, p: camera.point(u, v), x: u * hud.w, y: v * hud.h }
  }
  function onMap({ x, y }) {
    const m = hud.map
    return x >= m.x && x <= m.x + m.w && y >= m.y && y <= m.y + m.h
  }
  function nearby() {
    let best,
      range = 85
    for (const m of stations) {
      const d = distance(player, m)
      if (player.y >= m.y - 9 && d < range) {
        range = d
        best = m
      }
    }
    return best
  }
  function pick(p) {
    const m = hover ?? nearby()
    if (m && Math.abs(m.x - p.x) < 18 && Math.abs(m.top - 9 - p.y) < 8) return m
    return locations.find((o) => Math.abs(p.x - o.x) < o.w / 2 && p.y >= o.top && p.y <= o.y + 3)
  }
  function enter(m) {
    if (!m) return
    clear()
    player.x = m.x
    player.y = m.y + 23
    player.walking = false
    camera.follow(player)
    cat.place(player, hall)
    open(m)
  }
  function tap(at) {
    const { p, x, y } = at
    if (onMap(at)) {
      const m = hud.map
      const aim = { x: ((x - m.x) * hall.w) / m.w, y: ((y - m.y) * hall.h) / m.h }
      const token = hunt.remaining.find((o) => distance(o, aim) < 31)
      const game = stations.find((o) => distance(o, aim) < 46)
      path = route(player, token ?? (game ? { x: game.x, y: game.y + 28 } : aim))
      return
    }
    const token = hunt.hit(p)
    if (token) {
      path = route(player, token)
      return
    }
    if (cat.hit(p.x, p.y)) {
      cat.pat()
      chime(0)
      return
    }
    const item = pick(p)
    if (item?.id) return enter(item)
    if (item && messages[item.type]) {
      reaction = { item, life: 1.3 }
      hunt.firework({ x: item.x, y: item.top + 12 })
      chime(item.type === 'car' ? 1 : 4)
    } else if (p.y < hall.floor) {
      hunt.firework(p)
      chime(2)
    } else path = route(player, item ? { x: item.x, y: item.y + 21 } : p)
  }
  function pointer(e) {
    if (!hud) return
    const at = local(e)
    if (e.pointerType === 'touch') {
      mouse = hover = null
      path = []
      touch = { start: at, end: at, drag: false }
    } else tap(at)
  }
  function move(e) {
    if (!hud || !e.isPrimary) return
    if (touch && e.pointerType === 'touch') {
      touch.end = local(e)
      if (distance(touch.start, touch.end) > 8) touch.drag = true
    } else if (e.pointerType === 'mouse') mouse = local(e)
  }
  function release(e) {
    if (!touch || !e.isPrimary) return
    const gesture = touch
    touch = null
    if (!gesture.drag && e.type === 'pointerup') tap(gesture.start)
  }
  function key(code, down) {
    if (!camera) return
    if (!down) {
      keys.delete(code)
      return
    }
    if (['KeyE', 'Space', 'Enter'].includes(code)) return enter(nearby())
    if (!axes.some((axis) => axis.includes(code))) return
    keys.add(code)
    mouse = hover = touch = null
    path = []
  }
  function update(dt) {
    let dx = 0,
      dy = 0
    const travel = dt * 167
    const before = { x: player.x, y: player.y }
    for (const [k, a, x, y] of axes)
      if (keys.has(k) || keys.has(a)) {
        dx += x
        dy += y
      }
    if (touch?.drag) {
      dx = touch.end.x - touch.start.x
      dy = touch.end.y - touch.start.y
      if (Math.hypot(dx, dy) < 6) dx = dy = 0
    }
    if (dx || dy) {
      path = []
      const step = travel / Math.hypot(dx, dy)
      walk(player, dx * step, dy * step)
    } else {
      let budget = travel
      while (path.length && budget > 0) {
        const goal = path[0],
          d = distance(player, goal)
        if (d <= budget) {
          player.x = goal.x
          player.y = goal.y
          path.shift()
          budget -= d
        } else {
          player.x += ((goal.x - player.x) * budget) / d
          player.y += ((goal.y - player.y) * budget) / d
          break
        }
      }
    }
    player.walking = distance(before, player) > 0.001
    if (player.walking) player.back = player.y < before.y - 0.01
    if (Math.abs(player.x - before.x) > 0.01) player.facing = Math.sign(player.x - before.x)
    camera.follow(player, dt)
    cat.update(dt, player)
    hunt.update(dt, player)
    if (reaction && (reaction.life -= dt) <= 0) reaction = null
    if (mouse) {
      const at = { x: mouse.u * hud.w, y: mouse.v * hud.h, p: camera.point(mouse.u, mouse.v) }
      const item = pick(at.p)
      hover = !onMap(at) && item?.id ? item : null
      canvas.style.cursor =
        onMap(at) || item || cat.hit(at.p.x, at.p.y) || hunt.hit(at.p) || at.p.y < hall.floor
          ? 'pointer'
          : 'crosshair'
    } else hover = null
  }
  function drawHud() {
    const { w, h, scale, small, map } = hud
    c.setTransform(scale, 0, 0, scale, 0, 0)
    hunt.counter(c, small)
    minimap(c, map, player, camera, hunt.remaining, path, friends())
    if (touch?.drag) {
      const { start, end } = touch,
        a = Math.atan2(end.y - start.y, end.x - start.x)
      c.fillStyle = '#0b08299c'
      c.beginPath()
      c.arc(start.x, start.y, 27, 0, Math.PI * 2)
      c.fill()
      c.fillStyle = '#f4efffaa'
      const r = Math.min(16, distance(start, end))
      c.beginPath()
      c.arc(start.x + r * Math.cos(a), start.y + r * Math.sin(a), 10, 0, Math.PI * 2)
      c.fill()
    } else if (!player.walking && player.y < hall.spawn + 35 && Math.abs(player.x - hall.w / 2) < 100) {
      const coarse = matchMedia('(pointer: coarse)').matches
      const x = small ? map.x / 2 : w / 2
      const msg = coarse ? 'DRAG TO MOVE   TAP TO PLAY' : 'WASD  MOVE    E  PLAY'
      c.fillStyle = '#0b0829da'
      c.fillRect(x - 97, h - 30, 194, 19)
      text(c, msg, x, h - 20, coarse ? 6.7 : 8, '#eee7ff')
    }
  }
  function draw(dt, time) {
    if (!hud || canvas.width !== hud.width || canvas.height !== hud.height) resize()
    background ??= roomBackground(hall, decorate)
    update(dt)
    const { x, y, w, h, scale } = camera
    c.imageSmoothingEnabled = false
    c.setTransform(scale, 0, 0, scale, -Math.round(x * scale), -Math.round(y * scale))
    if (y < 0) {
      c.fillStyle = ink
      c.fillRect(0, -36, hall.w, 37)
      c.fillStyle = '#1c1541'
      for (let i = 0; i < hall.w; i += 27) c.fillRect(i, -34, 26, 32)
      c.fillStyle = '#583490'
      c.fillRect(0, -3, hall.w, 1)
    }
    c.drawImage(background, 0, 0, hall.w, hall.h)
    if (y < hall.floor) nightLights(c, hall, time)
    if (y + h > 692) dance(c, time)
    hunt.floor(c, hall, time)
    rovers(c, time, camera)
    const active = hover ?? nearby()
    const target = path.at(-1)
    if (target) {
      c.strokeStyle = '#94ffe9'
      c.lineWidth = 1
      c.beginPath()
      c.ellipse(target.x, target.y, 7, 3, 0, 0, Math.PI * 2)
      c.stroke()
    }
    const visible = locations.filter(
      (o) => o.x + o.w / 2 + 30 > x && o.x - o.w / 2 - 30 < x + w && o.y + 32 > y && o.top - 25 < y + h,
    )
    const others = friends().filter((p) => p.x > x - 30 && p.x < x + w + 30 && p.y > y - 10 && p.y < y + h + 60)
    for (const item of [...visible, ...others, player, cat].sort((a, b) => a.y - b.y)) {
      if (item === player) {
        character(c, player, time, hunt.won, outfit(look()))
        continue
      }
      if (item.look) {
        character(c, item, time, true, outfit(item.look))
        continue
      }
      if (item === cat) {
        cat.draw(c)
        continue
      }
      c.save()
      if (player.y < item.y && player.y > item.top - 3 && Math.abs(player.x - item.x) < item.w / 2 + 12)
        c.globalAlpha = 0.23
      if (item === table) chessTable(c, item, time, item === active, chess().seats)
      else if (item === mirror) closet(c, item, time, item === active, look())
      else if (item.id) {
        cabinet(c, item, time, item === active)
        if (['stack', 'astro', 'rush', 'ledge'].includes(item.id) && distance(item, player) > 34)
          regular(c, item, time)
      } else prop(c, item, time)
      c.restore()
    }
    // Names go on top of the furniture. Someone at a cabinet shows what they are playing.
    for (const p of others) {
      text(c, p.name, p.x, p.y - 52, 6.5, '#ffb3e1')
      if (p.where !== 'arcade') text(c, p.where.toUpperCase(), p.x, p.y - 61, 5, '#94ffe9')
    }
    if (reaction) {
      const { item, life } = reaction
      text(c, messages[item.type], item.x, item.top - 20 + life * 9, 9, '#fff1a4')
    }
    hunt.effects(c, player)
    const { label } = chess()
    if (label) chessBadge(c, table, time, label)
    if (active && !(active === table && label)) {
      if (active.top - 17 > y) badge(c, active, time)
      else if (active.top < y - 5) {
        c.fillStyle = ink
        c.fillRect(active.x - 34, y + 4, 68, 14)
        text(c, active.name, active.x, y + 11, 7, active.accent)
      }
    }
    drawHud()
  }
  function clear() {
    keys.clear()
    path = []
    mouse = touch = hover = null
  }
  return { draw, pointer, move, release, key, clear, player }
}
