// One mark for each finished game, see lib/count.js. No player waits for it: without the store the game goes on and nothing is counted.
import { randomUUID } from 'node:crypto'
import { put } from '@vercel/blob'
import { mark } from '../lib/count.js'
import { spend, visitor } from '../lib/limits.js'

export async function POST(req) {
  const name = mark(await req.json().catch(() => ({})) || {})
  if (!name) return new Response(null, { status: 400 })
  if (!await spend('count', [[visitor(req), 30], ['all', 120]])) return new Response(null, { status: 429 }) // the free store takes 2,000 marks a month
  try { await put(name + randomUUID(), '-', { access: 'private', addRandomSuffix: false, abortSignal: AbortSignal.timeout(8000) }) }
  catch (e) { console.log('not counted', e.name); return new Response(null, { status: 503 }) }
  return new Response(null, { status: 204 })
}
