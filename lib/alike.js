// How much two lines sound the same, whatever letters they are written in.
// Hindi and Latin letters come down to the same few consonants, so that "cute" and क्यूट, or a softer z, count as the same word
const LETTERS = new Map('कk खk गg घg ङn चc छc जj झj ञn टt ठt डd ढd णn तt थt दd धd नn पp फf बb भb मm यy रr लl वv शs षs सs हh'.split(' ').map(p => [...p]))
// numbers come back as figures (दस is heard as 10), so both sides leave them out
const NUMBER = /^(\d+|one|two|three|four|five|six|seven|eight|nine|ten|दो|तीन|चार|पाँच|छह|सात|आठ|नौ|दस|ग्यारह|बारह|पंद्रह|बीस|पचपन|सौ|हज़ार|लाख)$/i
export const bones = text => text.replace(/<\w+>|\[\w+\]/g, '').split(/[\s\-?!.,।‘’“”'"]+/).filter(w => !NUMBER.test(w)).join(' ').normalize('NFD').toLowerCase()
  .replace(/ch/g, 'C').replace(/[td]h|sh|kh|gh|bh/g, x => x[0]).replace(/ph/g, 'f').replace(/ck|q/g, 'k').replace(/c(?=[eiy])/g, 's').replace(/c/g, 'k').replace(/C/g, 'c').replace(/x/g, 'ks').replace(/w/g, 'v').replace(/z/g, 'j')
  .replace(/[\p{Script=Devanagari}]/gu, x => LETTERS.get(x) || (/\p{M}/u.test(x) && 'ंँ'.includes(x) ? 'n' : '')).replace(/[^a-z0-9]|[aeiouhy]/g, '').replace(/(.)\1+/g, '$1')
export function alike(a, b) { // 1: the same, 0: nothing in common
  const x = bones(a), y = bones(b); let row = [...Array(y.length + 1).keys()]
  for (let i = 1; i <= x.length; i++) { const next = [i]; for (let j = 1; j <= y.length; j++) next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (x[i - 1] !== y[j - 1])); row = next }
  return 1 - row[y.length] / Math.max(x.length, y.length, 1)
}
