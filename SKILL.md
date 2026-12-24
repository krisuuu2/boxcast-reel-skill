---
name: boxcast-reel
description: Turn any voiceover script into a 9:16 character-animation reel drawn in code (three.js, 60 fps, rendered locally for free) - one small character physically acts out every phrase, with squash and stretch, real motion blur, word-timed captions and no cuts or fades. Use for "boxcast", "make a reel where a character acts out the words", "animate this script with the character", or when a script should be performed rather than illustrated with text.
---

# Boxcast: a character performs the script

The method in one line: **take the verb or the number of each phrase, let a character do it physically, and land the blow on that word.**
It comes from a frame-by-frame study of one 52 s reel by @speedy_devv (what it taught us: `references/breakdown.md`). Use the method, never that reel's jokes, props or order of scenes.

## The rules of working with this skill
- **One command runs everything: `node tools/reel.mjs`.** It checks each gate and refuses to go on when one is not passed. Never go round it (`--force`, a raised limit, calling the renderer directly for a final video).
- When a check fails, the scene is wrong, not the check. The limits come from measuring the reference reel.
- Do the gates in order. The person sees and approves the beat sheet (gate 2) before any scene code is written.
- Never fill a gap with invented facts, prices or quotes. Ask the person.

## Before the first reel
1. `npm install` in this folder, once.
2. `node tools/reel.mjs doctor` must end with `READY`. It names whatever is missing and where to get it.

## Gate 1. Script and voice
1. Get or write the script. Read it for things a body can do: throw, hold, pick, cut, drop, open, find, lose, count. A phrase with no verb or number that can be acted ("it's more efficient") is rewritten now.
2. One idea per phrase, no phrase longer than 3.2 s, 2.6 to 4.4 words a second.
3. Record the voice (a person or any text-to-speech tool). **The voice is the clock**: never animate a script that is not recorded.
4. `node tools/reel.mjs new <dir> <vo.mp3>` makes the scene folder with word timings, a beat sheet to fill in and an empty scene. Without an ElevenLabs key add a JSON with word timings from any tool (Whisper's works): `new <dir> <vo.mp3> <words.json>`.
5. Compare the printed words with the script. A `script.txt` next to the voice file gives the right spelling by itself; otherwise correct a wrongly heard word in `words.json`.

## Gate 2. Beat sheet (`beats.json`), before any code
This is where the quality is decided. Fill in every field of every beat:

| Field | Rule |
|---|---|
| `caption` | already split; change the line breaks if they read badly; put `*stars*` round one key word per beat |
| `verb` or `number` | the one word that is acted |
| `does` | who does what to which thing. Must be readable with the sound off |
| `hit` | `{ "word": "name of the thing that lands on it" }`, one or more; `"four#2"` = the second "four" of that beat |
| `leaves` / `next` | how the things get out, what stays for the next beat |
| `plants` / `pays` | on one early and one late beat, the same words: the promise |

For each beat write down three ideas, throw away the first one (it is the one everybody has) and any that only shows the word as text. Then check the whole sheet:
1. **One example runs through the whole reel.** One concrete thing (one email, one coffee, one order). What a beat makes is the material of the next one.
2. **A promise is planted early and paid late**, for example an empty dashed place. At least a quarter of the reel lies between.
3. **Size keeps changing**: many small, one huge, a wall, one body. Write the size of each beat's main thing next to it; two beats in a row never have the same one.
4. **Every beat changes the set**, and at least six kinds of move are used.
5. **The machine's work is done by the character, the viewer's work by the "You" cursor.** Never mix them. If the whole script tells the viewer what to do ("throw away four"), the character stands in for the viewer, and the cursor comes only for the one thing the viewer should really do at the end.
6. **One joke of waiting**: a look, a freeze or a peek just before the biggest moment.
7. **Every thing has a way in and a way out** from the seam table.
8. **The first second is one clear picture**: the character in full view, one thing happening to him, no pile of small texts. It decides whether anybody stays.
9. **The last beat keeps changing** too: a finished picture that only stands there feels over before the voice ends.
10. The promised place really stands on the set from the beat that plants it until the beat that pays it. The checks only compare the words, so look for it on the sheet.

Show the sheet to the person as a table (said / acted / size / how it turns into the next) and wait for a yes.

### Seams (how one idea becomes the next, no cuts and no fades)
| Seam | Looks like | Code |
|---|---|---|
| Survivor | all but one are thrown out, the last one grows into the next set | `toss`, then `hop` with a bigger `s` |
| Drop | the new thing lands and knocks the old one out of the frame | `hop(..., { kind: 'drop' })` + `fall` |
| Flip | a card turns round, its other side is the next thing | `flip` |
| Fit | pieces fly into the empty place and become its content | `hop` onto the place, `into`, `gone` |
| Door | things burst out of the box or are pulled into it | `from(t, 'box')`, `sink` |
| Trap door | the old set falls behind the box | `fall` |
| Grains | a thing breaks into grains that build the next thing | `morph` |
| Deal | sheets or cards are pulled from one object one at a time | `from(t, 'name')` + `hop`, 0.10 to 0.15 s apart |

## Gate 3. Scene (`scene.js`)
Read `references/moves.md` (all calls) and `examples/quick-write/scene.js` (a finished scene) first. Write one beat, run `check`, write the next.
- **Never type a time in seconds for something the voice drives.** Use `at('word')`, `at('word', 2)` for the second time it is said, `at('word', 1, -.3)` for before it. A new voice then re-times the reel by itself.
- Moves are given by the moment they **land**, not when they start.
- Neighbours in a group are 0.02 to 0.05 s apart, with the kind `'step'` for all but the first.
- Things fill y 430 to 1540. The caption owns y 310 to 410 and nothing rests on it.
- The character's colour is his alone. Text on things is 24 px or more, words that matter 34 px or more.
- Do not copy the example's props or jokes. Copy how it is built.

## Gate 4. Automatic checks: `node tools/reel.mjs check <dir>`
Seconds, draws nothing, must end with `QA PASS`. What it refuses:

| Rule | Limit |
|---|---|
| a named thing lands on its word | within 0.07 s |
| time without any hit | 1.25 s |
| one kind of move | at most 40 % of all hits |
| appearing, vanishing or jumping in the open | never |
| something on the caption | at most 0.2 s each, 0.4 s together per caption |
| the main character hidden behind things / cut off by the frame | at most 0.6 s / 0.5 s |
| caption against voice, line width, key word, verb, `does` | all present and equal |
| prop in the character's colour, text under 24 px | never |
| from 10 s on: the same big thing in the same place and size | at most 4 s |
| from 10 s on: something fills a quarter of the frame | at least every 8 s |
| from 10 s on: kinds of move / gestures / hits a second | 6 / 5 / 2 |
| from 10 s on: a promise planted and paid | once |

## Gate 5. Look at it: `node tools/reel.mjs look <dir>`
1. It makes a sheet with a picture at every hit and between hits. **Open it and look at every picture.**
   To look closer at a fast moment: `look <dir> 3.1,3.2,3.3`.
2. Ask of each: is it clear with no sound? Does the eye know where to go? Is all text upright and readable? Is anybody cut off, hidden, or lost against something of the same colour? Would the next picture surprise anyone?
3. `node tools/reel.mjs review <dir> "2.07 s: he is cut off by the left edge" "…"`. At least three faults: the first pass always has them.
4. Fix, `look` again, and when the sheet is right: `review <dir> clean`. Any later change of the scene closes this gate again.

## Gate 6. Video: `node tools/reel.mjs render <dir>`
- Frames, a sound on every hit (36 different ones, made in code, loud enough for a phone speaker and under the voice), `out/reel.mp4` (1080 x 1920, 60 fps, −14 LUFS), then the finished file is measured against the reference: moving at least 97 %, mean change at least 2.4, the picture after 3 s different by at least 17, no unexplained jumps, no colour shift. If it fails, go back to gate 2 or 3.
- Stopped half way? The same command goes on from the last frame.
- `music=<file>` adds music under the voice (use only music you have the rights to), `sfx=<folder>` your own sounds, `fx_db=-8` makes the effects quieter (normal: -4). `python tools/finish.py <dir> sound=1` mixes only the sound, in seconds.
- Watch it once with sound and once without. Tell the person honestly what is weaker than you wanted.

## What makes it look expensive (already in the engine, do not switch it off)
- Crouch 0.09 s, fast flight 0.2 to 0.35 s, landing squash that rings for 0.3 s. No move at constant speed.
- The box is a scale: it dips and tilts with the mass and the place of every landing.
- Motion blur is the average of several moments inside half a frame, so only fast things smear.
- Two coloured lamps, rim light, reflections, a lit wall, glow and soft shadows. Give every thing you draw a border, a highlight and a small detail (screws, lines, a label): a flat rectangle looks cheap in this light.
- Every material has a real surface (`engine/surface.js`): procedural noise makes the colour uneven, a normal map gives bumps that catch the light, a roughness map makes some spots shinier. The wall is worn stone, the floor wet stone, metal is brushed, the character soft clay, everything else fine grain. `solid({ color })` picks one by itself; to choose: `solid({ color, surf: 'clay' })` with `concrete`, `stone`, `metal`, `clay` or `grain`. Keep it quiet on anything that carries text.
- Ambient occlusion: gaps and the places where things touch get darker, so nothing floats. The floor mirrors the scene, blurred like a wet floor. Light soaks through the character at the shadow edge, and its outline takes the colour of the lamps.
- Left out on purpose: volumetric fog (it is the white haze) and water caustics (there is no water).
- No white haze: dark surfaces stay really dark and light comes as colour from the lamps, never as grey fill. If a scene looks flat, make the lamps stronger, not the fill light or the glow.
- Nobody is ever quite still: breathing, blinking, a wandering look, all out of step with each other.
- Caption words come in 0.10 s before they are heard.

## Your own look (`look.json` in the scene folder)
`{ "body": "buddy", "color": "#f5b942", "placeholder": "Ask anything", "tabs": ["Write", "Plan", "Make"], "active": 0, "model": "Your app" }`
Change the colour and the texts of the box to the brand of the reel. A new body is one function in `BODIES` in `engine/core.js` (torso, legs, arm, eyes); all moves work with it.

## What it needs
Node 20+, Python 3 (numpy, pillow, requests), ffmpeg, Google Chrome, a graphics card for reasonable speed (about 0.3 to 1 s a frame). Rendering is local and free. Only automatic word timings use a paid service, with the user's own key.

## Before publishing
- Check every claim in the script at its first source. Mock screens must not show real people's data.
- Do not use another company's mascot, logo or interface as if it were yours.
