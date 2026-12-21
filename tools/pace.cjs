// Deterministic playthroughs of the real engine, without waiting for animations.
// node tools/pace.cjs [games per style] [last level] [optional engine file]
const path=require('node:path');
const J=require(process.argv[4]?path.resolve(process.argv[4]):'../src/game.js');
const sessions=Number(process.argv[2]||36), levels=Number(process.argv[3]||40);
const styles=process.env.STYLES?.split(',') || (J.boardStatus?['explore','hint','magic','reserve']:['explore','hint','magic']);
// Earlier engines used by the comparison runs always shuffle.
const status=J.boardStatus || (state=>({shuffle:!J.bestMove(state.board)}));
const quantile=(xs,p)=>xs.sort((a,b)=>a-b)[Math.ceil(p*xs.length)-1] || 0;
const average=xs=>xs.length?+(xs.reduce((a,b)=>a+b,0)/xs.length).toFixed(1):0;
function create(rng) {
  const board=J.opening?J.opening(rng):require('../tests/cascade-board.cjs')();
  const state={level:1,progress:0,score:0,bestChain:0,board,collected:0,gifts:0,hearts:0};
  J.startJourney?.(state);
  return state;
}
function explore(board,rng) {
  // A casual player favours visible pairs and otherwise plays any legal move.
  const moves=[],pairs=[];
  for(let a=0;a<64;a++) for (const b of [a+1,a+8]) {
    if(!J.adjacent(a,b)) continue;
    const pair=board[a].power && board[b].power;
    if(!pair && board[a].colour===board[b].colour) continue;
    J.swap(board,a,b);
    const valid=J.wave(board,a,b);
    if (valid) {
      moves.push({a,b});
      if(pair) pairs.push({a,b});
    }
    J.swap(board,a,b);
  }
  const pool=pairs.length && rng()<Number(process.env.PAIRS||.74)?pairs:moves;
  return pool[Math.floor(rng()*pool.length)];
}
function play(style,seed,rows,losses) {
  const rng=()=>((seed=seed*16807%2147483647)/2147483647);
  const game=create(rng);
  let options=status(game);
  let entry=0, last=0, stuck=0, shuffles=0, spent=0, start=0, total=0;
  for(let t=1;game.level<=levels;t++){
    if(t-entry>2000) throw Error('no progress '+game.level);
    const before=game.level;
    // Save starlight until there is only one option, then make a pair
    // beside a special, or place two Stars next to each other.
    if(style==='reserve' && before>J.lastShuffle && options.moves===1 && game.hearts<6) {
      const paired=game.board.some((g,i)=>g.power && [i+1,i+8].some(j=>J.adjacent(i,j) && game.board[j].power));
      if(!paired) {
        const needed=game.board.some(g=>g.power)?1:2;
        if(game.starlight>=needed) for(let n=0;n<needed;n++) {
          if(J.enchant(game,'star',J.suggest(game,'star'))) spent++;
        }
      }
    }
    if(style==='magic' && game.starlight && t-entry>=4 && t-last>=5) {
      const power=[...J.spells].reverse().find(s=>s.level<=game.level && s.cost<=game.starlight);
      if(power) {
        const cell=J.suggest(game,power.power);
        if(cell>=0 && J.enchant(game,power.power,cell)) {last=t;spent++;}
      }
    }
    const q=J.quest(game.level);
    if(game.progress>=J.goal(game.level,game.originalLevel)) stuck++;
    const previous=style==='magic' || style==='reserve'?status(game).moves:options.moves;
    const option=style==='explore'?explore(game.board,rng):J.hint?J.hint(game):J.bestMove(game.board,q?.colour);
    if(!option) throw Error('Unplayable board '+game.level);
    const {a,b}=option;
    J.swap(game.board,a,b);
    let result=J.wave(game.board,a,b),chain=0,pink=false;
    if(!result) throw Error('Illegal swap');
    game.hearts++;
    while(result) {
      if(++chain>70) throw Error('Runaway chain');
      if(!pink && [...result.hit].some(i=>game.board[i].colour===0)) {pink=true; game.hearts++;}
      J.award(game,result,chain);
      game.board=J.settle(game.board,result,game.level,rng,chain).board;
      result=J.wave(game.board);
    }
    J.gift(game,rng);
    options=status(game,before);
    if(options.shuffle) {
      shuffles++;
      game.board=J.shuffle(game.board,rng);
      options=status(game);
    }
    total++;
    if(game.level!==before) {
      for(let l=before;l<game.level && l<=levels;l++){
        rows.push({level:l,turns:t-entry,points:game.score-start,stuck,spent,shuffles});
        start=game.score;entry=t;stuck=shuffles=spent=0;
      }
    }
    if(options.over) {
      losses.push({level:game.level,previous});
      break;
    }
  }
  return total;
}
for(const style of styles) {
  const rows=[],losses=[];
  let turns=0;
  for(let i=0;i<sessions;i++) turns+=play(style,7201+i*7057,rows,losses);
  console.log(style,sessions+' journeys,',turns+' valid moves');
  const reached=losses.map(r=>r.level).concat(Array(sessions-losses.length).fill(levels+1));
  console.log('Game overs:',losses.length,'from 1–2 options:',losses.filter(r=>r.previous<=2).length,
    'earliest level:',Math.min(...reached),'median level (capped at '+(levels+1)+'):',quantile(reached,.5));
  console.log('level | mean turns | median | p90 | max | average turns after filling bar | p90 extra | powers used | shuffles');
  const batches=process.env.EACH?Array.from({length:levels},(_,i)=>[i+1,i+1]):
    [[1,4],[5,8],[9,12],[13,20],[21,32],[33,48],[49,80],[81,120],[121,levels]];
  for(const [low,high] of batches) {
    const group=rows.filter(r=>r.level>=low && r.level<=high);
    if(!group.length) continue;
    const moves=group.map(r=>r.turns), wait=group.map(r=>r.stuck);
    console.log([low===high?low:low+'-'+Math.min(high,levels),average(moves),quantile(moves,.5),
      quantile(moves,.90),quantile(moves,1),average(wait),quantile(wait,.9),average(group.map(r=>r.spent)),
      average(group.map(r=>r.shuffles))].join(' | '));
  }
}
