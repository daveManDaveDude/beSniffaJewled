"""Pippa's Nocturne, the second movement of Still Water.

D major. The short E to D response comes back on the little harp, on a
soft steel tongue, and finally as two distant, almost unstruck harmonics.
"""
from acoustics import (SR, TAU, clock, fade, filter_sound, hz, np, put, rng, room,
                       stereo, tone, wind)

# Events are beat, pitch and velocity. Negative pitches are harmonics.
# A little silence between the answering phrases leaves room for play.
MELODY=[
  ('D',   [(1.1,69,47),(3.8,76,33),(4.9,74,38)]),
  ('G',   [(1.4,71,35),(4.7,66,34),(6.3,-81,24)]),
  ('D/F#',[(0.4,64,37),(2.6,66,35),(5.8,62,42)]),
  ('D/A', [(2.7,-69,27),(5.2,-76,20)]),
  ('Bm',  [(0.5,62,39),(1.5,66,36),(4.2,71,35),(6.9,69,23)]),
  ('G',   [(1.2,67,41),(3.5,64,32),(5.1,62,28)]),
  ('Em',  [(0.3,59,36),(3.5,-71,33),(4.6,-76,26)]),
  ('Asus',[(2.7,64,24),(4.7,62,28)]),
  ('D',   [(0.1,57,39),(3.2,64,44),(4.3,62,41),(6.2,-74,19)]),
  ('D/F#',[(2.8,66,32),(4.4,69,33)]),
  ('G',   [(0.7,71,48),(2.3,69,27),(4.7,67,30),(6.2,64,32)]),
  ('Bm',  [(1.1,62,43),(3.3,59,39),(6.4,-78,20)]),
  ('Em',  [(1.2,64,35),(3.8,-71,35),(5.1,-74,31)]),
  ('G/B', [(0.1,67,35),(2.5,71,27),(5.4,74,28)]),
  ('A',   [(0.2,-81,20),(3.7,76,28),(4.8,74,30)]),
  ('D/A', [(2.2,69,28)]),
  ('G',   [(0.5,59,44),(1.6,62,32),(3.7,66,36),(6.4,69,28)]),
  ('D/F#',[(1.2,62,38),(4.8,64,34),(5.9,62,36)]),
  ('Em',  [(0.1,59,37),(2.8,55,38),(5.2,-71,27)]),
  ('A',   [(1.4,57,38),(2.9,64,29),(5.1,69,24)]),
  ('Bm',  [(0.7,66,33),(3.5,62,34),(5.6,-74,25)]),
  ('D',   [(0.1,57,35),(2.6,64,36),(3.9,62,32)]),
  ('G',   [(1.4,-71,26),(4.6,67,40),(6.4,66,29)]),
  ('Asus',[(0.1,-76,24),(1.5,-74,29),(4.2,57,22)]),
  ('D',   [(0.2,62,49),(3.7,69,31),(6.1,66,28)]),
  ('G/B', [(1.5,64,33),(2.9,62,42),(5.8,-74,25)]),
  ('G',   [(0.4,-71,35),(3.1,69,27),(4.4,67,28)]),
  ('Em',  [(1.2,64,31),(3.9,59,35)]),
  ('Bm',  [(0.4,62,36),(3.1,66,34),(5.7,69,24)]),
  ('G',   [(2.4,-76,25),(3.7,-74,32)]),
  ('A',   [(0.4,57,39),(2.6,64,26),(5.9,-69,24)]),
  ('D/A', [(2.1,62,27)])
]


def tongue(note,velocity):
    # A damped steel tongue tuned at the octave and twelfth.
    f=hz(note)
    t=clock(5.9)
    body=tone(t,f*.5,f*.27,.014)*fade(t,.004,.11)*.47
    for harmonic,amount,decay in [(1,1,1.61),(2.002,.36,.91),(2.997,.19,.74),
                                  (4.137,.046,.21),(5.42,.023,.083)]:
        a=harmonic*f
        part=tone(t,a,.0041*a,.091)
        part+=.32*tone(t,a+.58,.005*a,.064,.17)
        body+=part*amount*fade(t,.0051,decay)
    body+=wind(t,220,2200)*fade(t,.002,.023)*.056
    return body*(velocity/48)**1.25


def harp(note,velocity):
    # Pluck away from the exact centre. The contact point acts as a comb
    # filter. Two closely spaced strings drift apart as the note rings.
    f=hz(abs(note))
    t=clock(7.8)
    harmonics=note<0
    position=rng.uniform(.14,.31)
    y=stereo(t)
    for k in range(1,11):
        a=f*k*np.sqrt(1+.000075*(k*k-1))
        if a>10000: break
        partial=np.sin(k*position*np.pi)/k**1.58
        envelope=fade(t,.003 if not harmonics else .007,
            (2.94 if harmonics else 1.62)*(243/f)**.33/k**.83)
        if harmonics: partial/=k**.72
        for side in [-1,1]:
            voice=tone(t,a*(1+.00095*side),a*.005,.067)*partial*envelope
            put(y,voice,amp=.7,pan=side*.64)
    put(y,wind(t,250,2700)*fade(t,.001,.015),amp=.037)
    return y*(velocity/48)**1.16


def movement(harmony,beat,cloud,loop,level):
    bar=beat*8
    length=len(MELODY)*bar
    drones=stereo(length+21)
    line=stereo(length+17)
    t=clock(bar*2.22)
    arc=np.sin(np.pi*t/t[-1])**2
    for n,(name,phrase) in enumerate(MELODY):
        where=n*bar
        chord=harmony[name]
        for j,note in enumerate(chord):
            sample=cloud(note)
            amp=[.37,.4,.21,.24,.135][j]
            drift=arc*(.94+.074*np.sin(t*.76+j+n))
            put(drones,sample*drift[:,None],where+.18*j,amp,(j-2)*.135)
        # An open D hangs over the chord changes, very far back.
        put(drones,cloud(62)*arc[:,None],where,.069,.5*np.sin(n))
        # Let the melody trade places with the accompaniment halfway through.
        harp_leads=n<8 or 16<=n<24
        if n not in [7,15,23,31]:
            for offset,j,vel in [(0,0,40),(.96,1,29),(2.71,2,23)]:
                note=chord[j]+(12 if chord[j]<42 else 0)
                if harp_leads and j==0: voice=tongue(note,vel)*.48
                else: voice=harp(note,vel)
                put(line,voice,where+offset*beat+.059,.83,-.19)
        for time,note,vel in phrase:
            at=where+time*beat+rng.uniform(.034,.079)
            voice=harp(note,vel) if harp_leads or note<0 else tongue(note,vel)*.59
            put(line,voice,at,1,.16 if note>0 else .34)
            put(line,voice,at+beat*1.48,.13,-.65)
            put(line,voice,at+beat*3.01,.06,.73)
    pad=loop(drones,round(bar*.74*SR))
    melody=loop(room(line,9.8,1.28,4700,.057))
    return level(filter_sound(pad,42,2400),.066)+level(melody,.059)
