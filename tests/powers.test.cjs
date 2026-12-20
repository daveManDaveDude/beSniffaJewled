const test=require('node:test');
const assert=require('node:assert/strict');
const J=require('../src/game');
const M=require('../src/motion');
function plain(){
  return Array.from({length:64},(_,i)=>({colour:(J.row(i)+J.col(i))%6,power:''}));
}
function put(b,i,power) {
  b[i]={power,colour:b[i].colour};
}
function timeline(b,w) {
  for (const gentle of [false,true]) {
    const p=M.clear(w,b,1,gentle);
    assert.equal(p.breaks.length,w.hit.size);
    assert.equal(new Set(p.blasts.map(z=>z.source)).size,p.blasts.length);
    assert.equal(p.events.filter(e=>e.kind==='fire').length,w.effects.length);
    assert.equal(p.events.filter(e=>e.kind==='break').flatMap(e=>e.cells).length,p.breaks.length);
    assert.ok(p.duration>0 && p.duration<=(gentle?300:1580));
    let t=0;
    for (const e of p.events) {
      assert.ok(e.time>=t && e.time<=p.duration);
      t=e.time;
    }
    for (const e of p.blasts) {
      assert.ok(e.time>e.start);
      assert.equal(e.arrivals.length,e.targets.length);
      for (const time of e.arrivals) assert.ok(time>=e.time && isFinite(time));
      const trigger=p.breaks.find(c=>c.i===e.source);
      assert.ok(Math.abs(trigger.time-e.time)<.01);
    }
  }
}

test('all six pair reactions work in both orders',()=>{
  for(const [left,right,name] of [
    ['row','row','crossfire'],['column','row','crossfire'],['nova','column','starfall'],
    ['nova','nova','supernova'],['prism','row','meteor'],['prism','nova','constellation'],
    ['prism','prism','aurora']]) {
    for(const flip of [false,true]) {
      const b=plain();
      put(b,27,flip?right:left); put(b,28,flip?left:right);
      const w=J.wave(b,27,28);
      assert.equal(w.combo,name);
      assert.ok(w.hit.size>=22,name);
      if(name==='aurora') assert.equal(w.hit.size,64);
      if(name==='meteor' || name==='constellation') assert.ok(w.effects.filter(e=>e.copied).length>=8);
      timeline(b,w);
    }
  }
});
test('same-colour pairs can combine and wider lightning stays on the board',()=>{
  for(const [left,right,lanes] of [['star','star',3],['supernova','flame',5],['supernova','star',5]]) {
    const b=plain();
    b[0]={power:left,colour:7};b[1]={power:right,colour:7};
    assert.equal(J.wave(b),null,'adjacency alone does not fire a pair');
    const wave=J.wave(b,0,1);
    assert.equal(wave.combo,right==='flame'?'starfall':'crossfire');
    for(const axis of ['row','column']) {
      assert.deepEqual(wave.effects[0].lines.filter(l=>l.axis===axis).map(l=>l.index),
        Array.from({length:lanes},(_,i)=>i));
    }
    timeline(b,wave);
  }
});
test('a travelling comet primes a nova, then another comet',()=>{
  const b=plain();
  put(b,10,'column');put(b,42,'nova');put(b,44,'row');
  for (const i of [9,10,11]) b[i].colour=6;
  const w=J.wave(b,10,2);
  const p=M.clear(w,b,1,false);
  assert.deepEqual(p.blasts.map(e=>e.source),[10,42,44]);
  for(const [a,b] of [[0,1],[1,2]]) {
    const previous=p.blasts[a],current=p.blasts[b];
    const arrival=previous.arrivals[previous.targets.indexOf(current.source)];
    assert.ok(Math.abs(current.start-arrival)<.01);
  }
  timeline(b,w);
});
test('edge powers never wrap or duplicate breaks',()=>{
  for (const [a,b] of [[0,1],[0,8],[62,63],[56,48],[7,15]]) {
    for(const power of ['row','column','prism','nova']) {
      const g=plain();
      put(g,a,power);
      assert.equal(J.wave(g,a,b),null);
      const step=J.col(a)>5?-1:1;
      const dir=power==='column'?(a<16?8:-8):step;
      for(const i of [a,a+dir,a+dir*2]) g[i].colour=6;
      const w=J.wave(g);
      timeline(g,w);
      for (const i of w.hit) {
        assert.ok(i>=0 && i<64);
        if(power==='row') assert.equal(J.row(i),J.row(a));
        if(power==='column') assert.equal(J.col(i),J.col(a));
      }
    }
  }
});
test('a legacy target holds until the next level',()=>{
  const state={board:plain(),score:0,progress:580,level:1,originalLevel:1,bestChain:1,collected:0};
  assert.equal(J.goal(state.level,state.originalLevel),600);
  J.award(state,{hit:new Set([1,2,3]),born:new Map(),effects:[]},1);
  assert.equal(state.level,2);
  assert.equal(state.progress,10);
  assert.equal(J.goal(state.level,state.originalLevel),J.goal(2));
});
test('a full meter awards adjacent powers, carries surplus and leaves earned specials alone',()=>{
  const game={hearts:6,gifts:0,board:plain()};
  put(game.board,27,'prism');
  const keeper=game.board[27];
  assert.equal(J.gift(game),null);
  game.hearts+=2;
  const seen=new Set();
  for(let n=0;n<6;n++) {
    const {link:[a,b]}=J.gift(game,()=>.59);
    assert.ok(J.adjacent(a,b));
    assert.equal(game.hearts,1);
    assert.equal(game.board[27],keeper);
    assert.equal(J.runs(game.board).length,0);
    const w=J.wave(game.board,a,b);
    seen.add(w.combo);
    timeline(game.board,w);
    game.hearts=8;
  }
  assert.equal(seen.size,6);
});
test('full games keep all controls available and reach every pair effect',()=>{
  let seed=4567;
  const r=()=>((seed=seed*16807%2147483647)/2147483647);
  const stats={pairOffers:0,pairUses:0,triggers:0,multis:0,cascades:0};
  const reactions=new Set();
  for (const randomPlayer of [false,true]) {
    const game={board:J.fresh(1,r),score:0,level:1,collected:0,progress:0,bestChain:0,gifts:0,hearts:0};
    for(let turn=0;turn<6000;turn++) {
      const board=game.board;
      const choices=[];
      if (randomPlayer) for(let i=0;i<64;i++) for(const j of [i+1,i+8]) {
        if(!J.adjacent(i,j)) continue;
        J.swap(board,i,j);
        if(J.wave(board,i,j)) choices.push({a:i,b:j});
        J.swap(board,i,j);
      }
      const {a,b}=randomPlayer?choices[Math.floor(r()*choices.length)]:J.bestMove(board,J.quest(game.level)?.colour);
      J.swap(board,a,b);
      let w=J.wave(board,a,b), chain=0,pink=false;
      assert.ok(w);
      while(w) {
        if(w.combo) {reactions.add(w.combo);stats.pairUses++;}
        if(w.effects.length>1) stats.multis++;
        stats.triggers+=w.effects.length;
        if([...w.hit].some(i=>game.board[i].colour===0)) pink=true;
        J.award(game,w,++chain);
        assert.ok(chain<50);
        const plan=M.clear(w,game.board,chain);
        assert.ok(plan.events.every(e=>e.time<=plan.duration && e.time>=0));
        const next=J.settle(game.board,w,game.level,r,chain);
        const drop=M.gravity(next.fall,chain);
        assert.ok(drop.pieces.every(p=>p.contact>p.delay && p.contact<=drop.duration));
        game.board=next.board;
        w=J.wave(game.board);
      }
      if(chain>1) stats.cascades++;
      game.hearts+=pink?2:1;
      if(J.gift(game,r)) stats.pairOffers++;
      if (!J.bestMove(game.board)) game.board=J.shuffle(game.board,r);
      assert.equal(J.runs(game.board).length,0);
    }
  }
  assert.equal(reactions.size,6);
  assert.ok(stats.pairOffers>1700 && stats.cascades>5000);
  console.log(stats);
});
