// Voice choices use their own history and never draw from the random
// sequence used to refill the board. Only actual play updates the save.
function createBanter(history,remember) {
  // Version 8 saved offsets into a flat list. Keep those 96 slots stable
  // and append the newer takes so returning players hear fresh lines first.
  const groups=Object.entries(QUIPS);
  const oldCount=key=>key==='quick'?40:key==='big'?24:4;
  const all=groups.flatMap(([key,lines])=>lines.slice(0,oldCount(key)))
    .concat(groups.flatMap(([key,lines])=>lines.slice(oldCount(key))));
  const records=Object.entries(RECORD_CUES).filter(([key])=>key.startsWith('crew')).map(([,line])=>line);
  // Only the fireworks can play these. Keep previous voice history offsets stable.
  const library=all.concat(records);
  const recent=Array.isArray(history)?[...new Set(history.map(i=>library[i]).filter(Array.isArray))]:[];
  const demos=new Map();
  const opening=[QUIPS.big[25],QUIPS.quick[1],QUIPS.big[27],QUIPS.quick[41],QUIPS.quick[5],
    QUIPS.big[0],QUIPS.quick[42],QUIPS.big[4],QUIPS.cascade[2],QUIPS.big[30]];
  const reel=[...opening,...all.filter(line=>!opening.includes(line))];
  return (tier,preview,occasion,audition)=>{
    if(audition>=0) return reel[audition%reel.length];
    if(occasion==='row' || occasion==='column') occasion='comet';
    const special=occasion==='record'?records:QUIPS[occasion];
    const general=tier>=3?QUIPS.big:QUIPS.quick;
    if(preview) {
      const pool=special || general;
      const i=demos.get(pool) || 0;
      demos.set(pool,(i+1)%pool.length);
      return pool[i];
    }
    // A run of the same special gets unrelated asides between its sketches.
    const pool=special && (special===records || !recent.slice(-3).some(line=>special.includes(line)))?special:general;
    let choices=pool.filter(line=>!recent.includes(line));
    if(!choices.length) {
      // Once everyone has been heard, shuffle among the least recent quarter.
      choices=recent.filter(line=>pool.includes(line)).slice(0,Math.ceil(pool.length/4));
    }
    const otherVoices=choices.filter(line=>line[3]!==recent[recent.length-1]?.[3]);
    if(otherVoices.length) choices=otherVoices;
    const roll=window.crypto?.getRandomValues(new Uint32Array(1))[0] ?? Date.now();
    const line=choices[roll%choices.length];
    const previous=recent.indexOf(line);
    if(previous!==-1) recent.splice(previous,1);
    recent.push(line);
    remember(recent.map(q=>library.indexOf(q)));
    return line;
  };
}

// A short bank of pre-rendered instrument strikes keeps the first few
// milliseconds of each sound intact even when a big wave fills the screen.
function createMusic(prefs,lastPosition,storePosition,history,rememberLines=()=>{}) {
  const Audio=window.AudioContext || window.webkitAudioContext;
  const Offline=window.OfflineAudioContext || window.webkitOfflineAudioContext;
  const track=document.getElementById('ambience');
  const piece=document.getElementById('piece');
  // Centre of the eight-beat overlap in tools/stillwater.py. A single
  // streaming audio element keeps both movements on one gapless timeline.
  const second=31.5*8*.935;
  let current=-1,skipTimer,pauseTimer;
  const pan=i=>i===undefined || i<0 ? 0 : (i%8-3.5)*.167;
  const pitch=semitones=>2**(semitones/12);
  const steps=[0,2,4,7,9,12,14,16,19,21,24];
  const cuts=[4,-3,9,0,7,2,12,-5,16];
  const accents={
    crossfire:[0,7,12],starfall:[19,16,12,7,4],supernova:[-12,0,7,12,19],
    meteor:[12,19,16,14,9,7],constellation:[4,7,12,16,19,21],aurora:[0,7,12,14,16,19,21,24]
  };
  let context,master,bed,music,fx,backing,speech,buffer,extra,crew,records,pending,shard=0,streamed=false,started=false;
  let lastLine=-10,lastTier=-1,playingLine,lineEnd=-10;
  const quip=createBanter(history,rememberLines);
  let lastPower=-1,lastWarm=-1,lastHaptic=-1,lastLanding=-1,lastCrack=-1,active=0,landing=0;
  function updateTitle() {
    const n=Number(track.currentTime>=second-.025);
    if(current===n) return;
    current=n;
    const names=['Still Water','Pippa’s Nocturne'];
    piece.querySelector('span').textContent=names[n];
    piece.title='Skip to '+names[1-n];
    piece.setAttribute('aria-label',names[n]+'. '+piece.title);
  }
  function remember() {
    if(started && track.readyState && isFinite(track.currentTime)) storePosition(track.currentTime);
  }
  function resumePosition() {
    if(Number.isFinite(lastPosition) && lastPosition>0 && lastPosition<track.duration) {
      track.currentTime=lastPosition;
    }
    lastPosition=null;
    updateTitle();
  }
  if (track.readyState) resumePosition();
  else track.addEventListener('loadedmetadata',resumePosition,{once:true});
  track.addEventListener('timeupdate',updateTitle);
  updateTitle();
  window.addEventListener('pagehide',remember);
  piece.onclick=()=>{
    clearTimeout(skipTimer);
    lastPosition=null;
    const target=current?0:second;
    if (music) music.gain.setTargetAtTime(0,context.currentTime,.038);
    skipTimer=setTimeout(()=>{
      track.currentTime=target;
      storePosition(target);
      updateTitle();
      volume();
    },music?142:0);
  };

  function decodeClip(dc,data) {
    const raw=atob(data);
    const bytes=new Uint8Array(raw.length);
    for (let i=0;i<raw.length;i++) bytes[i]=raw.charCodeAt(i);
    return dc.decodeAudioData(bytes.buffer);
  }
  function decode(dc) {
    // The speech track is about five minutes long. Keep its native rate in
    // memory and let Web Audio resample only the few seconds being played.
    let speechDecoder=dc;
    if(Offline) {
      try {speechDecoder=new Offline(1,1,24000);} catch { /* use the main decoder */ }
    }
    return Promise.allSettled([
      decodeClip(dc,CRYSTALS).then(b=>{buffer=b;}),
      decodeClip(dc,ENCORE).then(b=>{extra=b;}),
      decodeClip(speechDecoder,BANTER).then(b=>{crew=b;}),
      decodeClip(speechDecoder,RECORD_AUDIO).then(b=>{records=b;})
    ]).then(()=>{pending=null;});
  }
  // Decoding doesn't need an output device or permission to start playback.
  if (Offline) {
    try { pending=decode(new Offline(2,1,44100)); } catch { /* try again on first input */ }
  }

  function volume() {
    if (!started) return;
    const musicLevel=.92*(prefs.music/100);
    if (context) {
      const now=context.currentTime;
      master.gain.setTargetAtTime(prefs.muted?0:.94,now,.022);
      fx.gain.setTargetAtTime(1.14*(prefs.sounds/100)**.84,now,.017);
      speech.gain.setTargetAtTime(.88*prefs.voice/100,now,.025);
      if ((prefs.muted || !prefs.voice) && playingLine) stopLine(now);
      music.gain.setTargetAtTime(musicLevel,now,.08);
    }
    if (!streamed) {
      track.volume=musicLevel;
      track.muted=prefs.muted || !prefs.music;
    }
    clearTimeout(pauseTimer);
    if(prefs.muted || !prefs.music) {
      pauseTimer=setTimeout(()=>track.pause(),300);
    } else if (!document.hidden && track.paused) {
      track.play().catch(()=>{});
    }
  }

  function start() {
    if (document.hidden) return;
    if (!context) {
      try { if(Audio && !started) context=new Audio({latencyHint:'interactive'}); }
      catch { /* Native music is still available. */ }
      if(!context) {started=true;volume();return;}
      const c=context;
      master=c.createGain(); bed=c.createGain(); fx=c.createGain(); music=c.createGain();
      const limiter=c.createDynamicsCompressor();
      limiter.threshold.value=-6;
      limiter.knee.value=5;
      limiter.ratio.value=12;
      limiter.attack.value=.002;
      limiter.release.value=.14;
      speech=c.createGain();backing=c.createGain();
      speech.gain.value=.88*prefs.voice/100;
      speech.connect(limiter);
      fx.connect(backing);
      music.connect(bed).connect(backing);
      backing.connect(limiter);
      limiter.connect(master).connect(c.destination);
      // A bare file:// project can have an opaque origin. Leave its
      // soundtrack on the HTML player. The gift embeds it as a data URL.
      if (location.protocol!=='file:' || track.src.startsWith('data:')) {
        try { c.createMediaElementSource(track).connect(music); streamed=true; }
        catch { /* direct media playback is still available */ }
      }
      music.gain.value=0;
      master.gain.value=prefs.muted?0:.94;
      fx.gain.value=1.14*(prefs.sounds/100)**.84;
      if (!pending && (!buffer || !extra || !crew || !records)) pending=decode(c);
      started=true;
      volume();
    }
    if(context.state==='suspended' || context.state==='interrupted') context.resume().catch(()=>{});
    if(track.paused && prefs.music && !prefs.muted) track.play().catch(()=>{});
  }

  function duck() {
    if (!bed) return;
    const t=context.currentTime;
    bed.gain.cancelScheduledValues(t);
    bed.gain.setTargetAtTime(.61,t,.032);
    bed.gain.setTargetAtTime(1,t+.37,.36);
  }

  const bank=name=>RECORD_CUES[name]?records:ENCORE_CUES[name]?extra:buffer;
  function sample(name,amp=1,rate=1,position=0,delay=0) {
    if (!context || prefs.muted || !prefs.sounds || active>=58) return;
    const clip=bank(name);
    if (!clip) {
      const t=context.currentTime;
      if (pending) pending.then(()=>{
        if (bank(name) && context.currentTime-t<.25) sample(name,amp,rate,position,delay);
      });
      return;
    }
    trigger(clip,RECORD_CUES[name] || ENCORE_CUES[name] || SOUNDS[name],false,amp,rate,position,delay);
  }

  function stopLine(now) {
    if (!playingLine) return;
    playingLine.gain.gain.setTargetAtTime(0,now,.009);
    playingLine.source.stop(now+.042);
    playingLine=null;
    backing.gain.cancelScheduledValues(now);
    backing.gain.setTargetAtTime(1,now,.08);
    lineEnd=now;
  }

  function trigger(clip,[offset,len],spoken,amp,rate,position,delay) {
    const source=context.createBufferSource();
    source.buffer=clip;
    source.playbackRate.value=rate;
    const gain=context.createGain();
    gain.gain.value=amp;
    source.connect(gain);
    if (spoken) {
      playingLine={source,gain};
      gain.connect(speech);
    } else if (context.createStereoPanner && position) {
      const p=context.createStereoPanner();
      p.pan.value=Math.max(-1,Math.min(1,position));
      gain.connect(p).connect(fx);
    } else gain.connect(fx);
    source.onended=()=>{active--;if(playingLine?.source===source)playingLine=null;};
    active++;
    source.start(context.currentTime+delay,offset,len);
  }

  let recordActive=false;
  function praise(tier,preview=false,occasion='',audition=-1) {
    if(tier<0 || !context || !prefs.voice || prefs.muted || document.hidden) return false;
    const record=occasion==='record';
    if(record!==recordActive) return false;
    const now=context.currentTime;
    // Let both voices finish a joke before the next cascade can interrupt.
    const gap=tier>lastTier?1.68:tier>=3?3.2:tier===lastTier?8.8:4.8;
    if(!preview && !record && (now<lineEnd+.15 || now-lastLine<gap)) return false;
    if(pending && !(record?records:prefs.cast==='classic'?extra:crew)) {
      const cast=prefs.cast;
      pending.then(()=>{
        if(prefs.cast===cast && context.currentTime-now<.75) praise(tier,preview,occasion,audition);
      });
      return false;
    }
    const comic=prefs.cast!=='classic' && (record || !!crew);
    const clip=record?records:comic?crew:extra;
    if(!clip) return false;
    const line=comic?quip(tier,preview,occasion,audition):record?RECORD_CUES.classic:ENCORE_CUES['praise'+tier];
    if(!preview) {lastLine=now; lastTier=tier;}
    stopLine(now);
    const delay=record ? .54 : .054;
    lineEnd=now+delay+line[1];
    const gain=backing.gain;
    gain.cancelScheduledValues(now);
    gain.setTargetAtTime(record ? .48 : .69,now+(record ? .38 : 0),.035);
    gain.setTargetAtTime(1,lineEnd-((comic || record) ? .29 : 1.36),.29);
    trigger(clip,line,true,1,1,0,delay);
    return true;
  }

  function notes(seq,volume,spacing=.085,position=0) {
    seq.forEach((n,i)=>sample(n>=12?'star':'bell',volume/(1+i*.13),
      pitch(n>=12?n-12:n),position*((i%2)?-.4:1),spacing*i));
  }
  function pulse(ms,strength=.3) {
    if (!prefs.vibration || prefs.gentle || document.hidden) return;
    const t=performance.now();
    if (lastHaptic>=0 && t-lastHaptic<52 && ms<15) return;
    lastHaptic=t;
    if (padRumble?.(ms,strength)) return;
    if (navigator.vibrate && navigator.maxTouchPoints) {
      try { navigator.vibrate(ms); } catch { /* optional device output */ }
    }
  }
  let padRumble;
  function play(kind,i=-1,b=-1) {
    const p=pan(i),r=.97+Math.random()*.06;
    switch(kind) {
      case 'step':
        sample('rattle',.105,r,p);
        break;
      case 'pick':
        sample('pick',.35,r*(1+(i%5-2)*.047),p);
        sample('touch',.144,pitch(cuts[b]??0),p,.004);
        pulse(7,.12);
        break;
      case 'select':
        sample('menu',.34,r);
        sample('pearl',.15,1);
        break;
      case 'swap':
        sample('glide',.273,r,p);
        sample('pearl',.124,b>i?1:.84,pan(b),.041);
        break;
      case 'snap':
        sample('snap',.376,r*.87,p);
        pulse(10,.18);
        break;
      case 'back':
        sample('reject',.37,.88,p);
        sample('glide',.17,1.14,-p);
        sample('land',.21,.8,p,.134);
        pulse(9);
        break;
      case 'level':
        notes([0,7,12,16,19,24],.245,.138,.3);
        sample('sweep',.13,1.1);
        break;
      case 'tunnel':
        sample('passage',.358);
        pulse(16,.36);
        break;
      case 'arrival':
        sample('arrival',.426);
        pulse(26,.59);
        break;
      case 'gift':
        sample('gather',.23,.72);
        notes([4,7,12,14,19],.22,.084);
        break;
      case 'record':
        recordActive=true;
        sample('arrival',.43,1.18);
        notes([0,7,12,16,19,24],.28,.075,.46);
        pulse(36,.72);
        praise(5,i===1,'record');
        break;
      case 'launch':
        sample('launch',.12,r,i);
        break;
      case 'burst':
        sample('burst',.37,r+b,i);
        sample('star',.16,pitch(i<0?4:7),i,.06);
        break;
      case 'recordEnd':
        recordActive=false;
        if(playingLine) stopLine(context.currentTime);
        break;
      case 'hint':
        notes([7,14,16],.24,.078);
        break;
      case 'shuffle':
        sample('sweep',.4);
        notes([16,12,9,7],.26,.09);
        break;
      case 'finish':
        sample('halo',.25,.76);
        notes([19,16,14,12,7,12],.23,.175,0);
        break;
    }
  }

  function cue(event) {
    const {kind,cell,blast,cells}=event;
    const chain=event.chain || 1;
    const p=cells ? cells.reduce((a,c)=>a+pan(c.i),0)/cells.length : pan(blast?.source??cell);
    const t=performance.now();
    const r=.94+Math.random()*.12;
    if (kind==='charge') {
      if (t-lastWarm<80 && lastWarm>=0) return;
      lastWarm=t;
      const rate=Math.min(2,.215/Math.max(.09,(blast.time-blast.start)/1000));
      sample('gather',blast.copied?.106:.21,rate,p);
      duck();
    } else if (kind==='pair') {
      sample('halo',event.combo==='aurora'?.52:.33,1,0,.045);
      notes(accents[event.combo],.2,event.combo==='aurora'?.09:.066,p);
    } else if (kind==='fire') {
      const gap=lastPower<0?1000:t-lastPower;
      if (gap<34) return;
      lastPower=t;
      const power=blast.power;
      const intensity=(gap<125?.47:1)*(blast.copied?.49:1);
      const deep=blast.aurora || blast.radius>3 || power==='supernova';
      if (power==='flame') {
        sample('fire',.85*intensity,deep?.80:r,p);
      } else if (power==='star') {
        sample('electric',.81*intensity,r,p);
        sample('arc',.19*intensity,1.25,-p,.099);
      } else if (power==='supernova') {
        sample('fusion',.923*intensity,1,p);
        sample('halo',.29*intensity,1,0,.183);
      } else if (power==='prism') {
        sample('prism',.73*intensity,blast.aurora?.86:1,p);
        if (blast.aurora) sample('deep',.64,1,0,.012);
      } else if (power==='nova') {
        sample(deep?'deep':'nova',.79*intensity,r,p);
      } else {
        sample('comet',.69*intensity,power==='column'?r*.9:r,p);
        if (blast.paired) sample('sweep',.19,r,0);
      }
      pulse(deep?44:blast.radius?32:power==='star'?28:21,deep?1:.74);
    } else if (kind==='match') {
      sample('crack',event.special?.23:.359,r*(1+Math.min(6,chain-1)*.047),p);
      const root=Math.min(8,chain-1);
      const note=steps[root];
      const strength=event.special?.16:.285;
      sample(note>=12?'star':'bell',strength,pitch(note>=12?note-12:note),p,.025);
      sample('star',strength*.51,pitch(steps[root+2]-12),p*.56,.138);
      if (chain>=2) sample('star',.136,pitch(steps[Math.min(10,root+4)]-12),-p,.199);
      if (chain===3 || chain===6) sample('halo',.196,1,-p,.069);
      if (!event.special) pulse(11+Math.min(chain,5)*2,.31+.05*chain);
    } else if (kind==='break') {
      const gap=lastCrack<0?400:t-lastCrack;
      if (gap<36) return;
      lastCrack=t;
      const amp=Math.min(.29,.165+cells.length*.023)*(gap<112?.47:1);
      sample('shard'+(shard++%4),amp,r*(1+Math.min(chain-1,6)*.069),p);
      if (cells.some(c=>c.electric)) sample('arc',.187,r,p);
    } else if (kind==='forge') {
      sample('gather',.12,1.14,p);
      notes(({prism:[4,7,12,16,19],supernova:[0,4,7,12,16,19,24],star:[2,9,14,21]})[event.power] || [7,12,16],.19,.064,p);
      sample('pick',.265,1.28,p);
      pulse(18,.52);
    } else if (kind==='fall') {
      sample('fall',Math.min(.151,.052+cells.length*.004),410/event.until,p);
    } else if (kind==='land') {
      const gap=lastLanding<0?500:t-lastLanding;
      if (gap<53) return;
      const weight=Math.max(...cells.map(c=>c.d));
      const rate=r*(.86-weight*.032+Math.min(4,chain-1)*.071);
      const strike=(landing++%4);
      const clip=strike===3?'land':'tumble'+strike;
      sample(clip,Math.min(.294,.179+.026*cells.length)*(gap<145?.55:1),rate,p);
      if (cells.length>1) sample('rattle',.079,r*1.15,-p,.017);
      if (gap>145) {
        sample('pearl',.122,pitch(steps[Math.min(5,chain-1)]-3),p);
        if (weight>1) pulse(9,.17);
      }
      lastLanding=t;
    }
  }
  document.addEventListener('visibilitychange',()=>{
    if (!started) return;
    if (document.hidden) {remember();track.pause();context?.suspend().catch(()=>{});}
    else start();
  });
  return {start,volume,play,cue,praise,remember,controller(callback) {padRumble=callback;}};
}
