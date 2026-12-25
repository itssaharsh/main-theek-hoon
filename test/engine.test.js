import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { start, question, answer } from '../src/engine.js'

const read = f => JSON.parse(readFileSync(new URL('../data/' + f, import.meta.url)))
const cases = read('cases.json'), talks = read('talks.json')

// every way of answering a round, played to its end
function* games(round, state = start(round), keys = []) {
  if (state.end) { yield { ...state, keys }; return }
  const key = question(round, state).key
  for (let i = 0; i < 4; i++) yield* games(round, answer(round, state, i).state, [...keys, key])
}

test('there are cases to play', () => assert.ok(cases.length >= 3 && talks.length >= 1))

for (const c of cases) test(c.title + ': one way through, every other road closes', () => {
  const closes = new Set(), asked = new Set()
  for (const g of games(c)) {
    const way = Object.entries(c.way).every(([s, p]) => g.list[s - 1]?.pick === p - 1)
    assert.equal(g.end.won, way)
    assert.ok(g.end.line.say, 'she has a last line')
    g.keys.forEach(k => asked.add(k))
    if (way) continue
    assert.equal(g.end.quote.step, c.quote)
    assert.ok(g.depth > 7)
    closes.add(g.end.key)
  }
  assert.equal(closes.size, c.closes.length, 'every closing line can be reached')
  assert.equal(asked.size, c.steps.reduce((n, s) => n + (s.asks?.length || 1), 0), 'every wording can be reached')
  assert.ok(c.steps.every(s => s.replies.length === 4))
})

for (const [id, lines] of Object.entries(read('spoken.json')).filter(([id]) => cases.some(c => c.id === id))) test(id + ': she has a recorded line for every road', () => {
  const c = cases.find(c => c.id === id), need = new Set(['won', 'after', ...[1, 2, 3, 4].map(n => `said-${c.quote}-${n}`)])
  for (const g of games(c)) [...g.keys, g.end.key].forEach(k => need.add(k))
  assert.deepEqual(Object.keys(lines).filter(k => !k.endsWith('-slow')).sort(), [...need].sort())
})

for (const t of talks) test(t.title + ': ends on every road', () => {
  const all = [...games(t)]
  assert.ok(all.every(g => g.list.length <= 6))
  assert.ok(all.some(g => g.end.won) && all.some(g => !g.end.won))
})

test('spoken words are kept as they were said', () => {
  const c = cases[0], s = answer(c, start(c), 0, 'main kuch bhi bolta').state
  assert.equal(s.list[0].text, 'main kuch bhi bolta')
  assert.equal(question(c, s).say, c.steps[1].say)
  assert.throws(() => answer(c, s, 4))
})
