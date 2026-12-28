// Record labels only allow their songs on sites with a name, so YouTube blocks
// them on http://127.0.0.1. The same local server also answers to localhost.
const MARK = 'airwave.move:'

// Goes to localhost if needed, with everything saved here, which browsers keep
// separately for each address. Returns whether the page is being replaced.
export function moveToLocalhost({ page = window, saved = localStorage } = {}) {
  if (page.location.hostname !== '127.0.0.1') return false
  const items = Object.keys(saved)
    .filter((key) => key.startsWith('airwave.'))
    .map((key) => [key, saved.getItem(key)])
  page.name = MARK + JSON.stringify(items)
  const url = new URL(page.location.href)
  url.hostname = 'localhost'
  page.location.replace(url.href)
  return true
}

// Run before anything reads what is saved. Returns whether we just moved here.
export function arrive({ page = window, saved = localStorage } = {}) {
  if (page.location.hostname !== 'localhost' || !page.name.startsWith(MARK)) return false
  const text = page.name.slice(MARK.length)
  page.name = ''
  try {
    // What is already saved at this address wins.
    for (const [key, value] of JSON.parse(text))
      if (key.startsWith('airwave.') && saved.getItem(key) === null) saved.setItem(key, value)
  } catch {
    /* Private browsing */
  }
  return true
}
