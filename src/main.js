import cases from '../data/cases.json'
import talks from '../data/talks.json'
import traps from '../data/traps.json'
import bombs from '../data/bombs.json'
import floors from '../data/floors.json'
import forms from '../data/kabir.json'
import smalls from '../data/small.json'
import twists from '../data/judge.json'
import { start, question, answer } from './engine.js'
import { HEARTS, begin, after, strike, doors, pick } from './house.js'
import { clips, clip, quote, worded, filled, rest } from './lines.js'
import { due, choice } from './judge.js'
import { WORDS } from './words.js'
import { HEART, MIRCHI } from './signs.js'
import { unlock, load, only, soon, speak, hush, noise } from './voice.js'
import { likely } from './ear.js'
import { canHear, writesAlong, saarasAway, dictate, listen, enough } from './mic.js'

const $ = id => document.getElementById(id)
const show = (id, on = true) => { $(id).hidden = !on }
const wait = ms => new Promise(r => setTimeout(r, ms))
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e }
const url = new URLSearchParams(location.search), FROM = url.has('from') ? '?from=' + encodeURIComponent(url.get('from')) : '' // some links have a pot of their own, see lib/limits.js
const asks = floor => floors[floor].who || kept.who
const round = (id, by = who) => { const r = talks.find(t => t.id === id) || cases.find(c => c.id === id) || traps.find(t => t.id === id) || bombs.find(b => b.id === id) || twists.find(t => t.id === id); return r && worded(r, by === 'kabir' && forms[id]) }
const PIC = '.webp?6' // raise the number whenever a picture changes: a phone keeps the old one for a day, and then the room would jump
const SLOW = 4500 // she notices when an answer takes longer than this
const LOWEST = floors.length - 1
const DOOR = url.has('door') // she says 'Main theek hoon.' when you leave; not in every game yet

// what stays on this device: the language, who asks, the deepest floor, how often each round was played, and what is counted until it has been sent
let kept = { lang: 'hi', who: 'riya', reached: 0, seen: {}, marks: [] }
try { kept = { ...kept, ...JSON.parse(localStorage.mth) } } catch {}
const keep = () => { try { localStorage.mth = JSON.stringify(kept) } catch {} }
if (/^(hi|en)$/.test(url.get('lang'))) kept.lang = url.get('lang')
if (url.has('open')) kept.reached = LOWEST // the link for judges: every floor is open

const draw = (e, f) => { e.draw = f; f(); return e } // f writes e's text; it runs again when the language changes
const NAME = { riya: 'Riya', kabir: 'Kabir', mummy: 'Mummy' }
let post = null // a question that somebody sent to this player by link
let W, game = begin(0), who = kept.who // who asks on this floor: riya, kabir or mummy
const both = l => kept.lang === 'en' ? [l.en, ''] : [l.say ?? l.text ?? l.hi, l.en] // the big line and the small one under it
const put = (id, l) => { $(id).classList.toggle('judge', !!l.judge); draw($(id), () => { const [a, b] = both(l); $(id).textContent = a; $(id + '-en').textContent = b }) }
const ENGLISH = ['s5'] // the rounds that Riya has recorded in English too; elsewhere the English words are heard in Hinglish
const voiceOf = (id, key, by = who) => clip(by === 'riya' && ENGLISH.includes(id) ? kept.lang : 'hi', id, key, by)
const floorName = f => both(f)[0], shortName = f => kept.lang === 'en' ? f.en.split(',')[0] : f.se
const SMALL = () => who === 'mummy' ? 'm0' : 'again', small = key => ({ ...smalls[SMALL()][key], ...(who === 'kabir' && smalls.kabir[key]) }) // the lines that belong to no round

// ---- the house
$('floors').append(...floors.map((f, i) => {
  const li = el('li'), b = el('button', 'room'), img = el('img'), m = el('span', 'mirchi'); const num = el('b', 'num', i + 1), sign = el('i'); sign.innerHTML = HEART; num.append(sign); li.append(num, b)
  img.src = 'floors/' + f.id + '-map' + PIC; img.alt = ''; img.loading = i < 3 ? 'eager' : 'lazy'; img.onerror = () => img.remove()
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
  for (const [id, w] of Object.entries({ lead: W.lead(kept.who === 'kabir' ? 'Kabir' : 'Riya'), who: W.who, rule: W.rule, choose: W.choose, skip: W.skip, 'redo-text': W.redo, 'count-ask': W.countAsk, count: W.count, enter: $('enter').disabled ? W.wait : W.start, 'mic-text': deaf ? W.micOff : W.mic, 'mic-who': deaf ? '' : whoHears(), 'heard-again': W.sayAgain, 'heard-fix': W.typeIt, again: W.again, share: W.share, map: W.map, letter: W.letterPlay, 'letter-off': W.del })) $(id).textContent = w
  $('door').classList.toggle('post', !!post); if (post) $('lead').textContent = W.letterLead(NAME[post.mine.who])
  ;[...$('floors').children].forEach((li, i) => { li.querySelector('.name').textContent = floorName(floors[i]) })
  $('where').textContent = (game.floor + 1) + '. ' + floorName(floors[game.floor])
}
function trail(floor, won) { // a whole or a broken heart stays on every floor you passed
  for (const li of $('floors').children) if (floor == null) delete li.dataset.heart
  if (floor != null) $('floors').children[floor].dataset.heart = won ? 'kept' : 'broke'
}
let refresh = null // draws the end card again when the language changes; everything in a round draws itself, see draw()
for (const b of document.querySelectorAll('[data-lang]')) b.onclick = () => { kept.lang = b.dataset.lang; keep(); words(); for (const e of document.querySelectorAll('#line, #replies *, #down')) e.draw?.(); refresh?.(); paper(sheet) }
for (const b of document.querySelectorAll('[data-who]')) b.onclick = () => { if (playing) return; who = kept.who = b.dataset.who; keep(); words(); first() }

// ---- one round
async function say(id, key, line) { put('line', line); await speak(voiceOf(id, key), both(line)[0]) }

const whoHears = () => writesAlong() ? W.earBrowser : W.earSarvam
// Words out of the microphone. '' when nobody heard anything, or Saaras is away: the field to type in opens, and the browser's ear has the next try. null when the microphone gave no sound
async function listened({ tell, onWords, signal, question }) {
  tell('micSoon')
  if (writesAlong()) {
    const words = await dictate({ lang: kept.lang, signal, onOpen: () => tell('micOn'), onWords: t => { tell('micOn', 1); onWords(likely(t, question)) } })
    if (signal.aborted || words) return likely(words || [], question)
    tell('micSoon')
  }
  const audio = await listen({ signal, onLevel: v => tell('micOn', v) }); if (signal.aborted || audio === '') return ''; if (!audio) return null
  tell('micWait'); const form = new FormData(); form.set('audio', audio)
  const a = await soon(fetch('api/hear' + FROM, { method: 'POST', body: form, signal }).catch(() => null), 14000); if (signal.aborted || a?.status === 413) return '' // hardly anything was recorded
  const { heard = '', away } = a?.ok ? await a.json() : { away: true }; if (away) saarasAway()
  return likely([heard], question)
}
// What was heard stands large on a slip before it counts. It goes by itself after two quiet seconds; one touch stops the clock, and then it can be said again or typed.
let hurry = null // the second tap, while the slip waits
async function spoken(form, signal, question) { // the answer; null: no microphone; false: the player goes back to the four replies
  const mic = $('mic'), field = $('heard-words'); field.setAttribute('aria-label', W.heardIt); $('heard-x').setAttribute('aria-label', W.close); const clock = $('heard-clock'), fixing = on => { $('heard').classList.toggle('fixing', on); $('heard-fix').textContent = on ? W.send : W.typeIt; mic.disabled = on }
  const tell = (key, v = 0) => { mic.className = 'mic ' + { micSoon: 'thinking', micOn: 'on', micWait: 'thinking' }[key]; mic.style.setProperty('--v', v); $('mic-text').textContent = W[key]; $('mic-who').textContent = whoHears() }
  const fit = () => { field.style.height = 0; field.style.height = field.scrollHeight + 'px' }
  const write = (text, ms) => { if ($('heard').hidden) { show('heard'); fixing(false) } field.value = text; fit(); for (const a of clock.getAnimations()) a.cancel(); clock.animate([{ scale: '1 1' }, { scale: '0 1' }], { duration: ms, fill: 'forwards' }) }
  let asked = null // the close reader begins while the slip still waits, so that nobody waits twice
  const ask = (text, sure) => { if (asked?.text !== text) { asked?.off.abort(); const off = new AbortController(); asked = { text, off, answer: understood(form, text, off.signal) }; asked.answer.catch(() => {}) } if (sure) asked.more ||= written(form, text); return asked.answer } // her own lines cost a voice, so they are asked for once the words are sure
  const think = async answer => { if (await Promise.race([answer.then(() => 1, () => 1), wait(250)])) return answer; const k = 'hmm-' + (1 + again++ % 2); speak(voiceOf(SMALL(), k), small(k).say); return answer }, whole = async answer => { const a = await think(answer); if (a && asked?.more) a.more = asked.more; return a } // she thinks aloud
  for (;;) {
    const off = new AbortController(), stop = () => { off.abort(); asked?.off.abort(); asked = null; hurry = null; hush() }; signal.addEventListener('abort', stop)
    const tapped = new Promise(ok => { $('heard-again').onclick = () => ok('again'); field.onfocus = () => ok('fix'); $('heard-fix').onclick = () => field.focus() })
    const heard = (async () => {
      let early
      const text = await listened({ tell, question, signal: off.signal, onWords: t => { write(t, 2000); clearTimeout(early); early = setTimeout(() => { if (!off.signal.aborted) ask(t) }, 1000) } }).finally(() => clearTimeout(early))
      if (off.signal.aborted || text == null) return null
      if (!text) return ''
      const answer = ask(text, true); tell('micWait'); if ($('heard').hidden) { write(text, 1500); await Promise.race([wait(1500), new Promise(ok => { hurry = ok })]); hurry = null } // Sarvam's ear shows its words only now
      return off.signal.aborted ? null : whole(answer)
    })()
    heard.catch(() => {})
    const r = await Promise.race([heard, tapped]); if (signal.aborted) return null
    if (r !== 'again' && r !== 'fix' && r !== '') return r
    stop(); for (const a of clock.getAnimations()) a.cancel()
    if (r !== 'again') {
      if (r === '') { show('heard'); field.value = ''; speak(voiceOf(SMALL(), 3), small(3).say) } // never silence: she says so, and the field stands open
      field.placeholder = r === '' ? W.nothing : ''; fixing(true); fit(); if (!field.value) field.style.height = '2.5em'; field.oninput = fit; const said = await new Promise(ok => { $('heard-again').onclick = () => ok(null); $('heard-x').onclick = () => ok(false); $('heard-fix').onclick = () => field.value.trim() ? ok(field.value.trim()) : field.focus(); field.onkeydown = e => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); $('heard-fix').click() } }; signal.addEventListener('abort', () => ok(null)) })
      field.onkeydown = null; fixing(false); if (signal.aborted) return null
      if (said === false) { hush(); return false }
      if (said) { hush(); field.blur(); tell('micWait'); return whole(ask(said, true)) }
    }
    show('heard', false)
  }
}
const packed = (form, more) => { const body = new FormData(); for (const [k, v] of form) body.set(k, v); for (const k in more) body.set(k, more[k]); return body }
// what she makes of it herself: { at, got: null when there is nothing good, or it is late or the pot is empty }
const written = (form, words) => ({ at: performance.now(), got: fetch('api/hear' + FROM, { method: 'POST', body: packed(form, { words, lines: 1 }) }).then(a => a.status === 200 ? a.json() : null).catch(() => null) })
async function understood(form, text, signal) { // a phone on the move loses a call now and then, so it is made twice
  const body = packed(form, { words: text })
  for (let i = 0; ; i++) {
    const a = await soon(fetch('api/hear' + FROM, { method: 'POST', body, signal }).catch(() => null), i ? 14000 : 8000)
    if (a?.ok) return a.json()
    if (i || signal.aborted || a && a.status !== 502) throw new Error(a?.status)
  }
}

function choose(r, q, signal, last, now) { // shows the four replies, waits for one, and knows how long it took; now: the microphone opens at once
  const box = $('replies'), order = q.replies.map((_, i) => i); box.className = 'replies'
  for (let i = order.length - 1; i; i--) { const j = Math.floor(Math.random() * (i + 1)); [order[i], order[j]] = [order[j], order[i]] } // the way through must not have a fixed place
  box.replaceChildren(...order.map((n, i) => { const b = el('button', 'reply'); b.style.setProperty('--i', i); b.append(el('span')); return draw(b, () => { b.firstChild.textContent = both(q.replies[n])[0] }) }))
  const mic = $('mic'); mic.hidden = deaf || !canHear() || !!r.shut; mic.disabled = false; mic.className = 'mic'; $('mic-text').textContent = W.mic; show('heard', false)
  return new Promise(done => {
    const over = new AbortController(); let slow = null, busy = false
    const ask = () => { if (!over.signal.aborted) put('line', q) }
    ask()
    signal?.addEventListener('abort', () => { clearTimeout(slow); over.abort() })
    if (q.slow) slow = setTimeout(() => say(r.id, q.key + '-slow', q.slow).then(ask), SLOW)
    const redo = heard => { mic.hidden ||= !!heard; show('redo', !!heard); $('redo-said').textContent = heard ? '“' + heard.said + '”' : '' } // the words that were heard stay until the next answer
    const free = heard => { clearTimeout(slow); over.abort(); mic.disabled = true; box.className = 'quotes'; box.replaceChildren(slip({ text: heard.said, en: heard.said }, () => W.said)); redo(heard); done(heard) } // an answer of one's own
    const take = (i, heard) => {
      clearTimeout(slow); hush(); over.abort(); noise('pick', 0.5); mic.disabled = true
      const b = box.children[i]
      if (heard) b.draw = null, b.firstChild.textContent = '“' + heard.said + '”'; redo(heard)
      box.classList.add('done'); b.classList.add('picked'); for (const x of box.children) x.disabled = true
      done({ pick: order[i], ...heard })
    }
    for (const [i, b] of [...box.children].entries()) b.onclick = () => take(i)
    const closed = () => { show('heard', false); deaf = true; mic.className = 'mic off'; $('mic-text').textContent = W.micOff; $('mic-who').textContent = '' } // not the player's fault: she says nothing about it, and the microphone stays away for this game
    mic.onclick = async () => {
      if (deaf) return; if (busy) return hurry ? hurry() : enough(); busy = true; clearTimeout(slow); hush()
      const back = (text = W.mic) => { busy = false; mic.style.setProperty('--v', 0); mic.className = 'mic'; $('mic-text').textContent = text; $('mic-who').textContent = whoHears(); show('heard', false) }
      let heard = null
      try {
        const form = new FormData(); form.set('talk', JSON.stringify({ round: r.id, q: q.key, who, past: told.slice(-40), used: used.slice(-30), clash: clashed, last, live: true, ...((r.own || letter) && { own: r.own || letter }) }))
        heard = await spoken(form, over.signal, both(q)[0]); if (!over.signal.aborted) failed = 0
      } catch (e) {
        if (over.signal.aborted) return
        return /^Not/.test(e.name) ? back(W.micNone) : e.message === '429' || ++failed > 1 ? closed() : back(W.micAgain) // Not...: the browser has no microphone for us
      }
      if (over.signal.aborted) return
      if (!heard) return back(heard === false ? W.mic : W.micNone)
      back(heard.kind ? W.unclear : W.mic)
      if (heard?.pick != null) return take(order.indexOf(heard.pick), heard)
      if (heard?.trap || heard?.bomb || heard?.end) return free(heard)
      const n = heard?.kind === 'sad' || heard?.kind === 'rude' ? heard.kind : 3 // 3: she heard nothing
      await say(SMALL(), n, small(n)); if (n === 'sad') return help(box); ask()
    }
    if (now) mic.onclick()
  })
}
let again = 0, failed = 0, deaf = false, told = [], used = [], clashed = null // told: all answers of this game; used: the traps she has set; clashed: two sentences of this round that do not fit together
const help = box => { const p = el('a', 'help'); p.href = 'tel:14416'; if (!box.querySelector('.help')) box.append(draw(p, () => { p.textContent = W.help })) } // somebody is really sad: the free helpline of the Government of India

const slip = (l, note) => { const b = el('blockquote'); return draw(b, () => b.replaceChildren(both(l)[0], el('small', '', note()))) }
const about = l => W.said + ': “' + both(l)[0] + '”'

const hold = signal => async p => { const x = await p; return signal?.aborted ? new Promise(() => {}) : x } // a round that was left stands still for good
let mark = null // where the round stood when the last answer was spoken
async function redoable(run, signal) { // an answer that was heard wrongly can be said again: the round goes back to that question, no heart is lost and nobody remembers it
  for (let back = null; ;) {
    const off = new AbortController(), again = new Promise(ok => { $('redo').onclick = () => { off.abort(); hush(); ok(null) } }); signal?.addEventListener('abort', () => off.abort())
    const end = await Promise.race([run(off.signal, back), again]); show('redo', false)
    if (end) return end
    back = mark; clashed = back.clashed; thrown = back.thrown; told.length = back.told; used.length = back.used; pose(back.t ? 2 : 1); show('stamp', false)
  }
}
const here = more => ({ told: told.length, used: used.length, clashed, thrown, ...more })
const play = (r, signal) => { clashed = letter = null; thrown = false; since = told.length; return redoable((off, back) => through(r, off, back), signal) }
async function through(r, signal, back) {
  const live = hold(signal); if (back?.about) return duel(back.heard, r, signal, live, back)
  let { state, own, quoted } = back || { state: start(r), own: null, quoted: null }, joke // own: what you said aloud and will hear again; quoted: that, in her voice, asked for at once
  $('replies').replaceChildren(); show('mic', false); show('down', false)
  const lines = [...hers(r), ...clips(r).map(c => voiceOf(r.id, c.key)), ...['hmm-1', 'hmm-2', ...(r.nodes ? ['won', 'lost'] : []), '3', 'rude', 'sad', ...(DOOR ? Object.keys(smalls[SMALL()]).filter(k => k.includes('-')) : [])].map(k => voiceOf(SMALL(), k))]
  const lane = async () => { while (!state.end && !signal?.aborted && lines.length) await load(lines.shift()) } // three at a time, so that on a slow line the one that is needed now gets through
  only(lines); soon(load(voiceOf(r.id, question(r, state).key))).then(() => { lane(); lane(); lane() })
  while (!state.end) {
    if (back?.twist || !back && court?.rounds && !thrown && due(r, state)) {
      const heard = await twist(r, state.list.at(-1), signal, live, { state, own, quoted }, back); back = null
      if (heard) return duel(heard, r, signal, live)
    }
    const q = question(r, state)
    if (!back) await live(say(r.id, q.key, q))
    const at = here({ state, own, quoted }), heard = await live(choose(r, q, signal, false, back)), { pick, said, seal } = heard; back = null; if (said) mark = at
    told.push({ round: r.id, q: q.key, ...(said ? { said, seal } : { pick }) })
    if (pick == null) return duel(heard, r, signal, live)
    const a = answer(r, state, pick, said); state = a.state
    if (said && (r.nodes ? !own : state.list.length === r.quote)) {
      own = state.list.at(-1)
      quoted = fetch('api/quote' + FROM, { method: 'POST', body: JSON.stringify({ said, seal, who, lang: kept.lang }) }).then(x => x.ok ? x.blob() : null).then(b => b && URL.createObjectURL(b)).catch(() => null)
    }
    await live(wait(420))
    if (a.reply.react) { if (a.reply.outcome !== 'heart') pose(2); await live(say(r.id, q.key + '-' + (pick + 1), joke = a.reply.react)) }
    else if (!state.end) { noise('tick', 0.6); await live(wait(300)) }
  }
  ruling(state.end.won)
  const { won, quote: first, finisher, line, key } = state.end, slips = $('replies'), read = r.nodes ? own : !won && first; show('mic', false); slips.replaceChildren(); slips.className = 'quotes'; if (!won) pose(2)
  if (read) {
    slips.append(slip(read, () => W.question(read.step)))
    const l = quote(read)
    put('line', l); await live(speak(read.spoken ? await live(soon(quoted)) : voiceOf(r.id, 'said-' + read.step + '-' + (read.pick + 1)), both(l)[0]))
    if (r.nodes) { const k = won ? 'won' : 'lost'; await live(say(SMALL(), k, small(k))) } // the first round of all remembers what you said, won or lost
    await live(wait(350))
  }
  if (read?.step !== finisher.step) slips.append(slip(finisher, () => won ? W.saved : W.question(finisher.step)))
  if (line) await live(say(r.id, key, joke = line))
  return { won, joke, about: first || finisher, who, round: r.id }
}

// The player said something of their own. She makes a trap of it, of the answer to that another one, and so on; then she counts together what was said.
const mine = b => b && URL.createObjectURL(new Blob([Uint8Array.from(atob(b), c => c.charCodeAt(0))], { type: 'audio/mpeg' }))
const booms = {} // which of her two explosions was the last one
const LATE = 4500 // milliseconds from the last word to her own lines; while they are made, the slip with what was heard stands there for the first one and a half or two seconds. Later than that the recorded ones play
const DEPTH = () => who === 'mummy' ? 5 : game.floor ? 4 : 3 // so many answers of one's own in a row
async function duel(heard, r, signal, live, back) {
  const about = back?.about || { text: heard.said, en: heard.said }
  if (LIVE && !back && court?.rounds && !thrown && !heard.end) court.next = bench('twist', {}) // made while she sets her trap, thrown in after the next answer
  for (let n = back?.n || 1; ; n++) {
    if (back?.twist || !back && court?.rounds && !thrown && !heard.end && !heard.bomb && n > 1 && n < DEPTH()) { heard = await twist(r, { text: heard.said }, signal, live, { n, about, heard }, back) || heard; back = null }
    let { t, q } = back || {}
    if (!back) {
      clashed = heard.clash || clashed
      const own = mine(heard.voice), { x, y, more } = heard, left = () => LATE - performance.now() + more.at
      const hers = async (l, i, k = ['shout', 'jab'][i]) => { put('line', l[k]); await speak(mine(l.voices[i]) || !l.voices.some(Boolean) && !i && voiceOf(SMALL(), 'hmm-2'), l[k].say) } // without a voice the words stand on the screen
      const made = async () => { let l = await live(soon(more.got, Math.min(400, left()))); if (!l && left() > 0) { speak(voiceOf(SMALL(), 'hmm-2'), small('hmm-2').say); l = await live(soon(more.got, left())) } return l }
      const recorded = async t => { const line = { say: rest(t.line), en: rest({ say: t.line.en }) }; put('line', x ? filled(t.line, x, y) : line); if (own) await live(speak(own, x.say)); if (line.say) await live(speak(voiceOf(t.id, 'line'), line.say)) }
      if (heard.end) { // she takes up this last answer as well, before she counts together
        const won = heard.end === 'won', k = 'end-' + heard.end + '-' + (1 + Math.floor(Math.random() * (who === 'mummy' ? 2 : 3))), l = small(k), pair = y && filled({ say: "'{y}'... aur ab, '{x}'.", en: "'{y}'... and now, '{x}'." }, x, y)
        show('mic', false); ruling(won)
        if (pair) { put('line', pair); $('replies').replaceChildren(...[y, x].map(l => slip(l, () => W.said))); await live(speak(own, both(pair)[0])) } else {
          pose(2); const l = more && await made()
          if (l) { await live(hers(l, 0)); await live(hers(l, 1)); if (!l.heat) return { won: true, calm: true, joke: l.jab, about, who, round: r.id } } else if (heard.trap) await recorded(round(heard.trap))
        }
        await live(say(SMALL(), k, l)); return { won, joke: pair || l, about, who, round: r.id }
      }
      t = round(heard.bomb || heard.trap); q = { ...t.nodes.n1, key: 'n1' }; const twice = used.includes(t.id); let l = null
      pose(2); used.push(t.id); for (const c of clips(t)) load(voiceOf(t.id, c.key))
      if (heard.bomb) { // a moment of silence, then she explodes; the second time in one game it is worse. After the last answer only the four replies are left
        t = { ...t, shut: n >= DEPTH() }; const v = booms[t.id] = 3 - (booms[t.id] || 1 + Math.floor(Math.random() * 2))
        await live(wait(600)); navigator.vibrate?.([90, 50, 160]); if (twice) { l = more && await live(soon(more.got, left())); if (l) await live(hers(l, 0)); else await live(say(SMALL(), 'phir', small('phir'))) }
        if (!l) await live(say(t.id, 'bang-' + v, t.bang[v - 1])); l ||= more && await live(soon(more.got, 1200)); if (l?.heat) await live(hers(l, 1)); else await live(wait(350))
      } else {
        if (more) l = await made()
        if (l) { await live(hers(l, 0)); await live(hers(l, 1)); if (!l.heat) return { won: true, calm: true, joke: l.jab, about, who, round: r.id } } // no game with somebody who is really down
        else await recorded(t)
      }
      if (l?.own) { // her own question; the replies to it are always the same few, and what she says to those is recorded
        if (heard.trap) used.pop(); t = { id: 'mine', own: l.own }
        q = { ...l.own.mine.ask, key: 'q', replies: l.own.mine.replies.map(a => { const [id, k] = a.at, { react, outcome } = round(id).nodes.n1.replies[k - 1]; load(voiceOf(id, 'n1-' + k)); return { ...a, react, outcome } }) }
        put('line', q); await live(speak(mine(l.voices[2]), q.say))
      } else await live(say(t.id, 'n1', q))
    }
    const at = here({ t, q, n, about }); heard = await live(choose(t, q, signal, n + 1 === DEPTH(), back)); back = null; if (heard.said) mark = at
    told.push({ round: t.id, q: q.key, ...(t.own && { own: t.own }), ...(heard.said ? { said: heard.said, seal: heard.seal } : { pick: heard.pick }) })
    if (heard.pick != null) { // a reply was tapped or read out: her last word on it is written
      const reply = q.replies[heard.pick], [id, k] = reply.at || [t.id, heard.pick + 1]; ruling(reply.outcome === 'heart'); await live(wait(420)); show('mic', false); await live(say(id, 'n1-' + k, reply.react))
      $('replies').className = 'quotes'; $('replies').replaceChildren(slip(reply, () => W.said))
      return { won: reply.outcome === 'heart', joke: reply.react, about: reply, who, round: r.id }
    }
  }
}

// ---- the judge: from the second round on she throws something into it, and at the end of each round she gives marks
const LIVE = false // curveballs made on the spot: 28 of 40 were good for both readers, 32 were asked for; true lets them in again
let court = null, thrown = false, since = 0 // court: for this game, how many rounds are over and the best marks; null where she has no say. thrown: something has happened in this round; since: where this round begins in told
const rule = (key, l, sound = voiceOf('judge', key, 'riya')) => { put('line', { ...l, judge: true }); return speak(sound, both(l)[0]) }
const bench = (job, more) => fetch('api/judge' + FROM, { method: 'POST', body: JSON.stringify({ job, who, floor: floors[game.floor].id, past: told.slice(job === 'marks' ? since : 0).slice(-12), ...more }) }).then(a => a.status === 200 ? a.json() : null).catch(() => null) // live, out of what was really said; null: a recorded line is there at once
const stamp = text => { const s = $('stamp'); s.textContent = text; s.className = 'stamp ' + (floors[place].stamp || ''); show('stamp', false); s.offsetWidth; show('stamp') } // read once, so that it lands anew
const hers = r => { // what she may need in this round is there before it is needed
  if (!court) return []
  court.spare = { true: spare('won'), false: spare('lost') }
  return [...(court.rounds ? twists.filter(t => t.floor === floors[game.floor].id && !t.not.includes(r.id)).flatMap(t => [voiceOf('judge', t.id, 'riya'), voiceOf(t.id, 'n1')]) : [voiceOf('judge', 'intro', 'riya')]), ...['ruko', ...Object.values(court.spare)].map(k => voiceOf('judge', k, 'riya')), ...[1, 2, r.id].filter(k => smalls[SMALL()]['back-' + k]).map(k => voiceOf(SMALL(), 'back-' + k))]
}
const homeward = (r, about) => 'back-' + (!about && smalls[SMALL()]['back-' + r.id] ? r.id : 1 + again++ % 2) // back to the round; where her next question would hang in the air she names what it was about
const spare = kind => pick(Object.keys(smalls.judge).filter(k => k.startsWith(kind)), kept.seen)
async function twist(r, last, signal, live, more, back) { // gives back what was said of one's own to it, and nothing when a reply was tapped: then the round goes on where it was
  const b = !back && more.n && await live(soon(court.next, 60)), made = b && { id: 'mine', judge: b.mine.judge, nodes: { n1: { ...b.mine.ask, replies: b.mine.replies } }, own: { mine: b.mine, sealOf: b.sealOf }, sounds: b.voices.map(mine) }
  const t = back?.twist || made || round(choice(twists, floors[game.floor].id, r.id, last.text + ' ' + (last.en || ''), kept.seen)?.id); thrown = true; if (!t) return
  const q = { ...t.nodes.n1, key: t.own ? 'q' : 'n1' }
  if (!back) {
    if (!made) { kept.seen[t.id] = (kept.seen[t.id] || 0) + 1; keep(); for (const c of clips(t)) load(voiceOf(t.id, c.key)) }
    show('mic', false); noise('knock'); stamp(W.twist); await live(speak(voiceOf('judge', 'ruko', 'riya'), W.twist)); await live(rule(t.id, t.judge, made?.sounds[0])); show('stamp', false)
    if (made) { put('line', q); await live(speak(made.sounds[1], both(q)[0])) } else await live(say(t.id, 'n1', q))
  }
  const at = here({ ...more, twist: t }), heard = await live(choose(t, q, signal, false, back)); if (heard.said) mark = at
  told.push({ round: t.id, q: q.key, ...(t.own && { own: t.own }), ...(heard.said ? { said: heard.said, seal: heard.seal } : { pick: heard.pick }) })
  if (heard.pick == null) return heard
  await live(wait(420)); if (!t.own) await live(say(t.id, 'n1-' + (heard.pick + 1), q.replies[heard.pick].react))
  const k = homeward(r, more.about); await live(say(SMALL(), k, small(k)))
}
const ruling = won => { if (court) { court.now = court.spare[won]; court.live = bench('marks', { won }) } } // asked while she still has the last word
async function marks(live) { // the best of a game stand on the end card
  const k = court.now; court.rounds++
  noise('knock'); if (!court.met) { court.met = true; await live(rule('intro', smalls.judge.intro)) }
  const now = await live(soon(court.live, 700)), m = now || smalls.judge[k]; if (!now) { kept.seen[k] = (kept.seen[k] || 0) + 1; keep() } if (!(court.best?.marks > m.marks)) court.best = m
  stamp(m.marks + '/10'); await live(rule(k, m, now ? mine(now.voice) : undefined)); await live(wait(300))
}

// ---- the way down
async function room(floor, id) { // you come into this floor's room; the round that was played least is asked, or the one that is asked again
  const f = floors[floor]; who = asks(floor)
  const r = round(id) || !court?.rounds && round(url.get('round')) || round(pick(f.rounds, kept.seen))
  kept.seen[r.id] = (kept.seen[r.id] || 0) + 1; keep(); await light(floor)
  return r
}
// Somebody stands in the room, always still. 1: with the back to you, 2: turned round, 0: gone, only the room. "figure" in floors.json says how many such pictures a floor has of whom; without any it shows its room.
const side = () => $('tall').currentSrc.includes('-wide') ? '-wide' + PIC : '-tall' + PIC, shot = (floor, n, by = who) => 'floors/' + floors[floor].id + ((n = Math.min(n, floors[floor].figure?.[by] || 0)) ? '-' + by + '-' + n : '')
function pose(n, floor = game.floor) { const s = shot(floor, n); if ($('tall').getAttribute('src') !== s + '-tall' + PIC) { $('wide').srcset = s + '-wide' + PIC; $('tall').src = s + '-tall' + PIC } }
let place = 0, ahead = [] // place: the room that is shown; the next pictures of this room wait ready, so that the cut has no gap
async function light(floor) {
  place = floor
  pose(1, floor)
  await Promise.race([$('tall').decode().catch(() => {}), wait(1500)]) // the room is lit when you come in
  ahead = [2, 0].map(n => { const i = new Image(); i.src = shot(floor, n) + side(); i.decode().catch(() => {}); return i })
  if ($('talk').hidden) await walk(floor, () => { words(); hearts(game.hearts); $('line').draw = null; $('line').textContent = $('line-en').textContent = ''; $('replies').replaceChildren(); for (const id of ['mic', 'redo', 'down', 'stamp']) show(id, false); screen('talk') })?.updateCallbackDone
}
function ready(floor, from) { // the next room and its first line are fetched while she has the last word
  const id = pick(floors[floor].rounds, kept.seen), by = asks(floor)
  new Image().src = shot(floor, 1, by) + side(); load(voiceOf(id, round(id, by).start || 'q1', by))
}
async function turn(r, end, label) { // the judge gives her marks, and the button down; as long as you stay, she has one more thing to say
  if (court) await wait(900) // first the heart
  draw($('down'), () => { $('down').textContent = W[label] }); show('down')
  const off = new AbortController(), go = new Promise(ok => { $('down').onclick = () => { off.abort(); ok() } })
  if (court && !end.calm) await Promise.race([go, marks(hold(off.signal))])
  await Promise.race([go, wait(end.won ? 300 : 900)])
  if (r.after && !end.calm) say(r.id, 'after', r.after)
  await go; hush(); show('down', false); show('stamp', false)
}
async function door() { // null when her line cannot be heard: nobody loses a heart to a slow line. When you leave she says one thing, always in the same words; only her voice tells how she means it
  const fine = Math.random() < 0.5, key = 'door-' + ((fine ? 1 : 3) + Math.floor(Math.random() * 2)), box = $('replies'), tell = () => say(SMALL(), key, small(key))
  box.replaceChildren(); box.className = 'replies'
  if (!await soon(load(voiceOf(SMALL(), key)))) return null
  await tell()
  const leave = await new Promise(done => {
    box.replaceChildren(...['leave', 'stay', 'hear'].map((k, i) => { const b = el('button', i < 2 ? 'reply' : 'soft'); draw(b, () => { b.textContent = W[k] }); b.id = i < 2 ? '' : k; b.style.setProperty('--i', i); b.onclick = i < 2 ? () => done(!i) : tell; return b }))  })
  hush(); noise('pick', 0.5); for (const b of box.children) b.disabled = true
  box.classList.add('done'); box.children[leave ? 0 : 1].classList.add('picked')
  const right = leave === fine, k = (fine ? 'fine-' : 'not-') + (right ? 'right' : 'wrong'), said = leave ? 'leave' : 'stay'
  tally('door', [{ riya: 1, kabir: 2, mummy: 3 }[who], +fine, +right])
  return { won: right, joke: small(k), about: { text: WORDS.hi[said], en: WORDS.en[said] }, who, tell: () => say(SMALL(), k, small(k)) }
}
async function visit() { // the last heart is broken: you fall through the house to Mummy, for one more question; it gives no heart back
  const floor = game.floor; game = { ...game, floor: LOWEST }
  await walk(floor, () => { lookAt(floor); show('door', false); screen('house') })?.finished
  $('world').classList.add('fall'); lookAt(LOWEST); for (const ms of [0, 550, 1050]) setTimeout(() => noise('drop', 0.5), ms)
  await wait(1900); $('world').classList.remove('fall')
  const r = await room(LOWEST, pick(floors[LOWEST].rounds, kept.seen)), off = new AbortController(); show('skip')
  const end = await Promise.race([play(r, off.signal), new Promise(ok => { $('skip').onclick = () => { off.abort(); hush(); ok(null) } })]); show('skip', false)
  let last = end; if (end) { await turn(r, end, DOOR ? 'up' : 'result'); const d = DOOR && await door(); if (d) { last = d; await d.tell(); await wait(400) } }
  game = { ...game, floor }; return last
}

let playing = false // one game at a time, however often the button is tapped
async function enter(floor, lost) { if (playing) return; playing = true; try { await descend(floor, lost) } finally { playing = false } }
async function descend(floor, lost) { // lost: the round that broke the last heart; it is asked again, with three new hearts
  unlock(); document.fonts.load('1em Kalam'); fetch('api/hear' + FROM).then(a => a.json()).then(a => { if (a.away) saarasAway() }).catch(() => {}) // who listens today?
   noise('knock', 0.6); game = begin(floor); deaf = false; told = []; trail(); court = { rounds: 0 }
  const says = DOOR ? doors(floor, LOWEST) : new Set()
  while (!game.over) {
    const was = game.floor, r = await room(was, lost); kept.reached = Math.max(kept.reached, was); keep()
    let end = await play(r)
    if (lost) tally('again', [was + 1, +end.won]); lost = null
    pose(end.won ? 1 : 0); trail(was, end.won); game = after(game, end.won, LOWEST); hearts(game.hearts, !end.won); noise(end.won ? 'hearts' : 'sting')
    const falls = () => game.over === 'out' && was < LOWEST
    if (falls() || game.floor !== was) ready(falls() ? LOWEST : game.floor, was)
    const p = el('p', end.won ? 'kept' : 'lost'); $('replies').append(draw(p, () => { p.textContent = end.won ? W.kept : W.lost }))
    await turn(r, end, falls() ? 'fall' : game.over ? 'result' : game.floor === was ? 'retry' : 'down')
    if (says.has(was) && (game.over === 'forgiven' || game.floor !== was)) {
      const d = await door()
      if (d && !d.won) { game = strike(game, was); hearts(game.hearts, true); noise('sting'); if (game.over === 'out') { end = { ...d, round: r.id }; trail(was, false) } }
      if (d) { await d.tell(); await wait(400) }
    }
    if (game.over) {
      tally('games', [floor + 1, was + 1, game.hearts])
      const mummy = falls() ? await visit() : null, { best } = court; court = null
      refresh = () => card(end, mummy, best); return void walk(was, () => { refresh(); screen('end'); paper('shut'); setTimeout(() => { if (sheet === 'shut' && document.body.dataset.screen === 'end') { paper('ask'); noise('knock', 0.5); $('paper').focus({ preventScroll: true }) } }, 2200) })
    }
    if (game.floor !== was) { await walk(was, () => { lookAt(was); show('door', false); screen('house') })?.finished; lookAt(game.floor); words(); noise('drop'); await wait(1900) }
  }
}

// ---- the count: the page tells the player what it is. A mark waits on this device until it has been sent
function tally(kind, is) {
  if (['open', 'round', 'lang', 'door'].some(k => url.has(k))) return // only real games: tests and the open door are not counted
  if (kind !== 'door') is.unshift(kept[kind] = (kept[kind] || 0) + 1) // which one on this device
  kept.marks = [...kept.marks, { kind, is, id: crypto.randomUUID() }].slice(-60); keep(); send()
}
function send() { // sent twice is counted once, see api/count.js
  for (const m of kept.marks) fetch('api/count', { method: 'POST', keepalive: true, body: JSON.stringify(m) }).then(a => { if (a.ok || a.status === 400) { kept.marks = kept.marks.filter(x => x !== m); keep() } }).catch(() => {})
}

function card(end, mummy, best) { // her last line stands large, what you said small under it; then Mummy's
  const won = game.over === 'forgiven', f = floors[game.floor]
  $('end-picture').src = shot(game.floor, 0) + side(); $('end-big').textContent = won ? W.forgiven : game.floor + 1; $('end-big').className = won ? 'big words' : 'big'
  $('end-house').replaceChildren(...[...$('floors').children].map((li, i) => { // the house, small: lit where you were
    const p = li.querySelector('img')?.cloneNode() || el('span'); p.loading = 'eager'; p.className = i === game.floor ? 'last' : li.dataset.heart ? 'lit' : ''; return p
  }))
  $('end-where').textContent = won ? '' : W.reached(shortName(f)); $('end-hearts').textContent = won ? W.left(game.hearts) : ''
  $('end-quotes').replaceChildren(...[end, mummy].filter(Boolean).map(e => { const b = slip(e.joke, () => about(e.about)); b.prepend(el('b', '', NAME[e.who])); return b }))
  show('end-judge', !!best); if (best) $('end-judge').replaceChildren(el('b', '', best.marks + '/10'), el('span', '', both(best)[0]))
  $('again').textContent = won ? W.again : W.from(shortName(f)); $('again').onclick = () => won ? enter(0) : enter(game.floor, end.round)
  $('share').onclick = async () => {
    const text = (won ? W.bragWon : W.brag(NAME[end.who], both(end.joke)[0], shortName(f))) + (best ? ' ' + W.bragJudge(best.marks, both(best)[0]) : ''), link = location.origin + location.pathname
    try { if (navigator.share) return await navigator.share({ text, url: link }); await navigator.clipboard.writeText(text + ' ' + link); $('share').textContent = W.copied } catch {}
  }
}

// ---- 'What happened to you?': the question that once trapped the player is asked at once. It is kept only when the player makes a link of it
let letter = null, sheet = null, wrote = '', trap = null // the player's own question while it is played; what the paper shows; what was written; the last question that was made
async function theirs(l) {
  if (playing) return; playing = true; hush(); const was = game, by = who
  try {
    letter = { mine: l.mine, sealOf: l.sealOf }; who = l.mine.who; game = { ...begin(1), floor: 1 }; told = []; used = []; clashed = null; deaf = false; await light(1)
    const q = { key: 'q', ...l.mine.ask, replies: l.mine.replies }, r = { id: 'mine' }, hmm = small('hmm-1')
    const end = await redoable(async (signal, back) => {
      const live = hold(signal); if (back?.t) return duel(null, r, signal, live, back)
      if (!back) { put('line', q); await live(speak(mine(l.voice), q.say)) }
      const at = here(); let heard = await live(choose(r, q, signal, false, back)); if (heard.said) mark = at
      if (heard.pick != null) { // a tapped reply is an answer too: she makes a trap of it
        const form = new FormData(); form.set('talk', JSON.stringify({ round: 'mine', q: 'q', tap: heard.pick, who, past: [], used, own: letter })); speak(voiceOf(SMALL(), 'hmm-1'), hmm.say)
        const a = await live(soon(fetch('api/hear' + FROM, { method: 'POST', body: form }).catch(() => null), 14000)); heard = { end: 'won', said: both(q.replies[heard.pick])[0], ...(a?.ok && await a.json()) }; if (heard.trap || heard.bomb) delete heard.end // when nothing comes back, nobody loses
      }
      told.push({ round: 'mine', q: 'q', own: letter, said: heard.said, seal: heard.seal })
      return duel(heard, r, signal, live)
    })
    const p = el('p', end.won ? 'kept' : 'lost'); noise(end.won ? 'hearts' : 'sting')
    $('replies').append(draw(p, () => { p.textContent = end.won ? W.mineWon : W.mineLost })); await turn(r, end, 'back')
  } finally { letter = null; game = was; who = by; playing = false; words(); hearts(game.hearts); refresh?.() }
}
function paper(show_, note) { // shut: only its title; ask: tell what happened; done: make a link; sent: the link
  sheet = show_; $('paper').hidden = !sheet; if (!sheet) return; $('paper').classList.toggle('open', sheet !== 'shut'); show('paper-x', sheet !== 'shut')
  const box = $('paper-in'), name = NAME[kept.who], button = (cls, text, on) => { const b = el('button', cls, text); b.type = 'button'; b.onclick = on; return b }, p = (cls, text) => el('p', cls, text)
  $('paper-title').textContent = W.mineTitle; $('paper-title').onclick = () => { if (sheet === 'shut') paper('ask') }; $('paper-title').setAttribute('aria-expanded', sheet !== 'shut'); $('paper-x').setAttribute('aria-label', W.close); $('paper-x').onclick = () => { hush(); enough(); paper('shut') }
  if (sheet === 'shut') return box.replaceChildren(p('', W.mineSub(name)))
  if (sheet === 'wait') return box.replaceChildren(p('', W.mineWait))
  if (sheet === 'done') return box.replaceChildren(...(note ? [p('note', note)] : []), ...(trap.mine.send ? [p('', W.mineSend), p('fine', W.mineRule), button('go', W.mineLink, link)] : [p('', W.mineOnly)]), button('soft', W.mineMore, () => { wrote = ''; paper('ask') }))
  if (sheet === 'sent') { const i = el('input'); i.readOnly = true; i.value = trap.link; i.setAttribute('aria-label', W.share); i.onfocus = () => i.select(); return box.replaceChildren(p('', note || W.mineSend), i, el('div', 'row')), box.lastChild.append(button('soft', W.share, pass), button('soft', W.del, async () => { const a = await fetch('api/mine?id=' + trap.id, { method: 'DELETE' }).catch(() => null); if (a?.ok) { wrote = ''; paper('ask', W.gone) } else paper('sent', W.mineFail) })) }
  const t = el('textarea'), row = el('div', 'row'); t.maxLength = 200; t.rows = 2; t.spellcheck = false; t.value = wrote; t.placeholder = W.mineHint; t.setAttribute('aria-label', W.mineTitle); t.oninput = () => { wrote = t.value }
  const say_ = button('soft', W.mineMic, async () => {
    if (say_.busy) return enough(); say_.busy = true; hush()
    const words = await listened({ signal: new AbortController().signal, tell: k => { say_.textContent = W[k] }, onWords: x => { t.value = wrote = x } }).catch(() => null)
    if (sheet !== 'ask') return
    if (words) wrote = words; paper('ask', words ? '' : words === '' ? W.nothing : W.micNone)
  }); say_.hidden = !canHear()
  row.append(say_, button('go', W.mineAsk, () => { if (wrote.trim()) tell(wrote); else t.focus() }))
  const n = p('note', note || ''); n.setAttribute('role', 'status'); box.replaceChildren(p('ask', W.mineSub(name)), ...(note ? [n] : []), t, row, p('fine', W.mineNote + (canHear() ? ' ' + whoHears() + '.' : '')))
  if (note === W.help) { const a = el('a', '', note); a.href = 'tel:14416'; n.replaceChildren(a) }
}
async function tell(what) { // off it goes, and she asks it
  unlock(); paper('wait'); const form = new FormData(); form.set('who', kept.who); form.set('words', what)
  const a = await soon(fetch('api/mine' + FROM, { method: 'POST', body: form }).catch(() => null), 25000), l = a?.ok ? await a.json().catch(() => null) : null
  if (sheet !== 'wait') return // closed in the meantime
  if (!l?.mine) return paper('ask', !l ? a?.status === 429 ? W.mineFull : W.mineFail : { sad: W.help, no: W.mineNo, nothing: W.mineNothing }[l.kind])
  trap = l; await theirs(l); paper('done'); await walk(1, () => screen('end'))?.finished
}
async function link() {
  const form = new FormData(); form.set('keep', JSON.stringify({ mine: trap.mine, sealOf: trap.sealOf })); paper('wait')
  const a = await soon(fetch('api/mine' + FROM, { method: 'POST', body: form }).catch(() => null), 20000), l = a?.ok ? await a.json().catch(() => null) : null
  if (!l?.id) return paper('done', a?.status === 429 ? W.mineFull : W.mineFail)
  trap = { ...trap, id: l.id, link: location.origin + location.pathname + '?mine=' + l.id }; paper('sent')
}
async function pass() { try { if (navigator.share) return await navigator.share({ text: W.mineBrag, url: trap.link }); await navigator.clipboard.writeText(W.mineBrag + ' ' + trap.link); paper('sent', W.copied) } catch {} }
async function letters() { // somebody opened such a link
  const id = url.get('mine'); if (!id) return
  const a = await soon(fetch('api/mine?id=' + encodeURIComponent(id)).catch(() => null), 8000)
  if (!a?.ok) { $('lead').textContent = W.letterGone; return }
  post = await a.json(); show('letter'); show('letter-off'); words()
  $('letter').onclick = async () => { const l = post; await theirs(l); post = null; show('letter', false); show('letter-off', false); await walk(1, home)?.finished }
  $('letter-off').onclick = async () => { const x = await fetch('api/mine?id=' + encodeURIComponent(id), { method: 'DELETE' }).catch(() => null); if (!x?.ok) return; post = null; show('letter', false); show('letter-off', false); words(); $('lead').textContent = W.gone }
}

function home() { refresh = null; paper(null); game = begin(0); who = kept.who; words(); hearts(HEARTS); show('door'); show('choose', kept.reached > 0); screen('house'); lookAt(0, true) }
$('talk').onclick = e => { if (!e.target.closest('button')) hush() } // a tap on the picture skips the rest of a line
$('enter').onclick = () => enter(0); $('map').onclick = () => { if (playing) return; const at = game.floor; home(); $('house').scrollTop = $('floors').children[at].offsetTop - innerHeight * 0.16 } // where you just were
addEventListener('resize', () => { if (document.body.dataset.screen === 'house') lookAt(game.floor, !$('door').hidden) })

home()
const first = () => { new Image().src = shot(0, 1, kept.who) + side(); const id = pick(floors[0].rounds, kept.seen); return load(voiceOf(id, round(id).start || 'q1')) } // the first line and the first picture are there before the door opens
await soon(first())
$('enter').disabled = false; words(); send(); letters()
