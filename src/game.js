// All board indices are row-major. A move resolves one wave at a time so the
// renderer can play the shatter and fall before asking for the next wave.
const Jewels = (() => {
  const size = 8, count = size * size, prism = 8;
  const row = i => Math.floor(i / size);
  const col = i => i % size;
  const adjacent = (a, b) => a >= 0 && b >= 0 && a < count && b < count &&
    Math.abs(col(a) - col(b)) + Math.abs(row(a) - row(b)) === 1;
  const gem = (colour, power = '') => ({ colour, power });
  const swap = (board, a, b) => { [board[a], board[b]] = [board[b], board[a]]; };
  const colours = level => level < 3 ? 6 : level < 8 ? 7 : 8;
  // Two circuits to learn every spell. Only swaps played from here on
  // can end the run, so the last move of level 16 always leads into play.
  const lastShuffle = 16;
  // The point curve flattens out as the board gets trickier. A short,
  // points-only level gives each eight-level circuit a breather.
  function goal(level,originalLevel) {
    if(level===originalLevel) return 600+200*(level-1);
    if(level<=5) return 1500+400*(level-1);
    const ramp=(from,rate,cap)=>Math.min(cap,Math.max(0,level-from)*rate);
    const base=3100+ramp(5,300,1800)+ramp(11,100,1300)+ramp(24,40,1000);
    return level%8===0?Math.round(base*.77/10)*10:base;
  }
  // Gold seals sit on the squares, not on the gems. Start with a diamond,
  // then vary the arrangement of the later constellations.
  const patterns=[
    [11,26,28,30,43,45,18,20,34,36,13,50,17,38],
    [10,13,17,22,25,30,34,37,43,44,18,21,35,36],
    [9,14,27,36,49,54,12,51,25,38,19,44,20,43],
    [18,21,34,37,11,44,10,13,41,46,26,29,50,53],
    [11,19,26,28,35,43,9,14,49,54,25,30,51,52]
  ];
  function quest(level,legacy=false) {
    if (level<5) return null;
    if (legacy) return {kind:'colour',colour:(level-5)%colours(level),amount:10+2*Math.floor((level-5)/2)};
    const stage=Math.floor((level-5)/8), step=(level-5)%8;
    const colour=(level-5+stage*3)%colours(level);
    if(step===3) return null;
    if(step===1 || step===6) {
      const size=Math.min(14,(step===1?5:8)+2*stage);
      const cells=patterns[(2*stage+Number(step===6))%patterns.length].slice(0,size);
      const double=cells.slice(0,Math.min(size,2*stage));
      return {kind:'seal',amount:cells.length+double.length,cells,double};
    }
    if(step===2) return {kind:'fire',amount:Math.min(25,7+3*stage)};
    if(step===5) return {kind:'duet',colour,other:(colour+3)%8,amount:Math.min(42,18+5*stage)};
    if(step===7) return {kind:'pair',amount:Math.min(4,2+Math.floor(stage/3))};
    return {kind:'colour',colour,amount:Math.min(44,10+step+stage*6)};
  }
  const task=state=>quest(state.level,state.carryQuest===state.level);
  const spells=[
    {power:'star',level:2,cost:1},
    {power:'prism',level:5,cost:2},
    {power:'supernova',level:8,cost:3},
    {power:'wildfire',level:13,cost:4}
  ];
  // Rewards are paid on arrival. Cover a new spell's full cost, then
  // double the reward for the duet and pair challenges in each circuit.
  function prize(level) {
    const unlock=spells.find(s=>s.level===level);
    if(unlock) return unlock.cost;
    const finished=quest(level-1)?.kind;
    return finished==='duet' || finished==='pair'?2:1;
  }
  function startJourney(state) {
    const natural=n=>Number.isSafeInteger(n) && n>=0;
    if (!natural(state.starlight)) {
      // Existing players keep the colour quest in front of them and get a
      // first spell allowance. No missed milestone is required to unlock it.
      if(state.level>=5) state.carryQuest=state.level;
      state.starlight=Math.min(6,state.level-1);
    }
    const q=task(state);
    if(!natural(state.second)) state.second=0;
    state.lit=q?.kind==='seal' && Array.isArray(state.lit)?
      q.cells.filter(i=>state.lit.includes(i)):[];
    state.cracked=q?.kind==='seal'?q.double.filter(i=>state.lit.includes(i) ||
      (Array.isArray(state.cracked) && state.cracked.includes(i))):[];
    if(q?.kind==='seal') state.collected=state.lit.length+state.cracked.length;
    return state;
  }
  const touched=(hit,i)=>hit.has(i) || hit.has(i-size) || hit.has(i+size) ||
    (col(i)>0 && hit.has(i-1)) || (col(i)<7 && hit.has(i+1));
  const complete=(state,q=task(state))=>!q || (state.collected>=q.amount &&
    (q.kind!=='duet' || state.second>=q.amount));
  function countGoal(state,q,result) {
    if(!q || complete(state,q)) return;
    if(q.kind==='seal') {
      state.lit ||= [];state.cracked ||= [];
      // Once the points bar is full, a hit beside the last seal can lift it.
      const near=state.progress>=goal(state.level,state.originalLevel);
      for(const i of q.cells) {
        if(state.lit.includes(i) || !(near?touched(result.hit,i):result.hit.has(i))) continue;
        if(q.double.includes(i) && !state.cracked.includes(i)) state.cracked.push(i);
        else state.lit.push(i);
      }
      state.collected=state.lit.length+state.cracked.length;
    } else if(q.kind==='fire') state.collected+=result.effects.length;
    else if(q.kind==='pair') state.collected+=Number(!!result.combo);
    else {
      for(const i of result.hit) {
        if(state.board[i].colour===q.colour) state.collected++;
        if(q.kind==='duet' && state.board[i].colour===q.other) state.second=(state.second||0)+1;
      }
    }
  }

  function runs(board) {
    const found = [];
    for (const step of [1, size]) {
      for (let line = 0; line < size; line++) {
        const start = step === 1 ? line * size : line;
        for (let n = 0; n < size;) {
          const first = start + n * step;
          const colour = board[first].colour;
          const cells = [first];
          while (++n < size && board[start + n * step].colour === colour) {
            cells.push(start + n * step);
          }
          if (colour !== prism && cells.length >= 3) {
            found.push({ cells, power: step === 1 ? 'row' : 'column' });
          }
        }
      }
    }
    return found;
  }

  // Merge only intersecting lines. Two parallel matches should each get
  // their own reward even if they happen to have the same colour.
  function groups(lines) {
    const groups = [];
    for (const line of lines) {
      const cells = new Set(line.cells);
      let longest = line, cross = -1;
      for (let i = groups.length - 1; i >= 0; i--) {
        const other = groups[i];
        const shared = line.cells.find(c => other.cells.has(c));
        if (shared === undefined) continue;
        cross = shared;
        for (const cell of other.cells) cells.add(cell);
        if (other.longest.cells.length > longest.cells.length) longest = other.longest;
        groups.splice(i, 1);
      }
      groups.push({ cells, longest, cross });
    }
    return groups;
  }

  const isComet = power => power === 'row' || power === 'column';
  const explosive = p => p==='nova' || p==='flame';
  const powers=['','flame','star','supernova','row','column','nova','prism'];
  // Old rainbow cubes have no underlying colour. Give each a playable cut
  // without introducing a match or changing any of its neighbours.
  function tintCubes(board,level) {
    for (const g of board) {
      if (g.colour!==prism) continue;
      for (let c=0;c<colours(level);c++) {
        g.colour=c;
        if (!runs(board).length) break;
      }
    }
  }
  function combination(left,right) {
    if (!left || !right) return '';
    if (left==='prism' && right==='prism') return 'aurora';
    const novas=Number(explosive(left))+Number(explosive(right));
    if (left==='prism' || right==='prism') return novas?'constellation':'meteor';
    return novas===2?'supernova':novas?'starfall':'crossfire';
  }
  function reward(length,cross) {
    if(length>=6) return 'supernova';
    if(length===5) return 'prism';
    if(cross>=0) return 'star';
    return 'flame';
  }

  // Called AFTER a swap. A power can also fire in a gravity match, or when
  // a travelling blast reaches it. Preserve that graph for animation/audio.
  function wave(board, a = -1, b = -1) {
    const swapped = adjacent(a,b);
    if (!swapped && (a!==-1 || b!==-1)) return null;
    const combo=swapped ? combination(board[a].power,board[b].power) : '';
    if (swapped && !combo && board[a].colour===board[b].colour) return null;
    const roots = new Set(), born = new Map(), effects = [];
    // Only a direct special pair bypasses matching. A lone special can
    // move out of the way of a match and must then survive the swap.
    const direct = combo ? [a,b] : [];
    for (const i of direct) roots.add(i);
    const lines=runs(board).filter(line=>!swapped || line.cells.includes(a) || line.cells.includes(b));
    for (const {cells, longest, cross} of groups(lines)) {
      for (const cell of cells) roots.add(cell);
      if (cells.size < 4) continue;
      const power = reward(longest.cells.length,cross);
      const center = longest.cells[Math.floor(longest.cells.length / 2)];
      const location = [cross, b, a, center, ...cells].find(i => cells.has(i) && !board[i].power)
        ?? center;
      if (location !== undefined) {
        born.set(location, gem(board[location].colour, power));
      }
    }
    if (!roots.size) return null;
    const hit = new Set(roots);
    const transformed = new Map();
    const bothStars=combo==='crossfire' && direct.every(i=>board[i].power==='star');
    const solarPair=(combo==='crossfire' || combo==='starfall') &&
      direct.some(i=>board[i].power==='supernova');
    if (combo==='meteor' || combo==='constellation') {
      const partner = direct.find(i=>board[i].power!=='prism');
      // Existing powers keep their effect, even on the copied colour.
      let n=0;
      for (let i=0;i<count;i++) {
        if (board[i].colour===board[partner].colour && !board[i].power && !born.has(i)) {
          const p=board[partner].power;
          transformed.set(i,isComet(p)?(n++%2?'column':'row'):p);
        }
      }
    }

    // Set iteration visits newly reached powers as well, exactly once.
    for (const source of hit) {
      const power = transformed.get(source) || board[source].power;
      if (!power) continue;
      const paired = direct.includes(source);
      if (paired && combo==='aurora' && source===a) continue;
      const lines = [];
      let radius = 0;
      if (power==='star' || power==='supernova' ||
          (isComet(power) && paired && ['crossfire','starfall'].includes(combo))) {
        // Two Stars widen both crosses. A paired Supernova reaches five
        // lanes. Shift outer lanes inwards at the edge of the board.
        const reach=paired && solarPair && power==='supernova' ? 2 :
          power==='supernova' || (paired && (combo==='starfall' || bothStars)) ? 1 : 0;
        const centre=n=>Math.max(reach,Math.min(size-1-reach,n));
        for (let k=-reach; k<=reach; k++) {
          lines.push({axis:'row',index:centre(row(source))+k});
          lines.push({axis:'column',index:centre(col(source))+k});
        }
      } else if (isComet(power)) lines.push({axis:power,index:power==='row'?row(source):col(source)});
      if (explosive(power)) {
        radius = paired && combo==='supernova' ? 4.6 :
          power==='nova' || (paired && combo==='starfall') ? 2.85 : 1.42;
      }
      let colour;
      if (power === 'prism') {
        if (paired) colour = combo==='aurora' ? prism : board[source === a ? b : a].colour;
        else if (roots.has(source)) colour=board[source].colour;
        else {
          const totals = Array(8).fill(0);
          for (const g of board) if (g.colour !== prism) totals[g.colour]++;
          colour = totals.indexOf(Math.max(...totals));
        }
      }
      const targets = [];
      for (let i = 0; i < count; i++) {
        const dx = Math.abs(col(i) - col(source)), dy = Math.abs(row(i) - row(source));
        if (lines.some(line=>(line.axis==='row'?row(i):col(i))===line.index) ||
            (radius && dx*dx+dy*dy <= radius*radius) ||
            (power === 'prism' && (colour === prism || board[i].colour === colour))) {
          hit.add(i);
          targets.push(i);
        }
      }
      effects.push({ source, power, targets, lines, radius, colour, paired, copied:transformed.has(source) });
    }
    return { hit, born, effects, roots, direct, combo, origin:swapped ? b : -1 };
  }

  // Visit each adjacent pair once. A hint, the counter and the end of a
  // run must agree, including when the only option is a special pair.
  function visitMoves(board, visit) {
    for (let a = 0; a < count; a++) {
      for (const b of [a + 1, a + size]) {
        if (!adjacent(a, b)) continue;
        if (board[a].colour===board[b].colour && !(board[a].power && board[b].power)) continue;
        swap(board, a, b);
        const result = wave(board, a, b);
        if (result) visit(a,b,result);
        swap(board, a, b);
      }
    }
  }
  function boardStatus(state,playedLevel=state.level) {
    let moves=0;
    visitMoves(state.board,()=>moves++);
    return {moves,shuffle:!moves && playedLevel<=lastShuffle,over:!moves && playedLevel>lastShuffle};
  }
  function bestMove(board, wanted,priority) {
    let best = null;
    visitMoves(board,(a,b,result)=>{
      let rank = result.hit.size + 3 * result.born.size + (result.combo ? 10 : 0);
      for (const g of result.born.values()) {
        rank+=({flame:4,star:11,prism:17,supernova:45})[g.power] || 0;
      }
      for (const cell of result.hit) if (board[cell].colour === wanted) rank += 2;
      if(priority) rank+=priority(result);
      if (!best || rank > best.rank) best = {a, b, rank};
    });
    return best;
  }

  function hint(state) {
    const q=task(state);
    if(complete(state,q)) return bestMove(state.board);
    // Prefer a legal hit on the remaining goal, especially once the bar is full.
    const weight=state.progress>=goal(state.level,state.originalLevel)?95:10;
    return bestMove(state.board,undefined,result=>{
      const trial={board:state.board,level:state.level,originalLevel:state.originalLevel,
        progress:state.progress,collected:state.collected,second:state.second||0,
        lit:state.lit?.slice() || [],cracked:state.cracked?.slice() || []};
      countGoal(trial,q,result);
      const gained=k=>Math.min(q.amount,trial[k])-Math.min(q.amount,state[k]||0);
      return weight*(gained('collected')+gained('second'));
    });
  }
  function enchant(state,power,i) {
    const spell=spells.find(s=>s.power===power);
    if(!spell || !Number.isInteger(i) || !state.board[i] || state.board[i].power ||
       state.level<spell.level || !(state.starlight>=spell.cost) ||
       (state.level>lastShuffle && boardStatus(state).over)) return null;
    const link=[i];
    if(power==='wildfire') {
      for(const [j,g] of state.board.entries()) {
        if(j!==i && !g.power && g.colour===state.board[i].colour) link.push(j);
      }
    }
    const before=link.map(j=>state.board[j]);
    state.starlight-=spell.cost;
    for(const j of link) state.board[j]=gem(state.board[j].colour,power==='wildfire'?'flame':power);
    return {link,before,spell:true};
  }
  // Pick a spot the player can use immediately. A neighbouring special
  // offers a combination. Otherwise enchant a gem in a legal match.
  function suggest(state,power) {
    const q=task(state), board=state.board;
    let best=-1,rank=-1;
    const fire=power==='wildfire';
    const matches=Array(8).fill(0);
    if(fire) for(const g of board) if(!g.power) matches[g.colour]++;
    for(let i=0;i<count;i++) {
      if(board[i].power) continue;
      for(const j of [i-1,i+1,i-size,i+size]) {
        if(!adjacent(i,j) || !board[j].power) continue;
        const n=(fire?matches[board[i].colour]*5:0)+(board[j].power==='prism'?30:0)+(power==='prism' && board[j].colour===q?.colour?16:0)
          +Math.min(row(i),7-row(i))+Math.min(col(i),7-col(i));
        if(n>rank) {rank=n;best=i;}
      }
    }
    if(best>=0) return best;
    const move=hint(state);
    if(!move) return -1;
    const {a,b}=move;
    swap(board,a,b);
    const roots=wave(board,a,b).roots;
    swap(board,a,b);
    for(const i of roots) {
      const j=i===a?b:i===b?a:i;
      if(!board[j].power && matches[board[j].colour]>rank) {
        best=j;rank=matches[board[j].colour];
      }
    }
    return best;
  }

  function fresh(level = 1, random = Math.random) {
    const palette = Array.from({length: colours(level)}, (_, i) => i);
    const board = [];
    for (let i = 0; i < count; i++) {
      const allowed = palette.filter(c =>
        !(col(i) >= 2 && board[i-1].colour === c && board[i-2].colour === c) &&
        !(row(i) >= 2 && board[i-size].colour === c && board[i-2*size].colour === c));
      board.push(gem(allowed[Math.floor(random() * allowed.length)]));
    }
    return bestMove(board) ? board : shuffle(board, random);
  }

  // Deal the colours first, then build a possible chain around a natural
  // match. Nothing fires by itself, and the player can choose another move.
  function opening(random=Math.random) {
    const pick=list=>list[Math.floor(random()*list.length)];
    let board,choices;
    for(let attempt=0;attempt<8;attempt++) {
      board=fresh(1,random);
      choices=[];
      visitMoves(board,(a,b,result)=>{
        const fixed=[...result.roots].filter(i=>i!==a && i!==b);
        choices.push({a,b,fixed});
      });
      if(choices.length>=5) break;
    }
    const {a,b,fixed}=pick(choices);
    const star=pick(fixed);
    const free=board.map((_,i)=>i).filter(i=>i!==star && i!==a && i!==b);
    const partner=pick(free.filter(i=>row(i)===row(star) || col(i)===col(star)));
    const third=pick(free.filter(i=>i!==partner));
    board[star].power='star';
    [board[partner].power,board[third].power]=random()<.5?['flame','nova']:['nova','flame'];
    return board;
  }

  function shuffle(board, random = Math.random) {
    const copy = board.slice();
    for (let attempt = 0; attempt < 200; attempt++) {
      for (let i = count - 1; i > 0; i--) swap(copy, i, Math.floor(random() * (i + 1)));
      if (!runs(copy).length && bestMove(copy)) return copy;
    }
    // Even a board containing powers can now be stuck. Keep the earned
    // powers and guarantee a legal swap at 0/1 for a constant random source.
    for (let i = 0; i < count; i++) {
      copy[i]=gem(i===2 || i===3 ? 0 : (row(i)+col(i))%6,board[i].power);
    }
    return copy;
  }

  function settle(board, result, level, random = Math.random, chain = 1) {
    const next = Array(count), fall = Array(count).fill(0), incoming = [];
    for (let x = 0; x < size; x++) {
      let gaps = 0;
      for (let i = count - size + x; i >= 0; i -= size) {
        if (result.hit.has(i) && !result.born.has(i)) { gaps++; continue; }
        const dest = i + gaps * size;
        next[dest] = result.born.get(i) || board[i];
        fall[dest] = gaps;
      }
      for (let y = 0; y < gaps; y++) {
        const i = y * size + x;
        incoming.push(i);
        next[i] = gem(Math.floor(random() * colours(level)));
        fall[i] = gaps;
      }
    }
    // Sometimes complete a near-match with one incoming gem. Existing gems
    // keep their colours. Long chains revert to entirely random refills.
    const chance = (result.effects.length ? .72 : .37) * Math.max(0, (6-chain)/5);
    if (random() < chance && !runs(next).length) {
      const choices = [], sixes=[];
      for (const i of incoming) {
        const original = next[i];
        for (let c=0; c<colours(level); c++) {
          if (c === original.colour) continue;
          next[i] = gem(c);
          const matches = runs(next);
          if (matches.length) {
            // Six cannot be made with one swap on a settled board. Give
            // a possible six priority when completing a cascade near-miss.
            if(matches.some(line=>line.cells.length>=6)) sixes.push([i,next[i]]);
            const weight = matches.length>1 || matches[0].cells.length>3 ? 3 : 1;
            for (let k=0;k<weight;k++) choices.push([i,next[i]]);
          }
        }
        next[i] = original;
      }
      if (choices.length) {
        const pool=sixes.length?sixes:choices;
        const [i, piece] = pool[Math.floor(random()*pool.length)];
        next[i] = piece;
      }
    }
    return { board: next, fall };
  }

  function award(state, result, chain) {
    // A long cascade is a second way to earn a special, even when no
    // player-selected line of four is available. Never replace a better one.
    if (chain===3 && !result.born.size && !result.effects.length) {
      const line = runs(state.board)[0];
      if (line) {
        const i = line.cells[1];
        result.born.set(i,gem(state.board[i].colour,line.power));
      }
    }
    const points = (10 * result.hit.size + 40 * result.born.size + 50 * result.effects.length) * chain;
    state.score += points;
    state.progress += points;
    state.bestChain = Math.max(state.bestChain, chain);
    // Score every wave in full, but let the player actually play each level.
    if(chain===1) delete state.justAdvanced;
    if(state.justAdvanced) {
      state.progress=Math.min(state.progress,Math.floor(goal(state.level)/40)*10);
      return points;
    }
    const target=task(state);
    countGoal(state,target,result);
    const needed=goal(state.level,state.originalLevel);
    if(state.progress>=needed && complete(state,target)) {
      state.level++;
      state.progress=Math.min(state.progress-needed,Math.floor(goal(state.level)/40)*10);
      state.justAdvanced=true;
      state.starlight=(state.starlight||0)+prize(state.level);
      state.collected=state.second=0;
      state.lit=[];state.cracked=[];
      delete state.carryQuest;
    }
    return points;
  }
  // One charge per successful turn and one extra if it caught any pink
  // heart, regardless of the number of waves. Leftover charge carries over.
  const pairs = [
    ['prism','row'],['flame','star'],['star','supernova'],
    ['prism','nova'],['nova','nova'],['prism','prism'],
    ['nova','column'],['row','column'],['prism','flame'],
    ['flame','flame'],['prism','star'],['prism','prism']
  ];
  function gift(state,random=Math.random) {
    if (state.hearts<7) return null;
    const inside=[],anywhere=[];
    for(let i=0;i<count;i++) for(const j of [i+1,i+size]) {
      if(!adjacent(i,j) || state.board[i].power || state.board[j].power) continue;
      const central=col(i)>0 && col(j)<7 && row(i)>1 && row(j)<7;
      (central?inside:anywhere).push([i,j]);
    }
    const garden=inside.length?inside:anywhere;
    if(!garden.length) {state.hearts=7;return null;}
    const link=garden[Math.floor(random()*garden.length)];
    const powers=pairs[state.gifts%pairs.length];
    const before=link.map(i=>state.board[i]);
    link.forEach((i,k)=>{
      const power=powers[k];
      state.board[i]=gem(before[k].colour,power);
    });
    state.hearts-=7;
    state.gifts++;
    return {link,before};
  }
  // Judge the complete move once, so each cascade has a single conclusion.
  // A routine match of three is deliberately left to the instruments.
  function praise({chain=1,count=0,fired=0,best=0,born=[],combo=''}) {
    if(combo==='aurora' || best===64 || chain>=7 || count>=94) return 5;
    if(born.includes('supernova') || best>=46 || fired>=6 || chain>=5 || count>=64) return 4;
    if(best>=27 || fired>=3 || chain>=4 || count>=40) return 3;
    if(best>=14 || born.includes('prism') || chain>=3 || fired>=2) return 2;
    if(fired || born.includes('star') || count>=8) return 1;
    return chain>=2 || born.length || count>=5 ? 0 : -1;
  }
  return { size, count, row, col, adjacent, swap, colours, goal, quest, lastShuffle,boardStatus,
    task,complete,startJourney,spells,prize,hint,enchant,suggest,
    runs, bestMove, fresh, opening, shuffle, wave, settle, award, gift, powers, praise, tintCubes, combination };
})();
if (typeof module !== 'undefined') module.exports = Jewels;
