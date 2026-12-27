import { SQUARES } from './rules.js?v=1';
import { names, pieceSVG } from './art.js?v=1';

const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const board = document.getElementById('board');
const arrow = document.getElementById('arrow');
const cells = SQUARES.map(() => {
  const button = document.createElement('button');
  button.type = 'button';
  board.append(button);
  return button;
});
let flipped = false, focus = 'e2', drag = null;

function index(square) {
  const i = SQUARES.indexOf(square);
  return flipped ? 63 - i : i;
}

function drawArrow(hint) {
  arrow.replaceChildren();
  if (!hint) return;
  const a = index(hint.from), b = index(hint.to);
  const x = (a % 8) * 100 + 50, y = (a >> 3) * 100 + 50;
  const dx = (b % 8 - a % 8) * 100, dy = ((b >> 3) - (a >> 3)) * 100;
  const end = Math.hypot(dx, dy) - 13;
  const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  path.setAttribute('transform', `translate(${x} ${y}) rotate(${Math.atan2(dy,dx) * 180/Math.PI})`);
  path.setAttribute('fill', '#0b705c');
  path.setAttribute('d', `M14 -10H${end-35}v-18l35 28-35 28v-18H14Z`);
  arrow.append(path);
}

export function paint({position, reverse, active, selected, last, hint}) {
  flipped = reverse;
  const check = position.isCheck();
  const options = selected ? position.moves({square:selected, verbose:true}) : [];
  cells.forEach((cell, i) => {
    const square = SQUARES[flipped ? 63 - i : i], p = position.get(square);
    const target = options.find(m => m.to === square);
    const attacked = check && p?.type === 'k' && p.color === position.turn();
    const classes = ['sq', position.squareColor(square)];
    if (p && active && p.color === position.turn()) classes.push('playable');
    if (square === last?.from || square === last?.to) classes.push('last');
    if (attacked) classes.push('check');
    if (target) classes.push('target', target.captured ? 'capture' : 'empty');
    if (selected === square) classes.push('selected');
    if (hint?.from === square || hint?.to === square) classes.push('suggested');
    cell.className = classes.join(' ');
    cell.tabIndex = focus === square ? 0 : -1;
    cell.dataset.square = square;
    cell.setAttribute('aria-pressed', String(selected === square));
    let label = square;
    if (p) label += ' ' + (p.color === 'w' ? 'white ' : 'black ') + names[p.type];
    if (attacked) label += ', in check';
    if (target) label += target.captured ? ', capture' : ', legal move';
    cell.setAttribute('aria-label', label);
    const contents = square + (p ? p.color + p.type : '');
    if (cell.dataset.contents !== contents) {
      cell.innerHTML = (i % 8 === 0 ? '<span class="rank">'+square[1]+'</span>' : '') +
        (i >= 56 ? '<span class="file">'+square[0]+'</span>' : '') + (p ? pieceSVG(p) : '');
      cell.dataset.contents = contents;
    }
  });
  drawArrow(hint);
}

export function slide(move, backward = false) {
  if (!move || reduced.matches || !Element.prototype.animate) return;
  function travel(source, target) {
    const a = index(backward ? target : source), b = index(backward ? source : target);
    const cell = cells[b], piece = cell.querySelector('.piece');
    if (!piece) return;
    const dx = (a%8 - b%8) * cell.offsetWidth;
    const dy = ((a>>3) - (b>>3)) * cell.offsetHeight;
    cell.classList.add('moving');
    const animation = piece.animate([
      {transform:`translate(${dx}px,${dy}px)`}, {transform:'translate(0,0)'}
    ], {duration:170, easing:'cubic-bezier(.23,.66,.38,1)'});
    animation.onfinish = () => cell.classList.remove('moving');
  }
  travel(move.from, move.to);
  const rank = move.from[1];
  if (move.isKingsideCastle()) travel('h'+rank, 'f'+rank);
  if (move.isQueensideCastle()) travel('a'+rank, 'd'+rank);
}

function release() {
  if (!drag) return;
  drag.cell.classList.remove('dragging');
  drag.piece.style.transform = '';
  if (drag.cell.hasPointerCapture(drag.id)) drag.cell.releasePointerCapture(drag.id);
  drag = null;
}

export function bindBoard(choose, unlock) {
  let ignoreClick = false;
  function rove(cell) {
    cells[index(focus)].tabIndex = -1;
    focus = cell.dataset.square;
    cell.tabIndex = 0;
  }
  board.addEventListener('keydown', event => {
    const cell = event.target.closest('.sq');
    const steps = {ArrowUp:-8, ArrowDown:8, ArrowLeft:-1, ArrowRight:1};
    if (!cell || !Object.hasOwn(steps, event.key)) return;
    event.preventDefault();
    const i = cells.indexOf(cell), j = i + steps[event.key];
    if (!cells[j] || (Math.abs(j-i) === 1 && (i>>3) !== (j>>3))) return;
    rove(cells[j]);
    cells[j].focus({preventScroll:true});
  });
  board.addEventListener('click', event => {
    const cell = event.target.closest('.sq');
    if (!cell || (ignoreClick && event.detail)) return;
    unlock();
    rove(cell);
    choose(cell.dataset.square);
  });
  board.addEventListener('pointerdown', event => {
    if (!event.isPrimary || event.button !== 0) return;
    ignoreClick = false;
    release();
    unlock();
    const cell = event.target.closest('.playable');
    if (!cell) return;
    const piece = cell.querySelector('.piece');
    drag = {cell, piece, id:event.pointerId, x:event.clientX, y:event.clientY, moving:false};
    cell.setPointerCapture(event.pointerId);
  });
  board.addEventListener('pointermove', event => {
    if (!drag || drag.id !== event.pointerId) return;
    const dx = event.clientX - drag.x, dy = event.clientY - drag.y;
    if (!drag.moving) {
      if (Math.hypot(dx,dy) < 6) return;
      drag.moving = true;
      rove(drag.cell);
      choose(drag.cell.dataset.square, 'pick');
      drag.cell.classList.add('dragging');
      drag.piece.getAnimations?.().forEach(a => a.cancel());
    }
    drag.piece.style.transform = `translate(${dx}px,${dy}px) scale(1.09)`;
  });
  board.addEventListener('pointerup', event => {
    if (!drag || drag.id !== event.pointerId) return;
    const moving = drag.moving;
    release();
    if (!moving) return;
    ignoreClick = true;
    const target = document.elementFromPoint(event.clientX,event.clientY)?.closest('.sq');
    if (target && board.contains(target)) {
      rove(target);
      choose(target.dataset.square, 'drop');
    }
  });
  for (const kind of ['pointercancel','lostpointercapture']) {
    board.addEventListener(kind, event => { if (drag?.id === event.pointerId) release(); });
  }
  window.addEventListener('blur', release);
}
