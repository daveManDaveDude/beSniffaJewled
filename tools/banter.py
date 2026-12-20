"""Render the Cheeky crew, the short sound gags and the standalone listening reel."""
import base64
import json
import subprocess
from fractions import Fraction

import imageio_ffmpeg
from kokoro_onnx import Kokoro
from parselmouth import Sound
from parselmouth.praat import call

from acoustics import (ASSETS, ROOT, SR, TAU, WORK, clock, encode, fade, filter_sound, np,
                       peak, put, resonance, room, shape, signal, stereo, tone, wind)
from reactions import SCRIPT


# Two timbres per performer, blend, reading speed, size and pitch range.
# Give the deep voices room to breathe and keep the faster ones intelligible.
CAST = {
    'officer': ('bm_george', 'bm_lewis', .80, 1.07, .98, 1.06),
    'sprite': ('bf_isabella', 'bf_emma', .80, .96, 1.13, 1.32),
    'duchess': ('bf_alice', 'bf_lily', .72, 1.01, .99, 1.31),
    'herald': ('am_santa', 'bm_george', .90, 1.02, 1.01, 1.42),
    'bass': ('am_onyx', 'am_michael', .88, 1.06, .97, 1.07),
    'cadet': ('am_fenrir', 'am_puck', .77, .92, 1.18, 1.44),
    'news': ('af_heart', 'af_sarah', .66, 1.045, 1, 1.24),
    'hush': ('af_nicole', 'af_heart', .93, 1.04, 1.01, 1),
}


def express(raw, rate, amount):
    """Expand the actor's own intonation without accelerating the end of a phrase."""
    snd = Sound(raw, rate)
    manip = call(snd, 'To Manipulation', .008, 65, 540)
    tier = call(manip, 'Extract pitch tier')
    notes = [(call(tier, 'Get time from index', i), call(tier, 'Get value at index', i))
             for i in range(1, call(tier, 'Get number of points') + 1)]
    if len(notes) < 10:
        return raw
    middle = np.median([note for _, note in notes])
    call(tier, 'Remove points between', 0, snd.duration)
    for t, note in notes:
        lift = np.clip(note/middle, .7, 1.5)**(amount-1)
        call(tier, 'Add point', t, note*lift)
    call([tier, manip], 'Replace pitch tier')
    return call(manip, 'Get resynthesis (overlap-add)').values[0].copy()


def perform(engine, role, text):
    first, second, mix, speed, size, amount = CAST[role]
    style = engine.voices[first]*mix + engine.voices[second]*(1-mix)
    raw, rate = engine.create(text, style, speed, 'en-gb' if first[0]=='b' else 'en-us',
                              sentence_pause=.15, clause_pause=.072)
    n = np.flatnonzero(abs(raw) > .006*peak(raw))
    raw = raw[max(0, n[0]-650):n[-1]+1480]
    if amount > 1:
        raw = express(raw, rate, amount)
    ratio = Fraction(SR/rate/size).limit_denominator(400)
    return signal.resample_poly(raw, ratio.numerator, ratio.denominator).astype(np.float32)


# Hand-edited out points for short replies with an audible breath or
# unwanted final syllable. Measured from the tail of each individual take.
TRIM = {
    "The ducks have voted.": 0.18, "Sergeant!": 0.2,
    "Add milk!": 0.25, "Ooh, very la-di-da!": 0.245,
    "It's got little legs!": 0.259, "Fancy a biscuit?": 0.172,
    "Ta da!": 0.55, "Echo!": 0.54,
    "And?": 0.139, "Thursday!": 0.205,
    "Bigger.": 0.13, "Granted.": 0.128,
    "Lovely.": 0.134, "Roll call!": 0.13,
    "Here!": 0.403, "A potato!": 0.217,
    "Bring me a map!": 0.18, "Which bit?": 0.2,
    "The middle.": 0.142, "Too late!": 0.188,
    "Ooh, static!": 0.183, "Which one?": 0.231,
    "Oh, fabulous! An encore!": 0.22, "One more!": 0.703,
    "All clear.": 0.14,
}


def mix_voice(dry, role, words):
    """Even out syllables, tame sharp s's and keep the words above the jewel sounds."""
    cut = TRIM.get(words, 0) if role!='cadet' else 0
    if cut:
        dry = dry[:-round(SR*cut)]
    x = filter_sound(dry, 78 if role in ('bass', 'officer') else 105, 11200)
    x /= peak(x)
    if role == 'news':
        x = .75*x + .42*shape(filter_sound(x, 280, 3300), 2.4)
    if role == 'hush':
        x = .69*x + .56*filter_sound(x, 300, 3900)
    x += .14*filter_sound(x, 190, 640) + .13*filter_sound(x, 1700, 4000)
    # A short symmetric envelope catches sibilance before it gets louder.
    ess = filter_sound(x, 5400, 11600)
    def envelope(y, length):
        window = np.hanning(round(length*SR))
        return signal.oaconvolve(abs(y), window/window.sum(), mode='same')
    x -= ess * np.clip((envelope(ess, .025)-.035)*4.7, 0, .47)
    x /= np.maximum(1, envelope(x, .085)/.11)**.5
    rms = np.sqrt(np.mean(x*x))
    x = np.tanh(x*.209/rms)
    x *= min(.85/peak(x), (.133 if role == 'hush' else .17)/np.sqrt(np.mean(x*x)))
    x[:180] *= np.linspace(0, 1, 180)
    tail = 3450 if cut else 680
    x[-tail:] *= np.linspace(1, 0, tail)
    return x.astype(np.float32)


def gag(name):
    """Little acoustic props, timed just like replies. No external samples."""
    def bend(length, frequencies, harmonics=(1,), attack=.009, release=.04):
        t = clock(length)
        f = np.interp(t, np.linspace(0, length, len(frequencies)), frequencies)
        phase = TAU*np.cumsum(f)/SR
        note = sum(g*np.sin((k+1)*phase) for k, g in enumerate(harmonics))
        return note*np.minimum(t/attack, 1)*np.clip((length-t)/release, 0, 1)

    def beats(pattern, length):
        out = np.zeros(round(SR*length))
        for when, wave in pattern:
            i = round(when*SR)
            n = min(len(wave), len(out)-i)
            out[i:i+n] += wave[:n]
        return out

    if name in ('brass', 'jazz', 'drama'):
        notes = {
            'brass': [(0, 220, .17), (.19, 165, .34)],
            'jazz': [(0, 349, .09), (.09, 415, .07), (.16, 466, .075), (.24, 554, .24)],
            'drama': [(0, 220, .16), (.15, 196, .16), (.31, 155, .37)]
        }[name]
        def horn(f, d):
            shape = [.87, 1, 1.01, 1, .99, .74 if name=='brass' else .985]
            return bend(d, np.array(shape)*f, (.8, 1, .7, .46, .28, .17, .09), .023)
        x = beats([(at, horn(f, d)+.47*horn(f*1.505, d)) for at, f, d in notes],
                  notes[-1][0]+notes[-1][2])
    elif name in ('quack', 'bark', 'honk', 'squeak'):
        pitches = {
            'quack': [235, 373, 323, 289, 178], 'bark': [240, 448, 256, 136, 97],
            'honk': [351, 435, 419, 430, 370], 'squeak': [620, 1210, 1010, 780, 630]
        }[name]
        x = bend(.245, pitches, (.4, .65, 1, .8, .7, .4, .36, .22, .12))
        t = np.arange(len(x))/SR
        x += wind(t, 300, 4200)*np.sin(np.pi*t/.245)*(.84 if name=='bark' else .11)
        if name == 'honk':
            x += bend(.245, np.array(pitches)*.8, (.8, .95, .55, .3))
    elif name in ('bell', 'bicycle', 'till', 'twang', 'bonk'):
        f, decay = {'bell': (1520, .09), 'bicycle': (1283, .085), 'till': (1810, .08),
                    'twang': (208, .105), 'bonk': (305, .065)}[name]
        t = clock(.34)
        partials = [(1, 1, 1), (2.42, .5, .7), (4.19, .24, .58), (6.6, .13, .4)]
        if name == 'twang':
            partials = [(k, 1/k**.55, 1) for k in range(1, 12)]
        x = resonance(t, f, partials, .001, decay)
        if name == 'bicycle':
            x = beats([(0, x), (.095, x*.94)], .42)
        elif name == 'till':
            x = beats([(0, wind(t, 540, 5800)*fade(t, .003, .036)), (.085, x)], .415)
    elif name in ('snap', 'claps', 'hooves', 'rally', 'scramble', 'roll'):
        times = {'snap': [0, .023], 'claps': [0, .26], 'hooves': [0, .07, .18, .31, .38, .49],
                 'rally': [0, .19, .34, .46], 'scramble': np.arange(0, .48, .045),
                 'roll': np.arange(0, .43, .044)}[name]
        t = clock(.105)
        def hit(i):
            f = {'hooves': 275, 'rally': 818, 'scramble': 183}.get(name, 376)
            ring = tone(t, f*(1-.17*(i%2)), f, .009)
            noise = wind(t, 500, 7800)
            amount = .12 if name in ('hooves', 'rally', 'scramble') else 1.9
            if name == 'roll':
                return (.52*ring+noise)*fade(t, .0006, .011)*(1+i/6)
            return (ring+noise*amount)*fade(t, .0006, .018)
        x = beats([(at, hit(i)) for i, at in enumerate(times)], times[-1]+.11)
    elif name in ('spring', 'pop', 'drop', 'rise', 'zoom', 'feedback'):
        duration, notes = {
            'spring': (.39, [205, 870, 262, 585, 290, 455, 340, 404, 385]),
            'pop': (.128, [334, 560, 1220, 1390]), 'drop': (.42, [1520, 1300, 873, 288]),
            'rise': (.44, [354, 490, 1110, 1800]), 'zoom': (.4, [944, 996, 734, 194]),
            'feedback': (.21, [1150, 1370, 1390, 1390, 1330])
        }[name]
        x = bend(duration, notes, (1, .16), .025, duration*.42)
        if name == 'zoom':
            t = clock(duration)
            x += .72*wind(t, 340, 3500)*np.sin(t*np.pi/duration)**2
    elif name == 'splat':
        t = clock(.335)
        wet = wind(t, 160, 1700)*fade(t, .003, .071)
        x = wet + bend(.335, [412, 163, 90, 145, 71], (1, .58, .4), .003, .22)
    elif name == 'sip':
        t = clock(.39)
        x = wind(t, 900, 4300)*(.65+.43*np.sin(TAU*32*t))*np.sin(np.pi*t/.39)
        x += bend(.39, [180, 370, 325, 416, 132], (.19, .09))
    elif name == 'cricket':
        chirp = bend(.049, [3130, 3390, 3130], release=.02)
        x = beats([(at, chirp) for at in [0, .055, .11, .29, .345]], .405)
    else:
        raise ValueError(name)
    level = .112 if name in ('feedback', 'cricket', 'rise', 'drop') else .31
    return (x*level/peak(x)).astype(np.float32)

def scene(engine, parts):
    actors = list(dict.fromkeys(role for role, _, _ in parts if role!='sound'))
    pieces = []
    length = 0
    for role, words, pause in parts:
        if pieces:
            length += round(SR*pause)
        if role == 'sound':
            audio = gag(words)
            pan = 0
        else:
            audio = mix_voice(perform(engine, role, words), role, words)
            pan = [-.28, .28, 0, .15][actors.index(role)] if len(actors)>1 else 0
        pieces.append((audio, length/SR, pan))
        length += len(audio)
    dry = stereo(length/SR)
    for audio, at, pan in pieces:
        put(dry, audio, at, pan=pan)
    wet = room(dry, .38, .095, 4900, .014, tail=.15)
    wet *= min(1, .91/peak(wet))
    wet[-2800:] *= np.linspace(1, 0, 2800)[:, None]
    caption = ' '.join(words for role, words, _ in parts if role!='sound')
    return wet, caption, actors[0]


def build():
    engine = Kokoro(str(WORK/'kokoro-v1.0.onnx'), str(WORK/'voices-v1.0.bin'))
    # A short listening cut featuring each character before the full reel.
    highlights = [('quick', 1), ('big', 0), ('quick', 2), ('big', 1),
                  ('quick', 5), ('big', 4), ('star', 0), ('big', 2)]
    samples = {}
    cues = {}
    tape = [stereo(.12)]
    offset = len(tape[0])
    for group, lines in SCRIPT.items():
        cues[group] = []
        for i, parts in enumerate(lines):
            clip, caption, lead = scene(engine, parts)
            if (group, i) in highlights:
                samples[group, i] = clip
            cues[group].append([round(offset/SR, 6), round(len(clip)/SR, 6), caption, lead])
            print(group, round(len(clip)/SR, 2), caption, flush=True)
            tape.extend([clip, stereo(.145)])
            offset += len(clip) + len(tape[-1])
    sampler = [piece for key in highlights for piece in (samples[key], stereo(.24))]
    encode(np.concatenate(sampler), ROOT/'previews'/'Crew-sampler.mp3', 160)
    reel = np.concatenate(tape)
    encode(reel, ROOT/'previews'/'Announcer.mp3', 160)
    # One mono MP3 at the speech model's native sample rate keeps the
    # download and decoded memory small even on phones with older hardware.
    mp3 = WORK/'banter.mp3'
    subprocess.run([imageio_ffmpeg.get_ffmpeg_exe(), '-loglevel', 'error',
        '-f', 'f32le', '-ac', '1', '-ar', str(SR), '-i', 'pipe:0', '-ar', '24000',
        '-c:a', 'libmp3lame', '-b:a', '96k', '-write_xing', '1', '-y', str(mp3)],
        input=reel.mean(axis=1).astype('<f4').tobytes(), check=True)
    data = base64.b64encode(mp3.read_bytes()).decode('ascii')
    (ASSETS/'banter.js').write_text('// Generated by tools/banter.py and tools/reactions.py\nconst QUIPS = '+
        json.dumps(cues, indent=2)+';\nconst BANTER = "'+data+'";\n', encoding='ascii')


if __name__=='__main__':
    build()
