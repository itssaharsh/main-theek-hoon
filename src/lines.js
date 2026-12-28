// Every line of a round that has a sound clip: its name, the words in both languages, and what stands on the screen.
// The page, the recording script and the test all ask here, so none of them can forget a line.
export function clips(round) {
  if (round.nodes) return [...(round.bang || []).map((l, i) => ({ key: 'bang-' + (i + 1), ...words(l) })), ...(rest(round.line) ? [{ key: 'line', say: rest(round.line), en: rest({ say: round.line.en }) }] : []), ...Object.entries(round.nodes).flatMap(([k, n]) => [{ key: k, ...words(n) }, ...n.replies.map((r, i) => ({ key: k + '-' + (i + 1), ...words(r.react) })), ...(n.slow ? [{ key: k + '-slow', ...words(n.slow) }] : [])])]
  return [
    ...round.steps.flatMap((s, i) => (s.asks || [s]).map((a, j) => ({ key: 'q' + (i + 1) + (s.asks ? '-' + (j + 1) : ''), ...words(a) }))),
    ...round.steps.flatMap((s, i) => s.replies.flatMap((r, j) => r.react ? [{ key: back(s, i, j), ...words(r.react) }] : [])),
    ...(round.quote ? round.steps[round.quote - 1].replies.map((r, i) => ({ key: 'said-' + round.quote + '-' + (i + 1), ...quote(r) })) : []),
    ...round.closes.map((c, i) => ({ key: 'close-' + (i + 1), ...words(c) })),
    { key: 'won', ...words(round.won) }, { key: 'after', ...words(round.after) },
  ]
}
const back = (step, i, j) => 'q' + (i + 1) + (step.asks ? '-1' : '') + '-' + (j + 1) // her comeback to a reply; only questions with one wording have them
const words = l => ({ say: l.say, en: l.en })
export const quote = r => ({ say: 'Tumne kaha tha: “' + r.text + '”', en: 'You said: “' + (r.en || r.text) + '”' })
// A trap begins with the player's own words, {x}, now and then also with earlier ones, {y}. They are spoken live; the rest of the line is a clip.
export const rest = l => l ? l.say.replace(/^.*\{x\}[.?!]*'?[.?!]*\s*/, '') : ''
export const filled = (l, x, y) => Object.fromEntries(['say', 'en'].map(k => [k, l[k].replace('{y}', () => y?.[k]).replace(/\{x\}([.?!]*)/, (_, end) => x[k] + (/[?!]$/.test(x[k]) ? '' : end))]))
export const clip = (lang, id, key, who) => 'voice/' + (who === 'kabir' ? 'kabir/' : '') + (lang === 'en' ? 'en/' : '') + id + '/' + key + '.mp3'

// The same round in Kabir's words: his forms, and yours when you speak to him. The questions, the trap and the way through stay the same.
export function worded(round, forms) {
  if (!forms) return round
  const line = (key, l) => forms[key] ? { ...l, say: forms[key].say, en: forms[key].en || l.en } : l
  const reply = (key, r) => forms[key] ? { ...r, text: forms[key].say, en: forms[key].en || r.en } : r
  if (round.nodes) return { ...round, ...(round.line && { line: line('line', round.line) }), ...(round.bang && { bang: round.bang.map((l, i) => line('bang-' + (i + 1), l)) }), nodes: Object.fromEntries(Object.entries(round.nodes).map(([k, n]) => [k, {
    ...line(k, n), ...(n.slow && { slow: line(k + '-slow', n.slow) }),
    replies: n.replies.map((r, i) => ({ ...reply('r-' + k + '-' + (i + 1), r), react: line(k + '-' + (i + 1), r.react) })),
  }])) }
  return { ...round,
    steps: round.steps.map((s, i) => ({ ...line('q' + (i + 1), s), ...(s.asks && { asks: s.asks.map((a, j) => line('q' + (i + 1) + '-' + (j + 1), a)) }), replies: s.replies.map((r, j) => ({ ...reply('r' + (i + 1) + '-' + (j + 1), r), ...(r.react && { react: line(back(s, i, j), r.react) }) })) })),
    closes: round.closes.map((c, i) => line('close-' + (i + 1), c)), won: line('won', round.won), after: line('after', round.after),
  }
}
