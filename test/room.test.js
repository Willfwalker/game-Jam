import test from 'node:test'
import assert from 'node:assert/strict'
import { createHunt } from '../src/arcade/tokens.js'
import { createPet } from '../src/arcade/pets.js'
import { hall, route, walkable, walk, createCamera, coins, bounds, stations, disco } from '../src/arcade/world.js'
import { machines } from '../src/arcade/cabinets.js'

const start = { x: hall.w / 2, y: hall.spawn }

test('coins count once and the crown survives switching between camera sizes', () => {
  const notes = []
  const hunt = createHunt((n) => notes.push(n))
  hunt.arrange(coins)
  for (const [i, point] of coins.entries()) {
    const camera = i % 2 ? createCamera(390, 844) : createCamera(1280, 720)
    camera.follow(point)
    const target = camera.point((point.x - camera.x) / camera.w, (point.y - camera.y - 10) / camera.h)
    assert.ok(hunt.hit(target))
    assert.equal(hunt.won, false)
    hunt.update(0.016, point)
    hunt.update(0.016, point)
    assert.equal(hunt.hit(target), undefined)
  }
  assert.deepEqual(notes, [1, 2, 3, 4, 5])
  assert.ok(hunt.won)
  assert.equal(hunt.remaining.length, 0)
})

test('the cat stays on screen by the outer cabinets and follows the player', () => {
  const cat = createPet()
  const player = { x: hall.w - 51, y: hall.h - 35 }
  cat.place(player, hall)
  assert.ok(cat.x < player.x && cat.y < hall.h)
  player.x -= 300
  for (let i = 0; i < 150; i++) cat.update(1 / 60, player)
  assert.ok(Math.abs(cat.x - player.x) < 45)
  assert.ok(cat.hit(cat.x, cat.y - 9))
})

test('every coin and every cabinet is reachable from every other stop without crossing furniture', () => {
  const stops = [start, ...coins, ...[...stations, disco].map((m) => ({ x: m.x, y: m.y + 23 }))]
  for (const from of stops)
    for (const to of stops) {
      const path = route(from, to)
      assert.deepEqual(path.at(-1), to)
      let p = from
      for (const q of path) {
        const n = Math.ceil(Math.hypot(q.x - p.x, q.y - p.y) / 2)
        for (let k = 0; k < n; k++)
          assert.ok(walkable({ x: p.x + ((q.x - p.x) * k) / n, y: p.y + ((q.y - p.y) * k) / n }))
        p = q
      }
    }
})

test('movement stops at cabinet bases and slides along them', () => {
  const m = machines.find((m) => m.id === 'frost')
  const player = { x: m.x, y: m.y + 10 }
  walk(player, 4, -8)
  assert.equal(player.y, m.y + 10)
  assert.equal(player.x, m.x + 4)
})

test('camera follows continuously in both axes, stays inside the arcade and maps screen clicks back to the floor', () => {
  for (const [width, height] of [
    [1280, 720],
    [390, 844],
    [844, 390],
    [768, 1024],
    [844, 844],
    [3440, 1080],
  ]) {
    const cam = createCamera(width, height)
    cam.follow(start)
    assert.ok((start.y - cam.y) / cam.h < 0.9)
    const before = { x: cam.x, y: cam.y }
    const player = { x: start.x + 60, y: start.y + 100 }
    cam.follow(player, 1 / 60)
    assert.ok(cam.x > before.x && cam.x < before.x + 60 && cam.y > before.y)
    for (const x of [bounds.left, bounds.right])
      for (const y of [bounds.top, bounds.bottom]) {
        cam.follow({ x, y })
        assert.ok(cam.x >= 0 && cam.y >= -34 && cam.x + cam.w <= hall.w && cam.y + cam.h <= hall.h)
        const u = (x - cam.x) / cam.w,
          v = (y - cam.y) / cam.h
        assert.ok(u > 0 && u < 1 && v > 0 && v < 1)
        assert.ok(Math.hypot(cam.point(u, v).x - x, cam.point(u, v).y - y) < 0.001)
      }
  }
})
