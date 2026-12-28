import test from 'node:test'
import assert from 'node:assert/strict'
import { shelves } from '../src/arcade/goods.js'
import { dress, original, outfit, parseLook, randomLook } from '../src/arcade/look.js'
import { petArt } from '../src/arcade/pets.js'
import { layout, createShop } from '../src/arcade/shop.js'
import { trailColors } from '../src/arcade/trails.js'
import { createWallet } from '../src/wallet.js'

function browser(start = {}) {
  const saved = new Map(Object.entries(start))
  const access = { read: (k) => saved.get(k) ?? null, store: (k, v) => saved.set(k, String(v)) }
  return { saved, open: () => createWallet(access) }
}

test('coins add up, survive a reload, and two tabs do not overwrite each other', () => {
  const { open } = browser()
  const one = open(),
    two = open()
  assert.equal(one.coins, 0)
  for (let i = 0; i < 60; i++) one.earn(1)
  two.earn(50)
  one.earn(5)
  assert.deepEqual([one.coins, two.coins, open().coins], [115, 115, 115])
})

test('buying takes the price once and keeps the item', () => {
  const { open } = browser({ coins: '260' })
  const wallet = open()
  assert.equal(wallet.owns('pet', 'pup'), false)
  assert.ok(wallet.buy('pet', 'pup'))
  assert.equal(wallet.coins, 160)
  assert.equal(wallet.buy('pet', 'pup'), false)
  assert.equal(wallet.buy('pet', 'dragon'), false)
  assert.equal(wallet.buy('pet', 'constructor'), false)
  assert.equal(wallet.coins, 160)
  assert.ok(open().owns('pet', 'pup'))
  assert.ok(!open().owns('pet', 'dragon'))
  for (const { key, items } of shelves) assert.ok(wallet.owns(key, items[0].id))
})

test('damaged saves count as nothing, and unpaid items come off', () => {
  for (const coins of ['NaN', '-5', 'null', '', 'Infinity', '{}']) assert.equal(browser({ coins }).open().coins, 0)
  for (const owned of ['{', 'null', '7', '[3,null]', '{"a":1}'])
    assert.equal(browser({ owned }).open().owns('suit', 'ninja'), false)
  const look = { ...original, style: 'curls', suit: 'robot', pet: 'pup' }
  assert.deepEqual(browser({ owned: '["pet:pup"]' }).open().allowed(look), { ...look, suit: 'none' })
})

test('everything for sale can be drawn, saved and shown to others', () => {
  for (const { key, items } of shelves) {
    assert.ok(items.length <= 8 && items[0].price === 0)
    for (const { id, price } of items.slice(1)) {
      assert.ok(price > 0)
      assert.equal(parseLook(JSON.stringify({ ...original, [key]: id }))[key], id)
      assert.notEqual(outfit({ ...original, suit: 'ninja' }), outfit(original))
      if (key === 'trail') assert.ok(trailColors[id].length)
    }
  }
  const pets = shelves.find((s) => s.key === 'pet').items
  assert.deepEqual(pets.map((p) => p.id), Object.keys(petArt))
  for (const [id, { pixels, colors }] of Object.entries(petArt))
    for (const line of pixels) {
      assert.equal(line.length, pixels[0].length, id + ' ' + line)
      for (const p of line) assert.ok(p === '.' || colors[p], id + ' ' + p)
    }
  for (const { id } of shelves.find((s) => s.key === 'suit').items) {
    const { head, back, colors } = outfit({ ...original, suit: id })
    for (const side of [head, back]) {
      assert.equal(side.length, 12, id)
      for (const line of side) {
        assert.equal(line.length, 18, id + ' ' + line)
        for (const p of line) assert.ok(p === '.' || colors[p], id + ' ' + p)
      }
    }
  }
})

test('closet clothes replace a skin and leave the pet and trail alone', () => {
  const look = { ...original, suit: 'robot', pet: 'frog', trail: 'fire' }
  const next = dress(look, randomLook())
  assert.deepEqual([next.suit, next.pet, next.trail], ['none', 'frog', 'fire'])
})

const sizes = [[320, 568], [375, 667], [390, 844], [768, 1024], [844, 390], [1280, 720], [3440, 1080]]
test('the shop fits the screen without anything overlapping', () => {
  for (const [w, h] of sizes) {
    const view = layout(w, h)
    const boxes = [view.stage, view.act, view.done, ...[0, 1, 2].map(view.tab), ...Array.from({ length: 8 }, (_, i) => view.card(i))]
    boxes.forEach((a, i) => {
      assert.ok(a.x >= 0 && a.x + a.w <= w + 0.01 && a.y >= 84 && a.y + a.h <= h, w + 'x' + h + ' ' + i)
      assert.ok(a.w >= 60 && a.h >= 30, w + 'x' + h + ' ' + i)
      for (const b of boxes.slice(i + 1))
        assert.ok(a.x + a.w <= b.x + 0.01 || b.x + b.w <= a.x + 0.01 || a.y + a.h <= b.y + 0.01 || b.y + b.h <= a.y + 0.01, w + 'x' + h + ' ' + i)
    })
  }
})

test('looking is free: only the button spends coins, and it puts the item on', () => {
  const { open } = browser({ coins: '120' })
  const wallet = open()
  let look = original
  const paint = new Proxy({}, { get: () => () => ({ addColorStop() {} }), set: () => true })
  const canvas = {
    width: 1280, height: 720, clientWidth: 1280, clientHeight: 720,
    getContext: () => paint, getBoundingClientRect: () => ({ left: 0, top: 0 }),
  }
  const shop = createShop(canvas, () => {}, { wallet, get: () => look, set: (v) => (look = v), done() {} })
  shop.draw(0.016)
  const view = layout(1280, 720)
  const click = (b) => shop.press({ clientX: b.x + b.w / 2, clientY: b.y + b.h / 2 })
  click(view.card(1))
  assert.deepEqual([wallet.coins, look.pet], [120, 'cat'])
  click(view.act)
  click(view.act)
  assert.deepEqual([wallet.coins, look.pet], [20, 'pup'])
  click(view.card(7))
  click(view.act)
  assert.deepEqual([wallet.coins, look.pet], [20, 'pup'])
  for (const code of ['ArrowUp', 'ArrowUp', 'ArrowRight', 'ArrowDown', 'ArrowRight', 'Enter']) shop.key(code, true)
  assert.deepEqual([wallet.coins, look.suit], [20, 'none'])
  click(view.tab(0))
  click(view.card(0))
  click(view.act)
  assert.deepEqual([wallet.coins, look.pet], [20, 'cat'])
})
