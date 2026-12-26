// One mark for each finished game and for each second chance, see lib/count.js. No player waits for it: the page keeps what could not be sent and tries again.
import { put } from '@vercel/blob'
import { mark } from '../lib/count.js'
import { spend, visitor } from '../lib/limits.js'

export async function POST(req) {
  const name = mark(await req.json().catch(() => ({})) || {})
  if (!name) return new Response(null, { status: 400 })
  if (!await spend('count', [[visitor(req), 100], ['all', 400]])) return new Response(null, { status: 429 }) // the free store takes 2,000 marks a month
  try { await put(name, '-', { access: 'private', addRandomSuffix: false, allowOverwrite: true, abortSignal: AbortSignal.timeout(8000) }) }
  catch (e) { console.log('not counted', e.name); return new Response(null, { status: 503 }) }
  return new Response(null, { status: 204 })
}
