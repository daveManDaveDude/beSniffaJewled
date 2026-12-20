const test=require('node:test');
const assert=require('node:assert/strict');
const J=require('../src/game');
const M=require('../src/motion');
const board=()=>Array.from({length:64},(_,i)=>({colour:(J.row(i)+J.col(i))%6,power:''}));

test('four through eight make the correct jewel in either direction',()=>{
  for(const step of [1,8]) for(const length of [4,5,6,7,8]) {
    const b=board(), first=step===1?24:3;
    for(let n=0;n<length;n++) b[first+n*step].colour=6;
    const power=length===4?'flame':length===5?'prism':'supernova';
    const w=J.wave(b);
    assert.equal(w.born.size,1);
    const g=[...w.born.values()][0];
    assert.deepEqual(g,{power,colour:length===5?8:6});
    const plan=M.clear(w,b,1);
    assert.equal(plan.events.find(e=>e.kind==='forge').power,power);
    assert.equal(plan.label,M.title(power));
  }
});

test('rotated Ts, Ls and a plus create just one Star at the intersection',()=>{
  for(const dx of [-2,-1,0]) for(const dy of [-2,-1,0]) {
    const b=board();
    for(let n=0;n<3;n++) {
      b[27+dx+n].colour=7;
      b[27+(dy+n)*8].colour=7;
    }
    const w=J.wave(b);
    assert.equal(w.hit.size,5);
    assert.deepEqual([...w.born],[[27,{colour:7,power:'star'}]]);
  }
});

test('Flame, Star and Supernova detonate on a match and through a single swap',()=>{
  for(const [power,amount] of [['flame',9],['star',15],['supernova',39]]) {
    const b=board();
    for(const i of [26,27,28]) b[i].colour=6;
    b[27].power=power;
    const w=J.wave(b);
    assert.equal(w.hit.size,amount);
    assert.equal(w.effects[0].power,power);
    for(const i of w.hit) {
      const dx=Math.abs(J.col(i)-3),dy=Math.abs(J.row(i)-3);
      assert.ok(power==='flame'?Math.max(dx,dy)<=1:Math.min(dx,dy)<=(power==='star'?0:1));
    }
    for(const i of [0,7,56,63,52,27]) {
      const b=board(),a=i%8===7?i-1:i+1;
      b[a].power=power;
      J.swap(b,a,i);
      const w=J.wave(b,a,i);
      assert.equal(w.hit.size,power==='flame'&&i!==52&&i!==27?4:amount);
      assert.ok([...w.hit].every(j=>j>=0 && j<64));
      if(power==='supernova') assert.equal(w.effects[0].lines.length,6);
      assert.equal(M.clear(w,b,1).label,M.title(power));
    }
  }
});

test('a flame lights a star which reaches a supernova and then a cube, once each',()=>{
  const b=board();
  b[9].power='flame';b[18].power='star';b[50].power='supernova';
  b[55]={colour:8,power:'prism'};
  const w=J.wave(b,9,10);
  for(const gentle of [false,true]) {
    const p=M.clear(w,b,2,gentle);
    assert.deepEqual(p.blasts.map(e=>e.source),[9,18,50,55]);
    assert.equal(p.events.filter(e=>e.kind==='fire').length,4);
    for(let i=1;i<4;i++) {
      const prev=p.blasts[i-1],now=p.blasts[i];
      const arrival=prev.arrivals[prev.targets.indexOf(now.source)];
      assert.ok(Math.abs(arrival-now.start)<.001 && now.time>now.start);
    }
    assert.equal(new Set(p.breaks.map(e=>e.i)).size,w.hit.size);
  }
});

test('a Hypercube picks the swapped colour and carries its partner’s power',()=>{
  for(const power of ['', 'star','flame','supernova']) for(const [a,b] of [[19,27],[27,19]]) {
    const g=board();
    g[a]={colour:8,power:'prism'};g[b].power=power;
    const colour=g[b].colour;
    J.swap(g,a,b);
    const targets=g.flatMap((s,i)=>s.colour===colour?[i]:[]);
    const w=J.wave(g,a,b);
    if(!power) assert.deepEqual(w.hit,new Set([b,...targets]));
    else assert.deepEqual(new Set(w.effects.filter(e=>e.power===power).map(e=>e.source)),new Set(targets));
    const p=M.clear(w,g,1);
    assert.ok(p.events.every(e=>isFinite(e.time)&&e.time<=p.duration));
  }
});

test('the six voice tiers are earned by different feats, leaving a plain three quiet',()=>{
  const feats=[{count:3},{born:['flame']},{born:['star']},{born:['prism']},
    {best:31,fired:3},{born:['supernova']},{combo:'aurora'}];
  assert.deepEqual(feats.map(J.praise),[-1,0,1,2,3,4,5]);
  assert.deepEqual([1,2,3,4,5,6,7].map(chain=>J.praise({chain})),[-1,0,2,3,4,4,5]);
  const g={hearts:7,gifts:2,board:board()};
  const gift=J.gift(g,()=>.15);
  assert.deepEqual(gift.link.map(i=>g.board[i].power),['star','supernova']);
  assert.equal(J.runs(g.board).length,0);
});

test('every ordered pairing on every adjacent edge has a finite sound and motion plan',()=>{
  const powers=[...J.powers,'prism'];
  let checks=0;
  for(let a=0;a<64;a++) for(const b of [a+1,a+8]){
    if(!J.adjacent(a,b)) continue;
    for(const left of powers) for(const right of powers){
      if(!left && !right) continue;
      const g=board();
      for(const [i,power] of [[a,left],[b,right]]) {
        g[i].power=power;
        if(power==='prism') g[i].colour=8;
      }
      J.swap(g,a,b);
      const wave=J.wave(g,a,b);
      assert.ok(wave.hit.has(a) && wave.hit.has(b) && wave.hit.size<=64);
      if(left && right) assert.ok(wave.combo);
      for(const gentle of [true,false]){
        const plan=M.clear(wave,g,1,gentle);
        assert.equal(plan.breaks.length,wave.hit.size);
        assert.equal(new Set(plan.blasts.map(shot=>shot.source)).size,plan.blasts.length);
        assert.ok(plan.events.every(cue=>cue.time>=0 && cue.time<=plan.duration));
        assert.ok(plan.blasts.every(blast=>blast.arrivals.every(Number.isFinite)));
        assert.ok(plan.label);
        checks++;
      }
    }
  }
  assert.equal(checks,112*(powers.length**2-1)*2);
});
