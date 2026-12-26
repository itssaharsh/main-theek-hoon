import cases from '../data/cases.json'
import talks from '../data/talks.json'
import floors from '../data/floors.json'
import forms from '../data/kabir.json'
import { start, question, answer } from './engine.js'
import { HEARTS, begin, after, pick } from './house.js'
import { clips, clip, quote, worded } from './lines.js'
import { WORDS } from './words.js'
import { HEART, MIRCHI } from './signs.js'
import { unlock, load, speak, hush, noise } from './voice.js'
import { canHear, listen } from './mic.js'

const $ = id => document.getElementById(id)
const show = (id, on = true) => { $(id).hidden = !on }
const wait = ms => new Promise(r => setTimeout(r, ms))
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e }
const url = new URLSearchParams(location.search)
const round = id => { const r = talks.find(t => t.id === id) || cases.find(c => c.id === id); return r && worded(r, who === 'kabir' && forms[id]) }
const SLOW = 4500 // she notices when an answer takes longer than this
const LOWEST = floors.length - 1

// what stays on this device: the language, who asks, the deepest floor, how often each round was played
let kept = { lang: 'hi', who: 'riya', reached: 0, seen: {} }
try { kept = { ...kept, ...JSON.parse(localStorage.mth) } } catch {}
const keep = () => { try { localStorage.mth = JSON.stringify(kept) } catch {} }
if (/^(hi|en)$/.test(url.get('lang'))) kept.lang = url.get('lang')
if (url.has('open')) kept.reached = LOWEST // the link for judges: every floor is open

let W, game = begin(0), who = kept.who // who asks on this floor: riya, kabir or mummy
const both = l => kept.lang === 'en' ? [l.en, ''] : [l.say ?? l.text ?? l.hi, l.en] // the big line and the small one under it
const put = (id, l) => { const [a, b] = both(l); $(id).textContent = a; $(id + '-en').textContent = b }
const voiceOf = (id, key) => clip(kept.lang, id, key, who)
const floorName = f => both(f)[0]

// ---- the house
$('floors').append(...floors.map((f, i) => {
  const li = el('li'), b = el('button', 'room'), img = el('img'), m = el('span', 'mirchi'); const num = el('b', 'num', i + 1), sign = el('i'); sign.innerHTML = HEART; num.append(sign); li.append(num, b)
  img.src = 'floors/' + f.id + '-map.webp'; img.alt = ''; img.loading = i < 3 ? 'eager' : 'lazy'; img.onerror = () => img.remove()
  m.innerHTML = MIRCHI.repeat(f.mirchi); b.append(img, el('span', 'name'), m); b.onclick = () => enter(i); return li
}))
function hearts(n, broke) {
  $('hearts').innerHTML = HEART.repeat(HEARTS); $('hearts').setAttribute('aria-label', n ? W.left(n) : W.none)
  ;[...$('hearts').children].forEach((h, i) => h.classList.toggle('empty', i >= n))
  if (broke) $('hearts').children[n].classList.add('broke')
}
function lookAt(floor, title) { // slides the house so that this floor stands in the middle; with the title the house stands at its top
  if (!title) $('house').scrollTop = 0
  const li = $('floors').children[floor], y = li.offsetTop + li.offsetHeight / 2 - innerHeight * 0.46
  $('world').style.translate = '0 ' + (title ? 0 : -Math.max(0, Math.min(y, $('world').offsetHeight - innerHeight))) + 'px'
  ;[...$('floors').children].forEach((x, i) => { x.className = title ? (i <= kept.reached ? 'open' : 'dark') : i === floor ? 'now' : i < floor ? 'past' : 'dark'; x.children[1].disabled = !title || i > kept.reached })
}
function screen(name) { for (const s of ['house', 'talk', 'end']) show(s, s === name); document.body.dataset.screen = name }
function walk(floor, change) { // you walk into this floor's room, or back out of it: its small picture and its large one are the same place
  for (const [i, li] of [...$('floors').children].entries()) li.children[1].style.viewTransitionName = i === floor ? 'room' : ''
  if (!document.startViewTransition || document.hidden) return void change()
  return document.startViewTransition(change)
}
function words() { // everything the page itself says, in the chosen language
  W = WORDS[kept.lang]; document.documentElement.lang = kept.lang === 'en' ? 'en' : 'hi-Latn'
  for (const b of document.querySelectorAll('[data-lang]')) b.setAttribute('aria-pressed', b.dataset.lang === kept.lang)
  for (const b of document.querySelectorAll('[data-who]')) b.setAttribute('aria-pressed', b.dataset.who === kept.who)
  for (const [id, w] of Object.entries({ lead: W.lead(kept.who === 'kabir' ? 'Kabir' : 'Riya'), who: W.who, rule: W.rule, choose: W.choose, 'count-ask': W.countAsk, count: W.count, enter: $('enter').disabled ? W.wait : W.start, 'mic-text': W.mic, again: W.again, share: W.share, map: W.map })) $(id).textContent = w
  ;[...$('floors').children].forEach((li, i) => { li.querySelector('.name').textContent = floorName(floors[i]) })
  $('where').textContent = (game.floor + 1) + '. ' + floorName(floors[game.floor])
}
function trail(floor, won) { // a whole or a broken heart stays on every floor you passed
  for (const li of $('floors').children) if (floor == null) delete li.dataset.heart
  if (floor != null) $('floors').children[floor].dataset.heart = won ? 'kept' : 'broke'
}
let whole = false // this game began on the roof
let refresh = null // draws again what stands on the screen when the language changes in the middle of a round
for (const b of document.querySelectorAll('[data-lang]')) b.onclick = () => { kept.lang = b.dataset.lang; keep(); words(); refresh?.() }
for (const b of document.querySelectorAll('[data-who]')) b.onclick = () => { who = kept.who = b.dataset.who; keep(); words(); first() }

// ---- one round
async function say(id, key, line) { put('line', line); await speak(voiceOf(id, key), both(line)[0]) }

function choose(r, q) { // shows the four replies, waits for one, and knows how long it took
  const box = $('replies'), order = [0, 1, 2, 3]; box.className = 'replies'
  for (let i = 3; i; i--) { const j = Math.floor(Math.random() * (i + 1)); [order[i], order[j]] = [order[j], order[i]] } // the way through must not have a fixed place
  box.replaceChildren(...order.map((n, i) => { const b = el('button', 'reply'); b.style.setProperty('--i', i); b.append(el('span'), el('small')); return b }))
  const fill = () => order.forEach((n, i) => { const [a, b] = both(q.replies[n]); box.children[i].firstChild.textContent = a; box.children[i].lastChild.textContent = b })
  fill()
  const mic = $('mic'); mic.hidden = !canHear(); mic.disabled = false; mic.className = 'mic'; $('mic-text').textContent = W.mic
  return new Promise(done => {
    const over = new AbortController(); let slow = null, busy = false
    const ask = () => { if (!over.signal.aborted) put('line', q) }
    refresh = () => { fill(); ask() }
    if (q.slow) slow = setTimeout(() => say(r.id, q.key + '-slow', q.slow).then(ask), SLOW)
    const take = (i, heard) => {
      clearTimeout(slow); hush(); over.abort(); noise('pick', 0.5); mic.disabled = true; refresh = null
      const b = box.children[i]
      if (heard) { b.firstChild.textContent = '“' + heard.said + '”'; b.lastChild.textContent = '' }
      box.classList.add('done'); b.classList.add('picked'); for (const x of box.children) x.disabled = true
      done({ pick: order[i], ...heard })
    }
    for (const [i, b] of [...box.children].entries()) b.onclick = () => take(i)
    mic.onclick = async () => {
      if (busy) return; busy = true; clearTimeout(slow); hush()
      mic.className = 'mic on'; $('mic-text').textContent = W.micOn
      const back = () => { busy = false; mic.className = 'mic'; $('mic-text').textContent = W.mic }
      let heard = null
      try {
        const audio = await listen({ onLevel: v => mic.style.setProperty('--v', v), signal: over.signal })
        if (over.signal.aborted) return
        mic.className = 'mic thinking'; $('mic-text').textContent = W.micWait
        if (audio) {
          const a = await fetch('api/hear?round=' + r.id + '&q=' + q.key + '&who=' + who, { method: 'POST', headers: { 'content-type': audio.type }, body: audio, signal: over.signal })
          if (a.status === 429) { mic.hidden = true; back(); return }
          if (a.ok) heard = await a.json()
        }
      } catch (e) {
        if (over.signal.aborted) return
        if (e.name === 'NotAllowedError' || e.name === 'NotFoundError') { back(); $('mic-text').textContent = W.micOff; return }
      }
      if (over.signal.aborted) return
      back()
      if (heard?.pick != null) return take(order.indexOf(heard.pick), heard)
      const n = heard?.said ? 1 + again++ % 2 : 3 // she heard you but it was no answer, or she heard nothing
      await say('again', n, AGAIN[n - 1]); ask()
    }
  })
}
let again = 0
const AGAIN = [{ say: 'Haan haan. Par maine yeh nahi poocha tha.', en: 'Yes, yes. But that is not what I asked.' }, { say: 'Baat mat ghumao. Jawaab do.', en: 'Do not change the subject. Answer me.' }, { say: 'Kya? Zara zor se bolo.', en: 'What? Speak up a little.' }]

const slip = (l, note) => { const b = el('blockquote', '', both(l)[0]); b.append(el('small', '', note)); return b }

async function play(r) {
  let state = start(r), quoted = null // quoted: your own words in her voice, asked for as soon as you said them
  $('replies').replaceChildren(); show('mic', false); show('down', false)
  for (const c of clips(r)) load(voiceOf(r.id, c.key))
  for (const n of [1, 2, 3]) load(voiceOf('again', n))
  while (!state.end) {
    const q = question(r, state)
    await say(r.id, q.key, q)
    const { pick, said, seal } = await choose(r, q), a = answer(r, state, pick, said); state = a.state
    if (said && state.list.length === r.quote) quoted = fetch('api/quote', { method: 'POST', body: JSON.stringify({ said, seal, who, lang: kept.lang }) }).then(x => x.ok ? x.blob() : null).then(b => b && URL.createObjectURL(b)).catch(() => null)
    await wait(420)
    if (a.reply.react) await say(r.id, q.key + '-' + (pick + 1), a.reply.react)
    else if (!state.end) { noise('tick', 0.6); await wait(300) }
  }
  const { won, quote: first, finisher, line, key } = state.end, slips = $('replies'); show('mic', false); slips.replaceChildren(); slips.className = 'quotes'
  if (line && !won) {
    slips.append(slip(first, W.question(first.step)))
    const l = quote(first)
    put('line', l); await speak(first.spoken ? await quoted || 'none' : voiceOf(r.id, 'said-' + first.step + '-' + (first.pick + 1)), both(l)[0])
    if (first.step !== finisher.step) slips.append(slip(finisher, W.question(finisher.step)))
    await wait(350)
  } else slips.append(slip(finisher, won ? W.saved : W.question(finisher.step)))
  if (line) await say(r.id, key, line)
  return state.end
}

// ---- the way down
async function enter(floor) {
  unlock(); document.fonts.load('1em Kalam'); noise('knock', 0.6); game = begin(floor); whole = !floor; trail()
  while (!game.over) {
    const f = floors[game.floor]; who = f.who || kept.who
    const r = round(url.get('round')) || round(pick(f.rounds, kept.seen))
    kept.seen[r.id] = (kept.seen[r.id] || 0) + 1; kept.reached = Math.max(kept.reached, game.floor); keep()
    $('wide').srcset = 'floors/' + f.id + '-wide.webp'; $('tall').src = 'floors/' + f.id + '-tall.webp'
    await Promise.race([$('tall').decode().catch(() => {}), wait(1500)]) // the room is lit when you come in
    if ($('talk').hidden) await walk(game.floor, () => { words(); hearts(game.hearts); screen('talk') })?.updateCallbackDone
    const end = await play(r), was = game.floor
    trail(was, end.won); game = after(game, end.won, LOWEST); hearts(game.hearts, !end.won); noise(end.won ? 'hearts' : 'sting')
    if (game.floor !== was) new Image().src = $('tall').currentSrc.replace(f.id, floors[game.floor].id) // the next room is fetched while she has the last word
    $('replies').append(el('p', end.won ? 'kept' : 'lost', end.won ? W.kept : W.lost))
    $('down').textContent = game.over ? W.result : game.floor === was ? W.retry : W.down; show('down')
    const go = new Promise(ok => { $('down').onclick = ok })
    await Promise.race([go, wait(end.won ? 300 : 900)])
    if (r.after) say(r.id, 'after', r.after)
    await go; hush(); refresh = null
    if (game.over) return finish(f, end)
    if (game.floor !== was) { await walk(was, () => { lookAt(was); show('door', false); screen('house') })?.finished; lookAt(game.floor); words(); noise('drop'); await wait(1900) }
  }
}

function count() { // the marks say whether a second try goes further than the first; the page tells the player what is counted
  if (!whole || ['open', 'round', 'lang'].some(k => url.has(k))) return // only whole games: tests and the open door are not counted
  const now = [game.floor + 1, game.hearts]; kept.games = (kept.games || 0) + 1; kept.first ??= now; keep()
  fetch('api/count', { method: 'POST', keepalive: true, body: JSON.stringify({ n: kept.games, first: kept.first, now }) }).catch(() => {})
}
function finish(f, end) {
  count(); refresh = () => card(f, end); walk(game.floor, () => { refresh(); screen('end') })
}
function card(f, end) {
  const won = game.over === 'forgiven', two = end.quote && end.quote.step !== end.finisher.step
  $('end-picture').src = $('tall').currentSrc; $('end-big').textContent = won ? W.forgiven : game.floor + 1; $('end-big').className = won ? 'big words' : 'big'
  $('end-house').replaceChildren(...[...$('floors').children].map((li, i) => { // the house, small: lit where you were
    const p = li.querySelector('img')?.cloneNode() || el('span'); p.loading = 'eager'; p.className = i === game.floor ? 'last' : li.dataset.heart ? 'lit' : ''; return p
  }))
  $('end-where').textContent = won ? '' : W.reached(floorName(f).split(',')[0]); $('end-hearts').textContent = game.hearts ? W.left(game.hearts) : W.none
  $('end-quotes').replaceChildren(...(two ? [slip(end.quote, W.first)] : []), slip(end.finisher, won ? W.saved : W.doomed))
  $('share').onclick = async () => {
    const text = won ? W.bragWon : W.brag(floorName(f).split(',')[0], both(end.finisher)[0]), link = location.origin + location.pathname
    try { if (navigator.share) return await navigator.share({ text, url: link }); await navigator.clipboard.writeText(text + ' ' + link); $('share').textContent = W.copied } catch {}
  }
}

function home() { refresh = null; game = begin(0); who = kept.who; words(); hearts(HEARTS); show('door'); show('choose', kept.reached > 0); screen('house'); lookAt(0, true) }
$('talk').onclick = e => { if (!e.target.closest('button')) hush() } // a tap on the picture skips the rest of a line
$('enter').onclick = () => enter(0); $('again').onclick = () => enter(0); $('map').onclick = () => { const at = game.floor; home(); $('house').scrollTop = $('floors').children[at].offsetTop - innerHeight * 0.16 } // where you just were
addEventListener('resize', () => { if (document.body.dataset.screen === 'house') lookAt(game.floor, !$('door').hidden) })

home()
new Image().src = 'floors/' + floors[0].id + '-tall.webp'
const first = () => { const id = pick(floors[0].rounds, kept.seen); return load(voiceOf(id, round(id).start || 'q1')) } // the first line is there before the door opens
await first()
$('enter').disabled = false; words()
