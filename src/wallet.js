import { shelves } from './arcade/goods.js'

// Coins and purchases, saved in this browser. Every change starts from what is
// saved right now, so a second tab never undoes what the first one earned.
const MOST = 1e9
const tag = (key, id) => key + ':' + id
const whole = (v) => (Number.isFinite(v) && v > 0 ? Math.min(MOST, Math.floor(v)) : 0)

export function createWallet({ read, store }) {
  const coins = () => whole(Number(read('coins')))
  function bought() {
    try {
      const list = JSON.parse(read('owned'))
      return Array.isArray(list) ? list.filter((v) => typeof v === 'string') : []
    } catch {
      return []
    }
  }
  const item = (key, id) => shelves.find((s) => s.key === key)?.items.find((i) => i.id === id)
  function owns(key, id) {
    const goods = item(key, id)
    return Boolean(goods) && (!goods.price || bought().includes(tag(key, id)))
  }
  return {
    get coins() {
      return coins()
    },
    earn(n) {
      store('coins', Math.min(MOST, coins() + whole(n)))
    },
    owns,
    buy(key, id) {
      const goods = item(key, id)
      if (!goods || owns(key, id) || coins() < goods.price) return false
      store('coins', coins() - goods.price)
      store('owned', JSON.stringify([...bought(), tag(key, id)]))
      return true
    },
    // A saved look may only use things that were bought.
    allowed(look) {
      const result = { ...look }
      for (const { key, items } of shelves) if (!owns(key, look[key])) result[key] = items[0].id
      return result
    },
  }
}
