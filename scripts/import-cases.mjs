// Turns the writers' file of cases and talks into the data the game plays. Usage: node scripts/import-cases.mjs <folder with the two files>
import { readFileSync, writeFileSync } from 'node:fs'

const from = process.argv[2]
const read = name => JSON.parse(readFileSync(from + '/' + name, 'utf8'))

// How she stands and looks, out of the note for the actor. A step may name face or pose itself.
const FACE = [[/shout|furious|angry|explod/i, 'angry'], [/laugh|giggl|silliness|grin|delight/i, 'laugh'], [/icy|cold|flat|dead calm|quiet(?!ly)/i, 'ice'], [/detective|eyebrow|curious|suspicio|narrow|mock/i, 'doubt'], [/hurt|sad|small voice|wounded|shaky/i, 'hurt'], [/surpris|wide|gasp/i, 'wide']]
const POSE = [[/chin|dream|think|magazine/i, 'chin'], [/detective|cross|folded|icy|cold/i, 'folded'], [/shout|point|accus/i, 'point'], [/hips|mock|eyebrow|teas/i, 'hips'], [/soft|shy|sweet|small voice|melt|nostalg|tender/i, 'clasp']]
const first = (rules, text, other) => rules.find(([r]) => r.test(text || ''))?.[1] || other

const cases = read('CASES-BANK.json').map(c => {
  const [, say, , en = ''] = c.aftertaste.match(/^(.*?)( \(([^()]+)\))?$/s)
  const hers = s => s.replace(/(\w+)\/\w+/g, '$1') // "sunaungi/sunaunga": her form comes first
  const line = l => ({ say: hers(l.line || l.riya), en: l.en || '' }), when = l => (Object.keys(l.when || {}).length ? { when: l.when } : {})
  // a wording that needs the whole way through is never heard: the round is over by then
  return {
    id: c.id.toLowerCase(), title: c.title, quote: c.trap_laid_at, way: c.way,
    steps: c.steps.map((s, i) => ({
      say: s.riya, en: s.en, face: s.face || first(FACE, s.acting, 'sweet'), pose: s.pose || first(POSE, s.acting, 'idle'),
      ...(c.asks?.[i + 1] && { asks: c.asks[i + 1].filter(a => !Object.entries(c.way).every(([n, p]) => a.when[n]?.every(x => x === p))).map(a => ({ ...when(a), ...line(a) })) }),
      ...(s.slow_line && { slow: { say: s.slow_line, en: s.slow_line_en } }),
      replies: s.replies.map((r, j) => ({ text: r.text, en: r.en, metres: c.way[i + 1] === j + 1 ? 0 : Math.max(1, r.hole) })),
    })),
    closes: c.closes.map(l => ({ ...when(l), ...line(l) })), won: line(c.won), after: { say: hers(say), en },
  }
})

const talks = [].concat(read('TREES.json')).flatMap(t => t.trees || t).map(t => ({
  id: t.id, title: t.title, start: t.start,
  nodes: Object.fromEntries(Object.entries(t.nodes).map(([k, n]) => [k, {
    say: n.say, en: n.en, acting: n.acting, ...(n.slow_line && { slow: { say: n.slow_line, en: n.slow_line_en, acting: n.slow_acting } }),
    replies: n.choices.map(r => ({ text: r.text, en: r.en, outcome: r.outcome, metres: r.metres, next: r.next, react: { say: r.reaction, en: r.reaction_en, acting: r.acting } })),
  }])),
}))

writeFileSync(new URL('../data/cases.json', import.meta.url), JSON.stringify(cases, null, 1) + '\n')
writeFileSync(new URL('../data/talks.json', import.meta.url), JSON.stringify(talks, null, 1) + '\n')
console.log(cases.length + ' cases, ' + talks.length + ' talks')
