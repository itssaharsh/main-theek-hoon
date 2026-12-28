// The player answered out loud. With a recording: only what was said, so that the player sees it before it counts. With the words: what she makes of them.
import { readFileSync } from 'node:fs'
import { hear, seconds, speak, seal, sealed } from '../lib/sarvam.js'
import { hearOut, alone, aloud } from '../lib/live.js'
import { lines, always } from '../lib/writer.js'
import { bombs } from '../lib/bombs.js'
import { spend, visitor, afford, PRICE } from '../lib/limits.js'
import { worded } from '../src/lines.js'

const read = f => JSON.parse(readFileSync(new URL('../data/' + f, import.meta.url)))
const rounds = ['cases', 'talks', 'traps', 'bombs', 'judge'].flatMap(f => read(f + '.json')), kabir = read('kabir.json')
export function find(id, key, who, own) {
  if (id === 'mine') return own ? { say: own.ask.say, replies: own.replies } : null // the player's own trap, see api/mine.js
  const found = rounds.find(r => r.id === id); if (!found) return null
  const talk = worded(found, who === 'kabir' && kabir[id]); if (talk.nodes) return Object.hasOwn(talk.nodes, key) ? talk.nodes[key] : null
  const m = /^q(\d)(?:-(\d))?$/.exec(key), step = m && talk.steps[m[1] - 1]
  return step ? { ...step, ...step.asks?.[m[2] - 1] } : null
}
const open = o => o?.mine && sealed(JSON.stringify(o.mine), o.sealOf) ? o.mine : null // a question that was made for this player comes back with the seal it got; a forged one is none
// One key seals the words of a player and the questions made for them. What could make an object of words goes out, so nobody can say or type a question and get a seal for it.
export const plain = t => String(t || '').replace(/[<>{}[\]"\\]|\p{Cc}/gu, ' ').replace(/\s+/g, ' ').trim().slice(0, 300)
// What was said before in this game comes back from the page: replies by their number, spoken words with the seal they got here.
export const before = (past, who, own, most = 12) => (Array.isArray(past) ? past.slice(-most) : []).flatMap(p => {
  const q = p && find(p.round, String(p.q), who, p.own ? open(p.own) : own); if (!q) return []
  if (typeof p.said === 'string' && p.said && sealed(p.said, p.seal)) return [{ question: q.say, said: p.said }]
  return q.replies[p.pick] ? [{ question: q.say, pick: q.replies[p.pick].text }] : []
})

async function listen(req, sound) { // away: it may not or cannot be heard here now
  const type = (sound.type || '').split(';')[0], no = status => new Response(null, { status })
  if (!/^audio\/(webm|mp4|ogg|wav)$/.test(type)) return no(400)
  if (sound.size < 800 || sound.size > 600_000) return no(413)
  const audio = await sound.arrayBuffer()
  if (!await afford(req, seconds(audio, type) * PRICE.second)) return Response.json({ away: true })
  return Response.json(await hear(audio, type).then(t => ({ heard: plain(t) }), e => { console.log(e.message); return { away: true } }))
}
// Her own new lines for this answer, asked for beside the other call: out of everything that was entered in this game. 204: the page plays what is recorded.
async function written(req, t, talk) {
  const no = new Response(null, { status: 204 }), plainly = alone(t); if (plainly.pick >= 0 || plainly.kind || !await afford(req, PRICE.lines)) return no
  const past = Array.isArray(talk.past) ? talk.past.slice(-40) : [], shouted = [...t.used.flatMap(id => bombs.find(b => b.id === id)?.bang.map(l => l.say) || []), ...past.flatMap(p => open(p?.own)?.shouted || [])].slice(-8)
  const l = await lines({ who: t.who, entered: [...before(past, t.who, open(talk.own), 40), { question: t.question, said: t.said }], shouted }).catch(e => console.log(e.message)); if (!l) return no
  if (t.last) l.ask = null // she counts together now
  const boom = plainly.bomb, low = t.who === 'mummy' ? '<whisper>' : '', say = [boom && !t.used.includes(boom) ? '' : (l.heat ? '<shout>' : low) + l.shout.hi, low + l.jab.hi, l.ask ? low + l.ask.hi : ''] // a first explosion is recorded
  const paid = await spend('voices', [[visitor(req), 8]]) && await afford(req, say.join('').length * PRICE.letter) // above that her lines stand on the screen
  const voices = await Promise.all(say.map(s => paid && s ? speak(s, 1, 'hi', t.who).then(b => b.toString('base64')).catch(e => console.log(e.message)) : null))
  const only = ({ say, en }) => ({ say, en }), mine = l.ask && { who: t.who, live: true, ask: only(l.ask), replies: always(t.who), shouted: [l.shout.say, l.jab.say, l.ask.say] }
  return Response.json({ heat: l.heat, shout: only(l.shout), jab: only(l.jab), voices, ...(mine && { own: { mine, sealOf: seal(JSON.stringify(mine)) } }) })
}
export const GET = async req => Response.json({ away: !await afford(req, 10 * PRICE.second, true) }, { headers: { 'cache-control': 'no-store' } })
export async function POST(req) {
  const form = await req.formData().catch(() => null), sound = form?.get('audio'); let talk = {}
  if (sound?.size != null) return listen(req, sound)
  try { talk = JSON.parse(form.get('talk')) || {} } catch {}
  const who = ['riya', 'kabir', 'mummy'].includes(talk.who) ? talk.who : 'riya', own = open(talk.own), q = find(talk.round, String(talk.q), who, own), said = talk.round === 'mine' && q?.replies[talk.tap]?.hi || plain(form?.get('words'))
  if (!q || !said) return new Response(null, { status: 400 })
  if (!await spend('hear', [[visitor(req), 300], ['all', 3000]])) return new Response(null, { status: 429 })
  const voiced = (text, pace) => afford(req, text.length * PRICE.letter).then(ok => ok ? speak((who === 'mummy' ? '<whisper>' : '') + text, pace, 'hi', who) : null).catch(e => console.log(e.message)) // without her voice the words stand on the screen
  const t = { who, question: q.say, replies: talk.round === 'mine' && !own?.live ? [] : q.replies, said, past: before(talk.past, who, own), used: Array.isArray(talk.used) ? talk.used : [], clash: talk.clash?.pair && sealed(JSON.stringify(talk.clash.pair), talk.clash.seal) ? talk.clash.pair : null, last: talk.last === true, live: talk.live === true }
  if (form.get('lines')) return written(req, t, talk)
  const paid = await afford(req, PRICE.answer)
  try {
    const a = paid ? await hearOut(t).catch(e => { console.log(e.message); return alone(t) }) : alone(t), line = a.y ? aloud(a) : ''
    const voice = paid && line && await voiced(line, 0.95)
    return Response.json({ ...a, ...(a.clash && { clash: { pair: a.clash, seal: seal(JSON.stringify(a.clash)) } }), ...(a.kind ? {} : { said, seal: seal(said) }), ...(voice && { voice: voice.toString('base64') }) })
  } catch (e) { console.log(e.message); return new Response(null, { status: 502 }) }
}
