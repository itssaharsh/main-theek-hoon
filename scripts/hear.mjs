// The test bench for the voice: every recorded line goes back through Sarvam's speech to text, and what was heard is held against what was written.
// node --env-file=.env scripts/hear.mjs [how many]      writes data/heard.json; only clips that are new or were made again are sent (about 4 paise each)
import { readFileSync, writeFileSync, existsSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { alike } from '../lib/alike.js'

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { hear } = await import('../lib/sarvam.js'), at = p => new URL('../' + p, import.meta.url).pathname, out = at('data/heard.json')
  const made = JSON.parse(readFileSync(at('data/recorded.json'))), old = existsSync(out) ? JSON.parse(readFileSync(out)) : {}, heard = {}
  const todo = []
  for (const [file, how] of Object.entries(made)) { const [text] = JSON.parse(how); if (old[file]?.text === text) heard[file] = { ...old[file], alike: +alike(text, old[file].back).toFixed(2) }; else todo.push([file, text]) }
  todo.splice(+process.argv[2] || Infinity)
  await Promise.all([0, 1, 2].map(async () => {
    for (let l; (l = todo.shift());) for (let turn = 1; turn < 7; turn++) {
      try { const back = await hear(readFileSync(at('public/' + l[0])), 'audio/mpeg'); heard[l[0]] = { text: l[1], back, alike: +alike(l[1], back).toFixed(2) }; break }
      catch (e) { if (turn === 6) console.log(l[0], e.message); await new Promise(ok => setTimeout(ok, 3000 * turn)) }
    }
  }))
  writeFileSync(out, JSON.stringify(Object.fromEntries(Object.keys(made).filter(k => heard[k]).map(k => [k, heard[k]])), null, 1) + '\n')
  const all = Object.values(heard), right = all.filter(h => h.alike >= 0.85).length
  console.log(all.length + ' lines sent back, ' + right + ' heard right (' + (100 * right / all.length).toFixed(1) + '%)'); console.table(Object.entries(heard).filter(([, h]) => h.alike < 0.85).map(([f, h]) => ({ f, text: h.text, back: h.back, alike: h.alike })))
}
