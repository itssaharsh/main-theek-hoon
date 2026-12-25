// Sound: her clips, the small noises, and how loud she is right now so that the mouth can follow.
let ctx, out, meter, bins
const kept = new Map()

function wake() {
  if (!ctx) {
    ctx = new AudioContext(); out = ctx.createGain(); out.connect(ctx.destination)
    meter = ctx.createAnalyser(); meter.fftSize = 512; meter.connect(out); bins = new Uint8Array(meter.fftSize)
  }
  return ctx
}
export const unlock = () => wake().resume()
document.addEventListener('visibilitychange', () => { if (ctx && !document.hidden) ctx.resume() })

export function load(url) { // null when a clip is not there: the words on the screen carry the game
  if (!kept.has(url)) kept.set(url, fetch(url).then(r => { if (!r.ok) throw new Error(url); return r.arrayBuffer() }).then(b => wake().decodeAudioData(b)).catch(() => null))
  return kept.get(url)
}

let speaking = null
export async function speak(url, words) {
  hush()
  const buffer = await load(url)
  if (!buffer) return new Promise(r => setTimeout(r, 500 + words.length * 45))
  const n = ctx.createBufferSource(); n.buffer = buffer; n.connect(meter); speaking = n; n.start()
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

export function level() {
  if (!speaking) return 0
  meter.getByteTimeDomainData(bins); let s = 0; for (const b of bins) s += (b - 128) ** 2
  return Math.min(1, Math.sqrt(s / bins.length) / 26)
}
