const VERSION = "orivane-shell-v106";
const BASE = new URL("./", self.location.href);
const SHELL = [
  new URL("./axiom-setup.css?v=1", BASE).href,
  new URL("./axiom-setup.js?v=6", BASE).href,
  new URL("./axiom-tools.js?v=4", BASE).href,
  new URL("./axiom-core.js?v=8", BASE).href,
  new URL("./axiom-voice.js?v=1", BASE).href,
  new URL("./axiom-ink.js?v=2", BASE).href,
  new URL("./axiom.js?v=7", BASE).href,
  new URL("./axiom.css?v=3", BASE).href,
  new URL("./chess.html", BASE).href,
  new URL("./chessy.js?v=2", BASE).href,
  new URL("./chess/arena.css?v=1", BASE).href,
  new URL("./chess/rules.js?v=1", BASE).href,
  new URL("./chess/arena.js?v=1", BASE).href,
  new URL("./chess/art.js?v=1", BASE).href,
  new URL("./chess/board.js?v=1", BASE).href,
  new URL("./chess/engine.js?v=1", BASE).href,
  new URL("./chess/sound.js?v=1", BASE).href,
  new URL("./agent/index.html", BASE).href,
  new URL("./agent/adapters.js?v=1", BASE).href,
  new URL("./agent/archive.js?v=1", BASE).href,
  new URL("./agent/exports.js?v=1", BASE).href,
  new URL("./agent/host.js?v=1", BASE).href,
  new URL("./agent/studio.css?v=1", BASE).href,
  new URL("./agent/studio.js?v=1", BASE).href,
  new URL("./agent/viewport.js?v=1", BASE).href,
  new URL("./agent/world.js?v=1", BASE).href,
  new URL("./", BASE).href,
  new URL("./index.html", BASE).href,
  new URL("./modeling/index.html?v=2", BASE).href,
  new URL("./modeling/protocol.js?v=2", BASE).href,
  new URL("./modeling/host.js?v=3", BASE).href,
  new URL("./modeling/host.css?v=2", BASE).href,
  new URL("./modeling/game-kit.js?v=1", BASE).href,
  new URL("./modeling/game-panel.js?v=1", BASE).href,
  new URL("./modeling/blender-panel.js?v=2", BASE).href,
  new URL("./modeling/blender_bridge.py", BASE).href,
  new URL("./developer.html", BASE).href,
  new URL("./guardian.js?v=1", BASE).href,
  new URL("./chat-tools.js?v=1", BASE).href,
  new URL("./chat-tools-ui.js?v=2", BASE).href,
  new URL("./chat-tools.css?v=1", BASE).href,
  new URL("./chat-boost.js?v=2", BASE).href,
  new URL("./reflex.js?v=2", BASE).href,
  new URL("./connect.js?v=1", BASE).href,
  new URL("./project-kit.js?v=4", BASE).href,
  new URL("./intelligence.js?v=3", BASE).href,
  new URL("./forge-projects.js?v=5", BASE).href,
  new URL("./connect-ui.js?v=4", BASE).href,
  new URL("./observatory.js?v=3", BASE).href,
  new URL("./experiments.js?v=1", BASE).href,
  new URL("./chat-intent.js?v=6", BASE).href,
  new URL("./agent-tools.js?v=11", BASE).href,
  new URL("./local-ai.js?v=10", BASE).href,
  new URL("./local-ai-worker.js?v=3", BASE).href,
  new URL("./compact-ui.js?v=2", BASE).href,
  new URL("./lab.html", BASE).href,
  new URL("./desk.css?v=8", BASE).href,
  new URL("./runtime.js?v=4", BASE).href,
  new URL("./desk.js?v=7", BASE).href,
  new URL("./workspaces.js?v=3", BASE).href,
  new URL("./frames.js?v=2", BASE).href,
  new URL("./vision.js?v=2", BASE).href,
  new URL("./captions-worker.js?v=1", BASE).href,
  new URL("./evolution.js?v=2", BASE).href,
  new URL("./style.css?v=51", BASE).href,
  new URL("./motion.css?v=2", BASE).href,
  new URL("./control-center.css?v=1", BASE).href,
  new URL("./canvas.css?v=2", BASE).href,
  new URL("./control-center.js?v=5", BASE).href,
  new URL("./canvas.js?v=3", BASE).href,
  new URL("./motion.js?v=2", BASE).href,
  new URL("./reply-ui.js?v=2", BASE).href,
  new URL("./script.js?v=105", BASE).href,
  new URL("./owner-panel.js?v=39", BASE).href,
  new URL("./feature-suite.js?v=5", BASE).href,
  new URL("./owner-panel.css?v=3", BASE).href,
  new URL("./gif-accessibility.js?v=4", BASE).href,
  new URL("./features.js?v=10", BASE).href,
  new URL("./workspace.js?v=25", BASE).href,
  new URL("./gif-picker.js?v=20", BASE).href,
  new URL("./studios.js?v=47", BASE).href,
  new URL("./install.js?v=1", BASE).href,
  new URL("./manifest.json", BASE).href,
  new URL("./orivane-icon.svg", BASE).href,
  new URL("./voice/index.html", BASE).href,
  new URL("./voice/app.js?v=1", BASE).href,
  new URL("./voice/style.css?v=1", BASE).href,
  new URL("./voice/engine.js", BASE).href,
  new URL("./voice/neural-worker.js", BASE).href,
  new URL("./voice/audio.js", BASE).href,
  new URL("./voice/api.html", BASE).href
];
const VERSIONED = new Set(SHELL.filter(url=>/\.(?:css|js)\?v=\d+$/.test(url)));
self.addEventListener("install", event => {
  event.waitUntil(caches.open(VERSION).then(cache => cache.addAll(SHELL.map(url=>new Request(url,{cache:"reload"})))).then(() => self.skipWaiting()));
});
self.addEventListener("activate", event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(key => key.startsWith("orivane-shell-") && key !== VERSION).map(key => caches.delete(key)))).then(() => self.clients.claim()));
});
self.addEventListener("message", event => {
  if (event.data === "SKIP_WAITING") self.skipWaiting();
});
self.addEventListener("fetch", event => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin) return;
  if (request.mode === "navigate") {
    event.respondWith(fetch(request,{cache:"no-cache"}).then(response => {
      if (response.ok) caches.open(VERSION).then(cache => cache.put(request, response.clone()));
      return response;
    }).catch(async () => (await caches.match(request)) || (/\/voice\/(?:index\.html)?$/.test(url.pathname) ? await caches.match(new URL("./voice/index.html", BASE).href) : url.pathname.endsWith("/modeling/index.html") ? await caches.match(new URL("./modeling/index.html?v=2", BASE).href) : url.pathname.endsWith("/developer.html") ? await caches.match(new URL("./developer.html", BASE).href) : await caches.match(new URL("./index.html", BASE).href)) || Response.error()));
    return;
  }
  if (SHELL.includes(request.url) || /\.(?:css|js|svg|json)$/.test(url.pathname)) {
    event.respondWith((async () => {
      const cache = await caches.open(VERSION);
      if(VERSIONED.has(request.url) && request.cache!=="reload" && request.cache!=="no-store"){
        const hit=await cache.match(request);
        if(hit)return hit;
      }
      try {
        const response = await fetch(request,{cache:"no-cache"});
        if(response.ok){await cache.put(request,response.clone());return response;}
        return (await cache.match(request)) || response;
      } catch {
        return (await cache.match(request)) || Response.error();
      }
    })());
  }
});