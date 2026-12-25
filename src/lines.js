// Every line of a round that has a sound clip: its name, the words in both languages, and what stands on the screen.
// The page, the recording script and the test all ask here, so none of them can forget a line.
export function clips(round) {
  if (round.nodes) return Object.entries(round.nodes).flatMap(([k, n]) => [{ key: k, ...words(n) }, ...n.replies.map((r, i) => ({ key: k + '-' + (i + 1), ...words(r.react) })), ...(n.slow ? [{ key: k + '-slow', ...words(n.slow) }] : [])])
  return [
    ...round.steps.flatMap((s, i) => (s.asks || [s]).map((a, j) => ({ key: 'q' + (i + 1) + (s.asks ? '-' + (j + 1) : ''), ...words(a) }))),
    ...round.steps[round.quote - 1].replies.map((r, i) => ({ key: 'said-' + round.quote + '-' + (i + 1), ...quote(r) })),
    ...round.closes.map((c, i) => ({ key: 'close-' + (i + 1), ...words(c) })),
    { key: 'won', ...words(round.won) }, { key: 'after', ...words(round.after) },
  ]
}
const words = l => ({ say: l.say, en: l.en })
export const quote = r => ({ say: 'Tumne kaha tha: “' + r.text + '”', en: 'You said: “' + (r.en || r.text) + '”' })
export const clip = (lang, id, key) => 'voice/' + (lang === 'en' ? 'en/' : '') + id + '/' + key + '.mp3'
