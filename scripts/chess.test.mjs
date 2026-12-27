import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Chess } from '../chess/rules.js';
import { bestMove } from '../chess/engine.js';

test('local chess rules generate the standard starting move counts', () => {
  const game = new Chess();
  assert.deepEqual([1,2,3].map(d => game.perft(d)),[20,400,8902]);
  assert.throws(() => game.move('e5'));
  assert.equal(game.history().length,0);
});

test('the engine finds a forced mate for either side and stops on a terminal position', () => {
  for (const line of [['f3','e5','g4'],['e4','e5','Bc4','Nc6','Qh5','Nf6']]) {
    const game = new Chess();
    for (const move of line) game.move(move);
    game.move(bestMove(game.fen(), 3));
    assert.ok(game.isCheckmate());
    assert.equal(bestMove(game.fen(), 3), null);
  }
  assert.equal(bestMove('7k/5Q2/6K1/8/8/8/8/8 b - - 0 1', 2), null);
});

test('each difficulty returns a legal reply even on a short budget', () => {
  for (const level of [1,2,3]) {
    const game = new Chess();
    game.move('d4');
    const before = game.fen();
    game.move(bestMove(before, level, 10));
    assert.equal(game.turn(), 'w');
    game.undo();
    assert.equal(game.fen(), before);
  }
});

test('special moves, repetition and undo keep accurate notation', () => {
  const game = new Chess();
  for (const san of ['e4','a6','e5','d5']) game.move(san);
  const position = game.fen();
  const ep = game.move('exd6');
  assert.equal(ep.captured,'p');
  assert.ok(ep.isEnPassant());
  assert.equal(game.get('d5'),undefined);
  assert.match(game.pgn(),/exd6/);
  game.undo();
  assert.equal(game.fen(),position);
  game.reset();
  for (const san of ['Nf3','Nf6','Ng1','Ng8','Nf3','Nf6','Ng1','Ng8']) game.move(san);
  assert.ok(game.isThreefoldRepetition());
  game.undo();
  assert.equal(game.isGameOver(),false);
  game.load('4k3/P7/8/8/8/8/8/4K2R w K - 0 1');
  assert.ok(game.move('O-O').isKingsideCastle());
  assert.equal(game.get('f1').type,'r');
  game.undo();
  assert.equal(game.move('a8=N').promotion,'n');
});

test('chess modules, styles and chat launcher are in the offline shell', () => {
  const sw = readFileSync('sw.js','utf8');
  for (const path of ['chess.html','chessy.js?v=2','chess/arena.css?v=1', ...['arena','art','board','rules','engine','sound'].map(n => 'chess/'+n+'.js?v=1')]) {
    assert.ok(sw.includes('"./'+path+'"'),path);
  }
  assert.doesNotMatch(readFileSync('chess.html','utf8'), /https?:\/\//);
});
