"""Render an original set of glass, stone, wind and bell sounds to an audio sprite."""
import base64
import json
from acoustics import (SR, ASSETS, ROOT, WORK, TAU, clock, encode, fade, filter_sound, hz,
                       np, peak, put, resonance, rng, room, shape, stereo, tone, wind)

clips = {}
# A struck piece of cut glass has very brief, inharmonic upper modes.
GLASS = [(1,1,1), (1.478,.46,.6), (2.31,.31,.48), (3.102,.25,.42), (4.9,.15,.21)]
STONE = [(1,1,1), (1.733,.37,.6), (2.81,.19,.65), (4.113,.15,.32)]
BELL = [(1,1,1), (2.006,.41,.64), (3.001,.17,.46), (4.07,.13,.33), (6.83,.065,.23)]


def finish(name,x,reverb=.0,rt=.64,drive=1.5):
    x = filter_sound(x,38,14500)
    x = shape(x/peak(x),drive)
    if reverb:
        x = room(x,rt,reverb,6300,.01,tail=min(.85,rt*.47))
    x[:14] *= np.linspace(0,1,14)[:,None]
    n=min(len(x)//5,round(.038*SR))
    x[-n:] *= np.linspace(1,0,n)[:,None]
    clips[name] = (.875*x/peak(x)).astype(np.float32)


def click(freq,body,life=.024,crisp=1):
    t = clock(life*7+.012)
    y = .99*tone(t,body,body*1.15,.0041)*fade(t,.00049,life*.47)
    y += .41*resonance(t,body*1.91,STONE,.00037,life*.43)
    y += .29*resonance(t,freq,GLASS,.0003,life*.78)
    y += .57*wind(t,500,4800)*fade(t,.00012,.0027)*crisp
    y += .27*wind(t,2700,10800)*fade(t,.00008,.0019)*crisp
    return y


def taps():
    for name,glass,body,life in [('pick',1870,461,.021), ('snap',1580,266,.021),
                                 ('land',1318,305,.016), ('rattle',2390,695,.015),
                                 ('reject',904,235,.034), ('menu',1470,490,.021)]:
        x = stereo(.24)
        put(x,click(glass,body,life),.001)
        put(x,click(glass*1.74,body*1.1,.011),.004,.51,-.31)
        put(x,click(glass*.85,body*.87,.014),.019 if name=='pick' else .011,.34,.46)
        if name=='pick':
            t=clock(.17)
            put(x,tone(t,685,-405,.009)*fade(t,.001,.013),.001,.46)
        finish(name,x,.12,drive=1.7)


def sparkle(length=.26,pitch=2600):
    t=clock(length)
    y=resonance(t,pitch,GLASS,.00036,length*.14)
    y+=wind(t,2600,8400)*fade(t,.00035,.0033)*.27
    return y


def debris(x,num,span,pitch=1,amount=1,offset=0):
    for i in range(num):
        u=(i+rng.random())/num
        pos=u**1.82
        amp=rng.uniform(.1,.47)*(1-.72*pos)
        p=2**rng.uniform(9.6,12.35)*pitch
        put(x,sparkle(rng.uniform(.041,.20),p),offset+pos*span,amp*amount,rng.uniform(-.92,.92))


def splinters():
    for n in range(4):
        x=stereo(.41)
        t=clock(.25)
        # Fracture, followed by tiny individual fragments hitting one another.
        put(x,wind(t,510,5600)*fade(t,.00018,.014),amp=.41)
        put(x,wind(t,5500,12800)*fade(t,.00063,.035),amp=.16)
        put(x,click(1230+n*105,405+n*44),.001,.58)
        debris(x,19,.215,.95+n*.06,.53)
        finish('shard'+str(n),x,.22,.68,2.45)
    x=stereo(.58)
    t=clock(.48)
    put(x,tone(t,102,264,.015)*fade(t,.00065,.048))
    put(x,tone(t,189,270,.023)*fade(t,.0004,.038),amp=.62)
    put(x,wind(t,85,530)*fade(t,.0009,.046),amp=.48)
    put(x,wind(t,1100,7000)*fade(t,.00016,.009),amp=.37)
    put(x,click(1703,310,.035),.003,.65)
    finish('crack',x,.24,drive=2.25)


def musical():
    for name,base,seconds in [('bell',62,1.82),('star',74,1.95),('pearl',69,.7)]:
        t=clock(seconds)
        x=stereo(t)
        # Two lightly beating strings and the body of an open bell.
        f=hz(base)
        for p,det in [(-.47,.998),(.47,1.002)]:
            y=resonance(t,f*det,BELL,.0028,seconds*.19)
            y+=.21*resonance(t,f*3.003*det,GLASS,.0007,.061)
            put(x,y,amp=.68,pan=p)
        if name=='bell':
            put(x,tone(t,f*.5,f*.08,.017)*fade(t,.003,.12),amp=.62)
        if name=='pearl':
            put(x,tone(t,f,-f*.62,.021)*fade(t,.001,.057),amp=1.1)
        finish(name,x,.55,1.87,1.1)


def swish():
    for name,s,low in [('glide',.162,330),('gather',.26,158),('sweep',.65,105)]:
        t=clock(s)
        u=t/s
        x=stereo(t)
        for side in (-1,1):
            air=(wind(t,low,low*2.4)*.72+wind(t,430,1600)*.34+
                 wind(t,1900,7600)*.18*u)
            air*=np.sin(np.pi*u**1.28)**1.85
            put(x,air,0,.61,side)
        body=tone(t,low*1.51,-low,.58*s)*np.sin(np.pi*u)**2
        put(x,body,amp=.59)
        for i in range(6):
            put(x,sparkle(s*.32,820*1.255**i),s*(.16+.11*i),.075,i/4-.75)
        finish(name,x,.13,.65,drive=1.91)


def blast():
    for name,size in [('nova',1),('deep',1.42)]:
        t=clock(size*1.5)
        x=stereo(t)
        # Immediate punch that is still audible through a small speaker.
        put(x,tone(t,66/size,296,.019)*fade(t,.001,.16*size),amp=1.12)
        put(x,tone(t,132/size,290,.026)*fade(t,.001,.112*size),amp=.66)
        put(x,tone(t,196/size,245,.034)*fade(t,.0011,.082*size),amp=.35)
        put(x,wind(t,67,410)*fade(t,.003,.17*size),amp=.66)
        put(x,wind(t,1900,11200)*fade(t,.0002,.017),amp=.39)
        for side in (-1,1):
            z = (wind(t,110,840)*.72 + wind(t,750,4000)*.19 + wind(t,3400,9000)*.09)
            z *= (1+np.sin(TAU*t*7)*.23)*fade(t,.005,.197*size)
            put(x,z,.025,.69,side)
        debris(x,56,.73,1.18,.72,.034)
        for j,note in enumerate([50,57,62,66,69,74]):
            put(x,resonance(t,hz(note),BELL,.025,.31),.024*j,.15,(-1)**j*.47)
        finish(name,x,.4,1.84,drive=2.58)

    t=clock(.92)
    x=stereo(t)
    # Two fronts travel in opposite directions, with a short pitched core.
    for side in (-1,1):
        z=wind(t,270,2500)*.47 + wind(t,2300,10200)*.21
        z*=fade(t,.002,.134)
        put(x,z,0,.72,side)
        put(x,tone(t,152,1250+side*12,.064)*fade(t,.001,.080),0,.62,side*.79)
        put(x,tone(t,342,395,.119)*fade(t,.004,.116),.018,.25,side*.56)
    put(x,tone(t,91,254,.019)*fade(t,.001,.092),amp=.94)
    debris(x,31,.453,1.09,.53)
    finish('comet',x,.42,1.14,2.55)

    t=clock(1.83)
    x=stereo(t)
    put(x,tone(t,110,425,.023)*fade(t,.002,.211))
    for n,note in enumerate([50,57,62,66,69,74,76,78,81,86,88,90]):
        f=hz(note)
        pan=.74*np.sin(n*2.24)
        y=resonance(t,f,BELL,.012,.52,stretch=.00014)
        put(x,y,n*.026,.41*(1-n*.044),pan)
    for side in (-1,1):
        z=wind(t,780,5200)*.16+wind(t,85,465)*.67
        z*=fade(t,.018,.205)
        put(x,z,0,.81,side)
    debris(x,35,.75,1.3,.55)
    finish('prism',x,.71,2.43,1.91)

    x=stereo(.29)
    t=clock(.24)
    arc=wind(t,350,6400)*fade(t,.00024,.029)
    arc*=.65+.32*np.sin(t*TAU*95)+.13*np.cos(t*TAU*187)
    put(x,arc,amp=.76)
    put(x,tone(t,1075,-670,.017)*fade(t,.0007,.024),amp=.63)
    put(x,sparkle(.16,2600),.015,.53,.42)
    finish('arc',x,.31,.9)


def details():
    # A short tuned resonance on contact. The player sets the pitch by
    # choosing a gem. Keep the decay short enough for two quick taps.
    x=stereo(.42)
    t=clock(.4)
    for side in (-1,1):
        f=hz(74)*(1+side*.002)
        y=resonance(t,f,BELL,.0013,.074)
        y+=.45*resonance(t,2*f,GLASS,.00045,.019)
        y+=.59*tone(t,f*.5,f*.47,.009)*fade(t,.0012,.063)
        put(x,y,amp=.62,pan=side*.71)
    finish('touch',x,.31,1.13,1.16)

    # A descending sound from the falling board. Its length follows the
    # time until the heaviest stone touches down.
    t=clock(.41)
    x=stereo(t)
    u=t/t[-1]
    for side in (-1,1):
        envelope=np.sin(np.pi*(u**1.7))**1.27
        air=.49*wind(t,220,760)+.26*wind(t,960,3900)+.055*wind(t,3100,10800)
        air+=.16*tone(t,134,780+side*44,.139)
        put(x,air*envelope,pan=side)
        for k,note in enumerate([90,86,83,81,78,74]):
            put(x,sparkle(.075,hz(note)*(1+side*.005)),.062+.048*k,.165,side*.85)
    finish('fall',x,.115,.68,1.35)

    # Unequal impacts break up the mechanical rhythm of a large refill.
    for j in range(3):
        x=stereo(.21)
        t=clock(.15)
        put(x,tone(t,142+j*32,329,.007)*fade(t,.0005,.014+j*.002),amp=1.28)
        put(x,wind(t,240,2400)*fade(t,.00015,.005),amp=.62)
        put(x,click(1183+298*j,290+35*j,.014),.001,.58)
        put(x,click(2183-j*265,374,.011),.008+j*.004,.44,(j-1)*.4)
        finish('tumble'+str(j),x,.157,.6,1.92)

    # An open, slowly spreading chord lets a paired special ring beyond
    # the initial crack without a voice or a harsh game-show sting.
    x=stereo(2.45)
    t=clock(2.23)
    for k,note in enumerate([38,50,57,62,69,76,81,86]):
        f=hz(note)
        for side in (-1,1):
            drift=1+side*(.0012+.0014*k/8)
            y=tone(t,f*drift, -f*.041,.046)
            y+=.42*tone(t,f*drift*2.002)
            y+=.147*tone(t,f*drift*3.003)
            y*=fade(t,.036+.011*k,.46+.008*k)
            put(x,y,.019*k,.61/(1+k*.4),side*.75)
    finish('halo',x,.65,2.94,1.25)


def build():
    taps()
    splinters()
    swish()
    musical()
    blast()
    details()
    parts=[]
    data={}
    index=0
    for name,x in clips.items():
        silence=stereo(.09)
        index+=len(silence)
        parts.extend([silence,x])
        data[name]=[round(index/SR,6), round(len(x)/SR,6)]
        index+=len(x)
    parts.append(stereo(.1))
    master=WORK/'crystals.mp3'
    encode(np.concatenate(parts),master,224)
    (ASSETS/'crystals.js').write_text('const CRYSTALS = "'+
        base64.b64encode(master.read_bytes()).decode('ascii')+'";\n',encoding='ascii')
    (ROOT/'src'/'sounds.js').write_text('// Generated by tools/crystals.py. Offset and length in seconds.\n'
        +'const SOUNDS = '+json.dumps(data,indent=2)+';\n',encoding='utf-8')
    preview=stereo(13)
    for i,(name,t) in enumerate([('pick',0),('glide',.25),('snap',.364),('crack',.435),
            ('shard0',.45),('shard2',.515),('bell',.46),('land',.81),('rattle',.866),
            ('gather',1.4),('comet',1.62),('shard3',1.72),('nova',3.24),
            ('deep',5.04),('prism',7.3),('arc',7.53),('arc',7.6),('star',9.43),('pearl',10.99)]):
        put(preview,clips[name],t,.58 if name in ['nova','deep','prism','comet'] else .29)
    encode(preview,WORK/'audition.wav')
    print(len(clips),'sounds,',round(index/SR,3),'seconds')


if __name__=='__main__':
    build()
