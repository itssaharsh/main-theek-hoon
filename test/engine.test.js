import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { start, question, answer } from '../src/engine.js'
import { HEARTS, begin, after, pick } from '../src/house.js'
import { clips, worded } from '../src/lines.js'
import { WORDS } from '../src/words.js'
import { mark, sum } from '../lib/count.js'
import { alike } from '../scripts/hear.mjs'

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
    closes.add(g.end.key)
  }
  assert.equal(closes.size, c.closes.length, 'every closing line can be reached')
  assert.equal(asked.size, c.steps.reduce((n, s) => n + (s.asks?.length || 1), 0), 'every wording can be reached')
  assert.ok(c.steps.every(s => s.replies.length === 4))
})

test('every floor has rounds, and each of them has every line in both languages', () => {
  const spoken = read('spoken.json'), floors = read('floors.json'), heard = new Set([...cases, ...talks].filter(r => spoken[r.id]).map(r => r.id))
  assert.equal(floors.length, 7)
  for (const id of floors.flatMap(f => f.rounds)) {
    const r = [...cases, ...talks].find(r => r.id === id); assert.ok(r && heard.has(id), id + ' has no recorded lines')
    assert.deepEqual(Object.keys(spoken[id]).sort(), clips(r).map(c => c.key).sort(), id)
    for (const c of clips(r)) assert.ok(c.say && c.en, id + '/' + c.key)
    if (r.steps) { // what can be heard on any road is among the clips
      const keys = new Set(clips(r).map(c => c.key)); for (const g of games(r)) for (const k of [...g.keys, g.end.key]) assert.ok(keys.has(k), id + '/' + k)
    }
  }
  assert.deepEqual(Object.keys(WORDS.hi), Object.keys(WORDS.en))
})

test('Kabir asks the same rounds in his own forms, and every line of his is used', () => {
  const forms = read('kabir.json'), aloud = read('spoken-kabir.json'), spoken = read('spoken.json')
  for (const [id, own] of Object.entries(forms)) {
    const his = worded([...cases, ...talks].find(r => r.id === id), own), text = JSON.stringify(his)
    for (const [k, l] of Object.entries(own)) assert.ok(text.includes(JSON.stringify(l.say)), id + '/' + k)
    assert.ok(!/\bRiya\b|Tanvi/.test(text), id)
    for (const c of clips(his)) { // a line that is read otherwise is also spoken otherwise, and the other way round
      const hers = clips([...cases, ...talks].find(r => r.id === id)).find(x => x.key === c.key)
      assert.equal(c.say !== hers.say, Boolean(aloud[id]?.[c.key]), id + '/' + c.key)
    }
    for (const k in aloud[id]) assert.ok(spoken[id][k], id + '/' + k)
  }
})

test('the house: a lost round costs a heart, both ways lead down', () => {
  let g = begin(0); g = after(g, false, 6); assert.deepEqual(g, { floor: 1, hearts: 2, over: null })
  g = after(g, true, 6); assert.deepEqual(g, { floor: 2, hearts: 2, over: null })
  g = after(after(g, false, 6), false, 6); assert.deepEqual(g, { floor: 3, hearts: 0, over: 'out' })
})
test('the lowest floor: she asks again while there are hearts, and forgives when you get through', () => {
  let g = after({ floor: 5, hearts: 2, over: null }, true, 6); assert.equal(g.floor, 6)
  g = after(g, false, 6); assert.deepEqual(g, { floor: 6, hearts: 1, over: null })
  assert.equal(after(g, true, 6).over, 'forgiven'); assert.equal(after(g, false, 6).over, 'out'); assert.equal(HEARTS, 3)
})
test('a floor brings another round each time', () => {
  const seen = {}, got = []; for (let i = 0; i < 6; i++) { const r = pick(['a', 'b', 'c'], seen); got.push(r); seen[r] = (seen[r] || 0) + 1 }
  assert.equal(got.join(''), 'abcabc')
})

for (const t of talks) test(t.title + ': ends on every road', () => {
  const all = [...games(t)]
  assert.ok(all.every(g => g.list.length <= 6))
  if (read('floors.json')[0].rounds[0] === t.id) assert.ok(all.every(g => g.list.length >= 2), 'the first round of all is not over after one tap')
  assert.ok(all.some(g => g.end.won) && all.some(g => !g.end.won))
})

test('spoken words are kept as they were said', () => {
  const c = cases[0], s = answer(c, start(c), 0, 'main kuch bhi bolta').state
  assert.equal(s.list[0].text, 'main kuch bhi bolta')
  assert.equal(question(c, s).say, c.steps[1].say)
  assert.throws(() => answer(c, s, 4))
})

test('a finished game leaves its numbers and nothing else', () => {
  assert.equal(mark({ n: 2, first: [3, 0], now: [7, 1], name: 'x' }), 'games/2_3_0_7_1_')
  for (const bad of [undefined, {}, { n: 0, first: [1, 0], now: [1, 0] }, { n: 1, first: [8, 0], now: [1, 0] }, { n: 1, first: [1, 4], now: [1, 0] }, { n: 1, first: [1, '../x'], now: [1, 0] }, { n: 1.5, first: [1, 0], now: [1, 0] }]) assert.equal(mark(bad), null)
  const s = sum(['games/1_3_0_3_0_a', 'games/1_4_0_4_0_b', 'games/2_3_0_7_1_c', 'games/2_4_0_4_0_d'])
  assert.deepEqual([s['first games'], s['second games'], s['second game went further'], s['the same'], s['less far'], s['forgiven by Mummy'], s['floor reached, first game'], s['floor reached, second game']], [2, 2, 1, 1, 0, 1, 3.5, 5.5])
})

test('the test bench knows the same line in other letters, and another line', () => {
  assert.equal(alike('<happy>दस के दस मैं? [LAUGH] मज़ाक है।', '10 के 10 मैं? मजाक है'), 1)
  assert.equal(alike('तन्वी की photo', 'Tanvi की photo'), 1)
  assert.ok(alike('Subtle? बाल कमर से कंधे तक', 'रिमोट कहाँ है?') < 0.5)
  const heard = read('heard.json'), made = Object.keys(read('recorded.json')).filter(f => !f.includes('/en/') || heard[f])
  assert.deepEqual(made.filter(f => !heard[f]), [], 'every Hinglish line was sent back')
})
