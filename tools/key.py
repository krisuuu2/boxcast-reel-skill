# key.py: a green-screen video -> numbered cut-out pictures (0001.webp ...) for presenter(), clean edge, no green light on the skin
#   python key.py <video> <out folder> [fps=25]
import sys, pathlib, subprocess, numpy as np
from concurrent.futures import ThreadPoolExecutor
from PIL import Image, ImageFilter
V, OUT, S = sys.argv[1], pathlib.Path(sys.argv[2]), 960; FPS = next((a[4:] for a in sys.argv[3:] if a.startswith('fps=')), '25')
def one(i, buf):
    im = np.frombuffer(buf, np.uint8).reshape(S, S, 3).astype(np.float32) / 255; r, g, b = im[..., 0], im[..., 1], im[..., 2]
    a = 1 - np.clip((g - np.maximum(r, b) - .07) / .27, 0, 1); a = np.asarray(Image.fromarray((a * 255).astype(np.uint8)).filter(ImageFilter.MinFilter(3)).filter(ImageFilter.GaussianBlur(.9)), np.float32) / 255
    a = np.clip((a - .12) / .8, 0, 1); rgb = np.stack([r, np.minimum(g, np.maximum(r, b) * .55 + .45 * (r + b) / 2), b], -1); rgb[(a > .01) & (a < .98)] *= .9
    Image.fromarray((np.dstack([rgb, a]) * 255).clip(0, 255).astype(np.uint8), 'RGBA').save(OUT / f'{i:04d}.webp', quality=92, method=0); return (a > .5).mean()
OUT.mkdir(parents=True, exist_ok=True); k = S * S * 3; todo, seen = [], []
p = subprocess.Popen(['ffmpeg', '-v', 'error', '-i', V, '-vf', f"fps={FPS},crop='min(iw,ih)':'min(iw,ih)',scale={S}:{S}", '-pix_fmt', 'rgb24', '-f', 'rawvideo', '-'], stdout=subprocess.PIPE)
with ThreadPoolExecutor(3) as ex:
    while len(buf := p.stdout.read(k)) == k:
        todo.append(ex.submit(one, len(seen) + len(todo) + 1, buf))
        if len(todo) > 8: seen.append(todo.pop(0).result())
seen += [f.result() for f in todo]
assert seen, 'no pictures came out of the video'
print(len(seen), 'pictures ->', OUT, f'| the person fills {np.mean(seen):.0%} of the picture'); assert .05 < np.mean(seen) < .9, 'this does not look like a person in front of a green screen'
