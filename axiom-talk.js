// A single-use WebMessagePort handles one user request. Older clients receive plain text only.
(() => {
  "use strict";
  if (window !== window.top || window.opener) return;
  let history = [], active = false;
  window.addEventListener("message",async event => {
    const port=event.ports?.[0], raw=event.data;
    if (event.source || !port || typeof raw!=="string") return;
    if (active || raw.length>540000) { port.postMessage(""); port.close(); return; }
    active=true;
    const job=new AbortController();
    const timeout=setTimeout(()=>job.abort(),60000);
    try {
      const modern=raw.startsWith("AXIOM/2 ");
      const prefix=/^AXIOM\/1 (playful|direct|calm)\n/.exec(raw);
      const input=modern ? JSON.parse(raw.slice(8)) :
        {text:prefix?raw.slice(prefix[0].length):raw,tone:prefix?.[1],mode:"chat"};
      const {text,mode,tone}=input;
      if (typeof text!=="string" || !text.trim() || text.length>4000 ||
          !["chat","vision","image"].includes(mode)) throw Error("request");
      if (mode==="image") {
        const data=await OrivaneAxiomTools.generate(text,job.signal);
        const bytes=data.slice(data.indexOf(",")+1);
        for (let n=0;n<bytes.length;n+=48000) port.postMessage("part\n"+bytes.slice(n,n+48000));
        port.postMessage("end");
        return;
      }
      const image=mode==="vision"?input.image:null;
      if (mode==="vision" && !OrivaneGuard.jpeg(image)) throw Error("image");
      const tools=modern&&!image ? OrivaneAxiomTools.capabilities("android",input.tools) : [];
      const body=OrivaneAxiomCore.payload({text,history,lang:navigator.language.split("-")[0],
        workspace:"Android",kind:"ask",surface:"android",tone,tools,image});
      if (!modern) delete body.axiomProtocol;
      const result=await fetch("https://nexus-ai-api.jessicaridelle.workers.dev/",{
        method:"POST",headers:{"Content-Type":"application/json"},signal:job.signal,
        credentials:"omit",redirect:"error",cache:"no-store",body:JSON.stringify({...body,stream:false,richChat:false})
      });
      if (!result.ok) throw Error([429,402].includes(result.status)?"quota":"unavailable");
      const {reply}=await result.json();
      job.signal.throwIfAborted();
      if (typeof reply!=="string" || !reply.trim() || reply.length>50000) throw Error("invalid");
      // A screenshot, its prompt and any private details in the answer never enter chat history.
      const offer=tools.length && OrivaneAxiomTools.proposal(reply,"android",tools);
      if (offer) port.postMessage("offer\n"+offer.tool+"\n"+offer.value);
      else {
        if (!image) history=[...history,{role:"user",content:text},{role:"assistant",content:reply}].slice(-6);
        port.postMessage(modern?"say\n"+reply:reply);
      }
    } catch (error) { port.postMessage(raw.startsWith("AXIOM/2 ") && error.message==="quota"?"quota":""); }
    finally { clearTimeout(timeout); port.close(); active=false; }
  });
})();
