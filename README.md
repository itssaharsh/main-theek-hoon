# Main Theek Hoon

**Play it, sound on: https://main-theek-hoon.vercel.app**

It is two in the morning. Your phone lights up in front of Mummy: 'Baad Mein', eleven missed calls. "Yeh 'Baad Mein' kaun hai?"

Her questions are easy. Your answers are not.

[Hear Mummy, 18 seconds with sound](https://main-theek-hoon.vercel.app/mummy.mp4)

<img src="docs/1.jpg" width="19%" alt="The first screen"> <img src="docs/2.jpg" width="19%" alt="The roof: she answers a reply"> <img src="docs/3.jpg" width="19%" alt="The kitchen: your own words come back"> <img src="docs/4.jpg" width="19%" alt="Mummy at two in the morning"> <img src="docs/5.jpg" width="19%" alt="The card at the end">

A house with seven floors, cut open from the side, and you start on the roof. On every floor Riya, or Kabir if you prefer, asks you something harmless in Hinglish and remembers what you said. You do not talk her round. She catches you contradicting yourself. And whoever falls lands at the very bottom, far below the street, where Mummy is still awake.

You have three hearts. Get through a round and your heart is safe; talk yourself into a corner and it breaks. Either way you go down one floor. Answer by tapping one of four replies or by saying it in your own words. Everything can be read in Hinglish and in English. The voices speak Hinglish; one cafe round speaks English too.

## How a round works

- A **case** is three to six harmless questions with one trap in them. Something you say early meets something you say late, and the case closes with your own words. In some rounds two of your answers have to fit together. There is exactly one way through.
- A **talk** is a short tree of questions where every reply has its own reaction.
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

- The voices are Sarvam's latest TTS model. The lines are recorded beforehand (`scripts/voice.mjs`, texts in `data/spoken.json`). When you answer out loud, your own words are read back to you at the end, and that line is made on the spot.
- **The voice has a test bench.** `scripts/hear.mjs` sends every recorded line back through Sarvam's speech to text and holds what was heard against what was written, by the consonants of each word. 974 recorded lines; 968 heard at 85% or more of the consonants, 879 identical by sound. Every line and what was heard: `data/heard.json`.
- Sarvam's speech to text hears you, and a Sarvam chat model finds the reply that means the same; when nothing fits, she asks again.
- The key stays on the server (`api/`), with a limit for each visitor and a ceiling in rupees for the day (`lib/limits.js`).
- One number is counted: of the players who tried again after falling, how many got through the floor that sank them? A finished game leaves which game it was on that device, the floor it began on, the floor it ended on, the hearts and the time; a second try leaves the floor and whether it was passed (`lib/count.js`). No name, no voice, nothing that was said. `scripts/count.mjs` adds it up.
- The rooms are built and lit in Blender with models and surfaces from [Poly Haven](https://polyhaven.com/license) (CC0). The page shows them as still pictures; there is no framework in it. `art/sounds.py` makes the small noises from nothing.
- Letters: Modak, Hind and Kalam (SIL Open Font License).

Made for Sarvam's Year-End Hackathon 2026. The idea and the kind of question are Saharsh's; an AI coding agent wrote most of the code.
