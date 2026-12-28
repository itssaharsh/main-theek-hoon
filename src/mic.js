// The microphone: tap, speak; it stops by itself when you have been quiet for a moment, and at once when you tap again.
import { session } from './voice.js'
import { ear, lift } from './ear.js'
export const canHear = () => Boolean(navigator.mediaDevices?.getUserMedia && window.MediaRecorder)
const QUIET = 1800, LONGEST = 15000
let stop = null
export const enough = () => stop?.() // the second tap

export async function listen(how) { // a recording; null when it was called off; false when the microphone gave no sound at all
  session('play-and-record')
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
  const t0 = performance.now(), done = new Promise(ok => { rec.onstop = ok }); let loud = 0.002
  stop = () => { if (rec.state !== 'inactive') rec.stop() }
  signal?.addEventListener('abort', stop); rec.start()
  const timer = setInterval(() => {
    meter.getFloatTimeDomainData(wave); const v = Math.sqrt(wave.reduce((s, x) => s + x * x, 0) / wave.length), t = performance.now()
    loud = Math.max(loud * 0.98, v); onLevel(v / loud)
    if (quiet(v, t) > QUIET || t - t0 > LONGEST) stop()
  }, 50)
  await done; clearInterval(timer); stop = null; ctx.close()
  if (signal?.aborted) return null
  const sound = new Blob(parts, { type: rec.mimeType.split(';')[0] })
  try { // whether somebody spoke is for the server to say, not for this meter
    const wav = lift((await new OfflineAudioContext(1, 1, 16000).decodeAudioData(await sound.arrayBuffer())).getChannelData(0))
    return wav ? new Blob([wav], { type: 'audio/wav' }) : false
  } catch { return sound } // a browser that cannot read its own recording sends it as it is
}
