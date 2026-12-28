import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, existsSync } from 'node:fs'
import { start, question, answer } from '../src/engine.js'
import { HEARTS, begin, after, strike, doors, pick } from '../src/house.js'
import { clips, worded, filled, rest } from '../src/lines.js'
import { due, choice } from '../src/judge.js'
import { cut, aloud } from '../lib/live.js'
import { WORDS } from '../src/words.js'
import { mark, sum } from '../lib/count.js'
import { spend, afford, ever, pot, POTS } from '../lib/limits.js'
import { PRIVATE } from '../lib/mine.js'
import { find, before, plain } from '../api/hear.js'
import { POST as judge } from '../api/judge.js'
import { alike } from '../lib/alike.js'
import { ear, lift, clear, likely, joined } from '../src/ear.js'
import { seconds, seal } from '../lib/sarvam.js'

const read = f => JSON.parse(readFileSync(new URL('../data/' + f, import.meta.url)))
const cases = read('cases.json'), talks = read('talks.json'), traps = read('traps.json'), bombs = read('bombs.json'), twists = read('judge.json')

// every way of answering a round, played to its end
function* games(round, state = start(round), keys = []) {
  if (state.end) { yield { ...state, keys }; return }
  const key = question(round, state).key
  for (let i = 0; i < 4; i++) { const a = answer(round, state, i); yield* games(round, a.state, [...keys, key, ...(a.reply.react ? [key + '-' + (i + 1)] : [])]) }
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
    assert.equal(g.end.quote?.step, c.quote)
    closes.add(g.end.key)
  }
  assert.equal(closes.size, c.closes.length, 'every closing line can be reached')
  assert.equal(asked.size, c.steps.reduce((n, s) => n + (s.asks?.length || 1) + s.replies.filter(r => r.react).length, 0), 'every wording and every comeback can be reached')
  assert.ok(c.steps.every(s => s.replies.length === 4))
})

test('every floor has rounds, and each of them has every line in both languages', () => {
  const spoken = read('spoken.json'), floors = read('floors.json'), heard = new Set([...cases, ...talks].filter(r => spoken[r.id]).map(r => r.id))
  assert.equal(floors.length, 7); const all = floors.flatMap(f => f.rounds); assert.equal(new Set(all).size, all.length, 'a round lives on one floor only')
  for (const f of floors) { const r = cases.find(c => c.id === f.rounds[0]); assert.ok(!r || r.steps.some(s => s.replies.some(x => x.react)), f.id + ': she reacts in the first game') }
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
    const his = worded([...cases, ...talks, ...traps, ...bombs, ...twists].find(r => r.id === id), own), text = JSON.stringify(his)
    for (const [k, l] of Object.entries(own)) assert.ok(text.includes(JSON.stringify(l.say)), id + '/' + k)
    assert.ok(!/\bRiya\b|Tanvi/.test(text), id)
    for (const c of clips(his)) { // a line that is read otherwise is also spoken otherwise, and the other way round
      const hers = clips([...cases, ...talks, ...traps, ...bombs, ...twists].find(r => r.id === id)).find(x => x.key === c.key)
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
test('at the door: a wrong guess costs a heart, the last one on the floor you were leaving', () => {
  assert.deepEqual(strike({ floor: 3, hearts: 2, over: null }, 2), { floor: 3, hearts: 1, over: null })
  assert.deepEqual(strike({ floor: 3, hearts: 1, over: null }, 2), { floor: 2, hearts: 0, over: 'out' })
  assert.equal(strike({ floor: 6, hearts: 2, over: 'forgiven' }, 6).over, 'forgiven'); assert.deepEqual([...doors(0, 6)], [1, 3, 6])
})
test('the small lines are written and spoken for all three', () => {
  const small = read('small.json'), spoken = read('spoken.json'), aloud = read('spoken-kabir.json').again
  for (const id of ['again', 'm0']) { assert.deepEqual(Object.keys(small[id]).sort(), Object.keys(spoken[id]).sort()); for (const l of Object.values(small[id])) assert.ok(l.say && l.en) }
  assert.deepEqual(Object.keys(aloud).filter(k => !k.startsWith('door')).sort(), Object.keys(small.kabir).sort())
})
test('the judge: every curveball is written and spoken, and every round off the roof with three questions or more gets one that fits', () => {
  const spoken = read('spoken.json'), small = read('small.json').judge, floors = read('floors.json'), words = l => l.say.split(/\s+/).length
  assert.deepEqual(Object.keys(spoken.judge).sort(), [...Object.keys(small), ...twists.map(t => t.id)].sort())
  for (const t of twists) {
    assert.ok(!traps.some(x => x.id === t.id) && t.judge.en && words(t.judge) >= 6 && words(t.judge) <= 18, t.id + ': ' + words(t.judge)); assert.equal(t.nodes.n1.replies.length, 4)
    assert.deepEqual(Object.keys(spoken[t.id]).sort(), clips(t).map(c => c.key).sort(), t.id); for (const c of clips(t)) assert.ok(c.say && c.en, t.id)
    const f = floors.find(f => f.id === t.floor); assert.equal(f.who === 'mummy', /^m\d/.test(t.id), t.id); for (const r of t.not) assert.ok(f.rounds.includes(r), t.id + ' ' + r)
  }
  const long = floors.slice(1).flatMap(f => f.rounds.map(id => [f.id, cases.find(c => c.id === id)])).filter(([, c]) => c?.steps.length > 2)
  for (const [f, c] of long) {
    assert.ok(choice(twists, f, c.id, '', {}), c.id + ' has none')
    const at = c.steps.map((_, i) => due(c, { list: c.steps.slice(0, i) })); assert.equal(at.filter(Boolean).length, 1, c.id); assert.ok(at.indexOf(true) > 0, c.id)
  }
  const two = [{ id: 'a', floor: 'x', not: [], after: ['food'] }, { id: 'b', floor: 'x', not: ['r2'], after: ['phone'] }], of = (r, said, seen = {}) => choice(two, 'x', r, said, seen)?.id
  assert.deepEqual([of('r1', 'My phone was off.'), of('r1', 'मेरा फ़ोन'), of('r2', 'My phone was off.'), of('r1', 'My phone was off.', { b: 1 }), of('r1', 'I ate.')], ['b', 'b', 'a', 'a', 'a'], 'the one that fits, but first the one heard least')
  for (const kind of ['won', 'lost']) assert.equal(Object.keys(small).filter(k => k.startsWith(kind)).length, 8)
  for (const [k, m] of Object.entries(small)) if (/^(won|lost)/.test(k)) assert.ok(m.marks >= 0 && m.marks <= 10 && words(m) <= 16 && m.en, k)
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

test('every trap: one reply of four saves the heart, every line is written and spoken, and only the player\'s own words are left open', () => {
  const spoken = read('spoken.json')
  for (const t of traps) {
    const n = t.nodes.n1; assert.equal(n.replies.length, 4, t.id); assert.equal(n.replies.filter(r => r.outcome === 'heart').length, 1, t.id)
    assert.deepEqual(Object.keys(spoken[t.id]).sort(), clips(t).map(c => c.key).sort(), t.id); assert.ok(t.when || t.line.say.includes('{y}'), t.id)
    for (const c of clips(t)) assert.ok(c.say && c.en && !/[{}‘’]/.test(c.say + c.en), t.id + '/' + c.key)
    const l = filled(t.line, { say: 'Kya', en: 'What' }, { say: 'Haan', en: 'Yes' }); assert.ok(l.say.includes('Kya') && l.en.includes('What') && !/[{}]/.test(l.say + l.en), t.id); assert.ok(l.say.endsWith(rest(t.line)), t.id)
  }
  assert.ok(traps.filter(t => /^m/.test(t.id)).length > 10 && traps.filter(t => !/^m/.test(t.id)).length > 30)
})
test('only words that were really said go into her mouth', () => {
  const said = 'अरे, मैं तो घर पे सो रहा था, सच में।', ok = { x: 'घर पे सो रहा था,', say: 'ghar pe so raha tha', en: 'I was asleep at home' }
  assert.deepEqual(cut(ok, said), { hi: 'घर पे सो रहा था', say: 'Ghar pe so raha tha', en: 'I was asleep at home' })
  for (const bad of [{}, { ...ok, x: 'दफ़्तर में था' }, { ...ok, say: 'घर पे' }, { ...ok, x: 'पे सो रह' }, { ...ok, en: 7 }]) assert.equal(cut(bad, said), null)
  assert.equal(aloud({ x: { hi: 'सो रहा था' } }), '‘सो रहा था’।'); assert.equal(aloud({ end: 'won' }), '')
  assert.ok(aloud({ x: { hi: 'ब' }, y: { hi: 'अ' } }).indexOf('अ') < aloud({ x: { hi: 'ब' }, y: { hi: 'अ' } }).indexOf('ब'))
})

test('every explosion: two shouts, one way out, the same bombshells for Riya and Kabir, and "ex" is known without a model', async () => {
  const spoken = read('spoken.json'), { BOMBS, bomb } = await import('../lib/bombs.js')
  for (const b of bombs) {
    const n = b.nodes.n1; assert.equal(b.bang.length, 2); assert.equal(n.replies.length, 4, b.id); assert.equal(n.replies.filter(r => r.outcome === 'heart').length, 1, b.id); assert.ok(BOMBS[b.when], b.id)
    assert.deepEqual(Object.keys(spoken[b.id]).sort(), clips(b).map(c => c.key).sort(), b.id); assert.ok(spoken[b.id]['bang-1'][0].startsWith('<shout>') && spoken[b.id]['bang-2'][0].startsWith('<shout>'), b.id)
    for (const c of clips(b)) assert.ok(c.say && c.en && !/[{}‘’]/.test(c.say + c.en), b.id + '/' + c.key)
  }
  assert.deepEqual(Object.keys(BOMBS).filter(k => k !== 'night'), bombs.filter(b => !/^m/.test(b.id)).map(b => b.when))
  for (const said of ['ex', 'Ex.', 'meri ex', 'एक्स']) assert.equal(await bomb({ who: 'riya', question: 'Kaun hai?', said }), 'b-ex')
  assert.equal(await bomb({ who: 'mummy', question: 'Kaun hai?', said: 'ex' }), 'm91')
})

test('a question that names a thing needs that thing in the answer', async () => {
  const { fits } = await import('../lib/live.js')
  for (const [id, yes, no] of [['t-phone', 'phone silent पे था', 'light चली गई थी, मैं तो पसीने में उठी'], ['m12', 'battery khatam thi', 'cab nahi mili'], ['t-shayad', 'शायद बारह बजे', 'around four thousand'], ['t-theek-thaak', 'theek tha', 'thoda thoda'], ['t-neend', 'सो रहा था', 'सोमवार को मिलते हैं'], ['m15', 'sorry Mummy', 'nahi Mummy']]) { assert.ok(fits(id, yes), id + ' ' + yes); assert.ok(!fits(id, no), id + ' ' + no) }
})

test('without a model she still explodes, still asks, and still hears real distress', async () => {
  const { alone } = await import('../lib/live.js'), t = (who, said, more) => alone({ who, said, replies: [], used: [], ...more })
  for (const [who, said, id] of [['riya', 'meri ex', 'b-ex'], ['kabir', 'mujhe breakup chahiye', 'b-breakup'], ['riya', 'थोड़ी मोटी लग रही हो', 'b-looks'], ['riya', 'यार मैं भूल गया', 'b-forgot'], ['riya', 'relax yaar', 'b-calm'], ['mummy', 'ek ladki ke saath tha', 'm92'], ['kabir', 'tumse pyaar nahi hai', 'b-nolove']]) assert.equal(t(who, said).bomb, id, said)
  for (const said of ['main kabhi nahi bhool ga tha', 'office mein tha', 'drama dekh raha tha', 'मैंने झूठ नहीं बोला']) assert.ok(t('riya', said).trap, said)
  assert.equal(t('riya', 'jeene ka mann nahi karta').kind, 'sad'); const over = t('riya', 'office mein tha', { last: true }); assert.equal(over.end, 'won'); assert.equal(over.trap, 'u-meri-jagah')
  for (const [who, said, id] of [['riya', 'घर पे ही था', 'u-best-friend'], ['kabir', 'dost ke saath thi', 'u-best-friend'], ['riya', 'match देख रहा था', 't-kis-number-pe'], ['riya', 'boss ने रोक लिया', 'u-meri-jagah'], ['riya', 'pata nahi', 't-pata-nahi'], ['kabir', 'कल बताती हूँ', 't-baad-mein'], ['riya', 'तुम सबसे सुंदर हो', 't-meetha'], ['riya', 'naya phone lunga', 't-plan'], ['riya', 'tum hi batao?', 't-ulta-sawaal'], ['riya', 'मैंने नहीं किया', 't-inkaar'],
    ['mummy', 'हाँ Mummy, खा लिया', 'm11'], ['mummy', 'दोस्त के साथ था', 'm19'], ['mummy', 'sab theek hai', 'm25'], ['mummy', 'party में था', 'm30']]) assert.equal(t(who, said).trap, id, said)
  for (const who of ['riya', 'mummy']) for (let i = 0; i < 40; i++) { const a = t(who, 'main ghar pe tha', { used: traps.slice(0, i).map(x => x.id) }); assert.equal(/^m/.test(a.trap), who === 'mummy'); assert.ok(a.x.say) }
})

test('her own new lines: only clean ones, only names that were said, and replies whose answers are recorded', async () => {
  process.env.SARVAM_API_KEY ||= 'test'; const { lines, ALWAYS } = await import('../lib/writer.js'), was = globalThis.fetch, say = ['PRIYA KE SAATH?!', 'Gyarah baje soye the na? (1)', 'Usne tumhein kya bola?'], en = ['WITH PRIYA?!', 'You slept at eleven, right?', 'What did she tell you?'], hi = ['PRIYA के साथ?!', 'ग्यारह बजे सोए थे ना?', 'उसने तुम्हें क्या बोला?']
  let o; globalThis.fetch = async () => Response.json({ usage: {}, choices: [{ message: { content: JSON.stringify(o) } }] })
  const get = more => { o = { heat: 3, shout: say[0], jab: say[1], from: 1, ask: say[2], hi, en, ...more }; return lines({ who: 'riya', entered: [{ question: 'Kab soye?', said: 'ग्यारह बजे' }, { question: 'Kiske saath?', said: 'प्रिया के साथ' }] }) }
  try {
    const l = await get(); assert.deepEqual([l.shout.hi, l.jab.say, l.ask.say], ['priya के साथ?!', 'Gyarah baje soye the na?', 'Usne tumhe kya bola?'])
    assert.equal((await get({ en: [en[0], en[1], 'What did Neha tell you?'] })).ask, null, 'nobody spoke of Neha'); assert.equal((await get({ ask: 'Bolo.' })).ask, null); assert.equal((await get({ heat: 0 })).ask, null, 'no question to somebody who is down')
    for (const bad of [{ jab: 'x {"ask": 1}' }, { heat: 7 }, { hi: hi.slice(0, 1) }, { shout: 'one two three four five six seven eight nine ten eleven' }, { en: ['See him', 'You told Rohan that', 'And?'] }]) assert.equal(await get(bad), null, JSON.stringify(bad))
  } finally { globalThis.fetch = was }
  for (const [who, sets] of Object.entries(ALWAYS)) sets.forEach((set, i) => { for (const [id, n, text, en] of set) { const r = traps.find(x => x.id === id).nodes.n1.replies[n - 1]; assert.equal(r.outcome === 'heart', !i, id + n); assert.equal(/^m/.test(id), who === 'mummy'); assert.ok(r.react.say && text && en) } })
})

test('spoken words are kept as they were said', () => {
  const c = cases[0], s = answer(c, start(c), 0, 'main kuch bhi bolta').state
  assert.equal(s.list[0].text, 'main kuch bhi bolta')
  assert.equal(question(c, s).say, c.steps[1].say)
  assert.throws(() => answer(c, s, 4))
})

test('a mark holds its numbers and nothing else', () => {
  const id = '0b8f0a52-6a53-4f0e-9a43-1f2f4a0c9d11'
  assert.equal(mark({ kind: 'games', is: [2, 1, 5, 0], id, name: 'x' }), 'games/2_1_5_0_' + id)
  assert.equal(mark({ kind: 'again', is: [1, 5, 1], id }), 'again/1_5_1_' + id); assert.equal(mark({ kind: 'door', is: [3, 0, 1], id }), 'door/3_0_1_' + id)
  for (const bad of [undefined, {}, { kind: 'games', is: [0, 1, 1, 0], id }, { kind: 'games', is: [1, 1, 8, 0], id }, { kind: 'games', is: [1, 1, 1], id }, { kind: 'games', is: [1, 1.5, 1, 0], id }, { kind: 'x', is: [1], id }, { kind: 'constructor', is: [], id }, { kind: 'again', is: [1, 1, 1], id: '../x' }]) assert.equal(mark(bad), null)
  const s = sum(['games/1_1_3_0_a', 'games/1_1_4_0_b', 'games/2_3_7_1_c', 'again/1_3_1_d', 'again/1_4_0_e', 'again/2_4_1_f', 'door/1_0_1_g', 'door/3_1_0_h'])
  assert.deepEqual([s['players who tried again after falling'], s['of them through the floor that sank them'], s['players who finished a game'], s['floor reached in the first game'], s['all finished games'], s['forgiven by Mummy'], s['guesses at the door'], s['of them heard right']], [2, 1, 2, 3.5, 3, 1, 2, 1])
})
test('the pots: one visitor, one day, and a link with a word of its own', async () => {
  for (const want of [true, true, false]) assert.equal(await spend('t', [['a', 2], ['all', 9]], 'day'), want)
  assert.equal(await spend('t', [['b', 2], ['all', 9]], 'day'), true)
  process.env.POT_JUDGES = 'j'; process.env.POT_FILM = 'f'; const from = (ip, word = '') => new Request('http://x/api/hear' + word, { headers: { 'x-forwarded-for': ip } })
  assert.deepEqual([pot(from('1')), pot(from('1', '?from=j')), pot(from('1', '?from=f'), 0), pot(from('1', '?from=f'), Date.parse('2026-12-31')), pot(from('1', '?from=x')), pot(from('1', '?from='))], ['public', 'judges', 'film', 'public', 'public', 'public'])
  assert.deepEqual([await afford(from('1'), 150), await afford(from('1'), 60), await afford(from('1'), 49.2), await afford(from('1'), 1)], [true, false, true, false])
  assert.deepEqual([await afford(from('6'), 200, true), await afford(from('6'), 200, true)], [true, true], 'only asked')
  assert.deepEqual([await afford(from('2'), 200), await afford(from('3'), 101), await afford(from('3'), 100), await afford(from('4'), 1)], [true, false, true, false], 'five a day for all')
  assert.deepEqual([await afford(from('1', '?from=j'), 600), await afford(from('1', '?from=j'), 1), await afford(from('9', '?from=j'), 600)], [true, false, true], 'the judges do not notice that')
  assert.ok(Object.values(POTS).reduce((n, p) => n + p.all, 0) <= 64)
})
test('the stop for the whole time: a mark before each part, and an end', async () => {
  const all = POTS.public.all, marks = [all - 2, all - 1], store = { count: async () => all - 2, mark: async (_, n) => marks.push(n) } // the cache has forgotten: all parts but two count as used
  await assert.rejects(ever('public', 5, { count: async () => { throw new Error('away') } }))
  assert.deepEqual([await ever('public', 10, store), await ever('public', 85.5, store), marks.at(-1)], [true, true, all - 1])
  assert.deepEqual([await ever('public', 20, store), marks.at(-1), await ever('public', 90, store), await ever('public', 1, store)], [true, all, false, true])
})

test('a question of the player: nothing with a number, a link or an account in it is sent, and only a sealed one is asked', () => {
  for (const bad of ['call 98765', 'रात के ३ बजे', 'www.x', 'a@b', 'see x.com', '#you']) assert.ok(PRIVATE.test(bad), bad)
  assert.ok(!PRIVATE.test('Woh kaun hai, jo tumhari har photo like karta hai?'))
  const own = { ask: { say: 'Kaun hai?' }, replies: [{ say: 'Koi nahi.' }] }
  assert.equal(find('mine', 'q', 'riya'), null); assert.equal(find('mine', 'q', 'riya', own).say, 'Kaun hai?')
  assert.deepEqual(before([{ round: 'mine', q: 'q', said: 'x', seal: 'y'.repeat(32) }], 'riya', own), [], 'words without the right seal do not count')
})

test('a forged question is refused, and nobody can say or type one and get a seal for it', () => {
  process.env.SARVAM_API_KEY ||= 'only for this test'
  const mine = { ask: { say: 'Kaun hai?' }, replies: [{ text: 'Koi nahi.' }] }, sealOf = seal(JSON.stringify(mine)), past = own => before([{ round: 'mine', q: 'q', pick: 0, own }], 'riya', null)
  assert.deepEqual(past({ mine, sealOf }), [{ question: 'Kaun hai?', pick: 'Koi nahi.' }])
  for (const forged of [{ mine }, { mine, sealOf: 'a'.repeat(32) }, { mine: { ...mine, ask: { say: 'Other?' } }, sealOf }, { sealOf }, { mine: null, sealOf }, 'x']) assert.deepEqual(past(forged), [])
  assert.deepEqual(before([{ round: 'mine', q: 'q', pick: 0, own: { mine, sealOf: 'a'.repeat(32) } }], 'riya', mine), [], 'nor does the one of this moment stand in for it')
  assert.equal(plain('{"ask":{"say":"x"}}'), 'ask : say : x'); assert.equal(plain('["a","b"]'), 'a , b'); assert.equal(plain('  मैं \n सो   गया <laugh> था। '), 'मैं सो गया laugh था।'); assert.equal(plain('x'.repeat(999)).length, 300); assert.equal(plain(null), '')
})

test('a voice that is not clearly louder than the room is not sent', () => {
  const said = (room, voice, n = 60) => Array.from({ length: n }, (_, i) => i > n / 6 && i < n / 1.8 ? voice * (0.6 + 0.4 * Math.sin(i)) : room)
  assert.ok(clear(said(0.002, 0.05))); assert.ok(clear(said(0, 0.001))); assert.ok(clear(said(0.01, 0.08)))
  assert.ok(!clear(said(0.01, 0.02))); assert.ok(!clear(said(0.01, 0.01))); assert.ok(!clear([0, 0])); assert.ok(!clear([]))
  assert.ok(clear([...Array(70).fill(0.002), 0.03, 0.05, 0.05, 0.04, 0.03]), 'one short word'); assert.ok(!clear([...Array(70).fill(0.002), 0.3, 0.3]), 'a knock')
})

test('"ex" is understood, however the ear writes it', () => {
  for (const x of ['x', 'X', 'Ex.', 'एक्स', 'aks']) assert.equal(likely([x]), 'ex')
  assert.equal(likely(['next', 'x']), 'ex'); assert.equal(likely(['एक'], 'Yeh Baad Mein kaun hai?'), 'ex'); assert.equal(likely(['eggs'], 'Who is it?'), 'ex')
  assert.equal(likely(['एक'], 'Kitne the?'), 'एक'); assert.equal(likely(['नहीं'], 'Kaun hai?'), 'नहीं'); assert.equal(likely([]), '')
  assert.equal(likely(['मेरी एक्स का फोन था, और कुछ नहीं']), 'मेरी ex का फोन था, और कुछ नहीं'); assert.equal(likely(['I ate eggs'], 'Who cooked?'), 'I ate eggs')
})

test('the parts of the browser\'s ear are put together, also when a phone sends the same words again and again', () => {
  assert.equal(joined([' मैं सो', ' गया था']), 'मैं सो गया था')
  assert.equal(joined(['मैं', 'मैं सो', 'मैं सो गया था']), 'मैं सो गया था')
  assert.equal(joined(['मैं सोना', 'मैं सो गया था']), 'मैं सो गया था', 'the later part has thought again')
  assert.equal(joined(['मैं सो गया था', 'गया था', '', ' ']), 'मैं सो गया था'); assert.equal(joined([]), '')
})

test('the test bench knows the same line in other letters, and another line', () => {
  assert.equal(alike('<happy>दस के दस मैं? [LAUGH] मज़ाक है।', '10 के 10 मैं? मजाक है'), 1)
  assert.equal(alike('तन्वी की photo', 'Tanvi की photo'), 1)
  assert.ok(alike('Subtle? बाल कमर से कंधे तक', 'रिमोट कहाँ है?') < 0.5)
  const heard = read('heard.json'), made = Object.keys(read('recorded.json')).filter(f => !f.includes('/en/') || heard[f])
  assert.deepEqual(made.filter(f => !heard[f]), [], 'every Hinglish line was sent back')
})

// a voice as a row of volumes, 20 a second: 'on' while somebody speaks, with short gaps, and the room before and after
const heard = (room, voice, wobble = i => 1 + 0.3 * Math.sin(i * 7)) => { const e = ear(); let t = 0, first = 0, end = 0
  for (let i = 0; i < 300; i++) { t += 50; const v = i >= 20 && i < 80 && i % 9 < 7 ? voice * (0.6 + 0.4 * Math.sin(i) ** 2) : room * wobble(i); const q = e(v, t); if (q === 0 && !first && i >= 20) first = t; if (q > 1800) { end = t; break } }
  return { first, end } }
test('a quiet voice in a quiet room and a voice beside a fan are heard, and the recording ends about 1.8 s after them', () => {
  for (const [room, voice] of [[0, 0.002], [0.00005, 0.0015], [0.0005, 0.007], [0.004, 0.03], [0.01, 0.1], [0.0001, 0.3]]) { const { first, end } = heard(room, voice); assert.ok(first && first < 1500, 'heard late: ' + [room, voice, first]); assert.ok(end > 5300 && end < 6100, 'ended at ' + [room, voice, end]) }
})
test('a room alone, a tap or a knock is not somebody speaking', () => {
  assert.equal(heard(0.003, 0.003).end, 0); const e = ear(); for (let i = 1; i < 200; i++) assert.equal(e(i === 3 || i === 4 ? 0.3 : 0.0001, i * 50), 0)
})
test('a recording is lifted to the loudness of a voice, and only true silence is dropped', () => {
  const x = Float32Array.from({ length: 16000 }, (_, i) => 0.001 * Math.sin(i / 5)), w = new Int16Array(lift(x).slice(44)), top = Math.max(...w) / 32768
  assert.ok(top > 0.05 && top <= 1); assert.equal(w.length, 16000); assert.equal(lift(new Float32Array(16000)), null)
  assert.equal(seconds(lift(x), 'audio/wav'), 32044 / 32000)
  const loud = new Int16Array(lift(x.map(v => v * 900)).slice(44)); assert.ok(Math.abs(Math.max(...loud) / 32768 - 0.9) < 0.01)
})
test('every picture of a person that a floor promises is there, tall and wide', () => {
  for (const f of read('floors.json')) for (const [by, n] of Object.entries(f.figure || {})) for (let i = 1; i <= n; i++) for (const s of ['tall', 'wide']) assert.ok(existsSync(new URL('../public/floors/' + [f.id, by, i, s].join('-') + '.webp', import.meta.url)), [f.id, by, i, s].join('-'))
})
test('the live judge: only for words that were heard here, sealed only after the filter, and nothing that could be shared', async () => {
  process.env.SARVAM_API_KEY ||= 'test'; process.env.VOICE_JUDGE ||= 'test'; const { seal, sealed } = await import('../lib/sarvam.js'), l = say => ({ hi: say, say, en: say }), was = globalThis.fetch, now = Date.now; Date.now = () => now() + 864e5 // tomorrow: the test of the limits has used up today
  let made, fine, hit = 3, calls = 0, visitors = 0; globalThis.fetch = async (url, o) => { calls++; const b = JSON.parse(o.body); return Response.json(b.messages ? { usage: {}, choices: [{ message: { content: b.max_tokens === 3 ? fine : JSON.stringify(b.max_tokens === 120 ? { hit, clear: 3 } : made) } }] } : { audios: ['AAAA'] }) }
  const post = (job, past, more) => judge(new Request('http://x', { headers: { 'x-forwarded-for': String(visitors++) }, method: 'POST', body: JSON.stringify({ job, who: 'riya', floor: 'tv', past, ...more }) })), said = [{ round: 'a2', q: 'q1', said: 'Traffic tha', seal: seal('Traffic tha') }]
  try {
    made = { judge: l('The road is empty and a cow walks there.'), ask: l('Kaunsa traffic?'), replies: [1, 2, 3, 4].map(() => l('Gaay thi.')), send: true }; fine = 'yes'
    const a = await (await post('twist', said)).json(); assert.ok(sealed(JSON.stringify(a.mine), a.sealOf)); assert.ok(!('send' in a.mine)); assert.equal(a.voices.length, 2)
    fine = 'no'; assert.equal((await post('twist', said)).status, 204, 'the filter said no'); fine = 'yes'; hit = 2; assert.equal((await post('twist', said)).status, 204, 'it does not catch the player'); hit = 3
    made.replies.pop(); assert.equal((await post('twist', said)).status, 204, 'three replies')
    made = { wit: 1, nerve: 2, ...l('‘Traffic tha’, sach mein?') }; assert.equal((await (await post('marks', said, { won: false })).json()).say, 'Teen. ‘Traffic tha’, sach mein?')
    assert.equal((await (await post('marks', said, { won: true })).json()).marks, 9); made.hi = '‘Metro thi’, sach mein?'; assert.equal((await post('marks', said, { won: false })).status, 204, 'never said')
    calls = 0; assert.equal((await post('twist', [{ ...said[0], said: 'Metro thi' }])).status, 400); assert.equal((await post('twist', [{ round: 'a2', q: 'q1', pick: 0 }])).status, 400); assert.equal(calls, 0)
  } finally { globalThis.fetch = was; Date.now = now }
})
