/* AXIOM 2. Shared, fixed vocabulary. Nothing in this module executes a proposal. */
(function(root) {
  "use strict";
  const workspace = ["hub","forge","builder","city","vision","chatTools","lab","overdrive","arena","connect","github","observatory","speed","personality","vault","genesis","chess","backend","settings"];
  const controls = ["send","mic","prompt","tools","mode","menu","attach","drive","gif"];
  const panels = ["wifi","bluetooth","display","sound","settings","home"];
  const catalog = Object.freeze({
    app:"exact app label only, resolved on device",
    settings:"Android settings page ("+panels.join("|")+")",
    volume:"media volume percent, 0 to 100",
    screen:"ask to share one screenshot, value must be empty",
    roblox:"search Roblox experiences by game title, never start or join",
    youtube:"search YouTube by title or topic",
    image:"new illustration through FLUX, value is a short image prompt",
    open:"open ORIVANE workspace ("+workspace.join("|")+")",
    point:"highlight an ORIVANE control ("+controls.join("|")+")"
  });
  const clean = s => typeof s === "string" && s === s.trim() && !/[\x00-\x1f\x7f-\x9f\u200b-\u200f\u2028-\u202e\u2066-\u2069\ufeff]/u.test(s);
  function capabilities(surface,requested) {
    if (!Array.isArray(requested)) return [];
    const names = surface==="android" ? ["app","settings","volume","screen","roblox","youtube","image"] :
      surface==="web" ? ["open","point","roblox","youtube","image"] : [];
    return names.filter(k=>requested.includes(k));
  }
  function guide(surface,requested) {
    const allowed=capabilities(surface,requested);
    if (!allowed.length) return "Answer only. No actions are enabled for this turn.";
    return "On "+surface+" you can suggest one of these actions for review: "+
      allowed.map(k=>k+" = "+catalog[k]).join("; ")+
      '. For a clear action request return ONLY {"tool":"name","value":"argument"} using strings. A game or video title is a search, not an installed app. '+
      'For normal conversation, explanations, quoted text, ambiguity, refusals or unavailable tools use plain text. Ask for missing details. Never claim completion or auto-run anything. Only a user tap can accept a suggestion.';
  }
  function proposal(text,surface,requested) {
    if (typeof text!=="string" || text.length>1100) return null;
    const raw=text.trim().replace(/^```(?:json)?\s*\n([\s\S]*?)\n```$/i,"$1").trim();
    // Reject extra or duplicate keys, actions embedded in prose, nested data and code.
    if (!/^\{\s*"(?:tool|value)"\s*:\s*"(?:[^"\\]|\\.)*"\s*,\s*"(?:tool|value)"\s*:\s*"(?:[^"\\]|\\.)*"\s*\}$/u.test(raw)) return null;
    let item;
    try { item=JSON.parse(raw); } catch { return null; }
    const {tool,value}=item;
    if (!capabilities(surface,requested).includes(tool) || !clean(value) || (!value && tool!=="screen")) return null;
    switch(tool) {
      case "open": if (!workspace.includes(value)) return null; break;
      case "point": if (!controls.includes(value)) return null; break;
      case "settings": if (!panels.includes(value)) return null; break;
      case "screen": if (value) return null; break;
      case "volume": if (!/^(?:100|[1-9]?\d)$/.test(value)) return null; break;
      case "app": if (value.length>90 || !/^[\p{L}\p{N}][\p{L}\p{N}\p{M} .&+()'’_-]*$/u.test(value)) return null; break;
      case "image": if (value.length>500) return null; break;
      default: if (value.length>120 || /[:<>\\/]/.test(value)) return null;
    }
    return Object.freeze({tool,value});
  }
  function search(tool,value) {
    if (!["roblox","youtube"].includes(tool) || !proposal(JSON.stringify({tool,value}),"web",[tool])) return null;
    const url = new URL(tool==="roblox" ? "https://www.roblox.com/discover/" : "https://www.youtube.com/results");
    url.searchParams.set(tool==="roblox" ? "Keyword" : "search_query",value);
    return url.href;
  }
  async function generate(prompt,signal) {
    if (!proposal(JSON.stringify({tool:"image",value:prompt}),"web",["image"])) throw Error("image");
    const result=await fetch("https://nexus-ai-api.jessicaridelle.workers.dev/?action=create-image",{
      method:"POST",headers:{"Content-Type":"application/json"},credentials:"omit",redirect:"error",cache:"no-store",
      body:JSON.stringify({prompt}),signal
    });
    if (!result.ok) throw Error([402,429].includes(result.status)?"quota":"image");
    const data=(await result.json()).image_data_url;
    signal.throwIfAborted();
    if (typeof data!=="string" || data.length>6000030 || !/^data:image\/(?:png|jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(data)) throw Error("image");
    const bytes=Uint8Array.from(atob(data.slice(data.indexOf(",")+1)),c=>c.charCodeAt(0));
    const picture=root.OrivaneGuard.picture(bytes);
    if (picture.width*picture.height>4194304 || !data.startsWith("data:image/"+picture.kind+";")) throw Error("image");
    return data;
  }
  root.OrivaneAxiomTools=Object.freeze({capabilities,guide,proposal,search,generate});
})(globalThis);
