// She reads the player's own words back, in the language that is played and in the voice of whoever asks.
import { speak, sealed } from '../lib/sarvam.js'
import { afford, PRICE } from '../lib/limits.js'

export async function POST(req) {
  const { said, seal, lang, who } = await req.json().catch(() => ({}))
  if (typeof said !== 'string' || !said || said.length > 160 || !sealed(said, seal)) return new Response(null, { status: 400 })
  const words = said.replace(/[<>[\]]/g, ''), line = (who === 'mummy' ? '<whisper>' : '') + (lang === 'en' ? "You said... '" + words + "'" : 'तुमने कहा था... ‘' + words + '’') // it is two in the morning
  if (!await afford(req, line.length * PRICE.letter)) return new Response(null, { status: 429 }) // the words stand on the screen
  try { return new Response(await speak(line, 0.9, lang, who), { headers: { 'content-type': 'audio/mpeg' } }) }
  catch (e) { console.log(e.message); return new Response(null, { status: 502 }) }
}
