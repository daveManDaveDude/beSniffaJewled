"""Small offline instrument workshop. Everything starts as an oscillator or noise."""
from pathlib import Path
import subprocess

import imageio_ffmpeg
import numpy as np
from scipy import signal

ROOT = Path(__file__).resolve().parents[1]
ASSETS = ROOT / 'assets'
WORK = ROOT / 'work'
WORK.mkdir(exist_ok=True)
SR = 44100
TAU = 2 * np.pi
rng = np.random.default_rng(3773)


def clock(length):
    return np.arange(round(length * SR)) / SR


def hz(midi):
    return 440 * 2 ** ((midi - 69) / 12)


def fade(t, attack, decay):
    return -np.expm1(-t / attack) * np.exp(-t / decay)


def filter_sound(x, lo, hi, order=2):
    if lo and hi:
        limits, mode = [lo, hi], 'bandpass'
    elif hi:
        limits, mode = hi, 'lowpass'
    else:
        limits, mode = lo, 'highpass'
    sos = signal.butter(order, limits, btype=mode, fs=SR, output='sos').astype(np.float32)
    return signal.sosfilt(sos, x.astype(np.float32, copy=False), axis=0)


def wind(t, lo, hi, order=2):
    x = filter_sound(rng.standard_normal(len(t), dtype=np.float32), lo, hi, order)
    return x / max(.00001, x.std())


def stereo(t):
    return np.zeros((len(t) if isinstance(t, np.ndarray) else round(t * SR), 2), dtype=np.float32)


def put(out, src, at=0, amp=1., pan=0.):
    i = round(at * SR)
    n = min(len(src), len(out)-i)
    if n <= 0:
        return
    side = np.sqrt([1.-pan, 1.+pan])
    if src.ndim == 1:
        for c in range(2):
            out[i:i+n,c] += src[:n] * (side[c]*amp)
    else:
        out[i:i+n] += src[:n] * (side*amp)


def tone(t, f, start=0., time=.035, phase=0.):
    # Exponential pitch sweep with a finite integrated phase.
    return np.sin(TAU*(f*t - start*time*np.expm1(-t/time)) + phase)


def resonance(t, f, partials, attack, decay, stretch=0):
    y = np.zeros_like(t)
    for k, strength, life in partials:
        freq = f*k*np.sqrt(1+stretch*k*k)
        if freq < 17000:
            y += strength*tone(t,freq,phase=rng.uniform(-.24,.24))*fade(t,attack,decay*life)
    return y


def room(dry, rt, level, damping, predelay, tail=0):
    """Stereo early reflections, a diffuse tail and shorter high-frequency decay."""
    t = clock(rt)
    out = np.zeros((len(dry)+round(tail*SR),2), np.float32)
    put(out, dry)
    for c in range(2):
        ir = np.zeros_like(t)
        for lo, hi, time, vol in [(100,800,1,.85),(720,2400,.77,.5),(2000,damping,.44,.29)]:
            ir += wind(t,lo,hi,3)*fade(t,.012,rt*time/6.91)*vol
        ir = (ir/np.linalg.norm(ir)).astype(np.float32)
        for delay in [0,.009,.019,.031,.055]:
            ir[round((delay+rng.random()*.005)*SR)] += rng.uniform(-.28,.27)
        mono = dry[:,c]*.68 + dry[:,1-c]*.32
        wet = signal.oaconvolve(mono,ir)
        i = round((predelay+c*.0015)*SR)
        n = min(len(wet),len(out)-i)
        out[i:i+n,c] += wet[:n]*level
    return out


def shape(x, drive=1.2):
    return np.tanh(x*drive)/drive


def peak(x):
    return float(np.max(np.abs(x)))


def encode(x, path, bitrate=160):
    args = [imageio_ffmpeg.get_ffmpeg_exe(), '-y', '-loglevel','error',
            '-f','f32le','-ac','2','-ar',str(SR),'-i','pipe:0']
    if path.suffix=='.mp3':
        args += ['-c:a','libmp3lame','-b:a',f'{bitrate}k','-write_xing','1']
    subprocess.run([*args,str(path)],input=x.astype('<f4').tobytes(),check=True)
