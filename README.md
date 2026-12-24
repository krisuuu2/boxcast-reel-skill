# boxcast-reel

A skill for Claude Code. You give it a script and a recording of your voice. A little character acts out what you say, and every move lands on the right word. You get a finished vertical video with captions and sound effects.

![The little guy acting out a script](docs/preview.gif)

Everything is drawn by code on your own computer (three.js, 1080 x 1920, 60 frames a second). There is no video editor and no AI video model, and rendering costs nothing.

## Install

```bash
git clone https://github.com/krisuuu2/boxcast-reel-skill ~/.claude/skills/boxcast-reel
cd ~/.claude/skills/boxcast-reel
npm install
node tools/reel.mjs doctor
```

On Windows run this in Git Bash. The last command checks your computer and tells you what is missing. When it says `READY`, start a new Claude Code session.

You need:
- [Node 20+](https://nodejs.org), [Python 3](https://python.org) with `numpy pillow requests`, [ffmpeg](https://ffmpeg.org) and Google Chrome
- a graphics card if you don't want to wait long (a one-minute reel takes me 10 to 20 minutes to draw on a GTX 1660 Ti)
- a recording of your voice
- the time of every word in that recording. With your own ElevenLabs key (`ELEVENLABS_API_KEY`) the skill gets it by itself, and that is the only paid part. Word timings from Whisper work too, and they are free.

I've only tested it on Windows so far.

## Use it

> Use the boxcast-reel skill. Here is my script and my voice recording. Make me a reel.

Claude plans every phrase first and shows you the plan. Say yes only when you can picture it. After that it builds the scene, checks it, looks at its own pictures, fixes what is wrong and makes the video.

## Write a script he can act out

He can only do things a body can do.

- "I want to be more productive" gives him nothing to do. He just stands there.
- "I threw away four things" gives him a job.

So go through your script and swap the vague sentences for things you can throw, hold, pick, cut, drop, open or count.

## Why it doesn't fall apart

The rules are in the code, so the AI can't skip them. Some of them:

- a thing has to land within 0.07 seconds of its word
- nothing pops in or fades out: it comes from somewhere and it leaves somewhere
- nothing big stands still for more than four seconds
- text has to be readable on a phone
- Claude has to look at its own pictures and write down at least three mistakes before it can make the video

If something is off, there's no video until it's fixed.

## Make it yours

Put a `look.json` in your scene folder to change the character's colour and the words on the box. There's a full list of moves in [references/moves.md](references/moves.md), and two example scenes in [examples](examples).

## Thanks

The style is inspired by [@speedy_devv](https://www.instagram.com/speedy_devv/). The code here is written from scratch. Learn from the method, but please don't copy that creator's jokes or scenes.

## License

MIT. The videos you make are yours. The packages it installs (three.js, puppeteer-core and the Inter and Figtree fonts) have their own open licenses.
