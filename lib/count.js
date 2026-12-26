// The one number of the game: of the players who tried again after falling, how many got through the floor that sank them?
// A mark is a name and nothing else. games: which finished game on this device, the floor it began on, the floor it ended on, the hearts left.
// again: which second chance on this device, the floor, and 1 if the player got through this time.
// door: who said 'Main theek hoon.' (1 Riya, 2 Kabir, 3 Mummy), 1 if it was true, 1 if the player heard it right. The id comes from the page, so that a mark sent twice is one mark.
const KINDS = { games: [[1, 999], [1, 7], [1, 7], [0, 3]], again: [[1, 999], [1, 7], [0, 1]], door: [[1, 3], [0, 1], [0, 1]] }

export const mark = ({ kind, is, id } = {}) => Object.hasOwn(KINDS, kind) && Array.isArray(is) && is.length === KINDS[kind].length && is.every((n, i) => Number.isInteger(n) && n >= KINDS[kind][i][0] && n <= KINDS[kind][i][1])
  && /^[0-9a-f-]{36}$/.test(id) ? kind + '/' + [...is, id].join('_') : null

export function sum(names) {
  const rows = kind => names.filter(x => x.startsWith(kind + '/')).map(x => x.split('/')[1].split('_').slice(0, -1).map(Number))
  const games = rows('games'), first = games.filter(g => g[0] === 1), again = rows('again'), tried = again.filter(a => a[0] === 1), door = rows('door')
  return {
    'players who tried again after falling': tried.length, 'of them through the floor that sank them': tried.filter(a => a[2]).length,
    'guesses at the door': door.length, 'of them heard right': door.filter(d => d[2]).length,
    'players who finished a game': first.length, 'floor reached in the first game': first.length ? +(first.reduce((a, g) => a + g[2], 0) / first.length).toFixed(1) : null,
    'all finished games': games.length, 'all second chances': again.length, 'forgiven by Mummy': games.filter(g => g[2] === 7 && g[3]).length,
  }
}
