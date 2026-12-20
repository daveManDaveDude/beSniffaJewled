"""Still Water, for Pippa. An original two-movement, 64-phrase score.

Run from the repository to render the distributed stereo master. The first
and last phrases share a common harmonic field so their tails can overlap.
"""
from functools import lru_cache
from garden import movement, MELODY
from acoustics import (ASSETS, SR, WORK, TAU, clock, encode, fade, filter_sound,
                       hz, np, peak, put, rng, room, shape, signal, stereo, tone, wind)

# Bass, open fifths, softly coloured inner voices. A phrase lasts eight beats.
HARMONY = {
    'D': [38,45,54,57,64], 'Bm':[35,42,50,57,62], 'G':[31,43,50,59,66],
    'A':[33,45,52,59,62], 'Em':[40,47,55,62,66], 'F#m':[30,42,52,57,61],
    'D/F#':[42,50,57,62,64], 'D/A':[33,45,50,54,64], 'G/B':[35,43,50,57,62],
    'Asus':[33,40,52,57,62], 'A6':[33,40,54,59,61]
}
# Absolute beat within the phrase, pitch, touch. Negative notes use plucked
# harmonics. The opening motif comes back more slowly in the last section.
PHRASES = [
    ('D',[(.19,50,62),(1.5,57,41),(2.7,66,67),(4.43,69,50),(6.13,64,42)]),
    ('G/B',[(.07,47,52),(1.2,55,40),(2.1,62,57),(5.89,-74,36)]),
    ('G',[(0,43,48),(.89,50,42),(2.38,59,49),(4.8,62,41),(5.8,66,52)]),
    ('A',[(0,45,54),(1.5,52,32),(3.04,64,55),(6.01,-69,32)]),
    ('Bm',[(.08,47,59),(1.15,54,40),(1.93,59,39),(4.1,69,51),(5.42,66,46),(6.3,62,44)]),
    ('D/F#',[(0,42,47),(.8,50,34),(2.1,57,48),(4.63,64,51)]),
    ('Em',[(.03,40,48),(1.55,47,38),(2.48,55,44),(3.49,59,36),(6.6,-71,33)]),
    ('Asus',[(.04,45,42),(2.12,57,41),(4.33,62,39)]),
    ('D',[(.12,50,43),(1.85,57,35),(5.1,-76,33)]),
    ('D/A',[(.06,45,41),(1.62,52,39),(3.83,66,47),(6.57,-69,30)]),
    ('G/B',[(0,47,41),(2.14,55,37),(3.45,62,49)]),
    ('G',[(0,43,52),(1.05,50,41),(2.89,66,41),(3.66,64,39),(5.97,59,43)]),
    ('D/F#',[(.1,42,49),(1.24,50,41),(3.19,57,50),(5.41,-69,29)]),
    ('Em',[(0,40,46),(1.5,47,32),(1.99,54,31),(2.51,59,38),(6.3,62,35)]),
    ('A',[(.06,45,49),(2.03,52,40),(3.5,59,37)]),
    ('A6',[(1.42,61,33),(4.62,64,40),(6.49,69,37)]),
    ('Bm',[(0,47,57),(1.03,54,33),(2.01,62,43),(2.71,66,43),(4.4,71,56),(6.36,69,36)]),
    ('G',[(0,43,51),(1.72,50,33),(2.18,59,35),(3.58,66,47),(6.12,-74,35)]),
    ('D',[(.1,50,57),(1.1,57,36),(2.12,64,34),(3.62,69,47),(4.83,74,51),(6.5,71,31)]),
    ('A',[(0,45,45),(1.25,52,39),(2.03,64,35),(4.61,69,47)]),
    ('F#m',[(.12,42,52),(1.45,49,43),(2.89,57,46),(5.67,-73,34)]),
    ('G',[(0,43,51),(2.15,50,36),(4.41,59,40),(6.12,62,42)]),
    ('Em',[(.16,40,54),(2.2,55,31),(3.2,59,41),(5.02,66,44),(7.12,64,31)]),
    ('Asus',[(.03,45,44),(1.52,52,40),(3.11,57,36)]),
    ('D',[(.07,50,51),(1.56,57,37),(3.14,66,49),(5.06,69,43),(6.89,64,39)]),
    ('Bm',[(.18,47,47),(2.05,54,39),(4.03,62,46),(5.88,-74,31)]),
    ('G',[(0,43,45),(1.75,50,37),(3.23,59,45)]),
    ('D/F#',[(.09,42,44),(1.87,50,32),(3.18,57,37),(5.34,64,39)]),
    ('Em',[(.08,40,45),(1.41,47,36),(2.56,55,40),(5.4,-71,32)]),
    ('G',[(.06,43,48),(2.05,50,39),(4.1,59,40),(6.24,66,39)]),
    ('A',[(.07,45,44),(1.77,52,38),(3.74,64,47),(6.36,-69,33)]),
    ('D/A',[(.13,50,44),(2.13,57,38),(4.21,62,40)])
]
BEAT=.935
BAR=BEAT*8
LENGTH=len(PHRASES)*BAR
PAD_DUR=BAR*2.22


@lru_cache(maxsize=26)
def cloud(note):
    # A bowed ensemble modelled as clusters of nearby frequencies. The two
    # channels have different overtone phases but share a coherent bass.
    length=round(PAD_DUR*SR)
    out=stereo(PAD_DUR)
    fundamental=hz(note)
    for c in range(2):
        spectrum=np.zeros(1+length//2,dtype=np.complex64)
        for k,gain in enumerate([1,.46,.27,.19,.14,.081,.055,.032,.024,.015,.011],1):
            center=fundamental*k
            width=(.46+center*.0067)*PAD_DUR
            index=np.arange(round(center*PAD_DUR-4*width),round(center*PAD_DUR+4*width))
            bell=np.exp(-.5*((index-center*PAD_DUR)/width)**2)
            bell=bell/np.linalg.norm(bell)
            spectrum[index]+=gain*bell*np.exp(1j*TAU*rng.random(len(index)))/(1+(center/1470)**1.85)
        out[:,c]=np.fft.irfft(spectrum,n=length)*length/np.sqrt(2)
    t=clock(PAD_DUR)
    # The pad is sometimes started partway round its cycle.
    pitch=round(fundamental*PAD_DUR)/PAD_DUR
    direct=(.62 if fundamental<156 else .3)*tone(t,pitch,phase=rng.random()*TAU)
    out+=direct[:,None]
    return out


def chords():
    out=stereo(LENGTH+21)
    t=clock(PAD_DUR)
    env=(np.sin(np.pi*t/PAD_DUR)**2.16).astype(np.float32)
    for n,(key,_) in enumerate(PHRASES):
        for k,m in enumerate(HARMONY[key]):
            sample=cloud(m)
            amp=[.44,.38,.29,.23,.137][k]
            slow=1+.071*np.sin(t*1.4+n)
            pan=.11*np.sin(m)
            y=np.roll(sample,int(rng.random()*len(sample)),axis=0)
            y*=(env*slow)[:,None]
            put(out,y,n*BAR+k*.109,amp,pan)
    # Wrap the end, locating each bloom a little after the chord change.
    return loop(out,round((PAD_DUR/2-2.76)*SR))


def loop(buf,offset=0):
    count=round(LENGTH*SR)
    extra=len(buf)-count
    buf[:extra]+=buf[count:]
    return np.roll(buf[:count],-offset,axis=0)


def felt(midi,touch):
    # The mallet excites several slightly detuned strings. An independent
    # damper and a short board resonance sit underneath the pitched attack.
    pluck=midi<0
    f=hz(abs(midi))
    vel=touch/62
    decay=(1.38 if pluck else 1.91)*(230/f)**.36
    t=clock(min(8.5,decay*5.2))
    y=stereo(t)
    weights=[1,.52,.22,.105,.061,.046,.023,.016] if pluck else [1,.61,.282,.129,.053,.033,.018,.009]
    for k,weight in enumerate(weights,1):
        fk=f*k*np.sqrt(1+(k*k-1)*(.00012 if pluck else .00022))
        envelope=fade(t,(.00215 if pluck else .0054)/k**.31,decay/k**.84)
        envelope*=.62+.52*np.exp(-t/(.21 if pluck else .43))
        a=weight*vel**(1+k*.092)
        phase=rng.uniform(-.36,.36)
        sweep=fk*(.009 if pluck else .0019)
        for det,pan,ratio in [(.99946,-.33,.55),(1.00084,.33,.45)]:
            part=tone(t,fk*det,sweep,.063,phase)*envelope
            put(y,part,amp=a*ratio,pan=pan)
    hammer=(.122*wind(t,190,1900) + .044*wind(t,2500,6200))*fade(t,.002,.012)
    hammer+=tone(t,146,116,.021)*fade(t,.0018,.028)*.18
    put(y,hammer,amp=vel**1.7)
    y*= (f/220)**.14
    return y


def breath(midi,midi2,seconds):
    # A short, gently connected two-note phrase on a breathy low flute.
    t=clock(seconds)
    u=t/seconds
    f=hz(midi)
    b=np.clip((u-.5)/.039,0,1)
    f=f+(hz(midi2)-f)*(b*b*(3-2*b))
    f*=1-.011*np.exp(-t/.099)+.0023*np.sin(t*TAU*4.5)*np.sin(np.pi*u)**2
    phase=TAU*np.cumsum(f)/SR
    env=(1-.21*np.cos(2*np.pi*u*2))*np.sin(np.pi*u)**1.38
    opening=.15+.023*wind(t,320,4100)+.18*np.sin(np.pi*u)
    y=np.sin(phase)+opening*np.sin(phase*2+.32)+.108*np.sin(phase*3-.24)
    y+=.085*wind(t,460,2900)+.039*wind(t,2300,4800)
    return y*env


def foreground():
    notes=stereo(LENGTH+16)
    for n,(key,events) in enumerate(PHRASES):
        for beat,midi,vel in events:
            x=felt(midi,vel)
            pan=np.clip((abs(midi)-59)*.016,-.41,.44)
            at=n*BAR+beat*BEAT+rng.uniform(0,.043)
            put(notes,x,at,1,pan)
            put(notes,x,at+BEAT*1.51,.097,-pan*.7)
    for bar,m,m2,d in [(8,69,66,5.7),(9,64,62,5.34),(11,59,62,4.76),
                         (19,64,69,5.46),(21,66,64,5.93),(22,62,59,5.97),(27,57,62,6.3)]:
        put(notes,breath(m,m2,d),BAR*bar+.78,.255,-.28)
    return loop(room(notes,7.94,1.08,6200,.041),0)


def breeze():
    x=stereo(LENGTH+2)
    for side in range(2):
        # A soft shore washing up and receding, far behind the instruments.
        for j in range(16):
            t=clock(17.4)
            air=wind(t,140,750,3)*.64+wind(t,890,4100)*.29+wind(t,3600,8200)*.086
            env=np.sin(np.pi*t/t[-1])**1.01
            env*=1+.27*np.sin(.77*t+j)
            start=round(j*2*BAR*SR)
            count=min(len(t),len(x)-start)
            x[start:start+count,side]+=air[:count]*env[:count]
    return loop(x)


def level(x,amp):
    return x*(amp/x.std())


def build():
    print('Bowing the chords',flush=True)
    pad=level(chords(),.079)
    print('Playing the melody',flush=True)
    keys=level(foreground(),.059)
    # A filtered, octave-high wash sits just above the decay.
    half=signal.resample_poly(keys,1,2,axis=0)
    air=room(half,10.2,1,8300,.061)
    air=filter_sound(air-half,950,5700)
    keys+=level(np.concatenate((air,air)),.0069)
    print('Balancing the room',flush=True)
    sound=pad+keys+level(breeze(),.0064)
    sound=shape(filter_sound(sound,48,11200),1.55)
    sound*=min(.79/peak(sound),.098/sound.std())
    del pad,keys,half,air
    assert len(MELODY)==len(PHRASES)
    print("Recording Pippa's Nocturne",flush=True)
    garden=movement(HARMONY,BEAT,cloud,loop,level)+level(breeze(),.0044)
    garden=shape(filter_sound(garden,48,10600),1.38)
    garden*=min(.76/peak(garden),.089/garden.std())
    # Overlap a D/A cadence into the next D. Bring back the first pad's
    # tail at the very end so it leads directly into the opening again.
    overlap=round(BAR*SR)
    a=np.linspace(0,np.pi*.5,overlap,dtype=np.float32)[:,None]
    transition=np.cos(a)*sound[-overlap:]+np.sin(a)*garden[:overlap]
    garden[-overlap:]=np.cos(a)*garden[-overlap:]+np.sin(a)*sound[-overlap:]
    sound=np.concatenate((sound[:-overlap],transition,garden[overlap:]))
    # Smooth the tiny join in media players which insert padding.
    n=round(.036*SR)
    sound[:n]*=np.linspace(0,1,n)[:,None]
    sound[-n:]*=np.linspace(1,0,n)[:,None]
    print('Length',len(sound)/SR,'Peak',peak(sound),'RMS',sound.std(),flush=True)
    encode(sound,ASSETS/'still-water.mp3',112)


if __name__=='__main__':
    build()
