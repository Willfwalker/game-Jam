import { createPlayer } from './player.js'

const clock = (s) => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0')

// The disco booth: search, a queue, and the player itself.
export function musicPanel({ jukebox, audible, shared, read, store }) {
  const el = (id) => document.getElementById('music-' + id)
  const panel = el('panel')
  const saved = Number(read('music-volume') ?? 50)
  let volume = saved >= 0 && saved <= 100 ? saved : 50,
    searching = 0,
    shown = ''
  el('volume').value = volume
  const player = createPlayer(el('dock'), {
    // Whoever picked a song that cannot be played here moves everyone along.
    failed(key, code) {
      const song = jukebox.current
      if (song?.key === key && song.mine) {
        // 101 and 150 both mean that the owner does not allow it on this site.
        say([101, 150].includes(code) ? 'ITS OWNER BLOCKS THAT SONG HERE' : `YOUTUBE ERROR ${code}`)
        jukebox.skip(key)
      }
    },
  })
  function say(message) {
    el('message').textContent = message
  }
  function row(song, note) {
    const title = document.createElement('span'),
      about = document.createElement('span')
    title.className = 'block truncate text-white'
    title.textContent = song.title
    about.className = 'mt-1 block truncate text-[0.55rem] text-violet-300'
    about.textContent = [song.artist, note].filter(Boolean).join(' · ')
    return [title, about]
  }
  function refresh() {
    const song = jukebox.current
    player.update(audible() ? song : null, volume)
    if (panel.hidden) return
    const status = !song
      ? 'NOTHING PLAYING'
      : !audible()
        ? 'YOUR SOUND IS OFF'
        : player.broken(song)
          ? 'CANNOT BE PLAYED HERE'
          : player.waiting
            ? 'CLICK ANYWHERE TO LISTEN'
            : 'NOW PLAYING'
    el('status').textContent = status
    el('time').textContent = song ? clock(song.age) + ' / ' + clock(song.length) : ''
    el('skip').hidden = !song
    el('shared').textContent = shared() ? 'EVERYONE IN YOUR LOBBY HEARS THIS' : 'JOIN A LOBBY TO LISTEN TOGETHER'
    const next = jukebox.next
    const key = JSON.stringify([song?.key, next.map((e) => e.n + e.by)])
    if (key === shown) return
    shown = key
    el('now').replaceChildren(...(song ? row(song, 'BY ' + song.who) : []))
    el('next').hidden = !next.length
    el('queue').replaceChildren(
      ...next.map((e) => {
        const item = document.createElement('li')
        item.append(...row(e, 'BY ' + e.who))
        return item
      }),
    )
  }
  function results(songs) {
    el('results').replaceChildren(
      ...songs.map((song) => {
        const item = document.createElement('li'),
          button = document.createElement('button')
        button.type = 'button'
        button.className = 'w-full cursor-pointer rounded px-2 py-2 text-left hover:bg-violet-800 focus-visible:bg-violet-800'
        button.append(...row(song, clock(song.length)))
        button.onclick = () => {
          const idle = !jukebox.current
          if (!jukebox.add(song)) return say('THE QUEUE IS FULL')
          say(idle ? '' : 'ADDED TO THE QUEUE')
          results([])
          el('input').value = ''
          refresh()
        }
        item.append(button)
        return item
      }),
    )
  }
  el('form').onsubmit = async (e) => {
    e.preventDefault()
    const query = el('input').value.trim()
    if (!query) return
    const mine = ++searching
    results([])
    say('SEARCHING...')
    try {
      const response = await fetch('/api/search?q=' + encodeURIComponent(query))
      if (!response.ok) throw new Error('Search failed')
      const songs = await response.json()
      if (mine !== searching) return
      results(songs)
      say(songs.length ? '' : 'NO SONGS FOUND')
    } catch {
      if (mine === searching) say('SEARCH IS NOT WORKING RIGHT NOW')
    }
  }
  el('skip').onclick = () => {
    const song = jukebox.current
    if (song) jukebox.skip(song.key)
    refresh()
  }
  el('volume').oninput = () => {
    volume = Number(el('volume').value)
    store('music-volume', volume)
    refresh()
  }
  function toggle(show = panel.hidden) {
    if (show === !panel.hidden) return
    panel.hidden = !show
    if (!show) return panel.contains(document.activeElement) && document.activeElement.blur()
    refresh()
    // After the key press that opened this, so that it is not typed here.
    if (matchMedia('(pointer: fine)').matches) setTimeout(() => el('input').focus(), 60)
  }
  el('close').onclick = () => toggle(false)
  for (const type of ['pointerup', 'keydown']) window.addEventListener(type, () => player.nudge(), true)
  setInterval(refresh, 500)
  refresh()
  return { toggle, visible: () => !panel.hidden }
}
