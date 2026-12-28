// Records the lines into public/voice. Only lines that are new or were changed are sent.
// node --env-file=.env scripts/voice.mjs hi|en riya|kabir [round ...]      needs SARVAM_API_KEY, TTS_MODEL, VOICE_RIYA, VOICE_KABIR, VOICE_MUMMY and VOICE_JUDGE
// Hinglish is spoken from data/spoken.json (Devanagari, so nothing is read as English). English is spoken from the round itself and takes its tag and pace from there.
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs'
import { dirname } from 'node:path'
import { spawnSync } from 'node:child_process'
import { clips, clip, worded } from '../src/lines.js'

const at = p => new URL('../' + p, import.meta.url).pathname, read = f => JSON.parse(readFileSync(at(f)))
const { SARVAM_API_KEY, TTS_MODEL } = process.env, [lang, who, ...wanted] = process.argv.slice(2), kabir = who === 'kabir'
const voice = id => process.env[id === 'judge' ? 'VOICE_JUDGE' : /^m\d/.test(id) ? 'VOICE_MUMMY' : kabir ? 'VOICE_KABIR' : 'VOICE_RIYA']
const spoken = read('data/spoken.json'), forms = kabir ? read('data/kabir.json') : {}
const dry = ([text, opt]) => /<happy>|\[LAUGH\]/.test(text) ? [text.replace(/<happy>|\[LAUGH\] ?/g, ''), opt || { pace: 0.97 }] : [text, opt] // Kabir does not giggle
if (kabir) { for (const id in spoken) if (/^m\d|^judge$/.test(id)) delete spoken[id]; else spoken[id] = Object.fromEntries(Object.entries({ ...spoken[id], ...read('data/spoken-kabir.json')[id] }).map(([k, l]) => [k, dry(l)])) }
const english = Object.fromEntries([...read('data/cases.json'), ...read('data/talks.json')].map(r => [r.id, Object.fromEntries(clips(worded(r, forms[r.id])).map(c => [c.key, c.en]))]))
const madeFile = at('data/recorded.json'), made = existsSync(madeFile) ? JSON.parse(readFileSync(madeFile)) : {}
const todo = Object.entries(spoken).filter(([r]) => !wanted.length || wanted.includes(r)).flatMap(([r, lines]) => Object.entries(lines).map(([k, [text, opt]]) => {
  const en = english[r]?.[k]
  return { file: clip(lang, r, k, who), voice: voice(r), opt, text: lang !== 'en' ? text : en ? (/^(<\w+>|\[\w+\] ?)/.exec(text)?.[0] || '') + en.replace(/[“”]/g, "'") : '' }
})).filter(l => l.text && made[l.file] !== JSON.stringify([l.text, l.opt]))
let chars = 0

// silence at both ends goes (a breath of it stays, or a soft first letter goes with it), pauses inside are kept to half a second
const TIDY = 'silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.08:stop_periods=-1:stop_duration=0.45:stop_threshold=-45dB,afade=t=in:d=0.01'
const LOUD = { '<whisper>': -22, '<shout>': -13.5 } // every line is equally loud, -17 LUFS; only a whisper is quieter and a shout louder
const ffmpeg = (input, ...args) => { const f = spawnSync('ffmpeg', ['-hide_banner', '-nostats', '-y', '-i', '-', ...args], { input, maxBuffer: 1e8 }); if (f.status) throw new Error(String(f.stderr).slice(-300)); return f }
function save(sound, text, out) {
  const wav = ffmpeg(sound, '-af', TIDY, '-f', 'wav', '-').stdout
  const now = +/I:\s+(-?[\d.]+) LUFS\s+Threshold/.exec(ffmpeg(wav, '-af', 'apad=pad_dur=1,ebur128', '-f', 'null', '-').stderr)[1]
  ffmpeg(wav, '-af', 'volume=' + ((LOUD[/^<\w+>/.exec(text)?.[0]] ?? -17) - now) + 'dB,alimiter=limit=0.87:level=0', '-ar', '24000', '-ac', '1', '-c:a', 'libmp3lame', '-b:a', '56k', out)
}

await Promise.all([0, 1, 2, 3].map(async () => {
  for (let l; (l = todo.shift());) for (let turn = 1; ; turn++) {
    const r = await fetch('https://api.sarvam.ai/text-to-speech', { method: 'POST', signal: AbortSignal.timeout(60000), headers: { 'api-subscription-key': SARVAM_API_KEY, 'content-type': 'application/json' }, body: JSON.stringify({ model: TTS_MODEL, speaker: l.voice, language_code: lang === 'en' ? 'en-IN' : 'hi-IN', speech_sample_rate: 24000, text: l.text, ...l.opt }) })
    if (!r.ok) {
      if (turn < 6 && r.status !== 400) { await new Promise(ok => setTimeout(ok, 4000 * turn)); continue }
      console.log(l.file, 'failed', r.status); break
    }
    const wav = Buffer.from((await r.json()).audios[0], 'base64'), out = at('public/' + l.file); chars += [...l.text].length
    mkdirSync(dirname(out), { recursive: true })
    try { save(wav, l.text, out) } catch (e) { console.log(l.file, e.message); break }
    made[l.file] = JSON.stringify([l.text, l.opt]); break
  }
}))
writeFileSync(madeFile, JSON.stringify(made, null, 1) + '\n')
console.log(chars + ' characters sent')
