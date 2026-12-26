// Sound: her clips and the small noises.
let ctx, out
const kept = new Map()

function wake() {
  if (!ctx) { ctx = new AudioContext(); out = ctx.createGain(); out.connect(ctx.destination) }
  return ctx
}
export const unlock = () => wake().resume()
document.addEventListener('visibilitychange', () => { if (ctx && !document.hidden) ctx.resume() })

export function load(url) { // null when a clip is not there: the words on the screen carry the game
  // a line without an English clip is heard in Hinglish, under the English words
  if (!kept.has(url)) kept.set(url, fetch(url).then(r => r.ok || !url.includes('/en/') ? r : fetch(url.replace('/en/', '/'))).then(r => { if (!r.ok) throw new Error(url); return r.arrayBuffer() }).then(b => wake().decodeAudioData(b)).catch(() => null))
  return kept.get(url)
}

let speaking = null
export async function speak(url, words) {
  hush()
  const buffer = await load(url)
  if (!buffer) return new Promise(r => setTimeout(r, 500 + words.length * 45))
  const n = ctx.createBufferSource(); n.buffer = buffer; n.connect(out); speaking = n; n.start()
  return new Promise(r => {
    const end = () => { clearTimeout(late); if (speaking === n) speaking = null; r() }
    const late = setTimeout(end, buffer.duration * 1000 + 900) // a phone may put the sound to sleep in the middle; the round goes on
    n.onended = end
  })
}
export function hush() { try { speaking?.stop() } catch {} speaking = null }

export async function noise(name, gain = 0.7) {
  const buffer = await load('sound/' + name + '.mp3'); if (!buffer) return
  const n = ctx.createBufferSource(), g = ctx.createGain(); g.gain.value = gain; n.buffer = buffer; n.connect(g).connect(out); n.start()
}
