// The player's own trap. make: nothing is kept. keep: only when the player presses send; whoever has the link can play it and can take it back; after 30 days it is gone.
import { put, get, del, list } from '@vercel/blob'
import { make } from '../lib/mine.js'
import { hear, seconds, speak, seal, sealed } from '../lib/sarvam.js'
import { spend, visitor, afford, PRICE } from '../lib/limits.js'

const no = status => new Response(null, { status }), at = id => /^[0-9a-f-]{36}$/.test(id || '') ? 'mine/' + id + '.json' : null, old = b => Date.now() - new Date(b.uploadedAt) > 30 * 864e5, soon = () => AbortSignal.timeout(8000)
const voice = async (req, m) => await afford(req, m.ask.hi.length * PRICE.letter) ? (await speak(m.ask.hi, 0.95, 'hi', m.who).catch(e => console.log(e.message)))?.toString('base64') : undefined

export async function POST(req) {
  const form = await req.formData().catch(() => null), kept = form?.get('keep'), sound = form?.get('audio'), type = (sound?.type || '').split(';')[0]
  try {
    if (kept) {
      const { mine, sealOf } = JSON.parse(kept)
      if (!mine?.send || !sealed(JSON.stringify(mine), sealOf)) return no(400)
      if (!await spend('mine-kept', [[visitor(req), 5], ['all', 50]])) return no(429)
      const gone = (await list({ prefix: 'mine/', abortSignal: soon() })).blobs.filter(old).map(b => b.url); if (gone.length) await del(gone)
      const id = crypto.randomUUID(); await put(at(id), JSON.stringify({ mine, voice: await voice(req, mine) }), { access: 'private', addRandomSuffix: false, abortSignal: soon() })
      return Response.json({ id })
    }
    const who = form?.get('who') === 'kabir' ? 'kabir' : 'riya'; let words = String(form?.get('words') || '').trim().slice(0, 200)
    if (!words && (!/^audio\/(webm|mp4|ogg|wav)$/.test(type) || sound.size < 800 || sound.size > 600_000)) return no(400)
    const audio = words ? null : await sound.arrayBuffer()
    if (!await spend('mine', [[visitor(req), 20], ['all', 200]]) || !await afford(req, PRICE.trap + (audio ? seconds(audio, type) * PRICE.second : 0))) return no(429)
    words ||= (await hear(audio, type)).slice(0, 200); if (!words) return Response.json({ kind: 'nothing' })
    const made = await make(words, who); if (made.kind) return Response.json(made)
    return Response.json({ ...made, sealOf: seal(JSON.stringify(made.mine)), voice: await voice(req, made.mine) })
  } catch (e) { console.log(e.message); return no(502) }
}
export async function GET(req) {
  const name = at(new URL(req.url).searchParams.get('id')); if (!name) return no(400)
  if (!await spend('mine-open', [[visitor(req), 60], ['all', 500]])) return no(429)
  const b = await get(name, { access: 'private', useCache: false, abortSignal: soon() }).catch(() => null); if (!b?.stream || old(b.blob)) return no(404)
  const { mine, voice } = await new Response(b.stream).json()
  return Response.json({ mine, voice, sealOf: seal(JSON.stringify(mine)) }, { headers: { 'cache-control': 'no-store' } })
}
export async function DELETE(req) {
  const name = at(new URL(req.url).searchParams.get('id')); if (!name) return no(400)
  if (!await spend('mine-open', [[visitor(req), 60], ['all', 500]])) return no(429)
  return del(name).then(() => no(204), () => no(502))
}
