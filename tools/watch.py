# watch.py: measures a finished reel next to the numbers of the reference.   python watch.py <reel.mp4> [skip_top=430]
#   moving = share of frames where the picture under the caption changes; jumps = single frames that differ far more than both neighbours (a cut or a pop)
import subprocess, sys, numpy as np
top = int(sys.argv[2]) if len(sys.argv) > 2 else 430; w, h = 108, (1920 - top) // 10
f = np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', sys.argv[1], '-vf', f'crop=1080:{h * 10}:0:{top},scale={w}:{h}:flags=area,format=gray', '-f', 'rawvideo', '-'], capture_output=True, check=True).stdout, np.uint8).reshape(-1, h, w).astype(np.float32)
d = np.abs(np.diff(f, axis=0)).mean((1, 2)); j = [i for i in range(2, len(d) - 2) if d[i] > 6 and d[i] > 3 * max(d[i - 1], d[i + 1])]
far = [np.abs(f[i + 180] - f[i]).mean() for i in range(0, len(f) - 180, 30)]; mv, ch, df = 100 * (d > .03).mean(), d.mean(), float(np.median(far)) if far else 99
print(f'{len(f)} frames | moving {mv:.0f} % | mean change {ch:.2f} | after 3 s the picture differs by {df:.0f} | jumps {[round((i + 1) / 60, 2) for i in j]}')
# limits: about 60 to 70 % of what the reference reel measures (99 %, 3.91, 25, 2 jumps in 52 s)
bad = [m for c, m in ((mv < 97, 'the picture stands still at times'), (ch < 2.4, f'mean change {ch:.2f}, 2.4 is needed: bigger moves, bigger things, more changes of size'), (df < 17, f'the picture differs by only {df:.0f} after 3 s, 17 is needed: change the set more often'), (len(j) > 1 + len(f) / 1500, 'too many one-frame jumps')) if c]
for m in bad: print('FAIL:', m)
sys.exit(1 if bad else 0)
