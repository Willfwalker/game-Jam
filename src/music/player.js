// YouTube's embedded player. Its rules ask for it to stay in view while it
// plays, so it sits in a corner of the arcade and stops when it is put away.
const DRIFT = 2.5 // Seconds away from everyone else before jumping back.

let api
function load() {
  api ??= new Promise((resolve, reject) => {
    window.onYouTubeIframeAPIReady = () => resolve(window.YT)
    const script = document.createElement('script')
    script.src = 'https://www.youtube.com/iframe_api'
    script.onerror = () => {
      api = null
      script.remove()
      reject(new Error('YouTube did not load'))
    }
    document.head.append(script)
  })
  return api
}

export function createPlayer(dock, { failed }) {
  let player,
    ready = false,
    loading = false,
    key = null,
    broken = null,
    volume = null,
    jumped = 0,
    retry = 0
  async function build() {
    if (loading || Date.now() < retry) return
    loading = true
    try {
      const YT = await load()
      const spot = document.createElement('div')
      dock.replaceChildren(spot)
      player = new YT.Player(spot, {
        width: '100%',
        height: '100%',
        playerVars: { autoplay: 1, controls: 0, disablekb: 1, fs: 0, playsinline: 1, rel: 0 },
        events: {
          onReady: () => (ready = true),
          onError: ({ data }) => {
            broken = key
            failed(key, data)
          },
        },
      })
    } catch {
      loading = false
      retry = Date.now() + 10000
    }
  }
  return {
    // Whether this browser could not play the song.
    broken: (song) => Boolean(song) && broken === song.key,
    // Whether the browser is waiting for a click before it allows sound.
    get waiting() {
      return ready && !dock.hidden && key !== null && broken !== key && [-1, 5].includes(player.getPlayerState())
    },
    nudge() {
      if (this.waiting) player.playVideo()
    },
    update(song, loudness) {
      dock.hidden = !song
      if (!song) {
        if (key !== null && ready) player.stopVideo()
        key = null
        return
      }
      if (!player) return void build()
      if (!ready) return
      if (volume !== loudness) player.setVolume((volume = loudness))
      if (key !== song.key) {
        key = song.key
        jumped = Date.now()
        player.loadVideoById({ videoId: song.id, startSeconds: song.age })
      } else if (
        player.getPlayerState() === window.YT.PlayerState.PLAYING &&
        Date.now() - jumped > 5000 &&
        Math.abs(player.getCurrentTime() - song.age) > DRIFT &&
        song.age < player.getDuration() - 1
      ) {
        jumped = Date.now()
        player.seekTo(song.age, true)
      }
    },
  }
}
