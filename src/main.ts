import './style.css'

// Sorted letters -> words made of exactly those letters (see scripts/build-dict.ts).
type LengthDict = Record<string, string[]>

const form = document.querySelector<HTMLFormElement>('#form')!
const input = document.querySelector<HTMLInputElement>('#letters')!
const button = document.querySelector<HTMLButtonElement>('#go')!
const status = document.querySelector<HTMLParagraphElement>('#status')!
const results = document.querySelector<HTMLUListElement>('#results')!

// Lazy-loaded word maps, one per length. Storing the promise (not the result)
// means two quick clicks for the same length share a single fetch.
const cache = new Map<number, Promise<LengthDict>>()

function loadLength(length: number): Promise<LengthDict> {
  let pending = cache.get(length)
  if (!pending) {
    pending = fetchLength(length)
    // Don't cache failures, so the next click can retry.
    pending.catch(() => cache.delete(length))
    cache.set(length, pending)
  }
  return pending
}

async function fetchLength(length: number): Promise<LengthDict> {
  const res = await fetch(`${import.meta.env.BASE_URL}dict/${length}.txt`)

  // No file means the dictionary has no words of this length.
  // (The Vite dev server answers missing files with index.html instead of a 404.)
  if (res.status === 404 || res.headers.get('content-type')?.includes('text/html')) {
    return {}
  }
  if (!res.ok) throw new Error(`Couldn't load ${length}-letter words (HTTP ${res.status})`)
  return res.json()
}

// Must build keys exactly like the build script: lowercase, split by code point, sort.
function normalise(raw: string): string[] {
  return [...raw.toLowerCase().replace(/\s+/g, '')]
}

function showResults(words: string[]) {
  results.replaceChildren(
    ...words.map((word) => {
      const li = document.createElement('li')
      li.textContent = word
      return li
    }),
  )
}

form.addEventListener('submit', async (event) => {
  event.preventDefault()

  const letters = normalise(input.value)
  if (letters.length === 0) return

  const length = letters.length
  const key = letters.sort().join('')

  button.disabled = true
  status.textContent = cache.has(length) ? '' : `Loading ${length}-letter words…`
  showResults([])

  try {
    const dict = await loadLength(length)
    const matches = dict[key] ?? []

    status.textContent =
      matches.length === 0
        ? `No words found for “${input.value.trim()}”.`
        : `${matches.length} word${matches.length === 1 ? '' : 's'} found:`
    showResults(matches)
  } catch (err) {
    status.textContent = err instanceof Error ? err.message : String(err)
  } finally {
    button.disabled = false
  }
})
