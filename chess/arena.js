import { Chess } from './rules.js?v=1';
import { avatar, installPaint, names, pieceSVG } from './art.js?v=1';
import { paint, bindBoard, slide } from './board.js?v=1';
import { createSounds } from './sound.js?v=1';

const $ = id => document.getElementById(id);
const colors = {w:'White', b:'Black'};
const values = {p:1, n:3, b:3, r:5, q:9, k:0};
const game = new Chess(), history = [];
let human = 'w', level = 2, reverse = false, selected = null, hint = null;
let review = null, job = null, timer;
const sessionKey = 'orivane.chess.session.1';
const isBot = color => !!human && color !== human;
const botTurn = () => isBot(game.turn()) && !game.isGameOver();
const playerName = color => !human ? colors[color] : isBot(color) ? 'Chessy' : 'You';
const ply = () => review ?? history.length;
const current = () => review === null ? game : new Chess(history[review-1]?.after);
const canUndo = () => history.length > 0 && !(human === 'b' && history.length === 1);

function notify(text) {
  clearTimeout(timer);
  $('toast').textContent = text;
  $('toast').hidden = false;
  timer = setTimeout(() => { $('toast').hidden = true; }, 2100);
}
const sounds = createSounds($('sound'), notify);
installPaint();

function save() {
  try {
    sessionStorage.setItem(sessionKey, JSON.stringify({human, level, reverse, moves:history.map(m => m.lan)}));
  } catch {} // Private browsing may disable storage.
}

function restore() {
  try {
    const data = JSON.parse(sessionStorage.getItem(sessionKey));
    if (!data || !['w','b',''].includes(data.human) || ![1,2,3].includes(data.level)
        || !Array.isArray(data.moves) || data.moves.length > 1500) return;
    for (const lan of data.moves) {
      if (!/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(lan) || game.isGameOver()) throw Error();
      history.push(game.move({from:lan.slice(0,2), to:lan.slice(2,4), promotion:lan[4]}));
    }
    human = data.human;
    level = data.level;
    reverse = !!data.reverse;
  } catch {
    game.reset();
    history.length = 0;
  }
}

function showPlayer(container, color, position) {
  const bot = isBot(color);
  const active = color === position.turn() && !position.isGameOver();
  const taken = history.slice(0, ply()).filter(m => m.color === color && m.captured);
  taken.sort((a,b) => values[a.captured] - values[b.captured]);
  const advantage = position.board().flat().reduce((n,p) => !p ? n : n + (p.color === color ? 1 : -1)*values[p.type], 0);
  const opponent = color === 'w' ? 'b' : 'w';
  const label = taken.map(m => names[m.captured]).join(', ');
  container.dataset.color = color;
  container.classList.toggle('current', active);
  const levelName = $('level').options[level - 1].textContent;
  container.innerHTML = avatar(bot, color) +
    '<div class="identity"><strong>' + playerName(color) + '</strong>' +
    (bot ? '<small>'+levelName+'</small>' : '') + '</div>' +
    '<div class="taken" role="img" aria-label="Captured '+(label || 'none')+(advantage > 0 ? ', ahead by '+advantage : '')+'">' +
    taken.map(m => pieceSVG({type:m.captured, color:opponent})).join('') +
    (advantage > 0 ? '<b>+'+advantage+'</b>' : '') + '</div>' +
    '<span class="turn">'+colors[color]+'</span>';
}

function result() {
  if (game.isCheckmate()) return game.turn() === 'b' ? '1-0' : '0-1';
  return game.isDraw() ? '1/2-1/2' : '*';
}

function summary(position) {
  const turn = position.turn(), last = history[ply()-1];
  let title = !human ? colors[turn]+' to move' : isBot(turn) ? 'Thinking…' : 'Your move';
  let detail = last ? colors[last.color]+' played '+last.san : 'Tap or drag a piece';
  let label = 'Move ' + position.moveNumber() + ' · ' + colors[turn];
  let state = '';
  if (review !== null) {
    title = last ? last.san : 'Starting position';
    label = 'Replay · '+review+' / '+history.length;
    detail = 'Return to play with the last arrow';
    state = 'review';
  } else if (position.isCheckmate()) {
    title = 'Checkmate';
    label = 'Game over · '+result();
    detail = colors[last.color]+' wins with '+last.san;
    state = 'check';
  } else if (position.isDraw()) {
    title = 'Draw';
    label = 'Game over · ½–½';
    detail = position.isStalemate() ? 'Stalemate' : position.isThreefoldRepetition() ? 'Threefold repetition' :
      position.isInsufficientMaterial() ? 'Insufficient material' : 'Fifty-move rule';
  } else {
    if (job?.hint) detail = 'Looking for a move…';
    if (selected) {
      const n = new Set(position.moves({square:selected,verbose:true}).map(m => m.to)).size;
      detail = selected + ' · ' + n + ' legal ' + (n === 1 ? 'move' : 'moves');
    }
    if (hint) detail = 'Try '+hint.san+' · '+hint.from+' → '+hint.to;
    if (position.isCheck()) {
      state = 'check';
      title = 'Check!';
      if (!selected && !hint) detail = isBot(turn) ? 'Chessy is thinking…' : colors[turn]+' must escape check';
    }
  }
  $('eyebrow').textContent = label;
  $('status').textContent = title;
  $('status').parentElement.dataset.state = state;
  $('detail').textContent = detail;
}

const openings = [
  ['e4','King’s Pawn','p','Free your queen and bishop'],
  ['d4','Queen’s Pawn','p','Claim space in the center'],
  ['Nf3','Réti Opening','n','Control the center with a knight']
];
function showHistory() {
  const box = $('moves');
  const start = history.length === 0;
  box.classList.toggle('openings', start);
  $('historyTitle').textContent = start ? 'First moves' : 'Moves';
  $('playback').hidden = start;
  box.replaceChildren();
  if (start) {
    const info = document.createElement('p');
    box.append(info);
    info.textContent = botTurn() ? 'Chessy is choosing an opening…' : 'Preview an opening on the board';
    if (botTurn()) return;
    for (const [san, name, type, why] of openings) {
      const choice = document.createElement('button');
      choice.innerHTML = pieceSVG({type,color:'w'}) + '<span>' + name + '<span class="why">' + why + '</span></span><b>' + san + '</b>';
      choice.dataset.san = san;
      choice.onclick = () => {
        stopSearch();
        selected = null;
        hint = hint?.san === san ? null : game.moves({verbose:true}).find(m => m.san === san);
        updateBoard();
      };
      box.append(choice);
    }
    return;
  }
  const pending = botTurn();
  let row, active;
  history.forEach((move,i) => {
    if (i%2 === 0) {
      row = document.createElement('div');
      row.className = 'pair';
      row.innerHTML = '<span>'+(i/2+1)+'.</span>';
      box.append(row);
    }
    const button = document.createElement('button');
    button.textContent = move.san;
    button.setAttribute('aria-label', (1+(i>>1)) + '. ' + colors[move.color] + ' ' + move.san);
    if (i+1 === ply()) {
      button.setAttribute('aria-current','true');
      active = button;
    }
    button.disabled = pending;
    button.onclick = () => goTo(i+1);
    row.append(button);
  });
  box.scrollTop = active ? active.offsetTop - (box.clientHeight - active.offsetHeight)/2 : 0;
  $('first').disabled = $('previous').disabled = !ply() || botTurn();
  $('latest').disabled = $('next').disabled = review === null;
}

function updateBoard(position = current()) {
  const active = review === null && !isBot(position.turn()) && !position.isGameOver();
  paint({position, reverse, active, selected, last:history[ply()-1], hint});
  summary(position);
  $('hint').disabled = !active || !!job;
  $('undo').disabled = !canUndo() || review !== null;
  for (const button of $('moves').querySelectorAll('[data-san]')) {
    button.setAttribute('aria-pressed', String(hint?.san === button.dataset.san));
  }
}

function render() {
  const position = current();
  showPlayer($('top'), reverse ? 'w' : 'b', position);
  showPlayer($('bottom'), reverse ? 'b' : 'w', position);
  showHistory();
  updateBoard(position);
}

function goTo(n) {
  if (n < 0 || n > history.length || botTurn()) return;
  stopSearch();
  const before = ply();
  review = n === history.length ? null : n;
  selected = hint = null;
  render();
  if (Math.abs(n-before) === 1) slide(history[Math.min(n,before)], n < before);
}

$('first').onclick = () => goTo(0);
$('previous').onclick = () => goTo(ply()-1);
$('next').onclick = () => goTo(ply()+1);
$('latest').onclick = () => goTo(history.length);

function stopSearch() {
  if (!job) return;
  job.worker?.terminate();
  clearTimeout(job.deadline);
  clearTimeout(job.delay);
  job = null;
}

// A fresh worker per request means undo, a new game or choosing a different
// piece can cancel an in-flight reply. No stale result can change a later game.
function search(forHint) {
  stopSearch();
  const task = job = {hint:forHint};
  const fen = game.fen(), started = performance.now();
  function finish(answer) {
    if (task !== job || task.finished) return;
    task.finished = true;
    clearTimeout(task.deadline);
    task.worker?.terminate();
    const options = game.moves({verbose:true});
    const move = options.find(m => m.from === answer?.from && m.to === answer.to && m.promotion === answer.promotion);
    if (!move) notify('Engine unavailable. Using a quick legal move.');
    const pick = move || options.find(m => m.san.endsWith('#')) || options.find(m => m.captured) || options[0];
    task.delay = setTimeout(() => {
      if (task !== job || fen !== game.fen()) return;
      job = null;
      if (forHint) {
        hint = pick;
        updateBoard();
      } else if (pick) commit(pick);
    }, forHint ? 0 : Math.max(0, 400 - (performance.now() - started)));
  }
  try {
    task.worker = new Worker(new URL('./engine.js?v=1', import.meta.url), {type:'module'});
    task.worker.onmessage = ({data}) => finish(data);
    task.worker.onerror = e => { e.preventDefault(); finish(null); };
    task.deadline = setTimeout(() => finish(null), 4200);
    task.worker.postMessage({fen, level:forHint ? 3 : level});
  } catch { finish(null); }
}

function commit(option, dragged = false) {
  stopSearch();
  const move = game.move(option);
  history.push(move);
  selected = hint = null;
  save();
  const impact = move.isKingsideCastle() || move.isQueensideCastle() ? 'castle' :
    move.promotion ? 'promote' : move.captured ? 'capture' : 'move';
  sounds.play(impact);
  if (game.isGameOver()) sounds.play('end', .14);
  else if (game.isCheck()) sounds.play('check', .105);
  render();
  if (!dragged) slide(move);
  if (botTurn()) search(false);
}

function promote(options) {
  const box = $('promotions');
  box.replaceChildren();
  for (const type of ['q','r','b','n']) {
    const button = document.createElement('button');
    button.innerHTML = pieceSVG({type,color:game.turn()}) + names[type];
    button.onclick = () => {
      $('promote').close();
      commit(options.find(m => m.promotion === type));
    };
    box.append(button);
  }
  $('promote').showModal();
}

function choose(square, action) {
  if (review !== null) { notify('Return to the latest move to play.'); return; }
  if (isBot(game.turn()) || game.isGameOver()) return;
  stopSearch();
  hint = null;
  if (selected && action !== 'pick') {
    const options = game.moves({square:selected,verbose:true}).filter(m => m.to === square);
    if (options.length > 1) return promote(options);
    if (options.length) return commit(options[0], action === 'drop');
    if (action === 'drop') { updateBoard(); return; }
  }
  selected = game.get(square)?.color === game.turn() && (action === 'pick' || square !== selected) ? square : null;
  updateBoard();
}

bindBoard(choose, sounds.unlock);
$('hint').onclick = () => {
  if (hint) hint = null;
  else {
    selected = null;
    search(true);
  }
  updateBoard();
};
$('flip').onclick = () => {
  reverse = !reverse;
  render();
  save();
};
$('undo').onclick = () => {
  if (!canUndo() || review !== null) return;
  stopSearch();
  do {
    game.undo();
    history.pop();
  } while (isBot(game.turn()) && history.length);
  selected = hint = null;
  sounds.unlock();
  sounds.play('undo');
  save();
  render();
};

$('new').onclick = () => {
  $('mode').value = human ? 'computer' : 'local';
  $('level').value = String(level);
  $('start').elements.side.value = human || 'w';
  $('computerOptions').hidden = !human;
  $('warning').hidden = history.length === 0;
  $('setup').showModal();
};
$('mode').onchange = () => { $('computerOptions').hidden = $('mode').value === 'local'; };
$('start').onsubmit = event => {
  event.preventDefault();
  stopSearch();
  const side = $('start').elements.side.value;
  human = $('mode').value === 'local' ? '' : side === 'random' ? (Math.random() < .5 ? 'w':'b') : side;
  level = Number($('level').value);
  reverse = human === 'b';
  game.reset();
  history.length = 0;
  selected = review = hint = null;
  $('setup').close();
  sounds.unlock();
  sounds.play('castle');
  save();
  render();
  if (botTurn()) search(false);
};

async function exportText(type) {
  let text;
  if (type === 'FEN') text = current().fen();
  else {
    game.setHeader('Event','ORIVANE Chess Arena');
    game.setHeader('White',playerName('w'));
    game.setHeader('Black',playerName('b'));
    game.setHeader('Result',result());
    text = game.pgn();
  }
  try {
    await navigator.clipboard.writeText(text);
    notify(type+' copied');
  } catch {
    $('exportTitle').textContent = 'Copy '+type;
    $('notation').value = text;
    $('export').showModal();
    $('notation').select();
  }
}
$('copy').onclick = () => exportText('PGN');
$('fen').onclick = () => exportText('FEN');

for (const label of $('sides').children) {
  const side = label.querySelector('input').value;
  label.insertAdjacentHTML('afterbegin', pieceSVG({color:side === 'b' ? 'b':'w',type:side === 'random' ? 'n':'k'}));
}
for (const button of document.querySelectorAll('[data-cancel]')) {
  button.onclick = () => button.closest('dialog').close();
}
const themes = [...$('palette').querySelectorAll('[data-theme]')];
function setTheme(theme) {
  if (!themes.some(b => b.dataset.theme === theme)) theme = 'walnut';
  document.documentElement.dataset.theme = theme;
  for (const b of themes) b.setAttribute('aria-pressed',String(theme === b.dataset.theme));
}
for (const button of themes) button.onclick = () => {
  setTheme(button.dataset.theme);
  try { localStorage.setItem('orivane.chess.theme', button.dataset.theme); } catch {}
  $('palette').close();
};
$('theme').onclick = () => $('palette').showModal();
try { setTheme(localStorage.getItem('orivane.chess.theme')); } catch { setTheme(); }

document.addEventListener('keydown', event => {
  if (event.key !== 'Escape' || document.querySelector('dialog[open]')) return;
  if (selected || hint || job?.hint) {
    event.preventDefault();
    if (job?.hint) stopSearch();
    selected = hint = null;
    updateBoard();
  } else if (review !== null) {
    event.preventDefault();
    goTo(history.length);
  } else if (document.documentElement.classList.contains('embedded')) {
    event.preventDefault();
    window.frameElement.parentElement.close();
  }
});

if (document.documentElement.classList.contains('embedded')) {
  const logo = document.querySelector('.brand');
  logo.setAttribute('aria-label','Back to chat');
  logo.onclick = event => {
    event.preventDefault();
    window.frameElement.parentElement.close();
  };
}

restore();
render();
$('loading').hidden = true;
if (botTurn()) search(false);
