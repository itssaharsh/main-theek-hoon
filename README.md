# Main Theek Hoon

**Play it, sound on: https://main-theek-hoon.vercel.app**

It is two in the morning. Your phone lights up in front of Mummy: 'Baad Mein', eleven missed calls. "Yeh 'Baad Mein' kaun hai?"

Her questions are easy. Your answers are not.

[Watch the film: 1 minute 52](https://youtu.be/YuMmUuxLoV8) · [Say "ex" to Mummy: 34 seconds, with sound](https://main-theek-hoon.vercel.app/mummy.mp4)

<img src="docs/1.jpg" width="19%" alt="The first screen"> <img src="docs/2.jpg" width="19%" alt="The roof: Riya answers a reply"> <img src="docs/3.jpg" width="19%" alt="The bedroom: the judge breaks in, your phone is on a video call with the whole family group"> <img src="docs/4.jpg" width="19%" alt="Mummy at two in the morning, with your own words in her hand"> <img src="docs/5.jpg" width="19%" alt="After every game: which question trapped you?">

A house with seven floors, cut open from the side, and you start on the roof. On every floor Riya, or Kabir if you prefer, asks you something harmless in Hinglish and remembers what you said. You do not talk her round. She catches you contradicting yourself. And whoever falls lands at the very bottom, far below the street, where Mummy is still awake.

You have three hearts. Get through a round and your heart is safe; talk yourself into a corner and it breaks. Either way you go down one floor. Tap one of four replies, or say anything at all: whatever you say is taken as your answer, and she makes the next question out of it. Everything can be read in Hinglish and in English. The voices speak Hinglish; one cafe round speaks English too.

## How a round works

- A **case** is three to six harmless questions with one trap in them. Something you say early meets something you say late, and the case closes with your own words. In some rounds two of your answers have to fit together. There is exactly one way through. 45 of the 51 rounds in the house are cases.
- **Say anything.** There is no list of sentences she waits for. She has seen every answer you gave in this game: she shouts at the most dangerous word of the new one, throws an earlier answer back at you, and asks one question made for this very moment. "Gym." "And the bill for the samosas?" "The trainer fed me." "Was the gym an excuse, or a samosa party?!" Some answers she cannot take at all: say "ex", or that you forgot, or that she should calm down, and she explodes first. Say it twice in one game and it gets worse. That goes on for three answers on the roof, four on the floors below and five with Mummy. Then she counts together: if two of your own sentences cannot both be true, she puts them side by side and your heart goes. If everything fits, she has to admit it and you have won.
- **The judge.** From the second round on somebody else breaks in, uninvited. She says what has just happened in the room, Riya, Kabir or Mummy asks you about it, and you talk your way out of that too, with a tap or out loud. There are 21 such twists, written and recorded beforehand; which one comes depends on what you said last and on what you have heard before, and one that would contradict the round stays away. 39 of the 51 rounds can have one. After every round she gives marks out of ten and one dry verdict. Marks never cost a heart, and the best ones of a game stand on the end card.
- A **talk** is a short tree of questions where every reply has its own reaction. The other six rounds are talks.
- Floors and rounds are data (`data/floors.json`, `data/cases.json`, `data/talks.json`). A new case needs no new code: questions, replies, her comebacks, the way through, and which closing line fits which answers.
- `src/engine.js` holds the rules of a round, `src/house.js` the rules of the house. `npm test` plays every road through every round and checks that each case is won in one way only, that every other road ends in a closing line, and that every line is there in both languages.

## Run it

```
npm install
npm test
npm run dev        # http://127.0.0.1:4791, plays without a key; speaking needs .env, see .env.example
```

Add `?open` to the address to open every floor.

## What it is made of

- Four Sarvam products do the talking: **Sarvam's latest TTS model** speaks, **Saaras v4** (speech to text) hears you, and tests every recorded line, **Token Factory** (Gemma 4) reads closely what you said, and **Sarvam 105B** steps in when a quick answer is needed.
- The voices are Sarvam's latest TTS model. The lines are recorded beforehand (`scripts/voice.mjs`, texts in `data/spoken.json`). When you answer out loud, her shout, her comeback and her question are written and spoken on the spot; should that voice be away one day, a second Sarvam voice takes over there.
- **The voice has a test bench.** `scripts/hear.mjs` sends every recorded line back through Sarvam's speech to text and holds what was heard against what was written, by the consonants of each word, numbers and vowels left out. 2,714 recorded lines; 2,695 heard at 85% or more of the consonants, 2,470 with the same consonants throughout. Every line and what was heard: `data/heard.json`.
- **Who listens.** Saaras v4, on phones and on computers, in Hindi, in English and in the mix of both (`src/mic.js`). What was heard stands there large before it counts: say it again, or correct it by typing. When nothing was heard she says so and the field to type in stands open. That never costs a heart, and a recording in which the voice is not clearly louder than the room is not sent at all. Only when Saaras does not answer, or the share of the day is used up, the browser's own speech recognition takes over, Google in Chrome, Apple in Safari. A small line under the microphone always says who is listening.
- **What she makes of it.** Your words arrive as text. One call gives Gemma 4 on Token Factory everything you have entered in this game and what she has already shouted, and gets back three short lines: a shout, a comeback that may quote an earlier answer, and a question (`lib/writer.js`). They are checked before she says them: no name that nobody mentioned, nothing too long, a real question; somebody who sounds truly down gets two warm lines, no joke, and keeps the heart. Beside it two chat models do five more things, most of them at the same time (`lib/live.js`): they sort out silence, rude and really sad words (those get fixed, kind lines and, if somebody is sad, a free helpline); they notice a bombshell (11 kinds for Riya and Kabir, 4 for Mummy, each with two recorded explosions, `lib/bombs.js`); they choose which of 65 hand-written traps would fit, for the case that the new lines are late; they look through your earlier answers for one that the new answer takes back; and before a heart goes, they read the whole round once more. When in doubt, the heart stays. When Gemma 4 is slow, Sarvam 105B (`sarvam-105b-conversations`) steps in.
- **Your own trap.** When a game is over, the page asks which question once trapped you; you type it or say it. Gemma 4 puts it into her mouth and writes four replies, she asks it out loud, and then you answer as freely as everywhere else (`lib/mine.js`). You can send it as a link to the person who once asked you. It is stored only if you press that button, under a random id, and opens for 30 days; whoever has the link can delete it. A question with a number, a link, a name or a place in it stays with the player who wrote it. No such question is ever shown in public.
- The first explosion and everything you can tap are recorded, so she is never silent. When her new lines are not there in time, a recorded trap takes their place.
- The key stays on the server (`api/`), with a limit for each visitor and a ceiling in rupees for the day (`lib/limits.js`). When it is reached nobody sees an error: she knows the plain bombshells from word lists and plays on with her recorded explosions and traps.
- One number is counted: of the players who tried again after falling, how many got through the floor that sank them? A finished game leaves which game it was on that device, the floor it began on, the floor it ended on, the hearts and the time; a second try leaves the floor and whether it was passed (`lib/count.js`). No name, no voice, nothing that was said. `scripts/count.mjs` adds it up.
- The rooms are built and lit in Blender with models and surfaces from [Poly Haven](https://polyhaven.com/license) (CC0). The page shows them as still pictures; there is no framework in it. `art/sounds.py` makes the small noises from nothing.
- Letters: Modak, Hind and Kalam (SIL Open Font License).

Made for Sarvam's Year-End Hackathon 2026. The idea and the kind of question are Saharsh's; an AI coding agent wrote most of the code.
