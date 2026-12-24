// Quick write, 11 s: an example scene. Read it next to beats.json: one block per beat.
import { load, at, END, stage, card, chip, keycap, cursor, dashed, Actor, crowd, crumbs, run, HITS, WORLD, X, Y, cl } from 'boxcast';
await load('/scene'); const total = END(), box = stage(), on = box.on;

// ---- the email: the one example that runs through the whole reel ----
const BAD = 'Hi Anan, sorry fro the dleay, teh invocie is redy', GOOD = ['Hi Anna,', 'the invoice', 'is ready.'], CW = 900, CH = 500, CY = 748, midFlip = .15;
const tDrop = at('emails'), put = [at('types'), at('clean'), at('sentence')], flips = [at('works'), at('almost'), at('app')], tSend = at('you');
const APP = [['New message', '#8b8982'], ['Team chat', '#3f9b6b']], APPS = [['Document', '#3467d6'], ['Notes', '#8d5fd3'], ['Browser', '#2b8fa8'], ['Slides', '#c2453f'], ['Tasks', '#2c8a57'], ['Forum', '#a8467f'], ['Calendar', '#4a57c9'], ['Code', '#5d6470'], ['Search', '#1f7f8c']];
// one app of the wall: dark first, its own colour once it has turned round
const tile = (x, [title, col], lit, w, h) => { const k = w / 324; x.save(); x.scale(k, k); x.fillStyle = lit ? col : '#2a2a28'; x.beginPath(); x.roundRect(0, 0, 324, h / k, 24); x.fill(); x.fillStyle = lit ? '#ffffff' : col; x.beginPath(); x.roundRect(22, 22, 26, 26, 7); x.fill(); x.font = '600 27px Inter'; x.fillStyle = '#f4f3ee'; x.fillText(title, 62, 45); x.font = '600 34px Inter'; x.fillText('Hi Anna, the', 22, 104); x.fillText('invoice is ready.', 22, 146); x.restore(); };
const mail = card('mail', {
  w: CW, h: CH, z: -190, on: WORLD, x: 0, y: Y(CY), color: '#232321', state: t => ({ app: flips.filter(f => t >= f - midFlip).length, bad: t < tDrop ? Math.min(BAD.length, 20 + Math.floor((t + .12) * 34)) : 0, n: put.filter(p => t >= p).length, sent: t >= tSend }),
  draw: (x, s) => {
    if (s.app > 1) return tile(x, APPS[0], s.app > 2, CW, CH);
    const [title, col] = APP[s.app], row = (a, b, y) => { x.font = '400 27px Inter'; x.fillStyle = '#8f8d86'; x.fillText(a, 44, y); x.fillStyle = '#d8d6cf'; x.fillText(b, 170, y); };
    x.fillStyle = col; x.beginPath(); x.roundRect(40, 34, 34, 34, 9); x.fill(); x.font = '600 31px Inter'; x.fillStyle = '#f4f3ee'; x.fillText(title, 90, 62); x.fillStyle = '#3a3a37'; x.fillRect(40, 92, CW - 80, 2);
    if (!s.app) { row('To', 'Anna', 136); row('Subject', 'Invoice', 182); }
    const y0 = s.app ? 236 : 214, ty = y0 + 92;
    if (s.app === 1) { x.fillStyle = '#3a3a37'; x.beginPath(); x.roundRect(40, 118, 420, 84, 30); x.fill(); x.font = '500 34px Inter'; x.fillStyle = '#d8d6cf'; x.fillText('Is it ready yet?', 72, 172); x.fillStyle = '#2c6b4b'; x.beginPath(); x.roundRect(40, y0 + 16, CW - 80, 128, 34); x.fill(); }
    if (s.bad) { x.font = '500 35px Inter'; x.fillStyle = '#f09aa5'; x.fillText(BAD.slice(0, s.bad), 58, ty - 4); } else if (s.n < 3) dashed(x, 40, y0, CW - 80, 150);
    if (s.n) { x.font = '600 54px Inter'; x.fillStyle = '#f4f3ee'; x.fillText(GOOD.slice(0, s.n).join(' '), 64, ty + 4); }
    if (!s.app) { x.fillStyle = s.sent ? '#3f9b6b' : s.n > 2 ? '#2d78e8' : '#3a3a37'; x.beginPath(); x.roundRect(CW - 230, 400, 190, 66, 18); x.fill(); x.font = '600 33px Inter'; x.textAlign = 'center'; x.fillStyle = '#fff'; x.fillText(s.sent ? 'Sent' : 'Send', CW - 135, 445); x.textAlign = 'left'; }
  } });
const hero = new Actor('hero', { on, y: 0, z: -40 });

// ---- 1. "Stop typing your emails." ----
const tSlam = at('typing'), KEYS = [...'QWERTYUIOP'].map((c, i) => keycap('k' + c, c, { on, x: (i - 4.5) * 74, y: 32, z: 30 }));
hero.act('type', -.1, { dur: tSlam - .16 }); hero.slam(tSlam); crumbs(tSlam, 0, Y(1245), { n: 46, spread: 700 });
KEYS.forEach((k, i) => k.toss(tSlam + .012 * Math.abs(i - 4.5), (i - 4.5) * 330, 1150 + 260 * ((i * 7) % 4), { spin: .5 + .2 * (i % 3), vz: 260 * (i % 3), kind: i ? 'step' : 'throw' }));
const mess = chip('mess', 'Hi Anan, sorry fro the dleay…', { size: 36, bg: '#6e2a35', fg: '#ffd3d9', on: WORLD, x: -120, y: Y(CY + 58), z: -150 }); mess.from(tDrop, 'mail').fall(tDrop, { up: 250, spin: .09 }); mail.shake(tDrop, .8);
hero.act('look', tDrop, { dur: .3, side: -1 }); hero.act('look', tDrop + .32, { dur: .26, side: 1 }); hero.act('shrug', tDrop + .56, { dur: .26 });

// ---- 2. "Hold one key": the key is huge, the email is knocked back and small ----
const tKey = at('one'), tHold = at('key'), tLet = at('types') - .1, big = keycap('ctrl', 'ctrl', { w: 520, h: 230, size: 104, on: WORLD, x: 0, y: Y(-260), z: -20, down: t => cl((t - tHold) / .06) * cl((tLet - t) / .1) });
hero.act('up', tKey - .42, { dur: .32 }); hero.hop(tKey + .02, { x: -345, s: 1.15 }, { dur: .2, h: 60, mass: .2, kind: 'dodge' }); big.hop(tKey, { on, x: 0, y: 115 }, { dur: .36, h: 60, spin: 1, mass: 1.5, kind: 'drop' }); crumbs(tKey, 0, Y(1255), { n: 60, spread: 620 });
mail.hop(tKey + .34, { y: Y(570), s: .5 }, { dur: .3, h: 40, mass: .2, kind: 'step' });
hero.hop(tHold + .02, { on: big.top, x: 0, y: -14, z: -20, s: 1.4 }, { dur: .19, h: 90, mass: .6, kind: 'press' }); big.shake(tHold + .02, .8, 'press'); hero.act('press', tHold + .03, { dur: .42 }); box.listen(tHold + .04, tLet);

// ---- 3. "and just talk": the words fill the whole frame ----
const tTalk = at('talk'), good = { bg: '#efede6' }, um = { bg: '#8c2f3f', fg: '#ffdfe3' }, SAY = [['uh', -400, 520, um], [GOOD[0], -345, 690, good], ['like', 395, 520, um], [GOOD[1], 330, 690, good], ['so', 400, 840, um], [GOOD[2], -345, 860, good], ['um', -400, 1030, um]];
const words = SAY.map(([s, x, py, c], i) => { const land = tTalk - .28 + .14 * i, p = chip('w' + i, s, { size: i % 2 ? 62 : 72, ...c, on: WORLD, x: 0, y: Y(790), z: -10, s: .1 }); p.from(land - .3, 'hero'); p.hop(land, { x, y: Y(py), z: 20 + 8 * i, s: 1 }, { dur: .3, h: 90, spin: i % 2 ? .5 : -.5, mass: .15, kind: i === 2 ? 'say' : 'step' }); return p; });
hero.act('talk', tTalk - .5, { dur: tLet - tTalk + .36 });

// ---- 4. "Claude throws out every um" ----
const team = crowd(10, on), tOut = [at('throws'), at('out'), at('every'), at('um')], filler = [words[0], words[2], words[4], words[6]]; team.come(at('Claude'));
[[4, -400, 520], [7, 395, 520], [8, 400, 840], [1, -400, 1030]].forEach(([i, x, py], q) => { const a = team.list[i], t = tOut[q], home = a.last.x, side = x < 0 ? -1 : 1; a.hop(t - .02, { on: WORLD, x: x - side * 135, y: Y(py) - 45, z: 70, s: .62 }, { dur: q === 3 ? .24 : .2, h: 110, mass: .1, kind: 'step' }); a.strike(t, side, 'kick'); filler[q].toss(t, q === 3 ? 330 : side * 2600, q === 3 ? 700 : 900, { spin: 1.2, vz: q === 3 ? 6200 : 300, g: q === 3 ? 900 : 4200, kind: 'throw' }); a.hop(t + .42, { on, x: home, y: 0, z: -60, s: .42 }, { dur: .3, h: 60, mass: .1, kind: 'step' }); });

// ---- 5. "and types the clean sentence for you": the email comes back big, its empty place is filled ----
mail.hop(at('types') - .04, { y: Y(CY - 20), s: 1.06 }, { dur: .3, h: 60, mass: .3, kind: 'grow' });
const slotX = [-280, 0, 280]; [1, 3, 5].forEach((w, i) => { words[w].hop(put[i], { x: slotX[i], y: Y(CY + 25), z: -165, s: .82 }, { dur: .26, h: 70, mass: .4, kind: 'fit' }); words[w].into = 'mail'; words[w].gone = put[i] + .001; mail.shake(put[i], .5, 'fit'); });
hero.hop(at('types') - .02, { on, x: -300, y: 0, z: -40 }, { dur: .24, h: 120, mass: .5 }); big.sink(at('types') + .26, .24); hero.act('point', at('clean') - .05, { dur: .5, side: 1 });
const you = cursor('you', 'You', { on: WORLD, x: 660, y: Y(1130) }); you.slide(tSend - .5, tSend - .1, { x: 345, y: Y(CY + 170) }); you.slide(tSend - .07, tSend, { y: Y(CY + 178), s: .9 }); you.shake(tSend, .3, 'click'); you.slide(tSend + .06, tSend + .14, { s: 1 }); you.slide(tSend + .2, tSend + .55, { x: 760, y: Y(1130) }); hero.act('cheer', tSend + .03, { dur: .36 }); team.wave(tSend);

// ---- 6. "It works in almost any app": one card becomes a wall of nine, then every app lights up ----
mail.flip(flips[0], .3, 1); hero.act('push', flips[0] - .3, { dur: .4, side: 1 }); mail.flip(flips[1], .3, 1); mail.hop(flips[1] + .22, { y: Y(690), s: .36 }, { dur: .2, h: 0, mass: .2, kind: 'step' });
const wall = [0, 1, 2, 3, 5, 6, 7, 8].map((c, i) => { const p = card('app' + i, { w: 324, h: 180, z: -185, on: WORLD, x: 0, y: Y(690), s: .3, color: '#2a2a28', state: t => +(t >= flips[2] + .035 * i - .1), draw: (x, lit) => tile(x, APPS[i + 1], lit, 324, 180) }), land = flips[1] + .3 + .04 * i; p.from(land - .24, 'mail'); p.hop(land, { x: (c % 3 - 1) * 345, y: Y(500 + 190 * Math.floor(c / 3)), s: 1 }, { dur: .24, h: 60, mass: .1, kind: i ? 'step' : 'deal' }); p.flip(flips[2] + .035 * i, .2, i % 2 ? 1 : -1); return p; }); HITS.forEach(h => { if (/^app[1-7]$/.test(h.who)) h.kind = 'step'; });
mail.flip(flips[2], .24, 1); hero.act('happy', flips[1] + .3, { dur: .3 }); hero.hop(at('any') + .02, { x: -60 }, { dur: .2, h: 70, mass: .3 }); hero.act('cheer', flips[2] + .02, { dur: .4 });
box.type(flips[0], 'Team chat').type(flips[1], 'Any app').type(at('free'), 'Free plan');

// ---- 7. "and it's on the free plan": a huge block, the wall falls ----
const tFree = at('free'), free = card('free', { w: 860, h: 400, d: 110, r: 48, color: '#2f9e62', glow: .2, float: .2, on: WORLD, x: 0, y: Y(-320), z: -90, draw: x => { x.font = '700 250px Figtree'; x.textAlign = 'center'; x.fillStyle = '#fff'; x.fillText('FREE', 430, 288); } });
hero.hop(at("it's") - .02, { x: -400, z: 40, s: .8 }, { dur: .26, h: 100, mass: .4, kind: 'dodge' }); hero.act('up', at("it's") + .02, { dur: .34 }); free.hop(tFree, { on, y: 200 }, { dur: .3, h: 0, mass: 1.8, kind: 'drop' }); mail.fall(tFree + .01, { up: 700, spin: .05, kind: 'step' }); wall.forEach((p, i) => p.fall(tFree + .012 * i, { up: i < 3 ? 180 : 500 + 200 * ((i * 5) % 4), spin: .04 + .03 * (i % 3), kind: 'step' })); crumbs(tFree, 0, Y(1255), { n: 110, spread: 900, up: 700 });
hero.act('strain', tFree, { dur: .16 }); hero.hop(tFree + .5, { on: free.top, x: 0, y: 0, z: -80, s: 1.35 }, { dur: .28, h: 130, spin: 1, mass: .7 }); hero.act('cheer', tFree + .56, { dur: 1 }); team.wave(tFree + .5);
run(box, total);
