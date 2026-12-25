import cases from '../data/cases.json'
import talks from '../data/talks.json'
import { start, question, answer } from './engine.js'
import { makeStage } from './stage.js'
import { unlock, load, speak, hush, noise, level } from './voice.js'

const $ = id => document.getElementById(id)
const show = (id, on = true) => { $(id).hidden = !on }
const wait = ms => new Promise(r => setTimeout(r, ms))
const still = matchMedia('(prefers-reduced-motion:reduce)').matches

// what is played, in this order; a new case in the data only needs its name here
const ORDER = ['sabse-sundar', 's1', 's5', 's4', 'a1']
const rounds = ORDER.map(id => talks.find(t => t.id === id) || cases.find(c => c.id === id))
const SLOW = 4500 // she notices when an answer takes longer than this

// how she carries a line of a talk
const ACT = { sweet: ['sweet', 'clasp'], icy: ['ice', 'folded'], shout: ['angry', 'point'], laughing: ['laugh', 'hips'], whisper: ['sweet', 'chin'], hurt: ['hurt', 'clasp'], quiet: ['ice', 'folded'] }

let stage, at = 0
const clip = (round, key) => 'voice/' + round.id + '/' + key + '.mp3'

async function say(round, key, line, look) {
  stage.look(...look)
  $('line').textContent = line.say; $('line-en').textContent = line.en || ''
  await speak(clip(round, key), line.say)
}

function choose(round, q) { // shows the four replies, waits for one, and knows how long it took
  const box = $('replies'), order = [0, 1, 2, 3]; box.className = 'replies'
  for (let i = 3; i; i--) { const j = Math.floor(Math.random() * (i + 1)); [order[i], order[j]] = [order[j], order[i]] } // the way through must not have a fixed place
  box.replaceChildren(...order.map((n, i) => {
    const r = q.replies[n]
    const b = document.createElement('button'), s = document.createElement('small')
    b.className = 'reply'; b.style.setProperty('--i', i); b.textContent = r.text; s.textContent = r.en; b.append(s); return b
  }))
  return new Promise(done => {
    let slow = null
    if (q.slow) slow = setTimeout(() => say(round, q.key + '-slow', q.slow, ACT[q.slow.acting] || ['doubt', 'folded']), SLOW)
    for (const [i, b] of [...box.children].entries()) b.onclick = () => {
      clearTimeout(slow); hush(); noise('pick', 0.5)
      box.classList.add('done'); b.classList.add('picked'); for (const x of box.children) x.disabled = true
      done(order[i])
    }
  })
}

function write(list) { // she writes down what you said
  show('list-tab'); $('list-count').textContent = list.length
  $('list').replaceChildren(...list.map(l => { const li = document.createElement('li'); li.textContent = l.text; return li }))
  $('list-tab').classList.remove('new'); void $('list-tab').offsetWidth; $('list-tab').classList.add('new')
}
function deeper(depth) { stage.drop(depth); noise('drop'); show('depth'); $('depth').firstElementChild.textContent = depth }

let state
async function play(round) {
  state = start(round)
  show('door', false); show('end', false); show('talk'); show('list', false); show('list-tab', false); show('depth', false)
  $('replies').replaceChildren(); stage.rise()
  warm(round)
  while (!state.end) {
    const q = question(round, state)
    await say(round, q.key, q, round.nodes ? ACT[q.acting] || ACT.sweet : [q.face, q.pose])
    const pick = await choose(round, q)
    const before = state, r = answer(round, state, pick); state = r.state
    await wait(still ? 0 : 420)
    write(state.list)
    if (r.reply.react) {
      const act = ACT[r.reply.react.acting] || ACT.sweet
      if (r.reply.outcome === 'heart') { stage.hearts(); noise('hearts') }
      if (r.reply.outcome === 'pillow') await new Promise(hit => stage.pillow(hit)).then(() => noise('pillow'))
      if (state.depth > before.depth) deeper(state.depth)
      await say(round, q.key + '-' + (pick + 1), r.reply.react, act)
    } else if (!state.end) {
      noise('tick', 0.6); if (state.depth > before.depth) deeper(state.depth)
      await wait(500)
    }
  }
  await close(round)
}

async function close(round) {
  const { won, quote, finisher, line, key } = state.end
  $('replies').replaceChildren()
  if (line && won) { stage.rise(); stage.hearts(); noise('hearts'); show('depth', false); await say(round, key, line, ['laugh', 'hips']) }
  if (line && !won) {
    await say(round, 'said-' + quote.step + '-' + (quote.pick + 1), { say: '“' + quote.text + '”', en: 'Your words, question ' + quote.step + '.' }, ['ice', 'folded'])
    await wait(450)
    await say(round, key, line, ['doubt', 'folded'])
    deeper(state.depth); stage.look('ice', 'folded'); await wait(1500)
  }
  await wait(500)
  show('talk', false); show('end'); show('list', false)
  $('end-depth').textContent = won ? '' : state.depth; $('end-unit').textContent = won ? '' : 'metre neeche'
  const card = (l, note) => { const b = document.createElement('blockquote'), s = document.createElement('small'); b.textContent = l.text; s.textContent = note; b.append(s); return b }
  $('end-quotes').replaceChildren(...(won ? [card(finisher, 'The line that saved you')] : [...(quote && quote !== finisher ? [card(quote, 'You said this first')] : []), card(finisher, 'The line that finished you')]))
  const words = round.after || (won ? { say: 'Theek hai. Is baar.', en: 'Fine. This time.' } : { say: 'Neeche theek ho?', en: 'All right down there?' })
  $('end-line').textContent = words.say; $('end-en').textContent = words.en
  stage.look('sweet', 'clasp'); speak(clip(round, 'after'), words.say)
}

const warm = round => { // the next clips are fetched while she talks
  const keys = round.nodes
    ? Object.entries(round.nodes).flatMap(([k, n]) => [k, ...n.replies.map((_, i) => k + '-' + (i + 1)), ...(n.slow ? [k + '-slow'] : [])])
    : [...round.steps.flatMap((s, i) => s.asks ? s.asks.map((_, j) => 'q' + (i + 1) + '-' + (j + 1)) : ['q' + (i + 1)]), ...round.closes.map((_, i) => 'close-' + (i + 1)), ...[1, 2, 3, 4].map(i => 'said-' + round.quote + '-' + i), 'won', 'after']
  for (const k of keys) load(clip(round, k))
}

$('enter').onclick = () => { unlock(); noise('knock', 0.6); play(rounds[at]) }
$('again').onclick = () => play(rounds[at])
$('next').onclick = () => { at = (at + 1) % rounds.length; play(rounds[at]) }
$('list-tab').onclick = () => { show('list', $('list').hidden); $('list-tab').setAttribute('aria-expanded', !$('list').hidden) }

stage = await makeStage($('room'))
await load(clip(rounds[0], rounds[0].start || 'q1'))
const loop = () => { stage.s.level = level(); requestAnimationFrame(loop) }; loop()
stage.run(); document.body.classList.add('ready')
$('enter').disabled = false; $('enter').textContent = 'Andar aao'
if (new URLSearchParams(location.search).has('look')) window.stage = stage // for our own pictures
