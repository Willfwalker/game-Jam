import { parseCode, parseName } from './lobby.js'

const places = { arcade: 'WALKING', wipeout: 'WIPEOUT', closet: 'CLOSET', chess: 'CHESS', hockey: 'AIR HOCKEY' }

export function lobbyPanel({ lobby, name, rename }) {
  const el = (id) => document.getElementById('lobby-' + id)
  const panel = el('panel'),
    button = el('open')
  let copied = 0,
    shown = ''
  // The address carries the code, so a reload or a copied link leads back here.
  function address() {
    const url = new URL(location.href)
    if (lobby.code) url.searchParams.set('lobby', lobby.code)
    else url.searchParams.delete('lobby')
    try {
      history.replaceState(null, '', url)
    } catch {
      /* Opened from a file */
    }
    return url
  }
  function refresh() {
    const people = lobby.active ? lobby.members() : []
    const list = [{ name: name() + ' (YOU)' }, ...people.map((p) => ({ name: p.name, where: p.where }))]
    const key = JSON.stringify([lobby.code, lobby.online, list, Date.now() < copied])
    if (key === shown) return
    shown = key
    el('count').textContent = lobby.active ? list.length : ''
    button.setAttribute('aria-label', lobby.active ? `Lobby, ${list.length} here` : 'Lobby')
    el('out').hidden = lobby.active
    el('in').hidden = !lobby.active
    el('code').textContent = lobby.code ?? ''
    el('copy').textContent = Date.now() < copied ? 'LINK COPIED' : 'COPY INVITE LINK'
    el('status').textContent = !lobby.online
      ? 'CONNECTING...'
      : people.length
        ? 'PLAY LEDGE TO RACE TOGETHER'
        : 'WAITING FOR FRIENDS'
    el('list').replaceChildren(
      ...list.map((p) => {
        const row = document.createElement('li'),
          where = document.createElement('span')
        row.className = 'flex justify-between gap-3'
        where.className = 'text-cyan-300'
        where.textContent = p.where ? (places[p.where] ?? p.where.toUpperCase()) : ''
        row.append(p.name, where)
        return row
      }),
    )
  }
  function toggle(show = panel.hidden) {
    panel.hidden = !show
    button.setAttribute('aria-expanded', String(show))
    if (show) el('name').value = name()
    refresh()
  }
  function entered() {
    el('error').hidden = true
    address()
    refresh()
  }
  button.onclick = () => toggle()
  el('close').onclick = () => toggle(false)
  el('name').onchange = () => {
    rename(parseName(el('name').value))
    el('name').value = name()
    refresh()
  }
  el('create').onclick = () => {
    lobby.create()
    entered()
  }
  el('form').onsubmit = (e) => {
    e.preventDefault()
    if (!lobby.join(el('input').value)) return (el('error').hidden = false)
    el('input').value = ''
    entered()
  }
  el('leave').onclick = () => {
    lobby.leave()
    entered()
  }
  el('copy').onclick = async () => {
    const url = address().href
    try {
      if (matchMedia('(pointer: coarse)').matches && navigator.share) await navigator.share({ url })
      else await navigator.clipboard.writeText(url)
      copied = Date.now() + 2000
      refresh()
    } catch {
      /* Cancelled, or not allowed */
    }
  }
  const invited = parseCode(new URLSearchParams(location.search).get('lobby'))
  if (invited) {
    lobby.join(invited)
    toggle(true)
  }
  refresh()
  setInterval(refresh, 400)
  return { toggle, visible: () => !panel.hidden }
}
