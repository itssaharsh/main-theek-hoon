// She reads the player's own words back, in the language that is played and in the voice of whoever asks.
import { speak, sealed } from '../lib/sarvam.js'
import { spend, visitor, afford } from '../lib/limits.js'

export async function POST(req) {
  const { said, seal, lang, who } = await req.json().catch(() => ({}))
  if (typeof said !== 'string' || !said || said.length > 160 || !sealed(said, seal)) return new Response(null, { status: 400 })
  const words = said.replace(/[<>[\]]/g, ''), line = (who === 'mummy' ? '<whisper>' : '') + (lang === 'en' ? "You said... '" + words + "'" : 'तुमने कहा था... ‘' + words + '’') // it is two in the morning
  if (!await spend('quote', [[visitor(req), 100], ['all', 500]]) || !await afford(line.length * 0.3)) return new Response(null, { status: 429 }) // 3 rupees for 1,000 letters
  try { return new Response(await speak(line, 0.9, lang, who), { headers: { 'content-type': 'audio/mpeg' } }) }
  catch (e) { console.log(e.message); return new Response(null, { status: 502 }) }
}
