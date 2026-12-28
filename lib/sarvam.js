// The three calls to Sarvam: hear, chat, speak. The key stays on the server.
import { createHmac, timingSafeEqual } from 'node:crypto'
const key = () => process.env.SARVAM_API_KEY
const post = (path, body, ms) => fetch('https://api.sarvam.ai' + path, { method: 'POST', signal: AbortSignal.timeout(ms), headers: { 'api-subscription-key': key(), ...(body instanceof FormData ? {} : { 'content-type': 'application/json' }) }, body: body instanceof FormData ? body : JSON.stringify(body) })
  .then(async r => { if (!r.ok) throw new Error(path + ' ' + r.status); return r.json() })

// How many seconds are in a recording, for the count of money. The page sends WAV at 16 kHz; other files are counted as if they were packed as small as speech can be, 6 kbit a second. One request takes 30 seconds at most.
// shortcut: long silence packs smaller still and is counted too low; read the length from the file if anybody tries that
export const seconds = (audio, type) => { const v = new DataView(audio); return Math.min(30, audio.byteLength / (type === 'audio/wav' && v.getUint32(24, true) === 16000 && v.getUint16(34, true) === 16 ? 32000 : 750)) }
export async function hear(audio, type) {
  const f = new FormData()
  f.append('file', new Blob([audio], { type }), 'answer.' + (type.split('/')[1] || 'webm'))
  f.append('model', 'saaras:v4'); f.append('language_code', 'hi-IN'); f.append('mode', 'codemix')
  return ((await post('/speech-to-text', f, 12000)).transcript || '').trim()
}

// Sarvam's language model. shortcut: 60 calls a minute for the whole account, a free answer takes two to four; without an answer from it she still has traps that fit everything; a larger plan if many play at once
export const spent = { calls: 0, tokens: 0, cached: 0, out: 0 }
export async function chat(messages, temperature, max_tokens, ms, model = 'sarvam-105b-conversations') {
  const r = await post('/v2/chat/completions', { model, temperature, max_tokens, messages }, ms), u = r.usage
  spent.calls++; spent.tokens += u.prompt_tokens; spent.cached += u.prompt_tokens_details?.cached_tokens || 0; spent.out += u.completion_tokens
  return r.choices[0].message.content || ''
}

// TTS_SECOND, "model voice voice voice voice" for Riya, Kabir, Mummy and the judge, takes over when the first model does not answer
export async function speak(text, pace, lang, who) {
  const i = Math.max(0, ['riya', 'kabir', 'mummy', 'judge'].indexOf(who)), [second, ...voices] = (process.env.TTS_SECOND || '').split(' ')
  const say = (model, speaker, text) => post('/text-to-speech', { model, speaker, language_code: lang === 'en' ? 'en-IN' : 'hi-IN', speech_sample_rate: 24000, output_audio_codec: 'mp3', text, pace }, 9000)
  const r = await say(process.env.TTS_MODEL, process.env[['VOICE_RIYA', 'VOICE_KABIR', 'VOICE_MUMMY', 'VOICE_JUDGE'][i]], text).catch(e => { if (!voices[i]) throw e; console.log(e.message); return say(second, voices[i], text.replace(/<\w+>/g, '')) })
  return Buffer.from(r.audios[0], 'base64')
}

// She only reads out words that were really heard here: hear gives them a seal, quote asks for it.
export const seal = words => createHmac('sha256', key() + ' quote').update(words).digest('hex').slice(0, 32)
export const sealed = (words, s) => typeof s === 'string' && s.length === 32 && timingSafeEqual(Buffer.from(seal(words)), Buffer.from(s))
