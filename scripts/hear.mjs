// The test bench for the voice: every recorded line goes back through Sarvam's speech to text, and what was heard is held against what was written.
// node --env-file=.env scripts/hear.mjs [how many]      writes data/heard.json; only clips that are new or were made again are sent (about 4 paise each)
import { readFileSync, writeFileSync, existsSync } from 'node:fs'
import { pathToFileURL } from 'node:url'

// Hindi and Latin letters come down to the same few consonants, so that "cute" and क्यूट, or a softer z, count as the same word
const LETTERS = new Map('कk खk गg घg ङn चc छc जj झj ञn टt ठt डd ढd णn तt थt दd धd नn पp फf बb भb मm यy रr लl वv शs षs सs हh'.split(' ').map(p => [...p]))
// numbers come back as figures (दस is heard as 10), so both sides leave them out
const NUMBER = /^(\d+|one|two|three|four|five|six|seven|eight|nine|ten|दो|तीन|चार|पाँच|छह|सात|आठ|नौ|दस|ग्यारह|बारह|पंद्रह|बीस|पचपन|सौ|हज़ार|लाख)$/i
export const bones = text => text.replace(/<\w+>|\[\w+\]/g, '').split(/[\s\-?!.,।‘’“”'"]+/).filter(w => !NUMBER.test(w)).join(' ').normalize('NFD').toLowerCase()
  .replace(/ch/g, 'C').replace(/[td]h|sh|kh|gh|bh/g, x => x[0]).replace(/ph/g, 'f').replace(/ck|q/g, 'k').replace(/c(?=[eiy])/g, 's').replace(/c/g, 'k').replace(/C/g, 'c').replace(/x/g, 'ks').replace(/w/g, 'v').replace(/z/g, 'j')
  .replace(/[\p{Script=Devanagari}]/gu, x => LETTERS.get(x) || (/\p{M}/u.test(x) && 'ंँ'.includes(x) ? 'n' : '')).replace(/[^a-z0-9]|[aeiouhy]/g, '').replace(/(.)\1+/g, '$1')
export function alike(a, b) { // 1: the same, 0: nothing in common
  const x = bones(a), y = bones(b); let row = [...Array(y.length + 1).keys()]
  for (let i = 1; i <= x.length; i++) { const next = [i]; for (let j = 1; j <= y.length; j++) next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (x[i - 1] !== y[j - 1])); row = next }
  return 1 - row[y.length] / Math.max(x.length, y.length, 1)
}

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
