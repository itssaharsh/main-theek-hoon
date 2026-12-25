# Main Theek Hoon

Her questions are easy. Your answers are not.

Riya stands in her room at night and asks you things in Hinglish. You tap one of four replies. Every wrong word digs your hole a little deeper: the floor drops, and she looks down at you from the edge. She writes down what you say, and at the end she reads it back to you.

## How a round works

- A **case** is four to six harmless questions with one trap in them. Something you say early meets something you say late, and Riya closes the case with your own words. There is exactly one way through.
- A **talk** is a short tree of questions where every reply has its own reaction: hearts, silence, a shout, a pillow, or the floor.
- Rounds are data (`data/cases.json`, `data/talks.json`). A new case needs no new code: questions, replies, the way through, and which closing line fits which answers.
- `src/engine.js` holds the rules and nothing else. `npm test` plays every road through every round and checks that each case is won in one way only, that every other road ends in a closing line, and that every line written can be heard.

## Run it

```
npm install
npm test
npm run dev        # http://127.0.0.1:4791, plays without a key; speaking needs .env, see .env.example
```

## What it is made of

- Riya's voice is Sarvam's latest TTS model. Her lines are recorded beforehand (`scripts/voice.mjs`, texts in `data/spoken.json`). When you answer out loud, she reads your own words back at the end, and that line is made on the spot.
- Every question can be answered by tapping or by speaking. Sarvam's speech to text hears you, and a Sarvam chat model finds the reply that means the same; when nothing fits, she asks again.
- The key stays on the server (`api/`), with a limit for each visitor and for the day.
- The picture is three.js. `art/riya.py` builds Riya in Blender; `art/sounds.py` makes the small noises from nothing.
- Riya is made from [Rain Rig](https://studio.blender.org/characters/rain/) (CC) Blender Foundation | studio.blender.org, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). We changed her: kurta, long braid, jhumkas, bangles, bindi, new colours, a smaller skeleton, our own faces and poses.
- The room is built and lit in Blender and baked into its pictures. Seven models and eight surfaces in it come from [Poly Haven](https://polyhaven.com/license) (CC0); the rest is ours.
- Letters: Modak, Hind and Kalam (SIL Open Font License).

Made for Sarvam's Year-End Hackathon 2026. The idea and the kind of question are Saharsh's; an AI coding agent wrote most of the code.
