// The microphone: tap, speak; it stops by itself when you have been quiet for a moment, and at once when you tap again.
// Two ears. The browser's own comes first: it writes along while one speaks. Where there is none, or it fails, a recording goes to Sarvam. Never both at once: a phone gives its microphone to one of them only.
import { session } from './voice.js'
import { ear, lift, clear, joined } from './ear.js'
const Ear = window.SpeechRecognition || window.webkitSpeechRecognition
const canRecord = () => Boolean(navigator.mediaDevices?.getUserMedia && window.MediaRecorder)
export const canHear = () => Boolean(Ear) || canRecord()
const QUIET = 1800, LONGEST = 15000, PAUSE = 2000, NOTHING = 8000
let stop = null, given = Promise.resolve() // given: the microphone is back
const PHONE = /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent) || navigator.maxTouchPoints > 1 && /Macintosh/.test(navigator.userAgent)
const PHONE_SAARAS_FIRST = false // true: on a phone Sarvam listens from the start
let dead = !Ear || PHONE && PHONE_SAARAS_FIRST && canRecord() || new URLSearchParams(location.search).get('ear') === 'saaras', skip = false, misses = 0
export const enough = () => stop?.() // the second tap
export const writesAlong = () => !dead && !skip // when it heard nothing, Sarvam listens the next time; after an error, or nothing three times in a row, from then on

// The browser's ear often gives nothing for one single word. On a computer a recording runs beside it and takes its place then; a phone cannot do both.
const TOGETHER = canRecord() && !PHONE
export async function dictate(how) { // words: the guesses, best first; none when this ear heard nothing; null when it does not work here. audio: the recording made beside it, only when there are no words
  await given; if (how.signal.aborted) return { words: [] }; session('play-and-record')
  const off = new AbortController(); how.signal.addEventListener('abort', () => off.abort()); let some = false
  try {
    const beside = TOGETHER ? record({ onLevel: () => {}, signal: off.signal, beside: true }).catch(() => null) : Promise.resolve(null)
    beside.then(a => { if (a && !some) stop?.() }) // somebody spoke and is quiet again, and still no word: do not wait any longer
    const words = await write({ ...how, onWords: t => { some = true; how.onWords(t) } })
    if (words?.length || how.signal.aborted) { off.abort(); return { words: words || [] } }
    const audio = await beside; if (audio) { skip = false; misses = 0 }
    return { words, audio }
  } finally { off.abort(); session('playback') }
}
const write = ({ lang, onOpen, onWords, signal }) => new Promise(done => {
  const r = new Ear(); let words = [], quiet, fail = null, on = false
  const end = e => {
    clearTimeout(quiet); clearTimeout(late); stop = null; r.onresult = r.onerror = r.onaudiostart = r.onspeechstart = r.onspeechend = r.onend = null
    if (e?.type !== 'end') { given = new Promise(ok => { r.onend = ok; setTimeout(ok, 700) }); try { r.abort() } catch {} }
    if (signal.aborted) return done([])
    if (words.length) { misses = 0; return done(words) }
    if (fail && fail !== 'no-speech' || ++misses > 2) dead = true
    skip = true; done(dead ? null : [])
  }
  const halt = () => { clearTimeout(quiet); quiet = setTimeout(end, 1500); try { r.stop() } catch {} } // some never say that they have stopped
  const after = ms => { clearTimeout(quiet); quiet = setTimeout(halt, ms) }
  let late = setTimeout(() => { fail = 'dead'; end() }, 10000) // time enough to say yes to the browser's question
  const open = () => { if (on) return; on = true; clearTimeout(late); late = setTimeout(halt, LONGEST); after(NOTHING); onOpen() }
  r.lang = lang === 'en' ? 'en-IN' : 'hi-IN'; r.continuous = r.interimResults = true; r.maxAlternatives = 5
  r.onaudiostart = open
  r.onresult = e => {
    open(); const parts = [...e.results], now = [...new Set([0, 1, 2, 3, 4].map(k => joined(parts.map(p => (p[k] || p[0]).transcript))))].filter(Boolean)
    if (!now.length || now[0] === words[0]) { if (now.length) words = now; return } // some phones end a short word with an empty part: what was heard before stays
    words = now; onWords(words); after(PAUSE)
  }
  r.onspeechstart = () => { if (!words.length) after(3500) }
  r.onspeechend = () => { if (!words.length) after(1500) } // somebody spoke, and no word came of it
  r.onerror = e => { fail = e.error }
  r.onend = end; stop = halt; signal.addEventListener('abort', end)
  try { r.start() } catch { fail = 'dead'; end() }
})

export async function listen(how) { // a recording; null when it was called off; false when the microphone gave no sound at all; '' when nobody spoke clearly above the room
  await given; skip = false; if (how.signal?.aborted) return null; session('play-and-record')
  try { return await record(how) } finally { session('playback') }
}
async function record({ onLevel, signal, beside }) {
  const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: true, autoGainControl: true, channelCount: 1 } }) // she is silent by now; the echo filter only swallows the first word after her line
  try { return signal?.aborted ? null : await take(stream, onLevel, signal, beside) } finally { stream.getTracks().forEach(t => t.stop()) } // aborted: a reply was tapped while the phone was asking for permission
}
async function take(stream, onLevel, signal, beside) {
  const ctx = new AudioContext(), meter = ctx.createAnalyser(), wave = new Float32Array(2048), quiet = ear(); meter.fftSize = 2048
  ctx.createMediaStreamSource(stream).connect(meter); ctx.resume()
  const type = ['audio/webm;codecs=opus', 'audio/mp4', 'audio/ogg;codecs=opus'].find(t => MediaRecorder.isTypeSupported(t))
  const rec = new MediaRecorder(stream, { ...(type && { mimeType: type }), audioBitsPerSecond: 64000 }), parts = []
  rec.ondataavailable = e => e.data.size && parts.push(e.data)
  const t0 = performance.now(), done = new Promise(ok => { rec.onstop = ok }), levels = []; let loud = 0.002
  const finish = () => { if (rec.state !== 'inactive') rec.stop() }; if (!beside) stop = finish
  signal?.addEventListener('abort', finish); rec.start()
  const timer = setInterval(() => {
    meter.getFloatTimeDomainData(wave); const v = Math.sqrt(wave.reduce((s, x) => s + x * x, 0) / wave.length), t = performance.now()
    if (!v && t - t0 < 3000) return // the microphone of a phone needs a moment: nobody is asked to speak before it delivers
    levels.push(v); loud = Math.max(loud * 0.98, v); onLevel(v / loud)
    const still = quiet(v, t); if (still ? still > QUIET : t - t0 > NOTHING) finish(); if (t - t0 > LONGEST) finish()
  }, 50)
  await done; clearInterval(timer); if (!beside) stop = null; ctx.close()
  if (signal?.aborted) return null
  if (levels.some(v => v) && !clear(levels)) return ''
  const sound = new Blob(parts, { type: rec.mimeType.split(';')[0] })
  try {
    const wav = lift((await new OfflineAudioContext(1, 1, 16000).decodeAudioData(await sound.arrayBuffer())).getChannelData(0))
    return wav ? new Blob([wav], { type: 'audio/wav' }) : false
  } catch { return sound } // a browser that cannot read its own recording sends it as it is
}
