// Sound: her clips and the small noises.
let ctx, out
const kept = new Map()

function wake() {
  if (!ctx) { ctx = new AudioContext(); out = ctx.createGain(); out.connect(ctx.destination) }
  return ctx
}
export const session = type => { if (navigator.audioSession) navigator.audioSession.type = type } // told that this is sound to listen to, an iPhone plays it with the ring switch off too
export const unlock = () => { session('playback'); return wake().resume() }
document.addEventListener('visibilitychange', () => { if (ctx && !document.hidden) ctx.resume() })
export const soon = (promise, ms = 2500) => Promise.race([promise, new Promise(r => setTimeout(r, ms))]) // nothing in the game waits without an end

export function load(url) { // null when a clip is not there: the words on the screen carry the game; the next time it is asked for again
  // a line without an English clip is heard in Hinglish, under the English words
  const get = u => fetch(u, { signal: AbortSignal.timeout(20000) })
  if (!kept.has(url)) kept.set(url, get(url).then(r => r.ok || !url.includes('/en/') ? r : get(url.replace('/en/', '/'))).then(r => { if (!r.ok) throw new Error(url); return r.arrayBuffer() }).then(b => wake().decodeAudioData(b)).catch(() => { kept.delete(url); return null }))
  return kept.get(url)
}
export const only = urls => { for (const u of kept.keys()) if (!u.startsWith('sound/') && !urls.includes(u)) kept.delete(u) } // the lines of the last round are let go

let turn = 0, stop = null
export function hush() { turn++; stop?.() }
export async function speak(url, words) {
  hush(); const mine = turn, asked = performance.now(), buffer = await soon(url && load(url))
  if (mine !== turn) return // a tap or a newer line came while this one was loading
  return new Promise(done => {
    const n = buffer && ctx.createBufferSource()
    const end = () => { clearTimeout(late); if (stop === end) stop = null; if (n) { n.onended = null; try { n.stop() } catch {} } done() }
    const late = setTimeout(end, buffer ? buffer.duration * 1000 + 900 : Math.max(300, 500 + words.length * 45 - performance.now() + asked)) // a phone may put the sound to sleep in the middle; the round goes on
    stop = end
    if (n) { ctx.resume().catch(() => {}); n.buffer = buffer; n.connect(out); n.onended = end; n.start() }
  })
}

export async function noise(name, gain = 0.7) {
  const buffer = await load('sound/' + name + '.mp3'); if (!buffer) return
  const n = ctx.createBufferSource(), g = ctx.createGain(); g.gain.value = gain; n.buffer = buffer; n.connect(g).connect(out); n.start()
}
