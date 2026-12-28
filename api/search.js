import { search } from '../src/music/search.js'

export async function GET(request) {
  const query = (new URL(request.url, 'http://localhost').searchParams.get('q') ?? '').trim().slice(0, 80)
  if (!query) return Response.json({ error: 'Nothing to search for' }, { status: 400 })
  try {
    // The same search by someone else is answered from the cache.
    return Response.json(await search(query), { headers: { 'cache-control': 'public, s-maxage=86400' } })
  } catch (error) {
    console.error(error)
    return Response.json({ error: 'Search failed' }, { status: 502 })
  }
}
