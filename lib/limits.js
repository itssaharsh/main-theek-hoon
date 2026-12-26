// How much may be used today, for each visitor and for everybody. Counted in Vercel's Runtime Cache; our own code from an earlier build this week.
import { getCache } from '@vercel/functions'
const here = new Map() // counts at once inside this instance, so that a burst cannot slip through before the cache knows of it

// shortcut: read, then write, so two instances in the same moment can count two as one; a real database if the limit must be exact
// limits: who, how much a day, how much this time (one, if nothing is said). The day begins at midnight in India.
export async function spend(what, limits, day = new Date(Date.now() + 198e5).toISOString().slice(0, 10)) {
  const cache = getCache({ namespace: 'theek-' + what }), keys = limits.map(([who]) => day + ' ' + who)
  if (here.size > 5000) here.clear()
  const seen = await Promise.all(keys.map(k => cache.get(k).then(n => Number(n) || 0).catch(() => 0)))
  const used = keys.map((k, i) => Math.max(here.get(what + k) || 0, seen[i]))
  const now = used.map((n, i) => n + (limits[i][2] ?? 1))
  if (now.some((n, i) => n > limits[i][1])) return false
  keys.forEach((k, i) => here.set(what + k, now[i]))
  await Promise.all(keys.map((k, i) => cache.set(k, now[i], { ttl: 86400, name: what }).catch(() => {}))) // named so that no address shows in the dashboard
  return true
}
export const visitor = req => 'at ' + (req.headers.get('x-forwarded-for') || '').split(',')[0]
export const afford = paise => spend('paise', [['all', 10000, Math.ceil(paise)]]) // whatever happens, a day costs no more than 100 rupees
