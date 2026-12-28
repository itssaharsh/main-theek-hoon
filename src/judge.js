// The judge throws a curveball into a round: something happens in the room, made to fit the place and what was just answered.
const KINDS = {
  phone: /phone|call|message|network|silent|battery|wi-?fi|ringtone|mute|online|screen|फ़ोन|फोन|मैसेज/i,
  food: /\b(eat|ate|eaten|food|dal|salt|lunch|dinner|spicy|sweets?|tea|coffee|pizza|cake|biscuits?|popcorn|samosas?|paratha|hungry|kitchen|recipe)\b|khaan|खा[नय]|चाय|भूख|दाल/i,
  work: /\b(office|work|meeting|boss|project|gym|exam)\b|काम|ऑफिस/i,
  late: /\b(late|minutes?|o'clock|traffic|wait|soon|on time|in a while)\b|देर|मिनट|बजे/i,
  sleep: /\b(sleep|slept|asleep|bed|dream|alarm|night|morning)\b|नींद|सो (गया|गई|रहा|रही)|रात|सुबह/i,
  sorry: /sorry|my fault|mistake|forgive|maaf|galti|सॉरी|माफ|गलती/i,
  nobody: /\b(nobody|nothing|no one|never|not at all|i swear|no idea|don't (know|remember))\b|कुछ नहीं|कोई नहीं|कभी नहीं|किसी (ने|को|से) नहीं|कसम|पता नहीं|याद नहीं/i,
  sweet: /\b(love|heart|beautiful|perfect|best|only you|your (voice|smile|laugh|eyes|face)|forever|always)\b|प्यार|दिल|सुंदर|हमेशा/i,
  family: /\b(mum|mom|mummy|dad|papa|aunty|sister|brother|parents|family)('s)?\b|मम्मी|पापा|भाई|बहन|घरवाले/i,
  friend: /\b(friends?|bunty|rahul|neha|simran|waiter|neighbour)\b|दोस्त/i,
  gift: /\b(gift|wallet|bought|birthday|sale|price|thousand|money|surprise)\b|गिफ्ट|पैसे|हज़ार/i,
}
export const kinds = answer => Object.keys(KINDS).filter(k => KINDS[k].test(answer))
// After the second answer, in a round of three questions after the first; never before the last question. A talk has no room for it.
export const due = (round, state) => round.steps?.length > 2 && state.list.length === (round.steps.length > 3 ? 2 : 1)
// Of the curveballs of this floor that do not contradict the round: the one heard least on this device, and among those the best match
export const choice = (twists, floor, round, answer, seen) => {
  const now = kinds(answer), match = t => t.after.filter(k => now.includes(k)).length
  return twists.filter(t => t.floor === floor && !t.not.includes(round)).sort((a, b) => (seen[a.id] || 0) - (seen[b.id] || 0) || match(b) - match(a))[0]
}
