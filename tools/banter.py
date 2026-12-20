"""Render Pippa's original comic voice pack. Only the finished audio ships."""
import base64
import json
import subprocess
from fractions import Fraction

import imageio_ffmpeg
from kokoro_onnx import Kokoro
from acoustics import (ASSETS, ROOT, SR, TAU, WORK, clock, encode, fade, filter_sound, np,
                       peak, put, resonance, room, shape, signal, stereo)


# Role, line, pause before the reply in seconds. Record the two halves of
# an exchange separately so the punchline can come from the other side.
def captain(text, delay=.13):
    return ('captain', text, delay)


def scout(text, delay=.13):
    return ('scout', text, delay)


def pilot(text, delay=.13):
    return ('pilot', text, delay)


SCRIPT = {
    '0': [
        [scout('Cracking shot, Pippa!')],
        [captain('A tactical prod. Lovely!')],
        [pilot('Ooh, you crafty little thing!')],
        [captain('Textbook thumb work!')],
    ],
    '1': [
        [captain('Nice shot!'), scout('That was my shed!', .16)],
        [pilot('Right in the sparkly bits!')],
        [scout('Free gravel! Cheers, Pippa!')],
        [captain('Precision bombing!'), pilot('With just one thumb!', .09)],
    ],
    '2': [
        [pilot('Pipsniff, you absolute menace!')],
        [captain("That's going on the fridge.")],
        [scout('A medal for that thumb!')],
        [captain('Splendid!'), pilot('Are my eyebrows back?', .18)],
    ],
    '3': [
        [scout('I can see my house!'), captain('There it goes.', .19)],
        [pilot("She's made a lovely crater!")],
        [captain('Three cheers for Pippa!'), scout('Hip hip!', .09), pilot('Duck!', .06)],
        [scout('What a shot!'), captain('Is the kettle all right?', .16)],
    ],
    '4': [
        [captain('All hail Captain Pipsniff!')],
        [pilot("Ooh! My tea's in orbit!")],
        [captain('Give her a medal!'), scout('She blew it up!', .14)],
        [scout('Five stars!'), captain('Slightly deaf.', .19)],
    ],
    '5': [
        [captain('Salute the captain!'), scout("I haven't got arms!", .15)],
        [pilot('Pipsniff for Prime Minister!')],
        [captain('Outstanding!'), scout("Where's the floor?", .20)],
        [scout('Was that the big one?'), captain('That was her thumb.', .16)],
    ],
    'flame': [[captain('Perfect!'), pilot("Who's for toast?", .13)]],
    'star': [[pilot('Nice zap!'), scout('My fillings are humming!', .10)]],
    'prism': [[captain("You've scared a whole colour off!")]],
    'nova': [[pilot('Lovely blast!'), scout('Mind the china!', .08)]],
    'comet': [[captain('A clean sweep!'), scout('My hat!', .12)]],
    'supernova': [[pilot('Pippa!'), captain('The moon would like a word.', .15)]],
    'cascade': [[captain('Cease fire!'), scout("It's doing it by itself!", .08)]],
    'aurora': [[captain('Brilliant!'), pilot("Who's nicked the board?", .16)]],
}

# Two voice colours per character, followed by mix, pace, pitch and
# pitch contour. The scout jumps up at the end while the captain drops.
CAST = {
    'captain': ('bm_lewis','bm_george',.68,.93,1.23,[1.08,1.02,1.03,1,.94,.89]),
    'scout': ('bm_fable','am_puck',.77,.82,1.54,[.98,1.06,1.02,.98,1.12,1.18]),
    'pilot': ('bf_alice','bf_emma',.8,.91,1.23,[1.04,1.09,.99,1.02,1.07,.95]),
}


def perform(engine, role, text):
    first, second, balance, pace, pitch, contour = CAST[role]
    style = engine.voices[first]*balance + engine.voices[second]*(1-balance)
    raw, rate = engine.create(text, style, pace, 'en-gb', sentence_pause=.13, clause_pause=.065)
    sound = np.flatnonzero(np.abs(raw) > .012 * peak(raw))
    raw = raw[max(0,sound[0]-750):sound[-1]+1450]
    ratio = Fraction(SR/rate/pitch).limit_denominator(600)
    dry = signal.resample_poly(raw, ratio.numerator, ratio.denominator)
    # Bend the delivery without adding a run-time playback-rate effect.
    grid = np.arange(len(dry))
    speed = np.interp(grid, np.linspace(0,len(dry),len(contour)), contour)
    t = np.cumsum(1/speed)
    dry = np.interp(np.arange(round(t[-1])), t, dry)
    dry = filter_sound(dry, 110, 10500)
    dry += .18*filter_sound(dry, 300, 710) + .12*filter_sound(dry, 1350, 3500)
    dry = shape(dry/peak(dry), 2.05)
    # Level each character for a small phone speaker, leaving peak headroom.
    rms = np.sqrt(np.mean(dry**2))
    dry *= min(.82/peak(dry), .181/rms)
    dry[:180] *= np.linspace(0,1,180)
    dry[-480:] *= np.linspace(1,0,480)
    return dry


def punctuation(voice, text, at):
    """A few tiny physical punchlines, baked into the performance."""
    if text in ("Ooh! My tea's in orbit!", 'I can see my house!', 'A clean sweep!'):
        t = clock(.48)
        start, end = (660,2350) if 'orbit' in text or 'house' in text else (1540,610)
        f = start*(end/start)**(t/.48) + 34*np.sin(TAU*13*t)
        whistle = np.sin(TAU*np.cumsum(f)/SR) * np.sin(np.pi*t/.48)**2
        put(voice,whistle,max(0,at-.34),.103)
    if text in ('Give her a medal!', 'A medal for that thumb!', 'Is the kettle all right?'):
        t = clock(.34)
        ping = resonance(t,1496,[(1,1,1),(2.43,.37,.62),(4.15,.15,.27)],.001,.088)
        put(voice,ping,at-.035,.17)


def build():
    engine = Kokoro(str(WORK/'kokoro-v1.0.onnx'), str(WORK/'voices-v1.0.bin'))
    cues = {}
    tape = [stereo(.12)]
    offset = len(tape[0])
    for group, lines in SCRIPT.items():
        cues[group] = []
        for parts in lines:
            takes = []
            for role, text, gap in parts:
                if takes:
                    takes.append(np.zeros(round(SR*gap),np.float32))
                takes.append(perform(engine, role, text))
            dry = np.concatenate(takes)
            voice = stereo(dry)
            put(voice,dry)
            cursor = 0
            for (_,text,gap),take in zip(parts,takes[::2]):
                cursor += (gap if cursor else 0) + len(take)/SR
                punctuation(voice,text,cursor)
            wet = room(voice,.58,.18,5300,.021,tail=.29)
            wet[-3000:] *= np.linspace(1,0,3000)[:,None]
            caption = ' '.join(text for _,text,_ in parts)
            cues[group].append([round(offset/SR,6),round(len(wet)/SR,6),caption])
            print(group,round(len(dry)/SR,2),caption,flush=True)
            tape.extend([wet,stereo(.13)])
            offset += len(wet) + len(tape[-1])
    reel = np.concatenate(tape)
    encode(reel,ROOT/'previews'/'Announcer.mp3',160)
    # Store a single mono track for quick local playback on phones.
    subprocess.run([imageio_ffmpeg.get_ffmpeg_exe(),'-loglevel','error',
        '-f','f32le','-ac','1','-ar',str(SR),'-i','pipe:0','-ar','32000',
        '-c:a','libmp3lame','-b:a','96k','-write_xing','1','-y',str(WORK/'banter.mp3')],
        input=reel.mean(axis=1).astype('<f4').tobytes(),check=True)
    data = base64.b64encode((WORK/'banter.mp3').read_bytes()).decode('ascii')
    (ASSETS/'banter.js').write_text('// Generated by tools/banter.py\nconst QUIPS = '+
        json.dumps(cues,indent=2)+';\nconst BANTER = "'+data+'";\n',encoding='ascii')


if __name__=='__main__':
    build()
