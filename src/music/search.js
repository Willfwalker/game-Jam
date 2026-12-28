// Searches YouTube Music for songs, the way its own website does. Browsers may
// not call it from another site, so this runs on the server (see api/search.js).
const URL = 'https://music.youtube.com/youtubei/v1/search?prettyPrint=false'
const SONGS = 'EgWKAQIIAWoKEAkQBRAKEAMQBA==' // The "Songs" filter.

export const LONGEST = 1200 // Seconds. Nobody wants to wait for a ten hour mix.

export function seconds(text) {
  if (!/^\d+(:\d\d){1,2}$/.test(text ?? '')) return 0
  return text.split(':').reduce((sum, part) => sum * 60 + Number(part), 0)
}

export function parseResults(data) {
  const rows = []
  const visit = (value) => {
    if (!value || typeof value !== 'object') return
    if (value.musicResponsiveListItemRenderer) rows.push(value.musicResponsiveListItemRenderer)
    else Object.values(value).forEach(visit)
  }
  visit(data?.contents)
  const songs = new Map()
  for (const row of rows) {
    const [name, about] = (row.flexColumns ?? []).map(
      (column) => column.musicResponsiveListItemFlexColumnRenderer?.text?.runs ?? [],
    )
    const id = row.playlistItemData?.videoId
    // Artists, album and length, with a bullet between them.
    const parts = (about ?? []).map((run) => run.text).join('').split(' • ')
    const length = seconds(parts.at(-1))
    if (!id || !name?.length || !length || length > LONGEST || songs.has(id)) continue
    songs.set(id, { id, title: name.map((run) => run.text).join(''), artist: parts[0], length })
  }
  return [...songs.values()].slice(0, 12)
}

export async function search(query, get = fetch) {
  const day = new Date().toISOString().slice(0, 10).replaceAll('-', '')
  const response = await get(URL, {
    method: 'POST',
    headers: { 'content-type': 'application/json', origin: 'https://music.youtube.com' },
    body: JSON.stringify({
      context: { client: { clientName: 'WEB_REMIX', clientVersion: `1.${day}.01.00`, hl: 'en', gl: 'US' } },
      query,
      params: SONGS,
    }),
    signal: AbortSignal.timeout(8000),
  })
  if (!response.ok) throw new Error('YouTube Music answered ' + response.status)
  return parseResults(await response.json())
}
