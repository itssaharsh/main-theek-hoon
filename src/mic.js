// The microphone: tap, speak; it stops by itself when you have been quiet for a moment.
import { session } from './voice.js'
export const canHear = () => Boolean(navigator.mediaDevices?.getUserMedia && window.MediaRecorder)

export async function listen(how) {
  session('play-and-record')
  try { return await record(how) } finally { session('playback') }
}
async function record({ onLevel, signal, longest = 9000, quiet = 1100, patience = 6000 }) {
  const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, channelCount: 1 } })
  try { return signal?.aborted ? null : await take(stream, onLevel, signal, longest, quiet, patience) } finally { stream.getTracks().forEach(t => t.stop()) } // aborted: a reply was tapped while the phone was asking for permission
}
async function take(stream, onLevel, signal, longest, quiet, patience) {
  const ctx = new AudioContext(), meter = ctx.createAnalyser(), bins = new Uint8Array(1024); meter.fftSize = 1024
  ctx.createMediaStreamSource(stream).connect(meter); ctx.resume()
  const type = ['audio/webm;codecs=opus', 'audio/mp4', 'audio/ogg;codecs=opus'].find(t => MediaRecorder.isTypeSupported(t))
  const rec = new MediaRecorder(stream, { ...(type && { mimeType: type }), audioBitsPerSecond: 32000 }), parts = []
  rec.ondataavailable = e => e.data.size && parts.push(e.data)
  const t0 = performance.now(); let floor = 0.02, spoke = 0, timer
  const done = new Promise(ok => { rec.onstop = ok }), stop = () => { if (rec.state !== 'inactive') rec.stop() }
  signal?.addEventListener('abort', stop); rec.start()
  timer = setInterval(() => {
    meter.getByteTimeDomainData(bins); let s = 0; for (const b of bins) s += (b - 128) ** 2
    const v = Math.sqrt(s / bins.length) / 128, t = performance.now()
    if (t - t0 < 250) floor = Math.max(floor, Math.min(v * 1.8, 0.05)) // how loud the room is
    if (v > floor) spoke = t
    onLevel(Math.min(1, v * 6))
    if ((spoke && t - spoke > quiet) || (!spoke && t - t0 > patience) || t - t0 > longest) stop()
  }, 50)
  await done; clearInterval(timer); ctx.close()
  return spoke && !signal?.aborted ? new Blob(parts, { type: rec.mimeType.split(';')[0] }) : null
}
