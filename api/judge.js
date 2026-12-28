// The judge, live: a twist out of what was just said, or the marks for a round. Nothing is kept. When she is late, or the day's share is used up, the page plays a recorded line.
import { find, before } from './hear.js'
import { twist, marks } from '../lib/judge.js'
import { speak, seal, sealed } from '../lib/sarvam.js'
import { afford, PRICE } from '../lib/limits.js'

const no = status => new Response(null, { status }), FLOORS = ['chhat', 'kamra', 'rasoi', 'tv', 'cafe', 'thana', 'mummy']
const voice = async (req, l, who) => await afford(req, l.hi.length * PRICE.letter) ? (await speak((who === 'mummy' ? '<whisper>' : '') + l.hi, 0.95, 'hi', who).catch(e => console.log(e.message)))?.toString('base64') : undefined

export async function POST(req) {
  const t = await req.json().catch(() => null) || {}, who = ['riya', 'kabir', 'mummy'].includes(t.who) ? t.who : 'riya', floor = FLOORS.includes(t.floor) ? t.floor : 'kamra'
  const past = before(t.past, who, null), last = past.at(-1); if (!last || t.job !== 'marks' && !last.said) return no(400) // only words that were heard here, or replies of ours
  if (!process.env.VOICE_JUDGE || !await afford(req, PRICE.answer)) return no(204) // without her voice, or with an empty pot, the page plays what is recorded
  try {
    if (t.job === 'marks') {
      const m = await marks({ who, floor, won: t.won === true, past }); if (!m) return no(204)
      const [fine, sound] = await Promise.all([m.checked, voice(req, m.mark, 'judge')]); return fine && sound ? Response.json({ ...m.mark, voice: sound }) : no(204)
    }
    const m = await twist({ who, floor, ...last, past: past.slice(-4, -1) }); if (!m) return no(204)
    const [fine, ...voices] = await Promise.all([m.checked, voice(req, m.mine.judge, 'judge'), voice(req, m.mine.ask, who)]); if (!fine || voices.some(v => !v)) return no(204)
    return Response.json({ mine: m.mine, sealOf: seal(JSON.stringify(m.mine)), voices }) // the seal only after the filter
  } catch (e) { console.log(e.message); return no(502) }
}
