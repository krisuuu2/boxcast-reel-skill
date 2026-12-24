# Calls (import from 'boxcast')

Units are pixels of a 1080 x 1920 frame, origin in the middle, y up. `X(px)` and `Y(px)` turn screen pixels into units. Times are seconds of the voiceover.

**Clock** `await load('/scene')` first · `at('word', nth = 1, offset = 0)` · `END()` the end of the reel
**Stage** `box = stage({ placeholder, tabs, active, model, y })` · `box.on` its top edge as a floor · `.type(t, 'text')` `.clear(t)` `.listen(t0, t1)` (voice bars) `.move(t0, t1, y px)`
**In a beat** `const b = beat(4); b('word', nth = 1, offset = 0)` = the word inside beat 4 only. Use it in every scene longer than about five beats: common words ("and", "the") repeat, and inside one beat they are easy to count
**Light** `mood(t, '#left', '#right')` changes the two coloured lamps, the wall and the LED line of the box from `t`. One change per idea, about every 3 s: red for trouble, green for solved
**Turned** `rz` (also `rx`, `ry`, in radians) is a rest or target value like `x`: `card('a', { …, rz: .2 })`, `a.hop(t, { rz: 0 })`
**Floors** every thing has `on`: `box.on`, `WORLD` (free in the air) or `other.top` (stands on it and moves with it). For an Actor `y: 0` is feet on the floor; for a prop `y` is its middle.

## Any thing
| Call | What it does |
|---|---|
| `hop(t, { x, y, z, s, on }, { dur, h, spin, mass, kind })` | lands at `t`. `mass` 0.1 small, 0.5 body, 1.5 huge: it drives the squash and the dip of the box |
| `toss(t, vx, vy, { spin, vz, g })` | thrown out of the frame from `t`; starts at `t`. `g` is the pull downwards (5200; 900 = nearly floats). At the viewer: `{ vz: 9000, g: 900 }` with a small `vx`, it is out of the picture after about 0.35 s |
| `fall(t, { up })` | drops behind the box |
| `sink(t, dur = .2)` | pulled into the box, gone at `t`. It must already stand `on: box.on`. For "hiding" let the character push it (`act('push')`) and take 0.35 s or more, or it reads as falling |
| `flip(t, dur)` (props) | turns round, slaps shut at `t`; change its `state` at `t - dur / 2` |
| `shake(t, amp)` | is hit and rocks |
| `slide(t0, t1, to)` | for the cursor and carried things only |
| `from(t, 'name')` | is born out of that thing at `t` |
| `x.into = 'name'; x.gone = t` | becomes part of that thing at `t` |

## Props
The size of a thing on screen is w x h x s². A card of 900 x 500 is 22 % of the frame. Things with the same name and a number (`app0`, `app1`) count as one group.
`card(name, { w, h, d, color, draw(ctx, state), state: t => ({…}), x, y, z, on })` draws anything on a slab · `chip(name, 'words', { size, bg, fg })` · `keycap(name, 'ctrl', { w, h, down: t => 0..1 })` · `cursor(name, 'You')` · `dashed(ctx, x, y, w, h)` an empty place, inside a card's `draw`. `draw` gets a normal 2D canvas context: rounded boxes are `ctx.beginPath(); ctx.roundRect(x, y, w, h, r); ctx.fill()`, fonts are Inter 400 to 700 and Figtree 400 and 700. The face is drawn again whenever `state(t)` returns something else

`movie(name, { w, h, ratio, src: t => url or null, … })` a card that plays numbered pictures (a clip cut with ffmpeg). `null` = load nothing

## A real person behind the box
`me = presenter('me', box, { on: box.on, x, y, s, src: t => url })` puts a cut-out person behind the box, lit by the same two lamps. `python tools/key.py <green-screen video> <folder>` makes the pictures (25 a second).
- Keep the person on screen in the hook, about half the time in total, and for no longer than 3 s in the same place.
- Come up and go down behind the box with `hop`, on a word. Before coming up `slide` to the new x while below the edge.
- **Nothing crosses the face.** What leaves while the person comes up is tossed to the other side about 0.2 s before; the character passes in front with a low hop (`h` about 20).

## Actor
`new Actor(name, { color, on, x, z, s })`
`act(name, t0, { dur, side })`: cheer, happy, blink, type, strain, press, talk, look, up, freeze, point, shrug, no, duck, push
Default lengths: 0.6 to 1 s, freeze 0.3, duck 0.4, push 0.35. `shake(t, amp, 'kind')` on an Actor is a hit without moving away.
Carry things on the head: `hop(t, { on: actor.top, x: 0, y: half its height })`, they then move with him.
`strike(t, side)` a blow at `t` with wind-up · `slam(t)` both fists
`team = crowd(n, box.on)` a row on the edge · `team.come(t)` · `team.wave(t)` · `team.list[i]` is an Actor

## Grains
`crumbs(t, x, y, { n, spread, up })` · `morph(t0, t1, points.rect(x, y, w, h), points.ball(x, y, r))`: set the first thing's `gone = t0; into = 'grains'` and the second one's `from(t1, 'grains')`

## Depth
Wide cards at the back z −190, characters −60 to 0, things thrown to the front up to 100. Things that come out of the box start with `y` under its edge and z −95.

## A trap
A thing that waits off screen must wait `on: WORLD`. With `on: other.top` its waiting place moves with the other thing and can end up in the middle of the picture. Let it `hop(t, { on: other.top, … })` when its moment comes.
