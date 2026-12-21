// All times in milliseconds. The same impact list drives the sound, light,
// motion and vibration, including powers reached by another power.
const Motion = (() => {
  const {row, col} = typeof module !== 'undefined' ? require('./game.js') : Jewels;
  const distance = (i,j)=>Math.hypot(col(i)-col(j),row(i)-row(j));
  const speed = chain => 1/(1+.07*Math.min(4,chain-1));
  const names = {
    aurora:'Aurora', constellation:'Constellation', meteor:'Meteor shower',
    supernova:'Binary nova', starfall:'Starfall', crossfire:'Crossfire',
    row:'Comet', column:'Comet', nova:'Nova', prism:'Hypercube',
    flame:'Flame',star:'Star',solar:'Supernova',wildfire:'Wildfire'
  };
  const title=power=>power==='supernova'?names.solar:names[power];
  function transit(e,i) {
    if (e.source===i) return 0;
    const d = distance(i,e.source);
    if (e.aurora) return d*51;
    if (e.power==='prism') return 55 + 31*d + ((i*23)%71);
    if (e.power==='nova') return d*61;
    if (e.power==='flame') return d*88;
    if (e.power==='star') return d*46;
    if (e.power==='supernova') return d*52;
    return d*42;
  }

  function clear(result,board,chain,gentle=false) {
    const {hit,roots,born,effects,direct,combo,origin}=result;
    const blasts=effects.map(e=>({...e, aurora:combo==='aurora' && e.paired}));
    const start=Array(64).fill(Infinity);
    const fires=Array(64).fill(Infinity);
    const centre=origin>=0 ? origin : [...roots][Math.floor(roots.size/2)];
    const times=Array(64).fill(Infinity);
    const rate=speed(chain);
    for (const i of roots) {
      start[i]=direct.includes(i)?0:34+Math.min(74,distance(i,centre)*17);
    }
    if (combo==='meteor' || combo==='constellation') {
      start[direct.find(i=>board[i].power!=='prism')]=220;
    }
    // Expand the earliest waiting blast. A second path to the same target
    // can shorten the fuse, but never triggers a power a second time.
    const waiting=new Set(blasts);
    while (waiting.size) {
      let chosen, first=Infinity;
      for (const e of waiting) {
        const charge=e.aurora?246:e.copied?97:
          ({flame:117,star:157,supernova:226,prism:195,nova:136}[e.power] || 102);
        const time=start[e.source]+charge;
        if (time<first) { first=time; chosen=e; }
      }
      if (!chosen) throw new Error('Unreachable jewel in a blast');
      waiting.delete(chosen);
      fires[chosen.source]=first;
      for (const i of chosen.targets) start[i]=Math.min(start[i],first+transit(chosen,i));
    }
    for (const i of hit) times[i]=isFinite(fires[i])?fires[i]:start[i];
    const last=Math.max(...[...hit].map(i=>times[i]));
    const scale = gentle ? Math.min(.35,90/Math.max(1,last)) : Math.min(rate,1150/Math.max(1,last));
    for (const e of blasts) {
      e.start=start[e.source]*scale;
      e.time=fires[e.source]*scale;
      e.speed=scale;
      e.arrivals=e.targets.map(i=>e.time+transit(e,i)*scale);
    }
    blasts.sort((a,b)=>a.time-b.time);
    const electric = new Set(blasts.filter(e=>e.power==='prism' || e.power==='star').flatMap(e=>e.targets));
    const breaks=[...hit].map(i=>({
      i, colour:board[i].colour, time:times[i]*scale,
      power:board[i].power, born:born.get(i), electric:electric.has(i)
    })).sort((a,b)=>a.time-b.time);
    const end=last*scale;
    const birth=end+(gentle?10:82*rate);
    const events=[];
    if (combo) events.push({kind:'pair',time:blasts[0].time,combo,cell:origin});
    for (const e of blasts) {
      events.push({kind:'charge',time:e.start,blast:e});
      events.push({kind:'fire',time:e.time,blast:e});
    }
    const first = breaks[0];
    events.push({kind:'match',time:first.time,cell:first.i,chain,size:hit.size,special:!!blasts.length});
    // Pack near-simultaneous fractures into a single, heavier impact.
    // This limits voice count without losing the rhythm of the travelling front.
    let group;
    for (const cell of breaks) {
      if (!group || cell.time-group.time>27) {
        group={kind:'break',time:cell.time,cells:[],chain};
        events.push(group);
      }
      group.cells.push(cell);
    }
    if (born.size) {
      const [i,g]=born.entries().next().value;
      events.push({kind:'forge',time:birth,cell:i,power:g.power});
    }
    events.sort((a,b)=>a.time-b.time);
    const created=born.size===1?title(born.values().next().value.power):'';
    const label=names[combo] || (blasts.length>1?'Chain reaction':blasts.length?title(blasts[0].power):created);
    const duration=gentle ? end+88 : Math.max(end+123*rate,born.size?birth+170*rate:0,
      ...blasts.map(e=>e.time+Math.max(215*rate,...e.arrivals.map(t=>t-e.time+88*rate))));
    return {blasts,breaks,events,birth,duration,end,label,combo,chain,rate};
  }

  function gravity(fall,chain,gentle=false) {
    const rate=speed(chain);
    const pieces=[],events=[];
    for (let i=63;i>=0;i--) {
      const d=fall[i];
      if (!d) continue;
      const delay=gentle?0:((col(i)*23%37)+(7-row(i))*7)*rate;
      const contact=gentle?76:delay+(32+139*Math.sqrt(d))*rate;
      pieces.push({i,d,delay,contact});
    }
    pieces.sort((a,b)=>a.contact-b.contact);
    const last=pieces[pieces.length-1];
    let group;
    if (!gentle && pieces.some(p=>p.d>1)) {
      events.push({kind:'fall',time:0,cells:pieces,until:last.contact,chain});
    }
    for (const p of pieces) {
      if (!group || p.contact-group.time>31) {
        group={time:p.contact,kind:'land',cells:[],chain};
        events.push(group);
      }
      group.cells.push(p);
    }
    const duration=(last?.contact||0)+(gentle?26:99*rate);
    return {pieces,events,duration,rate};
  }
  return {clear,gravity,names,title};
})();
if (typeof module!=='undefined') module.exports=Motion;
