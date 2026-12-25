// Riya reads the player's own words back.
import { speak, sealed } from '../lib/sarvam.js'
import { spend, visitor } from '../lib/limits.js'

export async function POST(req) {
  const { said, seal } = await req.json().catch(() => ({}))
  if (typeof said !== 'string' || !said || said.length > 160 || !sealed(said, seal)) return new Response(null, { status: 400 })
  if (!await spend('quote', [[visitor(req), 15], ['all', 100]])) return new Response(null, { status: 429 })
  try { return new Response(await speak('तुमने कहा था... ‘' + said.replace(/[<>[\]]/g, '') + '’', 0.9), { headers: { 'content-type': 'audio/mpeg' } }) }
  catch (e) { console.log(e.message); return new Response(null, { status: 502 }) }
}
