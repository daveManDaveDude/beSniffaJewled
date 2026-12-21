const test=require('node:test');
const assert=require('node:assert/strict');
const J=require('../src/game.js');
function state(level) {
  let seed=543;
  const board=J.fresh(level,()=>((seed=seed*16807%2147483647)/2147483647));
  return J.startJourney({level,board,score:0,progress:0,collected:0,bestChain:1,hearts:0,gifts:0,starlight:0});
}
const wave=(hit,effects=[],combo='')=>({hit:new Set(hit),effects,combo,born:new Map()});
test('every milestone funds its spell and tougher duets and pairs earn the bonus',()=>{
  for(const spell of J.spells) assert.equal(J.prize(spell.level),spell.cost);
  for(let level=9;level<=130;level++){
    const kind=J.quest(level)?.kind;
    const expected=level===12?4:kind==='duet' || kind==='pair'?2:1;
    assert.equal(J.prize(level+1),expected);
    if(level%8===0) {
      assert.equal(kind,undefined);
      assert.ok(J.goal(level)<J.goal(level-1));
    }
  }
});
test('level rewards come once per move, with no skipped levels or loss of score',()=>{
  for(let level=1;level<=120;level++){
    const s=state(level),q=J.task(s);
    s.progress=J.goal(level)-10;
    if(q) s.collected=s.second=q.amount;
    const pts=J.award(s,wave([0,1,2]),1);
    assert.equal(s.level,level+1);
    assert.equal(s.starlight,J.prize(level+1));
    assert.equal(s.collected+s.second,0);
    const extra=J.award(s,wave([...s.board.keys()]),14);
    assert.equal(s.score,pts+extra);
    assert.equal(s.level,level+1);
    assert.ok(s.progress<=J.goal(s.level)/4);
    assert.equal(s.starlight,J.prize(s.level));
    assert.ok(J.goal(level)<=7200);
  }
});
test('legacy colour quests, score and powers survive the first upgrade',()=>{
  const s=state(11);delete s.starlight;
  s.score=47000;s.collected=15;
  const snapshot=JSON.stringify(s.board);
  J.startJourney(s);
  assert.equal(s.score,47000);
  assert.equal(JSON.stringify(s.board),snapshot);
  assert.deepEqual(J.task(s),{kind:'colour',colour:6,amount:16});
  const initial=s.starlight;
  J.startJourney(s);
  assert.equal(s.starlight,initial);
  s.progress=J.goal(s.level);
  s.board[0].colour=6;J.award(s,wave([0,1,2]),1);
  assert.equal(s.level,12);assert.equal(J.task(s).kind,'pair');
  assert.ok(s.starlight>initial);
});
test('seals require direct hits until the bar fills and adjacency cannot wrap a row',()=>{
  const s=state(6);
  const [i]=J.task(s).cells;
  J.award(s,wave([i+1]),1);
  assert.equal(s.collected,0);
  J.award(s,wave([i]),2);J.award(s,wave([i]),3);
  assert.deepEqual(s.lit,[i]);
  const save=J.startJourney(JSON.parse(JSON.stringify(s)));
  assert.equal(save.collected,1);
  save.progress=J.goal(6);
  J.award(save,wave([29]),1);assert.equal(save.collected,3);
  assert.ok(save.lit.includes(28) && save.lit.includes(30));
  for(let level=6;level<=200;level++){
    const q=J.quest(level);
    if(q?.kind==='seal'){
      assert.equal(new Set(q.cells).size+q.double.length,q.amount);
      assert.ok(q.cells.every(n=>n>=0 && n<64));
    }
  }
});
test('double seals crack once per wave and survive a restart before breaking',()=>{
  const s=state(14);
  const q=J.task(s);
  assert.ok(q.double.length>0);
  const i=q.double[0];
  J.award(s,wave([i],[{},{}]),1);
  assert.equal(s.collected,1);
  assert.deepEqual(s.cracked,[i]);
  assert.deepEqual(s.lit,[]);
  const next=J.startJourney(JSON.parse(JSON.stringify(s)));
  J.award(next,wave([i]),2);
  assert.deepEqual(next.lit,[i]);
  assert.equal(next.collected,2);
  assert.equal(J.startJourney(next).collected,2);
});
test('a duet needs both colours, a firing goal counts every blast and pairs require direct swaps',()=>{
  const d=state(10),q=J.task(d);
  d.progress=J.goal(d.level);d.collected=q.amount;d.second=q.amount-1;
  d.board[0].colour=q.colour;
  J.award(d,wave([0]),1);assert.equal(d.level,10);
  d.board[0].colour=q.other;J.award(d,wave([0]),1);assert.equal(d.level,11);
  const f=state(7);
  J.award(f,wave([0],[{},{}]),1);assert.equal(f.collected,2);
  const pair=state(12);
  J.award(pair,wave([0,1],[{},{}]),1);assert.equal(pair.collected,0);
  J.award(pair,wave([0,1],[{},{}],'crossfire'),1);assert.equal(pair.collected,1);
});
test('only unlocked, paid-for powers can enchant a plain gem with no free moves or points',()=>{
  for(const spell of J.spells){
    const s=state(spell.level-1);s.starlight=spell.cost;
    assert.equal(J.enchant(s,spell.power,0),null);
    s.level++;s.starlight=0;
    assert.equal(J.enchant(s,spell.power,0),null);
    s.starlight=spell.cost;
    const i=J.suggest(s,spell.power),colour=s.board[i].colour;
    assert.ok(i>=0);
    const gift=J.enchant(s,spell.power,i);
    assert.equal(gift.link[0],i);assert.equal(s.board[i].colour,colour);
    if(spell.power==='wildfire'){
      assert.ok(gift.link.length>1);
      assert.ok(s.board.every(g=>g.power===(g.colour===colour?'flame':'')));
    } else assert.equal(s.board[i].power,spell.power);
    assert.equal(s.score+s.progress+s.starlight,0);
    assert.equal(J.runs(s.board).length,0);
    s.starlight=5;
    assert.equal(J.enchant(s,spell.power,i),null);
    assert.equal(J.enchant(s,'bad',2),null);
    assert.equal(J.enchant(s,spell.power,-1),null);
    assert.equal(s.starlight,5);
    const j=J.suggest(s,spell.power);
    assert.ok(gift.link.some(n=>J.adjacent(n,j)));
    J.enchant(s,spell.power,j);
    const partner=gift.link.find(n=>J.adjacent(n,j));
    J.swap(s.board,partner,j);
    assert.ok(J.wave(s.board,partner,j).combo);
  }
});
test('hints respect outstanding objectives without touching progress or the board',()=>{
  for(let level=5;level<95;level++){
    const s=state(level);
    s.progress=J.goal(level);
    const original=JSON.stringify(s);
    const m=J.hint(s);
    assert.equal(JSON.stringify(s),original);
    assert.ok(m && J.adjacent(m.a,m.b));
    J.swap(s.board,m.a,m.b);assert.ok(J.wave(s.board,m.a,m.b));
  }
});
