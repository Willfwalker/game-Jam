import test from 'node:test'
import assert from 'node:assert/strict'
import { choices, original, outfit, parseLook, randomLook } from '../src/arcade/look.js'
import { chipAt, layout } from '../src/arcade/closet.js'
import { createBonus } from '../src/games/bonus.js'
import { machines } from '../src/arcade/cabinets.js'

test('a saved look comes back, and damaged or outdated saves fall back safely', () => {
  for (let i = 0; i < 50; i++) {
    const look = randomLook()
    assert.deepEqual(parseLook(JSON.stringify(look)), look)
  }
  for (const bad of [null, undefined, '', '{', 'null', '7', '[]', '"cap"'])
    assert.deepEqual(parseLook(bad), original)
  assert.deepEqual(parseLook('{"style":"curls","hat":"plaid","extra":1}'), { ...original, style: 'curls' })
})

test('every style and face draws a full sprite with a colour for each pixel', () => {
  for (const row of choices) {
    assert.ok(row.options.length <= 8)
    assert.equal(new Set(row.options.map((o) => o.id)).size, row.options.length)
  }
  for (const style of choices.find((r) => r.key === 'style').options)
    for (const face of choices.find((r) => r.key === 'face').options) {
      const { head, back, colors } = outfit({ ...original, style: style.id, face: face.id })
      for (const side of [head, back]) {
        assert.equal(side.length, 12)
        for (const line of side) {
          assert.equal(line.length, 18, style.id + ' ' + line)
          for (const p of line) assert.ok(p === '.' || colors[p], style.id + ' ' + p)
        }
      }
    }
})

test('the closet fits the screen and every choice can be clicked', () => {
  for (const [w, h] of [[320, 568], [375, 667], [390, 844], [768, 1024], [844, 390], [1280, 720], [3440, 1080]]) {
    const view = layout(w, h)
    assert.ok(view.stage.y >= 84 && view.stage.h > 80, w + 'x' + h)
    assert.ok(view.x >= 0 && view.x + view.w <= w && view.stage.x >= 0)
    assert.ok(view.row >= 30 && view.y + view.row * choices.length <= h)
    assert.ok(view.buttons + 40 <= h)
    const hits = new Set()
    for (let x = view.x; x < view.x + view.w; x += 4)
      for (let y = view.y; y < view.y + view.row * choices.length; y += 4) {
        const hit = chipAt(view, x, y)
        if (hit) hits.add(hit.row + ':' + hit.index)
      }
    assert.equal(hits.size, choices.reduce((n, r) => n + r.options.length, 0))
  }
})

test('bonus cabinets keep separate best scores after leaving', () => {
  const saved = new Map()
  const scores = { read: (k) => saved.get(k) ?? null, store: (k, v) => saved.set(k, String(v)) }
  const shown = []
  const c = new Proxy({}, {
    get: (_, k) => (k === 'fillText' ? (s) => shown.push(s) : () => ({ addColorStop() {} })),
    set: () => true,
  })
  const best = (m) => {
    shown.length = 0
    createBonus(m, () => {}, scores).draw(c, 0, 0)
    return Number(shown.find((s) => s.startsWith('SCORE')).split('BEST ')[1])
  }
  const stack = machines.find((m) => m.id === 'stack'),
    prism = machines.find((m) => m.id === 'prism')
  const game = createBonus(stack, () => {}, scores)
  game.press(0)
  game.draw(c, 0, 0.9)
  game.press(0)
  assert.equal(best(stack), 1)
  assert.equal(best(prism), 0)
})
