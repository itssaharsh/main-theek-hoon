// The one number of the game: does the second try go further than the first? Every finished game that began on the roof leaves one small mark,
// and its name is all there is in it: which game it was on that device, floor and hearts of the first one, floor and hearts of this one.
const good = r => Array.isArray(r) && r.length === 2 && r.every(Number.isInteger) && r[0] >= 1 && r[0] <= 7 && r[1] >= 0 && r[1] <= 3

export const mark = ({ n, first, now } = {}) => Number.isInteger(n) && n >= 1 && n < 1000 && good(first) && good(now) ? ['games/' + n, ...first, ...now].join('_') + '_' : null

export function sum(names) {
  const games = names.map(x => x.split('/')[1].split('_').map(Number)).map(([n, f1, h1, f2, h2]) => ({ n, first: f1 * 10 + h1, now: f2 * 10 + h2, floor: f2, won: f2 === 7 && h2 > 0 }))
  const of = n => games.filter(g => g.n === n), second = of(2), mean = l => l.length ? +(l.reduce((a, g) => a + g.floor, 0) / l.length).toFixed(1) : null
  return {
    'first games': of(1).length, 'second games': second.length, 'all games': games.length, 'forgiven by Mummy': games.filter(g => g.won).length,
    'floor reached, first game': mean(of(1)), 'floor reached, second game': mean(second),
    'second game went further': second.filter(g => g.now > g.first).length, 'the same': second.filter(g => g.now === g.first).length, 'less far': second.filter(g => g.now < g.first).length,
  }
}
