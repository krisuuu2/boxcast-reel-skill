# sheet.py: labelled contact sheets, the way to LOOK at a scene. The words spoken so far are printed over each picture.
#   python sheet.py stills <scene dir> <t1,t2,...> <out.jpg> [cols=8] [w=240]        pictures made by render.mjs --at=<the same times>
#   python sheet.py video <file.mp4> <words.json> <fps> <t0> <t1> <out.jpg> [cols=9] [w=215]
import json, pathlib, subprocess, sys, numpy as np
from PIL import Image, ImageDraw, ImageFont
a = [x for x in sys.argv[1:] if '=' not in x]; k = dict(x.split('=') for x in sys.argv[1:] if '=' in x); W = int(k.get('w', 240 if a[0] == 'stills' else 215)); H = W * 16 // 9; C = int(k.get('cols', 8 if a[0] == 'stills' else 9))
if a[0] == 'stills': d = pathlib.Path(a[1]); T = [float(x) for x in a[2].split(',')]; words = d / 'words.json'; out = a[3]; im = [Image.open(d / f'out/stills/f_{i + 1:05d}.jpg').resize((W, H), Image.LANCZOS) for i in range(len(T))]
else:
    f, words, fps, t0, t1, out = a[1], a[2], float(a[3]), float(a[4]), float(a[5]), a[6]
    n, d = map(int, subprocess.run(['ffprobe', '-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=avg_frame_rate', '-of', 'csv=p=0', f], capture_output=True, text=True, check=True).stdout.strip().strip(',').split('/')); src = n / d; i0 = round(t0 * src)
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-ss', f'{max(0, (i0 - .5) / src):.5f}', '-t', str(t1 - t0 + .1), '-i', f, '-vf', f'scale={W}:{H}', '-fps_mode', 'passthrough', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], capture_output=True, check=True).stdout
    q = np.frombuffer(raw, np.uint8).reshape(-1, H, W, 3); N = [round(i * src / fps) for i in range(int(round((t1 - t0) * fps, 6)))]; N = [i for i in N if i < len(q)]; im = [Image.fromarray(q[i]) for i in N]; T = [(i0 + i) / src for i in N]   # exact frames: ffmpeg's fps filter shows pictures up to one step too early
words = json.loads(pathlib.Path(words).read_text(encoding='utf8')); R = -(-len(im) // C); s = Image.new('RGB', (C * (W + 4), R * (H + 24)), (30, 30, 30)); d = ImageDraw.Draw(s)
try: F = ImageFont.truetype('arialbd.ttf', max(12, W // 17))
except OSError: F = ImageFont.load_default()
for i, (q, t) in enumerate(zip(im, T)): x, y = i % C * (W + 4), i // C * (H + 24); s.paste(q, (x, y + 22)); d.text((x + 3, y + 3), f"{t:.2f} {' '.join([w['w'] for w in words if w['t0'] <= t + .02][-3:])}"[:W // 8], font=F, fill=(255, 230, 90))
s.save(out, quality=88); print(out, s.size)
