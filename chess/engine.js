import { Chess } from './rules.js?v=1';

const value = {p:100, n:317, b:332, r:500, q:915, k:0};
const mate = 100000;

function evaluate(game) {
  let score = 0;
  for (const row of game.board()) for (const p of row) if (p) {
    const x = p.square.charCodeAt(0) - 97;
    const rank = +p.square[1];
    const y = p.color === 'w' ? rank - 1 : 8 - rank;
    const center = 7 - Math.abs(3.5 - x) - Math.abs(3.5 - y);
    let bonus = 0;
    if (p.type === 'p') bonus = y * 4 + center * 3 + (y >= 5 ? 20 : 0);
    if (p.type === 'n' || p.type === 'b') bonus = center * 5 - (y === 0 ? 8 : 0);
    if (p.type === 'k') bonus = y === 0 && (x === 2 || x === 6) ? 32 : -center * 3;
    score += (game.turn() === p.color ? 1 : -1) * (value[p.type] + bonus);
  }
  return score;
}

function priority(m) {
  return (value[m.promotion] || 0) + (m.captured ? 10 * value[m.captured] - value[m.piece] : 0);
}

// Keep the search on a disposable board in a worker. Only the inner tree uses
// the pinned chess.js 1.4.0 raw moves, to avoid constructing SAN and FEN at
// every node. The interface revalidates the final move on the actual board.
export function bestMove(fen, level, budget = 1000) {
  const game = new Chess(fen);
  if (game.isGameOver()) return null;
  const end = performance.now() + budget;
  const timeout = Symbol();
  let nodes = 0;
  function search(depth, alpha, beta, ply) {
    if ((++nodes & 63) === 0 && performance.now() >= end) throw timeout;
    const moves = game._moves();
    if (!moves.length) return game.isCheck() ? -mate + ply : 0;
    if (game.isInsufficientMaterial() || game.isDrawByFiftyMoves()) return 0;
    if (depth <= 0) return evaluate(game);
    moves.sort((a,b) => priority(b) - priority(a));
    let best = -Infinity;
    for (const m of moves) {
      game._makeMove(m);
      const score = -search(depth - 1, -beta, -alpha, ply + 1);
      game._undoMove();
      best = Math.max(best, score);
      alpha = Math.max(alpha, best);
      if (alpha >= beta) break;
    }
    return best;
  }

  const moves = game.moves({verbose:true});
  // Shuffle ties to allow different games from the same starting position.
  for (let i = moves.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [moves[i], moves[j]] = [moves[j], moves[i]];
  }
  moves.sort((a,b) => priority(b) - priority(a));
  let answer = moves[0];
  try {
    for (let depth = 1; depth <= level; depth++) {
      let best = -Infinity, choice;
      for (const move of moves) {
        game.move(move);
        const score = -search(depth - 1, -Infinity, -best, 1) + (level === 1 ? Math.random()*95 : 0);
        game.undo();
        if (score > best) { best = score; choice = move; }
      }
      answer = choice;
      if (best >= mate - 1) break;
      moves.unshift(...moves.splice(moves.indexOf(choice), 1));
    }
  } catch (error) {
    // A partial iteration cannot replace the last completed one.
    if (error !== timeout) throw error;
  }
  return {from:answer.from, to:answer.to, promotion:answer.promotion};
}

if (typeof self !== 'undefined' && typeof document === 'undefined') {
  self.onmessage = ({data}) => self.postMessage(bestMove(data.fen, data.level));
}
