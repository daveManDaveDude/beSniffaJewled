"""Render the original second sound bank and announcer for beSinffaJewled.
Download the two model-files-v1.1 Kokoro ONNX data files into work/ first.
Nothing in this build needs Pippa's data. The finished game uses only audio.
"""
import base64
import json
from fractions import Fraction
from kokoro_onnx import Kokoro
from acoustics import (ASSETS, SR, TAU, WORK, clock, encode, fade, filter_sound, hz,
                       np, peak, put, resonance, rng, room, shape, signal, stereo, tone, wind)
from crystals import BELL, GLASS, debris, finish, clips, sparkle

PRAISE = ['Good!', 'Excellent!', 'Awesome!', 'Spectacular!', 'Extraordinary!', 'Unbelievable!']


def announcer():
    path = WORK/'voices-v1.0.bin'
    cast = np.load(path)
    engine = Kokoro(str(WORK/'kokoro-v1.0.onnx'), str(path))
    # A bright attack, a dark chest register and a wide, diffuse return.
    audition = stereo(11)
    for i, word in enumerate(PRAISE):
        balance = [.37,.28,.31,.33,.33,.26][i]
        style = cast['bm_george']*balance+cast['am_santa']*(1-balance)
        dry, rate = engine.create(word, style, [1,1,.94,.91,.964,.918][i], 'en-gb')
        audible=np.flatnonzero(np.abs(dry)>.022*peak(dry))
        dry = dry[max(0,audible[0]-800):audible[-1]+1900]
        ratio = Fraction(SR/rate*1.196).limit_denominator(260)
        dry = signal.resample_poly(dry,ratio.numerator,ratio.denominator)
        dry = filter_sound(dry,59,9200)
        dry += .4*filter_sound(dry,82,187) + .28*filter_sound(dry,1820,4230)
        dry = shape(dry/peak(dry),1.94)
        dry *= .67/peak(dry)
        dry[:170]*=np.linspace(0,1,170)
        dry[-390:]*=np.linspace(1,0,390)
        x=stereo(len(dry)/SR+.21)
        put(x,dry)
        # Quiet doubled lower octave. Keep consonants on the clean centre.
        analytic = signal.hilbert(filter_sound(dry,80,360))
        phase = np.unwrap(np.angle(analytic))
        octave = np.sin(.5*phase)*np.abs(analytic)
        put(x,filter_sound(octave,39,139),.012,.19)
        put(x,dry,.111,.059,-.7)
        put(x,dry,.177,.049,.7)
        wet=room(x,1.87,.41,4620,.041,tail=1.15)
        wet*=.882/peak(wet)
        wet[-4800:]*=np.linspace(1,0,4800)[:,None]
        clips['praise'+str(i)]=wet
        put(audition,wet,[.1,1.52,3.03,4.58,6.31,8.27][i])
        print(word,round(len(dry)/SR,2))
    encode(audition,WORK/'voice.wav')


def fire():
    t=clock(1.7)
    x=stereo(t)
    for freq,bend,life,amount in [(70,305,.22,1.15),(138,352,.132,.73),(208,443,.069,.45)]:
        put(x,tone(t,freq,bend,.019)*fade(t,.0015,life),amp=amount)
    for side in (-1,1):
        heat=(.81*wind(t,59,296)+.46*wind(t,211,683)+.15*wind(t,830,3120))
        heat *= 1+.15*np.sin(38*t+side)+.19*np.sin(19*t-side)
        put(x,heat*fade(t,.004,.244),amp=.96,pan=side)
        put(x,wind(t,1200,10400)*fade(t,.0002,.033),amp=.48,pan=side)
        for j in range(73):
            at=.033+rng.random()**1.47
            s=clock(.059)
            crack=wind(s,870,8400)*fade(s,.00014,rng.uniform(.0008,.0053))
            crack+=tone(s,rng.uniform(520,3450),2700,.002)*fade(s,.00016,.003)
            put(x,crack,at,rng.uniform(.23,.7)*(1-.75*at),side*.83)
    debris(x,35,.99,.82,.55,.09)
    finish('fire',x,.38,1.8,2.36)


def electricity():
    t=clock(1.72)
    x=stereo(t)
    for side in (-1,1):
        phase=np.cumsum(890+1270*np.exp(-t/.038)+137*np.sin(t*69)+62*wind(t,87,272))
        z=signal.sawtooth(phase*TAU/SR,.72)
        z+=.56*wind(t,1620,9800)
        z*=fade(t,.0006,.083)*(.74+.26*np.sin(2*np.pi*116*t))
        put(x,z,amp=.82,pan=side)
        for j in range(14):
            s=clock(.082)
            at=.008+.31*(j/14)**1.47
            arc=wind(s,520,7100)*fade(s,.00012,.0062)
            arc+=tone(s,510,1172+side*50,.006)*fade(s,.00017,.011)
            put(x,arc,at,rng.uniform(.22,.58),side*.91)
        rumble=wind(t,72,315)*.91+wind(t,320,820)*.34+wind(t,710,2240)*.11
        rumble*=(.74+.23*np.sin(t*29)+.088*np.sin(t*87))*fade(t,.004,.28)
        put(x,rumble,.041,.87,side)
    put(x,tone(t,87,560,.018)*fade(t,.0007,.17),amp=1.31)
    put(x,tone(t,54,125,.03)*fade(t,.002,.21),.069,.97)
    debris(x,19,.63,1.47,.37,.06)
    finish('electric',x,.54,2.04,2.16)


def fusion():
    t=clock(2.1)
    x=stereo(t)
    for k in range(3):
        delay=k*.075
        y=tone(t,73.4-k*8,358,.022)*fade(t,.00073,.247)
        y+=.67*tone(t,146.8-k*16,430,.033)*fade(t,.001,.182)
        y+=wind(t,85,430)*fade(t,.001,.23)*.69
        y+=wind(t,900,7900)*fade(t,.0006,.039)*.49
        put(x,y,delay,1,[0,-.74,.74][k])
    for side in (-1,1):
        tail=wind(t,118,660)*.53+wind(t,760,5400)*.19
        tail+=tone(t,146.8,865+side*30,.141)*.28
        put(x,tail*fade(t,.014,.355),.094,1,side)
    for i,note in enumerate([38,50,57,62,66,69,74,81]):
        put(x,resonance(t,hz(note),BELL,.023,.53),i*.034,.43*(-.06*i+1),.65*(-1)**i)
    debris(x,69,.81,1.23,.62,.096)
    finish('fusion',x,.58,2.51,2.38)


def passage():
    # Air accelerates through the rings, then opens onto a sustained D.
    t=clock(2.12)
    x=stereo(t)
    for side in (-1,1):
        v=wind(t,95,582)*.5+wind(t,890,4100)*.21+wind(t,3720,9420)*.07
        v*=np.exp(-4.6*(t-1.01)**2)*(.83+.15*np.cos(13*t*t))
        put(x,v,0,.54,side)
        for k in range(3):
            f=hz(38+k*12)
            p=TAU*f*t*(.9+t**2*.26+side*.003)
            put(x,np.sin(p)*np.exp(-5*(t-.83)**2),0,.123/(k+1),side*.67)
    for k,note in enumerate([50,57,62,66,69,74,78,81,86,90,93]):
        put(x,sparkle(.43,hz(note)),.074+k*.095,.116+.021*k,.65*np.sin(k*2.1))
    finish('passage',x,.43,1.86,1.37)
    t=clock(3.7)
    x=stereo(t)
    for j,n in enumerate([50,57,62,66,69,74,76,78,81,86]):
        f=hz(n)
        voice=resonance(t,f,BELL,.004,.63)
        voice+=.44*resonance(t,f*1.003,GLASS,.004,.19)
        voice+=.33*tone(t,f*.5,1,.17)*fade(t,.018,.81)
        put(x,voice,[0,.066,.126,.197,.263,.33,.538,.609,.722,.89][j],.64-.033*j,.4*np.sin(j*2.66))
    for side in (-1,1):
        for note in [38,50,54,57,62]:
            f=hz(note)*(1+.0017*side)
            voice=sum(tone(t,f*k)*a for k,a in enumerate([0,1,.58,.33,.21,.11,.07]) if k)
            put(x,voice*fade(t,.143,.7),.18,.16,side)
    finish('arrival',x,.83,3.5,1.35)


def build():
    announcer()
    fire()
    electricity()
    fusion()
    passage()
    record=stereo(11)
    for i,name in enumerate(['fire','electric','fusion','passage','arrival']):
        put(record,clips[name],[0,2.32,4.66,6.92,7.99][i],.68)
    encode(record,WORK/'powers.wav')
    data={}
    out=[stereo(.07)]
    offset=len(out[0])
    for name,a in clips.items():
        data[name]=[round(offset/SR,6),round(len(a)/SR,6)]
        out.extend([a,stereo(.1)])
        offset+=len(a)+len(out[-1])
    master=WORK/'encore.mp3'
    encode(np.concatenate(out),master,192)
    (ASSETS/'encore.js').write_text('// Generated by tools/encore.py\nconst ENCORE_CUES = '+
        json.dumps(data,indent=2)+';\nconst ENCORE = "'+
        base64.b64encode(master.read_bytes()).decode('ascii')+'";\n',encoding='ascii')


if __name__=='__main__':
    build()
