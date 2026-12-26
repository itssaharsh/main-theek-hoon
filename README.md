# Main Theek Hoon

**Play it: https://main-theek-hoon.vercel.app**

![The roof, where the game starts](public/share.jpg)

Her questions are easy. Your answers are not.

A house with seven floors, and you start on the roof. On every floor Riya asks you something harmless, and she remembers what you said. The deeper you go, the trickier the questions. At the bottom, far below the street, it is two in the morning and Mummy is still awake.

You have three hearts. Get through a round and your heart is safe; talk yourself into a corner and it breaks. Either way you go down one floor. Answer by tapping one of four replies or by saying it. Everything can be read in Hinglish and in English. The voices speak Hinglish; one cafe round speaks English too.

## How a round works

- A **case** is three to six harmless questions with one trap in them. Something you say early meets something you say late, and the case closes with your own words. There is exactly one way through.
- A **talk** is a short tree of questions where every reply has its own reaction.
- Floors and rounds are data (`data/floors.json`, `data/cases.json`, `data/talks.json`). A new case needs no new code: questions, replies, the way through, and which closing line fits which answers.
- `src/engine.js` holds the rules of a round, `src/house.js` the rules of the house. `npm test` plays every road through every round and checks that each case is won in one way only, that every other road ends in a closing line, and that every line is there in both languages.

## Run it

```
npm install
npm test
npm run dev        # http://127.0.0.1:4791, plays without a key; speaking needs .env, see .env.example
```

Add `?open` to the address to open every floor.

## What it is made of

- The voices are Sarvam's latest TTS model. The lines are recorded beforehand (`scripts/voice.mjs`, texts in `data/spoken.json`). When you answer out loud, your own words are read back to you at the end, and that line is made on the spot.
- **The voice has a test bench.** `scripts/hear.mjs` sends every recorded line back through Sarvam's speech to text and holds what was heard against what was written, by the consonants of each word. Of 867 lines, 864 come back with at least 85 percent of their sounds; the other three were heard as well, with a time written as figures (2:07). Every line and what was heard: `data/heard.json`.
- Sarvam's speech to text hears you, and a Sarvam chat model finds the reply that means the same; when nothing fits, she asks again.
- The key stays on the server (`api/`), with a limit for each visitor and for the day.
- One number is counted: does the second try go further than the first? A finished game leaves which try it was on that device, the floors and the hearts of the first try and of this one, and the time it was saved (`lib/count.js`). No name, no voice, nothing that was said. `scripts/count.mjs` adds it up.
- The rooms are built and lit in Blender with models and surfaces from [Poly Haven](https://polyhaven.com/license) (CC0). The page shows them as still pictures; there is no framework in it. `art/sounds.py` makes the small noises from nothing.
- Letters: Modak, Hind and Kalam (SIL Open Font License).

Made for Sarvam's Year-End Hackathon 2026. The idea and the kind of question are Saharsh's; an AI coding agent wrote most of the code.
