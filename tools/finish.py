# finish.py: frames + voiceover + a sound for every hit -> <scene dir>/out/reel.mp4 (1080x1920, 60 fps, -14 LUFS)
#   python finish.py <scene dir> sound=1     only the sound, before anything is drawn -> out/mix_raw.wav
#   python finish.py <scene dir> [music=<file>] [sfx=<folder with land.wav, drop.wav, click.wav ...>] [fx_db=-4]
# The sounds are made here from sine waves and noise (free to use). They follow out/hits.json, so they always sit on the picture. No whooshes on purpose.
import json, pathlib, re, subprocess, sys, wave, numpy as np
D = pathlib.Path(sys.argv[1]); K = dict(a.split('=', 1) for a in sys.argv[2:]); O = D / 'out'; SR = 48000; rng = np.random.default_rng(7)
def dec(p, ch=2): return np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', str(p), '-ac', str(ch), '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout, np.float32).reshape(-1, ch).astype(np.float64)
def tone(f0, f1, dur, decay, noise=0, cut=.2):   # a falling sine with a short burst of soft noise
    n = int(dur * SR); t = np.arange(n) / SR; f = f1 + (f0 - f1) * np.exp(-t * 40); s = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * decay)
    if noise: w = rng.standard_normal(n); y = np.zeros(n); a = 0.0
    if noise:
        for i in range(min(n, int(.05 * SR))): a += cut * (w[i] - a); y[i] = a
        s = s + noise * y * np.exp(-t * 90)
    s *= np.minimum(1, t / .0015) * np.minimum(1, (dur - t) / .01); return s / np.abs(s).max()
# ---- the sounds: every kind of move has its own. All made here from tones, no recordings, so the skill has nothing to license ----
def modal(fs, d, dur, amps=None, hit=.25, bend=0):      # a struck body: wood, steel, glass, bell = which tones ring and for how long
    t = np.arange(int(dur * SR)) / SR; s = sum((amps[i] if amps else 1 / (i + 1)) * np.sin(2 * np.pi * f * (t + bend * t * t)) * np.exp(-t * (d * (1 + .35 * i))) for i, f in enumerate(fs)); s = s + hit * np.random.default_rng(3).normal(size=len(t)) * np.exp(-t * 260)
    s *= np.minimum(1, t / .0012) * np.minimum(1, (dur - t) / .012); return s / np.abs(s).max()
def seq(*parts):                                       # several sounds one after another: (start in s, sound, level)
    n = max(int(a * SR) + len(b) for a, b, _ in parts); s = np.zeros(n)
    for a, b, g in parts: k = int(a * SR); s[k:k + len(b)] += g * b
    return s / np.abs(s).max()
HZ = lambda n: 440 * 2 ** ((n - 69) / 12); bell = lambda n, d=7, dur=.6: modal([HZ(n), 2 * HZ(n), 3.01 * HZ(n), 4.1 * HZ(n)], d, dur, [1, .4, .18, .08], .05); PENTA = [60, 62, 64, 67, 69, 72, 74, 76, 79, 81, 84]
wood = lambda f, d=34: modal([f, 2.4 * f, 4.6 * f], d, .16, [1, .5, .25], .5); steel = lambda f, d=9, dur=.5: modal([f, 2.76 * f, 5.4 * f, 8.9 * f], d, dur, [1, .7, .45, .25], .35)
BANK = {'drop': seq((0, tone(150, 44, .34, 13, 1.2, .12), 1), (0, wood(190), .35)), 'slam': seq((0, tone(180, 42, .42, 10, 1.8, .25), 1), (0, steel(140, 12, .4), .22), (.05, tone(90, 50, .25, 16), .4)), 'land': tone(210, 95, .16, 30, .7, .12), 'press': tone(260, 120, .12, 42, 1.4, .4), 'click': seq((0, tone(1900, 1300, .04, 120, 1.2, .7), 1), (.055, tone(1500, 1100, .03, 140, 1, .6), .5)), 'kick': seq((0, tone(330, 120, .16, 30, 1.4, .3), 1), (0, wood(520), .35)), 'pop': tone(420, 780, .09, 45), 'flip': seq((0, tone(300, 180, .09, 55, 2.2, .45), 1), (.045, wood(700, 50), .5)), 'swallow': seq((0, tone(420, 110, .16, 24), 1), (.13, tone(240, 70, .16, 22), .8)),
        'rise': seq((0, tone(190, 380, .15, 14), .8), (.12, tone(240, 110, .14, 30), 1)), 'duck': tone(380, 150, .18, 14), 'throw': tone(340, 880, .13, 20, .4), 'burst': seq(*[(.03 * i, bell(n, 9, .5), 1 - .12 * i) for i, n in enumerate([60, 64, 67, 72])], (0, tone(170, 55, .25, 16, 1, .2), .9)), 'form': seq((0, bell(67, 9, .4), 1), (.05, bell(72, 8, .5), .8)), 'clap': seq((0, wood(900, 60), 1), (.012, wood(640, 46), .9), (0, tone(170, 60, .22, 18), .8)),
        'stamp': seq((0, tone(230, 58, .2, 20, 2, .5), 1), (.01, wood(330, 30), .7)), 'crash': seq((0, tone(160, 40, .5, 9, 2, .3), 1), *[(.03 + .055 * i, steel(520 + 170 * (i * 5 % 7), 13, .35), .5 - .05 * i) for i in range(7)], *[(.1 + .09 * i, wood(400 + 90 * i), .4) for i in range(4)]), 'hammer': seq((0, steel(620, 6, .8), 1), (0, tone(200, 60, .2, 20, 1.5, .4), .9)), 'clang': seq((0, steel(330, 8, .6), 1), (0, tone(170, 55, .25, 16), .9)), 'clink': steel(1500, 16, .3), 'crack': seq((0, wood(1100, 70), 1), (0, steel(880, 12, .4), .6), (.01, tone(160, 60, .2, 20), .7)),
        'ding': seq((0, bell(79, 7, .7), 1), (.07, bell(84, 6, .7), .8)), 'note': bell(72, 9, .45), 'count': seq((0, wood(1250, 60), 1), (0, bell(72, 14, .25), .5)), 'alarm': seq(*[(.13 * i, tone(620, 610, .1, 6, 3), 1) for i in range(2)]), 'trap': seq((0, wood(500), .7), (.03, tone(600, 60, .55, 5, .8), 1), (.5, tone(120, 40, .3, 14, 1, .2), .9)), 'unison': seq(*[(0, bell(n, 4, 1.1), .8) for n in (60, 64, 67, 72, 79)], (0, tone(150, 44, .4, 10, 1.2, .15), 1.2)), 'sag': tone(300, 130, .28, 9, 1), 'slap': seq((0, wood(760, 60), 1), (0, tone(260, 110, .12, 36, 1.5, .5), .9)), 'deal': wood(980, 80), 'paper': seq((0, wood(1900, 120), .7), (.03, wood(1500, 110), .5), (.07, wood(1700, 120), .4)), 'gift': seq((0, tone(420, 780, .09, 45), 1), (.05, bell(76, 12, .35), .5)), 'snap': seq((0, wood(1300, 90), 1), (0, bell(67, 12, .3), .5)), 'bounce': tone(180, 520, .26, 10, 1.4), 'bubble': seq((0, tone(300, 620, .08, 40), .8), (.07, tone(420, 860, .09, 38), 1)), 'groan': tone(120, 85, .3, 9, 2.5)}
USE = {'grow': ('rise', -8), 'drop': ('drop', 0), 'slam': ('slam', 0), 'land': ('land', -4), 'dodge': ('land', -10), 'set': ('land', -4), 'stand': ('land', -8), 'swap': ('rise', -11), 'press': ('press', -5), 'push': ('press', -6), 'click': ('click', -3), 'kick': ('kick', -3), 'throw': ('throw', -11), 'say': ('pop', -9), 'pop': ('pop', -5), 'crowd': ('pop', -6), 'wave': ('gift', -10), 'fit': ('snap', -6), 'hit': ('slap', -4), 'slap': ('slap', -3), 'knock': ('land', -10), 'wobble': ('sag', -13), 'fall': ('duck', -10), 'shrink': ('duck', -12), 'swallow': ('swallow', -4), 'flip': ('flip', -3), 'burst': ('burst', -5), 'form': ('form', -7), 'rise': ('rise', -8), 'duck': ('duck', -11), 'clap': ('clap', -2), 'lift': ('throw', -9), 'weight': ('groan', -8), 'catch': ('gift', -6), 'gift': ('gift', -6), 'door': ('pop', -5), 'deal': ('deal', -7), 'sag': ('sag', -7), 'snap': ('snap', -5), 'ding': ('ding', -9), 'note': ('note', -8), 'stamp': ('stamp', 0), 'crash': ('crash', 1), 'crack': ('crack', -1), 'salute': ('land', -3), 'count': ('count', -5), 'trap': ('trap', 0), 'alarm': ('alarm', -11), 'clink': ('clink', -12), 'hammer': ('hammer', -1), 'clang': ('clang', -5), 'bounce': ('bounce', -5), 'paper': ('paper', -8), 'bubble': ('bubble', -6), 'unison': ('unison', 1)}
if 'sfx' in K: BANK.update({p.stem: dec(p, 1)[:, 0] for p in pathlib.Path(K['sfx']).glob('*.*')})
def phone(s, want=.13):      # a phone plays nothing below about 300 Hz: give deep sounds overtones until they can be heard there, then make all sounds equally loud, so USE sets the level
    hp = lambda x: np.fft.irfft(np.fft.rfft(x) / (1 + (320 / np.maximum(np.fft.rfftfreq(len(x), 1 / SR), 1)) ** 6), len(x)); r = lambda x: np.sqrt((x[:int(.12 * SR)] ** 2).mean()); y = hp(np.tanh(6 * s)); g = max(0, want - r(hp(s))) / (r(y) + 1e-9); s = s + min(g, .9) * y
    return s * want / (r(hp(s)) + 1e-9)
BANK = {k: phone(v) for k, v in BANK.items()}
hits, words = json.loads((O / 'hits.json').read_text()), json.loads((D / 'words.json').read_text(encoding='utf8')); fr = sorted((O / 'frames').glob('f_*.jpg')); total = words[-1]['t1'] + .75 if 'sound' in K else len(fr) / 60
miss = [i for i, p in enumerate(fr, 1) if int(p.stem[2:]) != i]; assert 'sound' in K or fr and not miss, f'frames are missing from number {miss[:1]}: render the rest first'
vo = dec(D / 'vo.mp3'); n = int(total * SR); mix = np.zeros((n, 2)); mix[:min(n, len(vo))] = vo[:n]; lvl = np.sqrt((vo[np.abs(vo[:, 0]) > .02] ** 2).mean()); fx = np.zeros((n, 2)); last = {}
step = {}      # 'note' and 'count' climb a scale when they come in a row
for h in hits:
    if h['kind'] not in USE: continue
    s, db = USE[h['kind']]; t = h['t']
    if t < 0 or t - last.get(s, -9) < .06: continue
    w = BANK[s]
    if s in ('note', 'count') and 'sfx' not in K: step[s] = step.get(s, -1) + 1 if t - last.get(s, -9) < .9 else 0; r = 2 ** ((PENTA[min(step[s], 10)] - 60) / 12); w = np.interp(np.arange(0, len(w), r), np.arange(len(w)), w)
    last[s] = t; w = w * 10 ** (db / 20) * (.6 + .4 * min(1.5, h['mass'])); i = int(t * SR); e = min(n, i + len(w)); q = max(-1, min(1, h.get('x', 0) / 600)) * .55; fx[i:e] += w[:e - i, None] * np.array([1 - max(0, q), 1 + min(0, q)])
rt = np.random.default_rng(5); tail = rt.normal(size=(int(.42 * SR), 2)) * np.exp(-np.arange(int(.42 * SR)) / SR * 13)[:, None]; tail = np.cumsum(tail, 0) * .02 + tail * .3; tail -= tail.mean(0); tail /= np.sqrt((tail ** 2).sum(0)); L = 1 << int(np.ceil(np.log2(n + len(tail))))      # a small room, so the sounds sit in the picture
fx += .16 * np.fft.irfft(np.fft.rfft(fx, L, axis=0) * np.fft.rfft(tail, L, axis=0), L, axis=0)[:n]
mix += fx * lvl * 10 ** ((float(K.get('fx_db', -4)) + 12) / 20)
if 'music' in K: m = dec(K['music']); m = np.tile(m, (n // len(m) + 1, 1))[:n]; mix += m * lvl * 10 ** (-20 / 20) / (np.sqrt((m ** 2).mean()) + 1e-9)
raw = O / 'mix_raw.wav'
with wave.open(str(raw), 'wb') as f: f.setnchannels(2); f.setsampwidth(2); f.setframerate(SR); f.writeframes((np.clip(mix * .5, -1, 1) * 32767).astype('<i2').tobytes())
if 'sound' in K: ev = sorted({h['kind'] for h in hits} - set(USE) - {'step'}); print(raw, f'{total:.1f} s, sounds:', len(last), 'kinds used,', 'moves without a sound:', ev or 'none'); sys.exit()
ln = 'loudnorm=I=-14:TP=-1.5:LRA=11'; e = subprocess.run(['ffmpeg', '-hide_banner', '-i', str(raw), '-af', ln + ':print_format=json', '-f', 'null', '-'], capture_output=True, text=True).stderr; j = json.loads(re.search(r'\{[^{}]*"input_i"[^{}]*\}', e).group(0))
af = f"{ln}:measured_I={j['input_i']}:measured_TP={j['input_tp']}:measured_LRA={j['input_lra']}:measured_thresh={j['input_thresh']}:offset={j['target_offset']}:linear=true,aresample=48000,alimiter=limit=.72:attack=2:release=40:level=0"   # the limiter keeps hard hits from crackling after the AAC export
# same colours, but zscale is about ten times faster; not every ffmpeg has it
vf = ('zscale=matrixin=470bg:rangein=full:matrix=709:range=limited:dither=none' if ' zscale ' in subprocess.run(['ffmpeg', '-v', 'error', '-filters'], capture_output=True, text=True).stdout else 'scale=in_range=pc:out_range=tv:in_color_matrix=bt601:out_color_matrix=bt709:flags=bilinear+accurate_rnd+full_chroma_int') + ',format=yuv420p'
out = O / 'reel.mp4'; subprocess.run(['ffmpeg', '-v', 'error', '-y', '-framerate', '60', '-i', str(O / 'frames/f_%05d.jpg'), '-i', str(raw), '-af', af, '-vf', vf, '-c:v', 'libx264', '-crf', '16', '-preset', 'faster', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-c:a', 'aac', '-b:a', '192k', '-ar', '48000', '-movflags', '+faststart', '-shortest', str(out)], check=True)
px = lambda f: np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', str(f), '-vf', 'crop=100:100:40:40', '-frames:v', '1', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], capture_output=True, check=True).stdout, np.uint8).reshape(-1, 3).mean(0); c0, c1 = px(fr[0]), px(out)
if np.abs(c0 - c1).max() > 1.6: print(f'WARNING: the background changed colour in the export: {c0.round(1)} -> {c1.round(1)}')
p = json.loads(subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'stream=codec_type,duration,width,height', '-of', 'json', str(out)], capture_output=True, text=True).stdout)['streams']; print(out, [(s['codec_type'], round(float(s['duration']), 2)) for s in p], f'{len(hits)} moves with the small ones, {out.stat().st_size / 1e6:.1f} MB')
