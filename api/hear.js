// The player answered out loud: what was said, and which of the four replies is meant.
import { readFileSync } from 'node:fs'
import { hear, sort, seal } from '../lib/sarvam.js'
import { spend, visitor } from '../lib/limits.js'

const read = f => JSON.parse(readFileSync(new URL('../data/' + f, import.meta.url)))
const cases = read('cases.json'), talks = read('talks.json')
function find(id, key) {
  const talk = talks.find(t => t.id === id); if (talk) return Object.hasOwn(talk.nodes, key) ? talk.nodes[key] : null
  const m = /^q(\d)(?:-(\d))?$/.exec(key), step = m && cases.find(c => c.id === id)?.steps[m[1] - 1]
  return step ? { ...step, ...step.asks?.[m[2] - 1] } : null
}

export async function POST(req) {
  const url = new URL(req.url), q = find(url.searchParams.get('round'), url.searchParams.get('q') || '')
  const type = (req.headers.get('content-type') || '').split(';')[0]
  if (!q || !/^audio\/(webm|mp4|ogg|wav)$/.test(type)) return new Response(null, { status: 400 })
  const audio = await req.arrayBuffer()
  if (audio.byteLength < 800 || audio.byteLength > 600_000) return new Response(null, { status: 413 })
  if (!await spend('hear', [[visitor(req), 60], ['all', 400]])) return new Response(null, { status: 429 })
  try {
    const said = (await hear(audio, type)).slice(0, 160)
    const pick = said ? await sort(q.say, q.replies, said) : null
    return Response.json({ said, pick, seal: seal(said) })
  } catch (e) { console.log(e.message); return new Response(null, { status: 502 }) }
}
