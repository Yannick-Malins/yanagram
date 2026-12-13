// Build-time dictionary preparation.
//
// Reads every data/*.txt (one word per line) into a single index:
//   word length -> (sorted letters -> set of words)
// e.g. 6 -> { "ceeehs" -> {"cheese"}, "eilnst" -> {"listen", "silent", ...} }
//
// Then writes one file per word length: public/dict/<length>.txt
// Each file is JSON: { "<sorted letters>": ["word", ...], ... }

import { mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const INPUT_DIR = 'data'
const OUTPUT_DIR = join('public', 'dict')

const index = new Map<number, Map<string, Set<string>>>()

for (const file of readdirSync(INPUT_DIR)) {
  if (!file.endsWith('.txt')) continue

  const lines = readFileSync(join(INPUT_DIR, file), 'utf8').split(/\r?\n/)
  let count = 0

  for (const line of lines) {
    const word = line.trim().toLowerCase()
    if (word.length === 0) continue

    // Spread by code points so accented / non-BMP characters aren't split.
    const letters = [...word]
    const length = letters.length
    const key = letters.sort().join('')

    let byKey = index.get(length)
    if (!byKey) {
      byKey = new Map()
      index.set(length, byKey)
    }

    let words = byKey.get(key)
    if (!words) {
      words = new Set()
      byKey.set(key, words)
    }

    words.add(word)
    count++
  }

  console.log(`build-dict: read ${count} words from ${file}`)
}

// Start from a clean output folder so lengths that no longer exist don't linger.
rmSync(OUTPUT_DIR, { recursive: true, force: true })
mkdirSync(OUTPUT_DIR, { recursive: true })

for (const length of [...index.keys()].sort((a, b) => a - b)) {
  const byKey = index.get(length)!

  // Sets aren't JSON-serialisable, so write each as a sorted array.
  // Keys are sorted too, so the output is deterministic between builds.
  // One letter group per line: still valid JSON (whitespace between tokens
  // is ignored by JSON.parse), but readable and diff-friendly.
  const lines = [...byKey.keys()]
    .sort()
    .map((key) => `${JSON.stringify(key)}:${JSON.stringify([...byKey.get(key)!].sort())}`)

  const outPath = join(OUTPUT_DIR, `${length}.txt`)
  writeFileSync(outPath, `{\n${lines.join(',\n')}\n}\n`)
  console.log(`build-dict: wrote ${outPath} (${byKey.size} letter groups)`)
}
