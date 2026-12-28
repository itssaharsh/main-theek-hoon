// How much may be used today, for each visitor and for everybody. Counted in Vercel's Runtime Cache; our own code from an earlier build this week.
import { getCache } from '@vercel/functions'
import { list, put } from '@vercel/blob'
const here = new Map() // counts at once inside this instance, so that a burst cannot slip through before the cache knows of it

// shortcut: read, then write, so two instances in the same moment can count two as one; a real database if the limit must be exact
// limits: who, how much a day, how much this time (one, if nothing is said). The day begins at midnight in India.
// peek: only ask whether it would still go
export async function spend(what, limits, day = new Date(Date.now() + 198e5).toISOString().slice(0, 10), peek) {
  const cache = getCache({ namespace: 'theek-' + what }), keys = limits.map(([who]) => day + ' ' + who)
  if (here.size > 5000) here.clear()
  const seen = await Promise.all(keys.map(k => cache.get(k).then(n => Number(n) || 0).catch(() => 0)))
  const used = keys.map((k, i) => Math.max(here.get(what + k) || 0, seen[i]))
  const now = used.map((n, i) => n + (limits[i][2] ?? 1))
  if (now.some((n, i) => n > limits[i][1])) return false
  if (peek) return true
  keys.forEach((k, i) => here.set(what + k, now[i]))
  await Promise.all(keys.map((k, i) => cache.set(k, now[i], { ttl: 86400, name: what }).catch(() => {}))) // named so that no address shows in the dashboard
  return true
}
export const visitor = req => 'at ' + (req.headers.get('x-forwarded-for') || '').split(',')[0]

// What a call costs, in paise, counted high: the voice at twice what we first took it for, the language models without the discount for repeated text.
export const PRICE = { letter: 0.6, second: 0.82, answer: 20, lines: 12, trap: 25 }
// The pots, in rupees: for one visitor a day, for everybody a day, and for the whole time. A link with the right word behind ?from= has its own; the words are known only to the server.
export const POTS = {
  judges: { visitor: 6, day: 35, all: 35, key: 'POT_JUDGES' },
  film: { visitor: 7, day: 7, all: 7, key: 'POT_FILM', until: '2026-12-30T00:00:00+05:30' },
  public: { visitor: 2, day: 5, all: 22 },
}
export const pot = (req, now = Date.now()) => { const from = new URL(req.url).searchParams.get('from'); return from && Object.keys(POTS).find(p => POTS[p].key && process.env[POTS[p].key] === from && !(now > Date.parse(POTS[p].until))) || 'public' }
// The stop for the whole time, in parts of one rupee. Before a part is touched it gets a mark in the lasting store. The cache only counts inside the part; if it forgets, the part is taken as used up. Without the store nothing is spent.
const PART = 100, store = { count: async name => (await list({ prefix: 'pot/' + name + '/', abortSignal: AbortSignal.timeout(4000) })).blobs.length, mark: (name, n) => put('pot/' + name + '/' + n, '-', { access: 'private', addRandomSuffix: false, allowOverwrite: true, abortSignal: AbortSignal.timeout(4000) }) }
const used = {}
export async function ever(name, paise, { count, mark } = store, peek) {
  const cache = getCache({ namespace: 'theek-pot' }), was = Math.max(used[name] || 0, Number(await cache.get(name).catch(() => 0)) || 0) || await count(name) * PART, now = was + Math.ceil(paise)
  if (now > POTS[name].all * 100) return false
  if (peek) return true
  for (let n = Math.ceil(was / PART) + 1; n <= Math.ceil(now / PART); n++) await mark(name, n)
  used[name] = now
  await cache.set(name, now, { ttl: 30 * 86400, name: 'pot' }).catch(() => {})
  return true
}
// false: the pot of this visitor, of the day or of the whole time is empty. Then she plays on with what is recorded
export async function afford(req, paise, peek) {
  const name = pot(req), p = POTS[name], n = Math.ceil(paise)
  return await spend('credits', [[name + ' ' + visitor(req), p.visitor * 100, n], [name + ' all', p.day * 100, n]], undefined, peek) && (!process.env.VERCEL || await ever(name, paise, undefined, peek).catch(e => { console.log('no store', e.name); return false }))
}
