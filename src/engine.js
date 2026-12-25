// The rules of a round. No screen, no sound, no clock: only what was asked, what was answered, and how deep the hole is.
// A round is data in one of two shapes. A case is a row of questions with one trap; a talk is a tree where each reply has its own reaction.

export const FALL = 7 // metres of the last fall, when she closes the case

export function start(round) {
  return { at: round.nodes ? round.start : 0, list: [], depth: 0, end: null }
}

// {"1":[2],"4":[1,3]} fits when question 1 was answered with reply 2 and question 4 with reply 1 or 3. No condition fits always.
const fits = (when, list) => Object.entries(when || {}).every(([step, picks]) => picks.includes(list[step - 1]?.pick + 1))

// What she asks now. Some questions are worded after what the player said before; key is the name of the sound clip.
export function question(round, state) {
  if (round.nodes) return { ...round.nodes[state.at], key: state.at }
  const step = round.steps[state.at], n = step.asks ? step.asks.findIndex(a => fits(a.when, state.list)) : -1
  return { ...step, ...step.asks?.[n], key: 'q' + (state.at + 1) + (n < 0 ? '' : '-' + (n + 1)) }
}

// pick: number of the reply in the data, 0 to 3. said: the player's own words, when the reply was spoken.
export function answer(round, state, pick, said) {
  if (state.end) throw new Error('the round is over')
  const reply = question(round, state).replies[pick]
  if (!reply) throw new Error('no such reply')
  const list = [...state.list, { step: state.list.length + 1, pick, text: said || reply.text, en: said ? '' : reply.en, spoken: Boolean(said) }]
  const next = { at: state.at, list, depth: state.depth + reply.metres, end: null }

  if (round.nodes) {
    if (reply.next) next.at = reply.next
    else next.end = { won: ['heart', 'okay'].includes(reply.outcome), finisher: list.at(-1) }
  } else if (Object.entries(round.way).every(([step, p]) => list[step - 1]?.pick === p - 1)) {
    next.end = { won: true, finisher: list.at(-1), line: round.won, key: 'won' }
  } else if (state.at + 1 < round.steps.length) {
    next.at = state.at + 1
  } else {
    const n = round.closes.findIndex(c => fits(c.when, list)) // the first that fits; the last one always does
    next.depth += FALL
    next.end = { won: false, finisher: list.at(-1), quote: list[round.quote - 1], line: round.closes[n], key: 'close-' + (n + 1) }
  }
  return { state: next, reply }
}
