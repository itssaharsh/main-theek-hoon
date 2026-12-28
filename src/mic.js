// The microphone: tap, speak; it stops by itself when you have been quiet for a moment, and at once when you tap again.
// Two ears. The browser's own comes first: it writes along while one speaks. Where there is none, or it fails, a recording goes to Sarvam. Never both at once: a phone gives its microphone to one of them only.
import { session } from './voice.js'
import { ear, lift, clear, joined } from './ear.js'
const Ear = window.SpeechRecognition || window.webkitSpeechRecognition
const canRecord = () => Boolean(navigator.mediaDevices?.getUserMedia && window.MediaRecorder)
export const canHear = () => Boolean(Ear) || canRecord()
const QUIET = 1800, LONGEST = 15000, PAUSE = 2000
let stop = null, misses = Ear && new URLSearchParams(location.search).get('ear') !== 'saaras' ? 0 : 2, given = Promise.resolve() // given: the microphone is back
export const enough = () => stop?.() // the second tap
export const writesAlong = () => misses < 2 // twice nothing, or once an error, and Sarvam listens from then on

export async function dictate(how) { // the words; '' when this ear heard nothing or does not work here
  await given; if (how.signal.aborted) return ''; session('play-and-record')
  try { return await write(how) } finally { session('playback') }
}
const write = ({ lang, onOpen, onWords, signal }) => new Promise(done => {
  const r = new Ear(); let words = '', quiet, fail = null
  const end = e => { clearTimeout(quiet); clearTimeout(late); stop = null; r.onresult = r.onerror = r.onaudiostart = r.onend = null; if (e?.type !== 'end') { given = new Promise(ok => { r.onend = ok; setTimeout(ok, 700) }); try { r.abort() } catch {} } if (!signal.aborted) misses = words ? 0 : fail && fail !== 'no-speech' ? 2 : misses + 1; done(signal.aborted ? '' : words) }
  const halt = () => { clearTimeout(quiet); quiet = setTimeout(end, 1500); try { r.stop() } catch {} } // some never say that they have stopped
  let late = setTimeout(() => { fail = 'dead'; end() }, 10000) // time enough to say yes to the browser's question
  let on = false; const open = () => { if (on) return; on = true; clearTimeout(late); late = setTimeout(halt, LONGEST); onOpen() }
  r.lang = lang === 'en' ? 'en-IN' : 'hi-IN'; r.continuous = r.interimResults = true
  r.onaudiostart = open
  r.onresult = e => { open(); const now = joined([...e.results].map(x => x[0].transcript)); if (now === words) return; words = now; onWords(words); clearTimeout(quiet); quiet = setTimeout(halt, PAUSE) }
  r.onerror = e => { fail = e.error }
  r.onend = end; stop = halt; signal.addEventListener('abort', end)
  try { r.start() } catch { fail = 'dead'; end() }
})

export async function listen(how) { // a recording; null when it was called off; false when the microphone gave no sound at all; '' when nobody spoke clearly above the room
  await given; if (how.signal?.aborted) return null; session('play-and-record')
  try { return await record(how) } finally { session('playback') }
}
async function record({ onLevel, signal }) {
  const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 } })
  try { return signal?.aborted ? null : await take(stream, onLevel, signal) } finally { stream.getTracks().forEach(t => t.stop()) } // aborted: a reply was tapped while the phone was asking for permission
}
async function take(stream, onLevel, signal) {
  const ctx = new AudioContext(), meter = ctx.createAnalyser(), wave = new Float32Array(2048), quiet = ear(); meter.fftSize = 2048
  ctx.createMediaStreamSource(stream).connect(meter); ctx.resume()
  const type = ['audio/webm;codecs=opus', 'audio/mp4', 'audio/ogg;codecs=opus'].find(t => MediaRecorder.isTypeSupported(t))
  const rec = new MediaRecorder(stream, { ...(type && { mimeType: type }), audioBitsPerSecond: 64000 }), parts = []
  rec.ondataavailable = e => e.data.size && parts.push(e.data)
  const t0 = performance.now(), done = new Promise(ok => { rec.onstop = ok }), levels = []; let loud = 0.002
  stop = () => { if (rec.state !== 'inactive') rec.stop() }
  signal?.addEventListener('abort', stop); rec.start()
  const timer = setInterval(() => {
    meter.getFloatTimeDomainData(wave); const v = Math.sqrt(wave.reduce((s, x) => s + x * x, 0) / wave.length), t = performance.now()
    if (!v && t - t0 < 3000) return // the microphone of a phone needs a moment: nobody is asked to speak before it delivers
    levels.push(v); loud = Math.max(loud * 0.98, v); onLevel(v / loud)
    if (quiet(v, t) > QUIET || t - t0 > LONGEST) stop()
  }, 50)
  await done; clearInterval(timer); stop = null; ctx.close()
  if (signal?.aborted) return null
  if (levels.some(v => v) && !clear(levels)) return ''
  const sound = new Blob(parts, { type: rec.mimeType.split(';')[0] })
  try {
    const wav = lift((await new OfflineAudioContext(1, 1, 16000).decodeAudioData(await sound.arrayBuffer())).getChannelData(0))
    return wav ? new Blob([wav], { type: 'audio/wav' }) : false
  } catch { return sound } // a browser that cannot read its own recording sends it as it is
}
