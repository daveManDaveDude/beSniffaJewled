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
  const goal = level => 600 + 200 * (level - 1);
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

  // Called on the board AFTER swapping. Without a pair this resolves gravity
  // matches only. Triggered powers can add more targets to the same wave.
  function wave(board, a = -1, b = -1) {
    const hit = new Set(), born = new Map(), effects = [];
    const combo = a >= 0 && board[a].power && board[b].power;
    if (combo || (a >= 0 && (board[a].colour === prism || board[b].colour === prism))) {
      hit.add(a);
      hit.add(b);
    }
    for (const {cells, longest, cross} of groups(runs(board))) {
      for (const cell of cells) hit.add(cell);
      if (cells.size < 4) continue;
      const power = longest.cells.length >= 5 ? 'prism' : cross >= 0 ? 'nova' : longest.power;
      const center = longest.cells[Math.floor(longest.cells.length / 2)];
      const location = [cross, b, a, center, ...cells].find(i => cells.has(i) && !board[i].power);
      if (location !== undefined) {
        born.set(location, gem(power === 'prism' ? prism : board[location].colour, power));
      }
    }
    if (!hit.size) return null;

    // A Set iterator also visits entries added during traversal, exactly once.
    for (const source of hit) {
      const { power } = board[source];
      if (!power) continue;
      let colour;
      if (power === 'prism') {
        if (source === a || source === b) colour = board[source === a ? b : a].colour;
        else {
          const totals = Array(8).fill(0);
          for (const g of board) if (g.colour !== prism) totals[g.colour]++;
          colour = totals.indexOf(Math.max(...totals));
        }
      }
      const targets = [];
      for (let i = 0; i < count; i++) {
        const dx = Math.abs(col(i) - col(source)), dy = Math.abs(row(i) - row(source));
        if ((power === 'row' && !dy) || (power === 'column' && !dx) ||
            (power === 'nova' && dx + dy <= 2) ||
            (power === 'prism' && (colour === prism || board[i].colour === colour))) {
          hit.add(i);
          targets.push(i);
        }
      }
      effects.push({ source, power, targets });
    }
    return { hit, born, effects };
  }

  function bestMove(board, wanted) {
    let best = null;
    for (let a = 0; a < count; a++) {
      for (const b of [a + 1, a + size]) {
        if (!adjacent(a, b)) continue;
        if (board[a].colour === board[b].colour && !(board[a].power && board[b].power)) continue;
        swap(board, a, b);
        const result = wave(board, a, b);
        if (result) {
          let rank = result.hit.size + 3 * result.born.size;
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
    // A stable board may be very lopsided. Recolour normal pieces only,
    // keeping every earned power and trying a new arrangement.
    for (;;) {
      for (let i = 0; i < count; i++) {
        if (!copy[i].power) copy[i] = gem(Math.floor(Math.random() * 6));
      }
      if (!runs(copy).length && bestMove(copy)) return copy;
      for (let i = count - 1; i > 0; i--) swap(copy, i, Math.floor(Math.random() * (i + 1)));
    }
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
    const chance = (result.effects.length ? .5 : .24) * Math.max(0, (7-chain)/6);
    if (random() < chance && !runs(next).length) {
      const choices = [];
      for (const i of incoming) {
        const original = next[i];
        for (let c=0; c<colours(level); c++) {
          if (c === original.colour) continue;
          next[i] = gem(c);
          if (runs(next).length) choices.push([i,next[i]]);
        }
        next[i] = original;
      }
      if (choices.length) {
        const [i, piece] = choices[Math.floor(random()*choices.length)];
        next[i] = piece;
      }
    }
    return { board: next, fall };
  }

  function award(state, result, chain) {
    const points = (10 * result.hit.size + 40 * result.born.size + 50 * result.effects.length) * chain;
    state.score += points;
    state.progress += points;
    state.bestChain = Math.max(state.bestChain, chain);
    const target = quest(state.level);
    if (target) {
      for (const i of result.hit) if (state.board[i].colour === target.colour) state.collected++;
    }
    while (state.progress >= goal(state.level)) {
      const q = quest(state.level);
      if (q && state.collected < q.amount) break;
      state.progress -= goal(state.level);
      state.level++;
      state.collected = 0;
    }
    return points;
  }
  return { size, count, row, col, adjacent, swap, colours, goal, quest,
    runs, bestMove, fresh, shuffle, wave, settle, award };
})();
if (typeof module !== 'undefined') module.exports = Jewels;
