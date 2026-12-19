import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import en from '../src/i18n/en.js'
import uk from '../src/i18n/uk.js'

const SRC = fileURLToPath(new URL('../src', import.meta.url))
const LITERAL = String.raw`'((?:[^'\\]|\\.)*)'`
const T_CALL = new RegExp(String.raw`\bt\(\s*` + LITERAL, 'g')
const TN_CALL = new RegExp(String.raw`\btn\([^{]*\{\s*one:\s*` + LITERAL, 'g')

function* sourceFiles(dir) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name)
    if (entry.isDirectory() && entry.name !== 'i18n') yield* sourceFiles(path)
    else if (/\.jsx?$/.test(entry.name)) yield path
  }
}

const missing = []
for (const file of sourceFiles(SRC)) {
  const code = readFileSync(file, 'utf8').replace(/^\s*\/\/.*$/gm, '')
  for (const [, key] of [...code.matchAll(T_CALL), ...code.matchAll(TN_CALL)]) {
    for (const [lang, dict] of [['en', en], ['uk', uk]]) {
      if (!(key in dict.texts)) missing.push(`${lang}  ${file.slice(SRC.length + 1)}: ${key}`)
    }
  }
}

if (missing.length) {
  console.log(`Brak tłumaczeń (${missing.length}):\n${[...new Set(missing)].join('\n')}`)
  process.exit(1)
}
console.log('Wszystkie teksty mają tłumaczenia (en, uk).')
