// Turns the writers' files of cases and talks into the data the game plays. Usage: node scripts/import-cases.mjs <folder with the four files>
import { readFileSync, writeFileSync } from 'node:fs'

const from = process.argv[2]
const read = name => JSON.parse(readFileSync(from + '/' + name, 'utf8'))
const hers = s => s.replace(/(\w+)\/\w+/g, '$1') // "sunaungi/sunaunga": her form comes first
const line = l => ({ say: hers(l.line || l.riya), en: l.en || '' }), when = l => (Object.keys(l.when || {}).length ? { when: l.when } : {})

const cases = [...read('CASES-BANK.json'), ...read('MUMMY-BANK.json')].map(c => {
  const [, say, , en = ''] = c.aftertaste.match(/^(.*?)( \(([^()]+)\))?$/s)
  // a wording that needs the whole way through is never heard: the round is over by then
  return {
    id: c.id.toLowerCase(), title: c.title, quote: c.trap_laid_at, way: c.way,
    steps: c.steps.map((s, i) => ({
      ...(c.asks?.[i + 1] ? { asks: c.asks[i + 1].filter(a => !Object.entries(c.way).every(([n, p]) => a.when[n]?.every(x => x === p))).map(a => ({ ...when(a), ...line(a) })) } : { say: s.riya, en: s.en }),
      ...(s.slow_line && { slow: { say: s.slow_line, en: s.slow_line_en } }),
      replies: s.replies.map(r => ({ text: r.text, en: r.en })),
    })),
    closes: c.closes.map(l => ({ ...when(l), ...line(l) })), won: line(c.won), after: { say: hers(say), en },
  }
})

const talks = [].concat(read('TREES.json')).flatMap(t => t.trees || t).map(t => ({
  id: t.id, title: t.title, start: t.start,
  nodes: Object.fromEntries(Object.entries(t.nodes).map(([k, n]) => [k, {
    say: n.say, en: n.en, ...(n.slow_line && { slow: { say: n.slow_line, en: n.slow_line_en } }),
    replies: n.choices.map(r => ({ text: r.text, en: r.en, outcome: r.outcome, next: r.next, react: { say: r.reaction, en: r.reaction_en } })),
  }])),
}))

writeFileSync(new URL('../data/cases.json', import.meta.url), JSON.stringify(cases, null, 1) + '\n')
writeFileSync(new URL('../data/talks.json', import.meta.url), JSON.stringify(talks, null, 1) + '\n')
// Kabir plays the same rounds; here stands only what he words differently. What he says aloud keeps the pace of Riya's line.
const forms = read('KABIR-FORMS.json'), hears = JSON.parse(readFileSync(new URL('../data/spoken.json', import.meta.url), 'utf8')), page = {}, aloud = {}
for (const [id, lines] of Object.entries(forms)) for (const [k, { say, en, spoken }] of Object.entries(lines)) {
  if (!k.startsWith('said')) (page[id] ??= {})[k] = { say, ...(en && { en }) }
  if (spoken) (aloud[id] ??= {})[k] = [spoken, ...hears[id][k].slice(1)]
}
writeFileSync(new URL('../data/kabir.json', import.meta.url), JSON.stringify(page, null, 1) + '\n')
writeFileSync(new URL('../data/spoken-kabir.json', import.meta.url), JSON.stringify(aloud, null, 1) + '\n')
console.log(cases.length + ' cases, ' + talks.length + ' talks')
