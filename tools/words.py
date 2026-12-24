# words.py: a voiceover -> words.json, the clock of the whole reel: [{"w": "Stop", "t0": 0.08, "t1": 0.31}, ...]
#   python words.py <vo.mp3> <words.json> [language=en]
#   key: ELEVENLABS_API_KEY from the environment, or from the file named in ENV_FILE. The key is sent as a header and never printed.
#   python words.py <any stt.json with word timings> <words.json>     takes ElevenLabs Scribe, Whisper or our own word timings, without a request
import json, os, pathlib, sys, time
src, out = pathlib.Path(sys.argv[1]), pathlib.Path(sys.argv[2]); lang = sys.argv[3] if len(sys.argv) > 3 else 'en'

def key():
    if os.environ.get('ELEVENLABS_API_KEY'): return os.environ['ELEVENLABS_API_KEY']
    f = os.environ.get('ENV_FILE')
    for l in (pathlib.Path(f).read_text(encoding='utf8').splitlines() if f else []):
        if l.startswith('ELEVENLABS_API_KEY='): return l.split('=', 1)[1].strip().strip('"')
    sys.exit('Set ELEVENLABS_API_KEY (or ENV_FILE), or pass a JSON file that already has word timings.')

if src.suffix == '.json': d = json.loads(src.read_text(encoding='utf8'))
else:
    import requests
    s, k = requests.Session(), key()
    for a in range(5):
        try:
            r = s.post('https://api.elevenlabs.io/v1/speech-to-text', headers={'xi-api-key': k}, timeout=60, data={'model_id': 'scribe_v2', 'language_code': lang, 'timestamps_granularity': 'word'}, files={'file': (src.name, src.read_bytes())})
            if r.status_code != 200: sys.exit(f'transcription refused: {r.status_code} {r.text[:200]}')
            d = r.json(); break
        except requests.exceptions.ConnectionError:
            if a == 4: sys.exit('no connection to the transcription service')
            time.sleep(2 * (a + 1))
if isinstance(d, list): d = {'words': [{'text': w['w'], 'start': w['t0'], 'end': w['t1']} if 'w' in w else w for w in d]}   # already in our own format, or a plain list of words
raw = d.get('words') or [w for s in d.get('segments', []) for w in s.get('words', [])]
W = [{'w': (w.get('text') or w.get('word')).strip(), 't0': round(w['start'], 3), 't1': round(w['end'], 3)} for w in raw if w.get('type', 'word') == 'word']
out.write_text(json.dumps(W, ensure_ascii=False, indent=0), encoding='utf8')
print(len(W), 'words,', f"{W[-1]['t1']:.2f} s,", f"{len(W) / W[-1]['t1']:.1f} words/s"); print(' '.join(f"{x['w']}[{x['t0']:.2f}]" for x in W))
