// A slow, shifting chamber of bowed tones and plucked glass. All notes and
// room reflections are synthesised locally, including the game's cues.
function createMusic(prefs) {
  let ac, master, strings, fx, room, timer, next, beat=0;
  const step=.83;
  const chords=[
    [38,45,54,57,64], [35,42,54,57,62], [31,43,50,59,66], [33,45,52,59,62],
    [30,42,50,57,64], [31,43,54,59,62], [40,47,55,59,66], [33,40,52,57,62],
    [35,47,54,62,69], [30,42,54,61,69], [31,38,55,62,69], [38,45,54,61,64],
    [40,47,55,62,66], [31,38,54,59,62], [33,45,52,59,62], [33,40,52,57,61]
  ];
  const melody=[
    [76,0,78,0,81,78,0,0], [0,0,74,0,0,73,71,0],
    [69,0,0,71,74,0,0,0], [0,0,76,0,74,0,0,0],
    [0,0,69,0,73,0,76,0], [78,0,0,74,0,0,0,0],
    [71,0,74,0,78,0,76,0], [0,0,0,0,73,0,69,0]
  ];
  const hz = midi => 440*Math.pow(2,(midi-69)/12);
  function tone(bus, f, type, at, attack, life, level, pan=0) {
    const osc=ac.createOscillator(), gain=ac.createGain(), space=ac.createStereoPanner();
    osc.type=type;
    osc.frequency.value=f;
    space.pan.value=pan;
    gain.gain.setValueAtTime(0,at);
    gain.gain.linearRampToValueAtTime(level,at+attack);
    gain.gain.exponentialRampToValueAtTime(.00001,at+life);
    osc.connect(gain).connect(space).connect(bus);
    osc.start(at);
    osc.stop(at+life+.02);
  }
  function chime(bus,midi,at,volume,life=1.9,pan=0) {
    const f=hz(midi);
    tone(bus,f,'sine',at,.016,life,volume,pan);
    tone(bus,f*2.006,'sine',at,.008,life*.53,volume*.21,pan);
    tone(bus,f*3.003,'sine',at,.005,life*.25,volume*.055,-pan);
  }
  function schedule() {
    if (!ac || ac.state!=='running') return;
    if(next<ac.currentTime) next=ac.currentTime+.04;
    while(next<ac.currentTime+.24) {
      const bar=Math.floor(beat/8), n=beat%8;
      const chord=chords[bar%chords.length];
      if(n===0 && prefs.music) {
        chord.forEach((note,i)=>{
          const f=hz(note), t=next+i*.088;
          const vol=i===0?.102:i===1?.064:.042;
          // Swell slowly, then let the chords overlap through the reverb.
          tone(strings,f,'sine',t,1.95,13,vol,-.42);
          tone(strings,f*1.002,'sine',t+.15,2.3,13,vol*.85,.42);
          tone(strings,f*.999,'triangle',t+.12,1.85,11,vol*.17,.05);
        });
      }
      const lead=melody[(bar+Math.floor(bar/16)*2)%8][n];
      if (lead && prefs.music) chime(strings,lead,next,.051,4.7,.22);
      if ((n===1 || n===4 || n===6) && prefs.music) {
        const note=chord[(bar+n)%3+2];
        chime(strings,note,next+.032,.035,3.9,-.45);
        if(n===6 && bar%2) chime(strings,chord[3]+12,next+step/2,.021,3,.45);
      }
      next+=step;
      beat++;
    }
  }
  function volume() {
    if (!ac) return;
    const t=ac.currentTime;
    master.gain.setTargetAtTime(prefs.muted?0:.78,t,.045);
    strings.gain.setTargetAtTime(prefs.music/100,t,.12);
    fx.gain.setTargetAtTime(prefs.sounds/100,t,.04);
  }
  function start() {
    if (!window.AudioContext) return;
    if (!ac) {
      ac=new AudioContext();
      master=ac.createGain(); fx=ac.createGain(); strings=ac.createGain();
      const warm=ac.createBiquadFilter();
      warm.frequency.value=1350; warm.Q.value=.25;
      strings.connect(warm).connect(master);
      fx.connect(master);
      const buffer=ac.createBuffer(2,Math.floor(2.9*ac.sampleRate),ac.sampleRate);
      for(let c=0;c<2;c++){
        const channel=buffer.getChannelData(c);
        for(let i=0;i<channel.length;i++) channel[i]=(Math.random()*2-1)*(1-i/channel.length)**3;
      }
      room=ac.createConvolver();
      room.buffer=buffer;
      const wet=ac.createGain(); wet.gain.value=.51;
      warm.connect(room); fx.connect(room);
      room.connect(wet).connect(master);
      master.connect(ac.destination);
      strings.gain.value=fx.gain.value=master.gain.value=0;
      volume();
      next=ac.currentTime+.07;
      timer=setInterval(schedule,120);
    }
    if(ac.state==='suspended') ac.resume().catch(()=>{});
    schedule();
  }
  function play(kind,chain=1) {
    if(!ac || prefs.muted || !prefs.sounds) return;
    const t=ac.currentTime+.006;
    const tones = {
      select:[74], swap:[62,69], back:[69,64], hint:[78,81], land:[50,57],
      level:[62,69,74,78,81,86], magic:[74,78,81,86], shuffle:[71,69,66,62]
    };
    if(kind==='clear') {
      const notes=[62,66,69,74,76,78,81,86];
      const base=Math.min(5,chain-1);
      for(let i=0;i<3;i++) chime(fx,notes[base+i],t+i*.068,.17-i*.035,1.65,(i-1)*.21);
      return;
    }
    const long=['level','magic','shuffle'].includes(kind);
    tones[kind].forEach((n,i)=>chime(fx,n,t+i*(long?.115:.062),
      kind==='land'?.045:long?.115:.084,long?2.65:.73));
  }
  document.addEventListener('visibilitychange',()=>{
    if (!ac) return;
    if(document.hidden) { clearInterval(timer); ac.suspend().catch(()=>{}); }
    else { ac.resume().catch(()=>{}); timer=setInterval(schedule,120); }
  });
  return {start,volume,play};
}
