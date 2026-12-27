/* Local chat command. Keep the same board alive when returning to chat. */
(() => {
  'use strict';
  function ready() {
    const form = document.getElementById('chatForm');
    const input = document.getElementById('promptInput');
    if (!form || !input || document.getElementById('chessyOpen')) return;
    let pane;
    function openChess() {
      if (!pane) {
        const style = document.createElement('style');
        style.textContent = `
          body:has(#orivane-chessy-pane[open]) {overflow:hidden}
          #orivane-chessy-pane {
            position:fixed;inset:0;margin:auto;padding:0;overflow:hidden;
            width:min(1130px,96vw);height:min(934px,96dvh);
            max-height:100dvh;max-width:100vw;border:1px solid #44434a;
            border-radius:20px;background:#111215;box-shadow:0 12px 72px #0009
          }
          #orivane-chessy-pane::backdrop {background:#08090bc7;backdrop-filter:blur(7px)}
          #orivane-chessy-pane iframe {display:block;width:100%;height:100%;border:0}
          #orivane-chessy-pane>button {
            position:absolute;right:10px;top:calc(10px + env(safe-area-inset-top));
            border:1px solid #3b3e45;border-radius:12px;background:#202227;color:white;
            width:42px;height:42px;display:grid;place-items:center;cursor:pointer;padding:0
          }
          #orivane-chessy-pane>button:hover {background:#34353b}
          @media(max-width:980px),(max-height:740px) {
            #orivane-chessy-pane {width:100vw;height:100dvh;border:0;border-radius:0}
            #orivane-chessy-pane>button {top:calc(7px + env(safe-area-inset-top));right:8px}
          }
          @media(orientation:landscape) and (max-height:520px) {
            #orivane-chessy-pane>button {top:4px;right:8px}
          }
        `;
        document.head.append(style);
        pane = document.createElement('dialog');
        pane.id = 'orivane-chessy-pane';
        pane.setAttribute('aria-label','Chessy chess game');
        const close = document.createElement('button');
        close.type = 'button';
        close.title = 'Close Chessy';
        close.setAttribute('aria-label',close.title);
        close.innerHTML = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 6l12 12M6 18 18 6"/></svg>';
        close.onclick = () => pane.close();
        const frame = document.createElement('iframe');
        frame.title = 'ORIVANE Chess Arena';
        frame.src = './chess.html';
        pane.append(close,frame);
        document.body.append(pane);
      }
      document.getElementById('sidebar')?.classList.remove('open');
      if (!pane.open) pane.showModal();
    }

    const link = document.createElement('button');
    link.type = 'button';
    link.className = 'side-link compact-link';
    link.id = 'chessyOpen';
    link.setAttribute('aria-haspopup','dialog');
    link.innerHTML = '<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M6 18c0-3 6-4 6-8l-6 3-2-2 5-6V2l4 2c5 0 7 6 6 14M6 18h13l2 4H4zM10 8h.1"/></svg><span>Chessy</span>';
    link.addEventListener('click',openChess);
    document.getElementById('pluginsOpen')?.insertAdjacentElement('afterend',link);
    function command(event) {
      if (!/^\s*@chessy(?:\s|$)/i.test(input.value)) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      input.value = '';
      input.dispatchEvent(new Event('input',{bubbles:true}));
      openChess();
    }
    form.addEventListener('submit', command, true);
    input.addEventListener('keydown', event => {
      if (event.key === 'Enter' && !event.shiftKey && !event.isComposing) command(event);
    }, true);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded',ready,{once:true});
  else ready();
})();
