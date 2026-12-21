const test = require('node:test');
const assert = require('node:assert/strict');
const J = require('../src/game.js');
const gem = (colour,power='')=>({colour,power});
const pattern = ()=>Array.from({length:64},(_,i)=>gem((J.row(i)+J.col(i))%6));
const save = board=>({board,score:0,collected:0,progress:0,bestChain:0,level:1});
let seed=2427;
function random() { seed=seed*16807%2147483647; return seed/2147483647; }

test('random openings have choices, no free matches and a possible special chain',()=>{
  let start=1010;
  const rng=()=>((start=start*16807%2147483647)/2147483647);
  const layouts=new Set(),squares=new Set(),hints=new Set();
  for(let i=0;i<250;i++) {
    const board=J.opening(rng);
    assert.equal(board.length,64);
    assert.ok(board.every(g=>g.colour>=0 && g.colour<J.colours(1)));
    assert.equal(J.runs(board).length,0);
    assert.deepEqual(board.map(g=>g.power).filter(Boolean).sort(),['flame','nova','star']);
    const state={board,level:1};
    assert.ok(J.boardStatus(state).moves>=5);
    layouts.add(board.map(g=>g.colour).join(''));
    squares.add(board.findIndex(g=>g.power==='star'));
    const move=J.hint(state);
    hints.add(move.a+'-'+move.b);
    let chain=false;
    for(let a=0;a<64 && !chain;a++) for(const b of [a+1,a+8]) {
      if(!J.adjacent(a,b)) continue;
      J.swap(board,a,b);
      const wave=J.wave(board,a,b);
      J.swap(board,a,b);
      if(!wave?.combo && wave?.effects.length>=2) chain=true;
    }
    assert.ok(chain);
  }
  assert.equal(layouts.size,250);
  assert.ok(squares.size>50 && hints.size>70);
  for(const value of [0,.5,.999]) {
    const board=J.opening(()=>value);
    assert.ok(J.bestMove(board));
    assert.equal(J.runs(board).length,0);
  }
});

test('only orthogonal neighbours and legal swaps count',()=>{
  assert.ok(J.adjacent(0,8) && J.adjacent(0,1));
  for (const i of [0,2,7,9,16,-1,64]) assert.ok(!J.adjacent(0,i));
  assert.ok(!J.adjacent(7,8));
  const b=pattern();
  J.swap(b,1,2);
  assert.equal(J.wave(b,1,2),null);
});
test('a dead board shuffles to a stable playable one',()=>{
  const b=pattern();
  assert.equal(J.bestMove(b),null);
  const mixed=J.shuffle(b,random);
  assert.ok(J.bestMove(mixed));
  assert.ok(!J.runs(mixed).length);
  assert.deepEqual(new Set(mixed),new Set(b));
  const fallback=J.shuffle(b,()=>.999);
  assert.ok(J.bestMove(fallback) && !J.runs(fallback).length);
  b[31].power='row';
  assert.equal(J.bestMove(b),null);
  assert.equal(J.wave(b,23,31),null);
  const powered=J.shuffle(b,()=>.999);
  assert.ok(J.bestMove(powered) && !J.runs(powered).length);
  assert.deepEqual(powered.filter(g=>g.power).map(g=>g.power),['row']);
});
test('lines, intersections, special swaps and chained effects',()=>{
  for (const [cells,power] of [
    [[27,28,29,30],'flame'],[[13,21,29,37],'flame'],
    [[9,10,11,18,26],'star'], [[14,22,30,29,28],'star'], [[19,20,21,22,23],'prism'],
    [[11,19,27,35,43,51],'supernova'],[[8,9,10,11,12,13,14,15],'supernova']
  ]) {
    const board=pattern();
    cells.forEach(i=>board[i]=gem(6));
    const w=J.wave(board);
    assert.equal(w.born.size,1);
    assert.equal([...w.born.values()][0].power,power);
    assert.deepEqual(w.hit,new Set(cells));
  }
  const board=pattern();
  board[11].power='row';board[12].power='column';board[44].power='nova';
  const burst=J.wave(board,11,12);
  assert.equal(burst.effects.length,3);
  for (const i of [8,14,4,43,46,60]) assert.ok(burst.hit.has(i));
  board[11]=gem(6,'prism');
  board[12]=gem(4);
  assert.equal(J.wave(board,11,12),null);
  board[12]=gem(4,'prism');
  assert.equal(J.wave(board,11,12).hit.size,64);
});
test('the Level 9 Comet cannot be fired by sliding it onto a plain neighbour',()=>{
  const layout='07334037 32711300 21120642 45065315 61636746 12740411 20255374 56130436';
  const b=[...layout.replaceAll(' ','')].map(c=>gem(+c));
  b[1].power='row';b[42].power=b[43].power='nova';
  assert.equal(J.runs(b).length,0);
  for(const n of [0,2,9]) {
    J.swap(b,1,n);
    assert.equal(J.wave(b,1,n),null);
    assert.equal(J.wave(b,n,1),null);
    J.swap(b,1,n);
  }
  const {a,b:other}=J.bestMove(b,4);
  assert.deepEqual([a,other],[42,43]);
  J.swap(b,42,43);
  const blast=J.wave(b,42,43);
  assert.equal(blast.combo,'supernova');
  assert.equal(blast.hit.size,53);
  assert.deepEqual(blast.effects.map(e=>e.source),[42,43]);
});
test('a special outside the line survives a match by its plain neighbour',()=>{
  for(const power of J.powers.filter(Boolean)) {
    const b=pattern();
    b[27]=gem(7,power);
    for (const i of [19,26,28]) b[i]=gem(6);
    J.swap(b,19,27);
    const w=J.wave(b,19,27);
    assert.deepEqual(w.hit,new Set([26,27,28]));
    assert.deepEqual(w.effects,[]);
    assert.equal(J.settle(b,w,1,random).board[27],b[19]);
    assert.equal(J.wave(b,19,20),null,'an unrelated match cannot validate a swap');
  }
});
test('older rainbow cubes gain a colour without completing a line',()=>{
  const b=pattern();
  b[25]=b[26]=gem(0);
  b[27]=gem(8,'prism');
  J.tintCubes(b,1);
  assert.ok(b[27].colour>0 && b[27].colour<6);
  assert.equal(b[27].power,'prism');
  assert.equal(J.runs(b).length,0);
});
test('gravity keeps pieces ordered and places the new special at its final row',()=>{
  const b=pattern();
  const nova=gem(2,'nova');
  const {board,fall}=J.settle(b,{hit:new Set([16,24,32,40]),born:new Map([[24,nova]]),effects:[]},1,random);
  assert.equal(board[40],nova);
  assert.equal(board[32],b[8]);
  assert.equal(board[24],b[0]);
  assert.equal(fall[40],2);
  assert.equal(fall[0],3);
  assert.equal(board[48],b[48]);
});
test('score increases with chain length and quests require both goals',()=>{
  const state=save(pattern());
  const w={hit:new Set([0,1,2]),born:new Map(),effects:[]};
  assert.equal(J.award(state,w,1),30);
  assert.equal(J.award(state,w,2),60);
  state.level=5;
  state.progress=J.goal(5);
  J.award(state,w,1);
  assert.equal(state.level,5);
  assert.equal(state.collected,1);
  state.collected=J.quest(5).amount-1;
  J.award(state,w,1);
  assert.equal(state.level,6);
  assert.equal(state.collected,0);
});
test('1,000 successive hints can always resolve into a playable position',()=>{
  const state=save(J.fresh(1,random));
  let shuffles=0, powers=0, cascades=0;
  for(let n=0;n<1000;n++) {
    const pair=J.bestMove(state.board,J.quest(state.level)?.colour);
    assert.ok(pair && J.adjacent(pair.a,pair.b));
    J.swap(state.board,pair.a,pair.b);
    let result=J.wave(state.board,pair.a,pair.b), chain=0;
    assert.ok(result);
    while(result) {
      powers+=result.effects.length;
      J.award(state,result,++chain);
      assert.ok(chain<100);
      state.board=J.settle(state.board,result,state.level,random,chain).board;
      assert.ok(state.board.length===64 && state.board.every(g=>g && g.colour>=0 && g.colour<=8));
      result=J.wave(state.board);
    }
    if(chain>1) cascades++;
    if(!J.bestMove(state.board)) {
      state.board=J.shuffle(state.board,random);
      shuffles++;
    }
    assert.equal(J.runs(state.board).length,0);
  }
  console.log({level:state.level,score:state.score,bestChain:state.bestChain,shuffles,powers,cascades});
  assert.ok(state.level>=8 && powers>0);
});
