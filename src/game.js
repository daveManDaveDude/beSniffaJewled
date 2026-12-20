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
  // Keep the target already shown to a returning player. New targets allow
  // for the larger points totals from powered pairs and longer cascades.
  const goal = (level,originalLevel) => level===originalLevel
    ? 600 + 200 * (level - 1) : 1500 + 400 * (level - 1);
  const quest = level => level < 5 ? null : {
    colour: (level - 5) % colours(level),
    amount: 10 + 2 * Math.floor((level - 5) / 2)
  };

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

  function bestMove(board, wanted) {
    let best = null;
    for (let a = 0; a < count; a++) {
      for (const b of [a + 1, a + size]) {
        if (!adjacent(a, b)) continue;
        if (board[a].colour===board[b].colour && !(board[a].power && board[b].power)) continue;
        swap(board, a, b);
        const result = wave(board, a, b);
        if (result) {
          let rank = result.hit.size + 3 * result.born.size + (result.combo ? 10 : 0);
          for (const g of result.born.values()) {
            rank+=({flame:4,star:11,prism:17,supernova:45})[g.power] || 0;
          }
          for (const cell of result.hit) if (board[cell].colour === wanted) rank += 2;
          if (!best || rank > best.rank) best = {a, b, rank};
        }
        swap(board, a, b);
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
    const target = quest(state.level);
    if (target) {
      for (const i of result.hit) if (state.board[i].colour === target.colour) state.collected++;
    }
    while (state.progress >= goal(state.level,state.originalLevel)) {
      const q = quest(state.level);
      if (q && state.collected < q.amount) break;
      state.progress -= goal(state.level,state.originalLevel);
      state.level++;
      state.collected = 0;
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
  return { size, count, row, col, adjacent, swap, colours, goal, quest,
    runs, bestMove, fresh, shuffle, wave, settle, award, gift, powers, praise, tintCubes, combination };
})();
if (typeof module !== 'undefined') module.exports = Jewels;
