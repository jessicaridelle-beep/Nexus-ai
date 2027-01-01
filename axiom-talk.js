// The native app creates a one-use port for each question. Only plain text goes back.
(() => {
  "use strict";
  if (window !== window.top || window.opener) return;
  let history = [], active = false;
  window.addEventListener("message",async event => {
    const port = event.ports[0], raw = event.data;
    if (event.source || !port || active || typeof raw !== "string") return;
    const prefix=/^AXIOM\/1 (playful|direct|calm)\n/.exec(raw);
    const text=prefix?raw.slice(prefix[0].length):raw;
    if (!text.trim() || text.length>4000) { port.postMessage(""); port.close(); return; }
    active = true;
    const job = new AbortController();
    const timeout = setTimeout(() => job.abort(),60000);
    try {
      const body = OrivaneAxiomCore.payload({text,history,lang:navigator.language.split("-")[0],workspace:"Android mobile chat",kind:"ask",surface:"android",tone:prefix?.[1]});
      const result = await fetch("https://nexus-ai-api.jessicaridelle.workers.dev/",{
        method:"POST", headers:{"Content-Type":"application/json"}, signal:job.signal,
        credentials:"omit", redirect:"error", body:JSON.stringify({...body,stream:false,richChat:false})
      });
      if (!result.ok) throw Error("unavailable");
      const {reply} = await result.json();
      if (typeof reply !== "string" || !reply.trim() || reply.length>50000) throw Error("invalid");
      history = [...history,{role:"user",content:text},{role:"assistant",content:reply}].slice(-6);
      port.postMessage(reply);
    } catch { port.postMessage(""); }
    finally { clearTimeout(timeout); port.close(); active = false; }
  });
})();
