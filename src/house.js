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

// the round of this floor that was played least, so the next visit brings another one; a first game starts with the first of the list
export const pick = (rounds, seen) => rounds.reduce((best, r) => (seen[r] || 0) < (seen[best] || 0) ? r : best)
