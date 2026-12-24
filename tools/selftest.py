# selftest.py: breaks the example scene on purpose and checks that --qa notices every time.   python selftest.py [first last]
import pathlib, shutil, subprocess, sys, tempfile, concurrent.futures as cf
S = pathlib.Path(__file__).resolve().parents[1]; EX = S / 'examples/quick-write'
CASES = {   # name: (file, old, new, a piece of the message that must appear)
    'a hit off its word': ('scene.js', "big.hop(tKey, {", "big.hop(tKey - .12, {", 'does not hit within'),
    'an object appears in the open': ('scene.js', "x: 660, y: Y(1130) }", "x: 200, y: Y(900) }); you.from(6, null", 'appears in the open'),
    'an object vanishes in the open': ('scene.js', "run(box, total);", "free.gone = 10.9; run(box, total);", 'vanishes in the open'),
    'a one-frame jump': ('scene.js', "hero.act('up', at(\"it's\")", "mail.slide(9.3, 9.31, { y: Y(CY - 180) }); hero.act('up', at(\"it's\")", 'in one frame'),
    'the caption is covered': ('scene.js', "x: 0, y: Y(CY), color", "x: 0, y: Y(CY - 260), color", 'covers the caption'),
    'two moves at once': ('scene.js', "box.type(flips[0]", "hero.hop(flips[0] + .1, {}); hero.hop(flips[0] + .2, {}); box.type(flips[0]", 'starts before the one before it ends'),
    'a prop in the colour of the character': ('scene.js', "color: '#2f9e62'", "color: '#f0b545'", 'nearly the colour'),
    'text too small for a phone': ('scene.js', "x.font = '700 250px Figtree'", "x.font = '700 15px Figtree'", 'cannot be read on a phone'),
    'the set stands still': ('scene.js', "mail.hop(tKey + .34, { y: Y(570), s: .5 }", "mail.hop(tKey + .34, { y: Y(CY), s: 1 }", 'in the same place and size'),
    'no promise': ('beats.json', '"pays": "the empty place in the email"', '"pays": "something else"', 'no promise'),
    'no key word': ('beats.json', '*talk.*', 'talk.', 'mark one key word'),
    'a line too wide': ('beats.json', '"and types the", "*clean* sentence", "for you."', '"and types the *clean* sentence for you."', 'px wide'),
    'the character is hidden': ('scene.js', "run(box, total);", "card('cover', { w: 600, h: 520, z: 120, on: WORLD, x: -120, y: Y(-400) }).hop(tSend, { y: Y(1010) }, { dur: .3 }).fall(tSend + 1, {}); run(box, total);", 'is mostly hidden'),
    'the character is cut off': ('scene.js', "{ x: -400, z: 40, s: .8 }", "{ x: -525, z: 40, s: .8 }", 'is cut off by the edge'),
    'things keep crossing the caption': ('scene.js', "run(box, total);", "[0, 1, 2, 3].forEach(i => card('rain' + i, { w: 200, h: 90, on: WORLD, x: 0, y: Y(-120) }).toss(tTalk - .45 + .22 * i, 0, -1250, { g: 0, spin: 0 })); run(box, total);", 'keep crossing the caption'),
    'the caption is not what is said': ('beats.json', 'your emails.', 'your letters.', 'from the voiceover'),
}
def one(name):
    f, a, b, want = CASES[name]
    with tempfile.TemporaryDirectory() as d:
        d = pathlib.Path(d) / 'scene'; shutil.copytree(EX, d, ignore=shutil.ignore_patterns('out')); src = (d / f).read_text(encoding='utf8'); assert src.count(a) == 1, f'{name}: anchor found {src.count(a)} times'
        (d / f).write_text(src.replace(a, b), encoding='utf8'); r = subprocess.run(['node', str(S / 'tools/render.mjs'), str(d), '--qa'], capture_output=True, text=True, encoding='utf8', cwd=S, timeout=100)
    return name, want in r.stdout and r.returncode == 1, [r.returncode] + r.stdout.strip().splitlines()[-3:]
with cf.ThreadPoolExecutor(3) as ex: res = list(ex.map(one, list(CASES)[int(sys.argv[1]) if len(sys.argv) > 2 else 0:int(sys.argv[2]) if len(sys.argv) > 2 else None]))
for n, ok, tail in res: print('caught ' if ok else 'MISSED ', n, '' if ok else tail)
raise SystemExit(0 if all(r[1] for r in res) else 1)
