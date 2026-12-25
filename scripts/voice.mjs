// Records Riya's lines (data/spoken.json) into public/voice. Only lines that are new or were changed are sent.
// node --env-file=.env scripts/voice.mjs [round ...]      needs SARVAM_API_KEY, TTS_MODEL and VOICE_RIYA
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs'
import { spawnSync } from 'node:child_process'

const at = p => new URL('../' + p, import.meta.url).pathname
const { SARVAM_API_KEY, TTS_MODEL, VOICE_RIYA } = process.env
const spoken = JSON.parse(readFileSync(at('data/spoken.json')))
const madeFile = at('public/voice/made.json'), made = existsSync(madeFile) ? JSON.parse(readFileSync(madeFile)) : {}
const wanted = process.argv.slice(2)
const todo = Object.entries(spoken).filter(([r]) => !wanted.length || wanted.includes(r)).flatMap(([r, lines]) => Object.entries(lines).map(([k, [text, opt]]) => ({ id: r + '/' + k, text, opt })))
  .filter(l => made[l.id] !== JSON.stringify([l.text, l.opt]))
let chars = 0

// silence at both ends goes, pauses inside are kept to half a second, every line is equally loud
const TIDY = 'silenceremove=start_periods=1:start_threshold=-45dB:stop_periods=-1:stop_duration=0.45:stop_threshold=-45dB,afade=t=in:d=0.01,loudnorm=I=-17:TP=-1.5:LRA=11'

await Promise.all([0, 1, 2, 3].map(async () => {
  for (let l; (l = todo.shift());) for (let turn = 1; ; turn++) {
    const r = await fetch('https://api.sarvam.ai/text-to-speech', { method: 'POST', signal: AbortSignal.timeout(60000), headers: { 'api-subscription-key': SARVAM_API_KEY, 'content-type': 'application/json' }, body: JSON.stringify({ model: TTS_MODEL, speaker: VOICE_RIYA, language_code: 'hi-IN', speech_sample_rate: 24000, text: l.text, ...l.opt }) })
    if (!r.ok) {
      if (turn < 6 && r.status !== 400) { await new Promise(ok => setTimeout(ok, 4000 * turn)); continue }
      console.log(l.id, 'failed', r.status); break
    }
    const wav = Buffer.from((await r.json()).audios[0], 'base64'); chars += [...l.text].length
    mkdirSync(at('public/voice/' + l.id.split('/')[0]), { recursive: true })
    const f = spawnSync('ffmpeg', ['-v', 'error', '-y', '-i', '-', '-af', TIDY, '-ar', '24000', '-ac', '1', '-c:a', 'libmp3lame', '-b:a', '56k', at('public/voice/' + l.id + '.mp3')], { input: wav })
    if (f.status) { console.log(l.id, String(f.stderr)); break }
    made[l.id] = JSON.stringify([l.text, l.opt]); break
  }
}))
writeFileSync(madeFile, JSON.stringify(made, null, 1) + '\n')
console.log(chars + ' characters sent')
