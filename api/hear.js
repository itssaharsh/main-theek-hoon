// The player answered out loud: what was said, and what she makes of it.
import { readFileSync } from 'node:fs'
import { hear, speak, seal, sealed } from '../lib/sarvam.js'
import { hearOut, aloud } from '../lib/live.js'
import { spend, visitor, afford } from '../lib/limits.js'
import { worded } from '../src/lines.js'

const read = f => JSON.parse(readFileSync(new URL('../data/' + f, import.meta.url)))
const rounds = ['cases', 'talks', 'traps'].flatMap(f => read(f + '.json')), kabir = read('kabir.json')
export function find(id, key, who, own) {
  if (id === 'mine') return own ? { say: own.ask.say, replies: own.replies } : null // the player's own trap, see api/mine.js
  const found = rounds.find(r => r.id === id); if (!found) return null
  const talk = worded(found, who === 'kabir' && kabir[id]); if (talk.nodes) return Object.hasOwn(talk.nodes, key) ? talk.nodes[key] : null
  const m = /^q(\d)(?:-(\d))?$/.exec(key), step = m && talk.steps[m[1] - 1]
  return step ? { ...step, ...step.asks?.[m[2] - 1] } : null
}
// What was said before in this game comes back from the page: replies by their number, spoken words with the seal they got here.
export const before = (past, who, own) => (Array.isArray(past) ? past.slice(-12) : []).flatMap(p => {
  const q = p && find(p.round, String(p.q), who, own); if (!q) return []
  if (typeof p.said === 'string' && p.said && sealed(p.said, p.seal)) return [{ question: q.say, said: p.said }]
  return q.replies[p.pick] ? [{ question: q.say, pick: q.replies[p.pick].text }] : []
})

export async function POST(req) {
  const form = await req.formData().catch(() => null), sound = form?.get('audio'); let talk = {}
  try { talk = JSON.parse(form.get('talk')) || {} } catch {}
  const who = ['riya', 'kabir', 'mummy'].includes(talk.who) ? talk.who : 'riya', own = talk.own && sealed(JSON.stringify(talk.own.mine), talk.own.sealOf) ? talk.own.mine : null, q = find(talk.round, String(talk.q), who, own), tapped = talk.round === 'mine' && q?.replies[talk.tap]?.hi, type = (sound?.type || '').split(';')[0]
  if (!q || !tapped && !/^audio\/(webm|mp4|ogg|wav)$/.test(type)) return new Response(null, { status: 400 })
  if (!tapped && (sound.size < 800 || sound.size > 600_000)) return new Response(null, { status: 413 })
  // hearing costs 0.82 paise a second, the language models 4 to 13, her voice 0.3 for a letter. Counted as if the sound were packed as small as speech can be, 6 kbit a second; one request takes 30 seconds at most.
  // shortcut: long silence packs smaller still and is counted too low; read the length from the file if anybody tries that
  const seconds = tapped ? 0 : Math.min(30, sound.size / 750), past = before(talk.past, who, own)
  if (!await spend('hear', [[visitor(req), 300], ['all', 1500]]) || !await afford(seconds * 0.82 + 8)) return new Response(null, { status: 429 })
  try {
    const said = tapped || (await hear(await sound.arrayBuffer(), type)).slice(0, 300); if (!said) return Response.json({ kind: 'nothing' })
    const a = await hearOut({ who, question: q.say, replies: talk.round === 'mine' ? [] : q.replies, said, past, used: Array.isArray(talk.used) ? talk.used : [], clash: sealed(JSON.stringify(talk.clash?.pair), talk.clash?.seal) ? talk.clash.pair : null, last: talk.last === true }), line = aloud(a)
    const voice = line && await afford(line.length * 0.3) ? await speak((who === 'mummy' ? '<whisper>' : '') + line, 0.95, 'hi', who).catch(e => console.log(e.message)) : null // without her voice the words stand on the screen
    return Response.json({ ...a, ...(a.clash && { clash: { pair: a.clash, seal: seal(JSON.stringify(a.clash)) } }), ...(a.kind ? {} : { said, seal: seal(said) }), ...(voice && { voice: voice.toString('base64') }) })
  } catch (e) { console.log(e.message); return new Response(null, { status: 502 }) }
}
