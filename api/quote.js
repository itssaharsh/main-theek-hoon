// She reads the player's own words back, in the language that is played and in the voice of whoever asks.
import { speak, sealed } from '../lib/sarvam.js'
import { spend, visitor } from '../lib/limits.js'

export async function POST(req) {
  const { said, seal, lang, who } = await req.json().catch(() => ({}))
  if (typeof said !== 'string' || !said || said.length > 160 || !sealed(said, seal)) return new Response(null, { status: 400 })
  if (!await spend('quote', [[visitor(req), 15], ['all', 100]])) return new Response(null, { status: 429 })
  const words = said.replace(/[<>[\]]/g, '')
  try { return new Response(await speak(lang === 'en' ? "You said... '" + words + "'" : 'तुमने कहा था... ‘' + words + '’', 0.9, lang, who), { headers: { 'content-type': 'audio/mpeg' } }) }
  catch (e) { console.log(e.message); return new Response(null, { status: 502 }) }
}
