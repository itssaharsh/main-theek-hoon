# Makes the small noises of the game out of nothing: no samples. uv run --no-project --with numpy --with scipy python art/sounds.py
import os, subprocess, numpy as np
from scipy.signal import butter, sosfilt, fftconvolve
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../public/sound'); SR = 24000; rng = np.random.default_rng(3); db = lambda g: 10 ** (g / 20)
def filt(x, lo, hi, order=2): return sosfilt(butter(order, [lo, hi], 'band', fs=SR, output='sos'), x)
def T(d): return np.arange(int(d * SR)) / SR
def pluck(f, d, g=.5):
    n = int(SR / f); b = rng.uniform(-1, 1, n); b = np.convolve(b, np.ones(3) / 3, 'same'); y = np.empty(int(d * SR)); y[:n] = b
    for i in range(n, len(y), n): s = y[i - n:i]; m = .996 * .5 * (s + np.roll(s, 1)); y[i:i + n] = m[:len(y) - i]
    return g * y * np.minimum(1, (len(y) - np.arange(len(y))) / (.05 * SR))
def boom(d=1.1): t = T(d); return (np.sin(2 * np.pi * (48 * t + 9 * (1 - np.exp(-t * 14)))) * np.exp(-t * 4.5) + .35 * filt(rng.standard_normal(len(t)), 60, 900) * np.exp(-t * 22))
def stab(f0, d=.9):
    t = T(d); y = sum(2 * ((f0 * r * t) % 1) - 1 for r in (1, 1.0595, 1.4983, 2, 2.119)) / 5; return filt(y, 120, 2600) * np.exp(-t * 4) * np.minimum(1, t * 200) + .9 * boom(d)
def sting(): y = np.zeros(int(2.4 * SR)); [np.add.at(y, np.arange(len(s)) + int(a * SR), s) for a, s in ((0, stab(146)), (.36, stab(146)), (.72, stab(123, 1.4)))]; return y
def sweep(a, b, d): t = T(d); return t, 2 * np.pi * np.cumsum(a * (b / a) ** (t / d)) / SR
def whoosh(d): t = T(d); return filt(rng.standard_normal(len(t)), 300, 3500) * np.sin(np.pi * t / d) ** 2
def thud(): t = T(.45); return np.sin(2 * np.pi * (70 * t + 6 * (1 - np.exp(-t * 30)))) * np.exp(-t * 11) + .5 * filt(rng.standard_normal(len(t)), 80, 700) * np.exp(-t * 26)
def pillow(): t = T(.35); w = whoosh(.28) * .5; p = filt(rng.standard_normal(len(t)), 120, 1300) * np.exp(-t * 17); return np.concatenate([w, p * 1.6 + .6 * np.sin(2 * np.pi * 85 * t) * np.exp(-t * 16)])
def drop():  # the floor cracks, falls a metre and lands
    y = np.zeros(int(1.1 * SR))
    for a in (0, .05, .13): k = T(.07); y[int(a * SR):int(a * SR) + len(k)] += filt(rng.standard_normal(len(k)), 700, 4200) * np.exp(-k * 60) * .9
    t, ph = sweep(620, 170, .38); s = np.sin(ph) * .22 * np.sin(np.pi * t / .38) ** .5; y[int(.18 * SR):int(.18 * SR) + len(s)] += s; k = thud(); y[int(.55 * SR):int(.55 * SR) + len(k)] += k * 1.1; return y
def fall(d=2.3): t, ph = sweep(1500, 210, d); return np.sin(ph + 2.2 * np.sin(2 * np.pi * 6.5 * t)) * (1 - t / d) ** .8 * np.minimum(1, t * 30) * .5
def hearts(): y = np.zeros(int(1.3 * SR)); [np.add.at(y, np.arange(int(.7 * SR)) + int(a * SR), (np.sin(2 * np.pi * f * T(.7)) + .3 * np.sin(2 * np.pi * 2.76 * f * T(.7))) * np.exp(-T(.7) * 7)) for a, f in ((0, 1319), (.09, 1568), (.18, 2093), (.3, 2637))]; return y * .3
def tick(): t = T(.05); return filt(rng.standard_normal(len(t)), 1500, 5000) * np.exp(-t * 130)
def pop(f, d=.07): t = T(d); return np.sin(2 * np.pi * (f * t + f * 2.2 * t * t)) * np.sin(np.pi * t / d) ** .6 * np.exp(-t * 14)
def cards():  # the four replies come up
    y = np.zeros(int(.4 * SR)); [np.add.at(y, np.arange(int(.07 * SR)) + int(i * .075 * SR), pop(f)) for i, f in enumerate((440, 523, 659, 784))]; return y
def hover(): return pop(587, .05) * .8
def pick(): y = np.zeros(int(.2 * SR)); a = tick(); b = pop(988, .1); y[:len(a)] += a * .8; y[int(.02 * SR):int(.02 * SR) + len(b)] += b; return y
def ring():  # a small room around it
    ir = rng.standard_normal(int(.6 * SR)) * np.exp(-6.9 * T(.6) / .6); ir = filt(ir, 150, 5000); return ir / np.sqrt((ir ** 2).sum())
def knock(): y = np.zeros(int(.7 * SR)); k = thud(); [np.add.at(y, np.arange(len(k)) + int(a * SR), k) for a in (0, .22)]; return y
for name, f, g in (('drop', drop, 0), ('pillow', pillow, 0), ('hearts', hearts, -2), ('tick', tick, -8), ('pick', pick, -8), ('fall', fall, -6), ('sting', sting, -2), ('knock', knock, -4)):
    y = f(); y = np.concatenate([y, np.zeros(int(.5 * SR))]); y = y + .22 * fftconvolve(y, ring())[:len(y)]; y *= .9 * db(g) / np.abs(y).max()
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', '-c:a', 'libmp3lame', '-q:a', '4', f'{OUT}/{name}.mp3'], input=y.astype(np.float32).tobytes(), check=True)
