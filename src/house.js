// The rules of the house. Seven floors, three hearts, one round on each floor. Won or lost, you go down one floor; a lost round costs a heart.
export const HEARTS = 3

export const begin = floor => ({ floor, hearts: HEARTS, over: null })

// over: 'out' when no heart is left, 'forgiven' when a round is won on the lowest floor. A round lost there is asked again as long as there are hearts.
export function after(game, won, lowest) {
  const hearts = game.hearts - (won ? 0 : 1)
  if (!hearts) return { ...game, hearts, over: 'out' }
  if (won && game.floor === lowest) return { ...game, hearts, over: 'forgiven' }
  return { floor: Math.min(game.floor + 1, lowest), hearts, over: null }
}

// a wrong guess at the door costs a heart too; the last one breaks on the floor you were leaving
export const strike = (game, floor) => game.hearts > 1 ? { ...game, hearts: game.hearts - 1 } : { floor, hearts: 0, over: 'out' }

// the floors where she says 'Main theek hoon.' at the door: two on the way down, and Mummy's
export const doors = (floor, lowest) => new Set([floor + 1, floor + 3, lowest])

// the round of this floor that was played least, so the next visit brings another one; a first game starts with the first of the list
export const pick = (rounds, seen) => rounds.reduce((best, r) => (seen[r] || 0) < (seen[best] || 0) ? r : best)
