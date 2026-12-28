// When does somebody speak, and how loud should it be? No fixed volume: the room and the voice themselves set the measure, so that a quiet voice counts too.
export function ear() { // called 20 times a second with the volume and the time in ms; gives back how many ms it has been quiet since the last word, 0 before any
  const room = []; let loud = 0, run = 0, last = 0
  return (v, t) => {
    room.push(v); if (room.length > 60) room.shift() // the quietest moment of the last three seconds is the room
    loud = Math.max(loud * 0.97, v)
    const voice = v > Math.max(0.0004, Math.min(...room) * 2.5, loud * 0.05)
    run = voice ? Math.min(run + 1, 6) : Math.max(run - 1, 0)
    if (voice && run > 2) last = t // the tap itself or a knock is shorter
    return last && t - last
  }
}
// Was the voice clearly louder than the room, four times or more? Else a speech model writes whole sentences that nobody said.
export const clear = levels => { const l = [...levels].sort((a, b) => a - b); return l.length > 3 && l.at(-4) > 5 * l[Math.floor(0.15 * (l.length - 1))] } // the fourth loudest moment: one short word is enough, a knock is not
// One short word is heard in many ways. The first guess counts, only 'ex' has no meaning for an ear: it comes as x, eggs or, after a question for somebody, as one.
const X = /^(ex|x|aks|एक्स|एग्स|ऐक्स|इक्स)$/i, NEAR = /^(eggs?|ax|axe|acts|अक्स|एकस|एक)$/i, WHO = /\b(kaun\w*|kis|kise|kis[nks]\w|naam|who|whom|whose|name)\b/i, bare = w => w.replace(/[.,!?।\p{Cf}]/gu, '')
export function likely(guesses, question = '') {
  const all = guesses.map(g => g.trim()).filter(Boolean), words = (all[0] || '').split(/\s+/)
  if (words.length === 1 && (all.some(g => X.test(bare(g))) || WHO.test(question) && all.some(g => NEAR.test(bare(g))))) return 'ex'
  return words.map(w => X.test(bare(w)) ? 'ex' : w).join(' ')
}
export function joined(parts) { // the browser's ear gives words in parts; some phones send the same words again in every new part, only longer
  let out = ''; const first = t => t.split(' ', 1)[0]
  for (const p of parts.map(s => s.trim()).filter(Boolean)) out = p.startsWith(out) || first(p) === first(out) && p.length >= out.length ? p : out.endsWith(p) ? out : out + ' ' + p
  return out
}
export function lift(x) { // x: the recording at 16 kHz. Gives back a WAV in which the voice is loud enough; null when there is no sound at all
  if (!x.some(v => Math.abs(v) > 1e-4)) return null
  const parts = []; for (let i = 0; i < x.length; i += 800) { const p = x.subarray(i, i + 800); parts.push(Math.sqrt(p.reduce((s, v) => s + v * v, 0) / p.length)) }
  const voice = parts.sort((a, b) => b - a)[Math.min(3, parts.length - 1)], gain = Math.max(1, Math.min(0.2 / voice, 100)) // the fourth loudest moment: one knock does not decide
  const wav = new DataView(new ArrayBuffer(44 + x.length * 2)), text = (at, s) => [...s].forEach((c, i) => wav.setUint8(at + i, c.charCodeAt(0)))
  text(0, 'RIFF'); wav.setUint32(4, 36 + x.length * 2, true); text(8, 'WAVEfmt '); wav.setUint32(16, 16, true); wav.setUint16(20, 1, true); wav.setUint16(22, 1, true)
  wav.setUint32(24, 16000, true); wav.setUint32(28, 32000, true); wav.setUint16(32, 2, true); wav.setUint16(34, 16, true); text(36, 'data'); wav.setUint32(40, x.length * 2, true)
  x.forEach((v, i) => wav.setInt16(44 + i * 2, Math.max(-1, Math.min(1, v * gain)) * 32767, true))
  return wav.buffer
}
