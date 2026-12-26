// The player answered out loud: what was said, and which of the four replies is meant.
import { readFileSync } from 'node:fs'
import { hear, sort, seal } from '../lib/sarvam.js'
import { spend, visitor, afford } from '../lib/limits.js'
import { worded } from '../src/lines.js'

const read = f => JSON.parse(readFileSync(new URL('../data/' + f, import.meta.url)))
const rounds = [...read('cases.json'), ...read('talks.json')], kabir = read('kabir.json')
function find(id, key, who) {
  const found = rounds.find(r => r.id === id); if (!found) return null
  const talk = worded(found, who === 'kabir' && kabir[id]); if (talk.nodes) return Object.hasOwn(talk.nodes, key) ? talk.nodes[key] : null
  const m = /^q(\d)(?:-(\d))?$/.exec(key), step = m && talk.steps[m[1] - 1]
  return step ? { ...step, ...step.asks?.[m[2] - 1] } : null
}

export async function POST(req) {
  const url = new URL(req.url), q = find(url.searchParams.get('round'), url.searchParams.get('q') || '', url.searchParams.get('who'))
  const type = (req.headers.get('content-type') || '').split(';')[0]
  if (!q || !/^audio\/(webm|mp4|ogg|wav)$/.test(type)) return new Response(null, { status: 400 })
  const audio = await req.arrayBuffer()
  if (audio.byteLength < 800 || audio.byteLength > 600_000) return new Response(null, { status: 413 })
  // hearing costs 0.82 paise a second, sorting 0.4. Counted as if it were packed as small as speech can be, 6 kbit a second; one request takes 30 seconds at most.
  // shortcut: long silence packs smaller still and is counted too low; read the length from the file if anybody tries that
  const seconds = Math.min(30, audio.byteLength / 750)
  if (!await spend('hear', [[visitor(req), 300], ['all', 1500]]) || !await afford(seconds * 0.82 + 0.4)) return new Response(null, { status: 429 })
  try {
    const said = (await hear(audio, type)).slice(0, 160)
    const pick = said ? await sort(q.say, q.replies, said) : null
    return Response.json({ said, pick, seal: seal(said) })
  } catch (e) { console.log(e.message); return new Response(null, { status: 502 }) }
}
