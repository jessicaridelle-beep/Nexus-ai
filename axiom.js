/* AXIOM · compact, opt-in voice and in-page tools with first-run setup. */
(() => {
  "use strict";
  const core = window.OrivaneAxiomCore;
  if (!core || !window.OrivaneAxiomInk || !window.OrivaneAxiomVoice || document.getElementById("axiom")) return;
  const languages = [...new Set([...(navigator.languages || []), navigator.language].filter(Boolean))];
  const setup=window.OrivaneAxiomSetup;
  if (!setup) return;

  const page = id => document.getElementById(id);
  const lang = () => document.documentElement.lang.split("-")[0] || "en";
  const copy = {
    ask:["Ask AXIOM", "Demander à AXIOM", "Vraag AXIOM", "Frag AXIOM", "Pregunta a AXIOM"],
    open:["Open AXIOM","Ouvrir AXIOM","AXIOM openen","AXIOM öffnen","Abrir AXIOM"],
    close:["Minimize AXIOM","Réduire AXIOM","AXIOM minimaliseren","AXIOM minimieren","Minimizar AXIOM"],
    send:["Send","Envoyer","Versturen","Senden","Enviar"],
    mic:["Start voice conversation","Démarrer la conversation vocale","Spraakgesprek starten","Sprachchat starten","Iniciar conversación de voz"],
    mute:["Mute microphone","Couper le micro","Microfoon dempen","Mikrofon stummschalten","Silenciar micrófono"],
    interrupt:["Interrupt and speak","Interrompre et parler","Onderbreken en praten","Unterbrechen und sprechen","Interrumpir y hablar"],
    stop:["Stop","Arrêter","Stoppen","Stopp","Detener"],
    read:["Read aloud","Lire à voix haute","Voorlezen","Vorlesen","Leer en voz alta"],
    listening:["Listening…","J’écoute…","Ik luister…","Ich höre zu…","Escuchando…"],
    service:["Your browser handles speech. Tap the mic to mute.","Le navigateur traite la voix. Touche le micro pour le couper.","Je browser verwerkt spraak. Tik om te dempen.","Dein Browser verarbeitet Sprache. Zum Stummschalten tippen.","Tu navegador procesa la voz. Toca para silenciar."],
    waiting:["Thinking…","Je réfléchis…","Even denken…","Überlege…","Pensando…"],
    speaking:["Speaking…","Je parle…","Aan het spreken…","Spreche…","Hablando…"],
    dictate:["Use keyboard dictation or type here.","Utilise la dictée du clavier ou écris ici.","Dicteer met je toetsenbord of typ hier.","Nutze die Diktierfunktion oder tippe hier.","Usa el dictado del teclado o escribe aquí."],
    denied:["Microphone unavailable. Check site permissions or type here.","Micro indisponible. Vérifie les autorisations ou écris ici.","Controleer je microfoonrechten of typ hier.","Prüfe die Mikrofonfreigabe oder tippe hier.","Revisa los permisos del micrófono o escribe aquí."],
    quiet:["I didn’t hear anything. Tap the mic to retry.","Je n’ai rien entendu. Touche le micro pour réessayer.","Niets gehoord. Tik opnieuw op de microfoon.","Nichts gehört. Tippe erneut aufs Mikrofon.","No oí nada. Toca el micrófono para reintentar."],
    voiceOffline:["Voice connection lost. Type or try again.","Connexion vocale perdue. Écris ou réessaie.","Spraakverbinding verbroken. Typ of probeer opnieuw.","Sprachverbindung getrennt. Tippe oder versuche es erneut.","Conexión de voz perdida. Escribe o vuelve a intentarlo."],
    silent:["Audio unavailable. Tap Read aloud to retry.","Son indisponible. Relance la lecture.","Geen audio. Probeer opnieuw voor te lezen.","Kein Ton. Versuche es erneut.","Audio no disponible. Intenta leer de nuevo."],
    model:["No complete reply. Retry or type “Open models”.","Réponse incomplète. Réessaie ou écris « Ouvre les modèles ».","Geen volledig antwoord. Typ ‘Open modellen’.","Keine vollständige Antwort. Tippe „Öffne Modelle“.","Respuesta incompleta. Escribe “Open models”."],
    local:["Check your local model with “Open models”.","Vérifie ton modèle avec « Ouvre les modèles ».","Controleer je model via ‘Open modellen’.","Prüfe dein Modell mit „Öffne Modelle“.","Revisa tu modelo con “Open models”."],
    quota:["AI limit reached. Try later or type “Open models”.","Limite atteinte. Réessaie plus tard ou ouvre les modèles.","Limiet bereikt. Probeer het later of typ ‘Open modellen’.","Limit erreicht. Später versuchen oder Modelle öffnen.","Límite alcanzado. Prueba más tarde."],
    changed:["Model changed. Please resend.","Modèle modifié. Renvoie la demande.","Model gewijzigd. Stuur opnieuw.","Modell geändert. Erneut senden.","Modelo cambiado. Vuelve a enviar."],
    long:["Please use up to 4,000 characters.","Maximum 4 000 caractères.","Maximaal 4000 tekens.","Maximal 4000 Zeichen.","Máximo 4000 caracteres."],
    stopped:["Stopped.","Arrêté.","Gestopt.","Gestoppt.","Detenido."],
    done:["Done.","C’est fait.","Klaar.","Erledigt.","Listo."],
    marked:["Right here.","Juste ici.","Hier.","Hier.","Aquí."],
    erase:["Clear drawing","Effacer le dessin","Tekening wissen","Zeichnung löschen","Borrar dibujo"],
    sketch:["Here’s my sketch.","Voici mon dessin.","Hier is mijn schets.","Hier ist meine Skizze.","Aquí está mi dibujo."],
    drawing:["I couldn’t draw that. Try a cat, planet or flower.","Essaie un chat, une planète ou une fleur.","Probeer een kat, planeet of bloem.","Versuch eine Katze, einen Planeten oder eine Blume.","Prueba “Draw a cat”."],
    code:["The code is ready to review.","Le code est prêt à vérifier.","De code is klaar voor controle.","Der Code ist bereit zur Prüfung.","El código está listo para revisar."],
    forge:["Edit in Forge","Modifier dans Forge","Bewerken in Forge","In Forge bearbeiten","Editar en Forge"],
    copy:["Copy","Copier","Kopiëren","Kopieren","Copiar"],
    copied:["Copied.","Copié.","Gekopieerd.","Kopiert.","Copiado."],
    select:["Select the text to copy it.","Sélectionne le texte pour le copier.","Selecteer de tekst om te kopiëren.","Zum Kopieren den Text markieren.","Selecciona el texto para copiarlo."],
    blocked:["Close the current workspace first to keep your edits safe.","Ferme d’abord l’espace actuel pour préserver tes modifications.","Sluit eerst je huidige werkruimte.","Schließe zuerst den aktuellen Arbeitsbereich.","Cierra primero el espacio actual."],
    unavailable:["That control isn’t visible here.","Cette commande n’est pas visible ici.","Die knop is hier niet zichtbaar.","Dieses Element ist hier nicht sichtbar.","Ese control no está visible aquí."],
    draft:["Added to chat. Review before sending.","Brouillon ajouté. Vérifie avant l’envoi.","Concept toegevoegd. Controleer het voor je verzendt.","Entwurf hinzugefügt. Vor dem Senden prüfen.","Borrador añadido. Revísalo antes de enviar."],
    help:["I can open Forge, highlight a control, answer questions and suggest Roblox or YouTube searches. Use + for screenshots, image creation or Turn off.",
      "Je peux ouvrir Forge, montrer un bouton, répondre aux questions et proposer des recherches Roblox ou YouTube. Touche + pour les captures, les images ou la désactivation.",
      "Probeer ‘Teken een kat’, ‘Waar is de microfoon?’ of ‘Open Forge’. Je kunt ook om uitleg of code vragen.",
      "Probier „Zeichne eine Katze“, „Wo ist das Mikrofon?“ oder „Öffne Forge“. Du kannst auch nach Code fragen."]
  };
  const t = key => copy[key]?.[["en","fr","nl","de","es"].indexOf(lang())] || copy[key]?.[0] || copy.model[0];

  const host = document.createElement("div");
  host.id = "axiom";
  host.hidden=!setup.enabled();
  host.style.cssText = "position:fixed;inset:0 auto auto 0;width:100%;height:0;max-height:none;max-width:none;padding:0;border:0;margin:0;background:transparent;overflow:visible;pointer-events:none;z-index:2147483600;visibility:hidden";
  const shadow = host.attachShadow({mode:"open"});
  const icon = path => '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + path + '"/></svg>';
  const cross = icon("M6 6 18 18 M6 18 18 6");
  // Only constant icon paths are interpolated. User and model text use textContent.
  shadow.innerHTML = `
    <div id="ring" hidden></div>
    <div id="sketch" hidden>
      <svg viewBox="0 0 100 100" aria-hidden="true"></svg>
      <button id="erase" type="button">${cross}</button>
    </div>
    <section id="float" aria-label="AXIOM">
      <form id="bar" autocomplete="off">
        <button type="button" id="logo" aria-controls="question" aria-expanded="false">
          <svg id="mark" viewBox="0 0 32 30" aria-hidden="true">
            <path d="M2 25 13.8 4.9a2.55 2.55 0 0 1 4.4 0l1.58 2.75L9.66 25Z"/>
            <path class="wing" d="m18.63 15.15 3.2-5.48L30.7 25h-7.02zM12.93 25l4.08-6.95L21 25Z"/>
          </svg>
          <span id="bars" hidden aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></span>
        </button>
        <button type="button" id="more" aria-controls="tray" aria-expanded="false" hidden>${icon("M12 5v14M5 12h14")}</button>
        <input id="question" type="text" enterkeyhint="send" maxlength="4000" hidden>
        <button type="button" id="mic" aria-pressed="false" hidden>${icon("M9 5a3 3 0 0 1 6 0v7a3 3 0 0 1-6 0z M5 10v2a7 7 0 0 0 14 0v-2 M12 19v3 M9 22h6")}</button>
        <button type="submit" id="send" hidden>${icon("M12 19V5 M5 12l7-7 7 7")}</button>
        <button type="button" id="stop" hidden><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="5" width="14" height="14" rx="3"/></svg></button>
        <button type="button" id="close" hidden>${cross}</button>
      </form>
      <div id="tray" hidden>
        <button type="button" id="pick"></button>
        <button type="button" id="art"></button>
        <button type="button" id="off"></button>
      </div>
      <input id="file" type="file" accept="image/png,image/jpeg,image/webp" hidden>
      <div id="photo" hidden>
        <img id="thumb" alt="">
        <span id="consent"></span>
        <button id="remove" type="button">${cross}</button>
      </div>
      <div id="answer" hidden>
        <div id="prompt" hidden dir="auto"></div>
        <div id="reply" dir="auto" role="status" aria-live="polite"></div>
        <div id="status" role="status" hidden></div>
        <button id="confirm" type="button" hidden></button>
        <div id="actions" hidden>
          <button type="button" id="forge" hidden></button>
          <button type="button" id="copy">${icon("M9 9h12v12H9z M15 5V3H3v12h2")}</button>
          <button type="button" id="read">${icon("M3 9h4l5-4v14l-5-4H3z M16 9q3 3 0 6 M19 6q6 6 0 12")}</button>
        </div>
      </div>
    </section>`;
  const $ = id => shadow.getElementById(id);
  const box = $("float"), field = $("question"), reply = $("reply"), mic = $("mic");
  const ink = OrivaneAxiomInk.create($("sketch"), shadow.querySelector("#sketch svg"), $("ring"), box);
  const css = document.createElement("link");
  css.rel = "stylesheet";
  css.href = "./axiom.css?v=3";
  css.onload = () => { host.style.visibility = "visible"; position(); };
  shadow.prepend(css);

  let expanded = false, dock = "center", current, stage = "idle", history = [], backend;
  let answer = "", code = null, lastRead = "", drag = null, moved = false;
  const voice = OrivaneAxiomVoice.create({
    device:window, locale:() => core.speechLocale(lang(),languages),
    visible:() => expanded && !document.hidden && host.isConnected && !host.hidden,
    state:value => { stage = value; sync(); },
    heard:text => submit(text,true),
    partial:text => { field.placeholder = text || t("listening"); },
    problem:key => { notice(t(key),true); if (key === "dictate") field.focus({preventScroll:true}); }
  });
  // Only short, structured proposals reach the review button. Text is inert.
  const tools=window.OrivaneAxiomTools;
  const tr=(en,fr)=>lang()==="fr"?fr:en;
  const cloud=()=>["cloud","auto"].includes(window.OrivaneLocal.mode());
  let pendingPhoto="", photoJob=0, choosing=false;
  function availableTools() {
    const ids=["roblox","youtube"];
    if (!dialog() && !overlay()) ids.push("open","point","control");
    if (cloud()) ids.push("image");
    return ids;
  }
  function tray(show) {
    $("tray").hidden=!show;
    $("more").setAttribute("aria-expanded",String(show));
  }
  function clearOffer() {
    $("confirm").hidden=true;
    $("confirm").onclick=null;
    $("confirm").textContent="";
  }
  function clearPhoto() {
    photoJob++;
    pendingPhoto="";
    $("photo").hidden=true;
    $("thumb").removeAttribute("src");
    mic.disabled=false;
  }
  function review(offer) {
    voice.stop();
    const names={
      open:tr("Open workspace","Ouvrir l’espace"),
      point:tr("Highlight control","Montrer le bouton"),
      control:{
        menu:tr("Toggle sidebar","Afficher ou masquer la barre latérale"),
        mode:tr("Toggle model picker","Afficher ou masquer les modèles"),
        tools:tr("Open chat tools","Ouvrir les outils de chat"),
        prompt:tr("Focus message box","Activer le champ de saisie")
      }[offer.value],
      image:tr("Generate with FLUX","Créer avec FLUX"),
      youtube:tr("Search YouTube","Chercher sur YouTube"),
      roblox:tr("Search Roblox games","Chercher des jeux Roblox")
    };
    const mode=window.OrivaneLocal.mode(), button=$("confirm");
    finish(offer.value);
    button.hidden=false;
    button.textContent=names[offer.tool];
    button.onclick=event=>{
      event.stopPropagation();
      if (!expanded || host.hidden || current || !setup.enabled()) return;
      clearOffer();
      if (mode!==window.OrivaneLocal.mode() || !availableTools().includes(offer.tool)) {
        notice(t("changed"),true); return;
      }
      if (offer.tool==="image") return generate(offer.value);
      if (["open","point","control"].includes(offer.tool)) {
        finish(perform({kind:offer.tool,id:offer.value}));
        return;
      }
      const url=tools.search(offer.tool,offer.value);
      if (url) window.open(url,"_blank","noopener,noreferrer");
    };
  }
  async function generate(prompt) {
    cancel(false);
    resetAnswer();
    const job=current=new AbortController();
    const timer=setTimeout(()=>job.abort(),90000);
    sync();
    notice(tr("Creating with FLUX…","Création avec FLUX…"));
    try {
      const url=await tools.generate(prompt,job.signal);
      const img=document.createElement("img");
      img.alt=prompt; img.src=url;
      await img.decode();
      if (job!==current) return;
      job.signal.throwIfAborted();
      if (!cloud()) throw Error("changed");
      current=null;
      finish(tr("Image ready","Image prête"));
      const link=document.createElement("a");
      link.download="AXIOM."+url.slice(11,url.indexOf(";"));
      link.href=url; link.textContent=tr("Save image","Enregistrer l’image");
      reply.replaceChildren(img,link);
    } catch (e) {
      if (job!==current) return;
      current=null; sync();
      if (!field.value) field.value=prompt;
      sync();
      notice(e.message==="quota"?t("quota"):tr("Image unavailable. Your prompt is here to retry.","Image indisponible. Tu peux réessayer."),true);
    } finally { clearTimeout(timer); }
  }
  function requireCloud() {
    if (cloud()) return true;
    notice(tr("Choose Cloudflare or Auto in AI backend for images.","Choisis Cloudflare ou Auto pour les images."),true);
    return false;
  }
  async function selectPhoto(file) {
    choosing=false;
    if (!file || !expanded || !setup.enabled() || !requireCloud()) return;
    clearPhoto();
    const id=photoJob;
    let bitmap;
    try {
      if (file.size>12582912) throw Error();
      const info=OrivaneGuard.picture(new Uint8Array(await file.arrayBuffer()));
      if (!["png","jpeg","webp"].includes(info.kind)) throw Error();
      bitmap=await createImageBitmap(file);
      if (id!==photoJob || !expanded || !cloud() || !setup.enabled()) return;
      const canvas=document.createElement("canvas");
      const ratio=Math.min(1,1440/Math.max(bitmap.width,bitmap.height));
      canvas.width=Math.max(1,Math.round(bitmap.width*ratio));
      canvas.height=Math.max(1,Math.round(bitmap.height*ratio));
      const ctx=canvas.getContext("2d",{alpha:false});
      ctx.drawImage(bitmap,0,0,canvas.width,canvas.height);
      const jpeg=canvas.toDataURL("image/jpeg",.80);
      if (!OrivaneGuard.jpeg(jpeg)) throw Error();
      pendingPhoto=jpeg;
      $("thumb").src=jpeg;
      $("photo").hidden=false;
      mic.disabled=true;
      sync();
    } catch {
      if (id===photoJob) notice(tr("Choose a smaller PNG, JPEG or WebP screenshot.","Choisis une capture PNG, JPEG ou WebP plus petite."),true);
    } finally { bitmap?.close(); }
  }
  $("more").onclick=()=>{ cancel(false); clearOffer(); tray($("tray").hidden); };
  $("off").onclick=()=>setup.disable();
  $("art").onclick=()=>{
    tray(false);
    if (!requireCloud()) return;
    const value=field.value.trim();
    const item=tools.proposal(JSON.stringify({tool:"image",value}),"web",["image"]);
    if (!item) {
      field.focus();
      notice(tr("Describe the image in up to 500 characters, then choose Image.","Décris l’image en 500 caractères maximum puis choisis Image."));
      return;
    }
    clearPhoto(); resetAnswer(); field.value=""; review(item);
  };
  $("pick").onclick=()=>{
    tray(false);
    if (!requireCloud()) return;
    clearPhoto(); resetAnswer(); sync();
    choosing=true;
    $("file").value="";
    $("file").click();
  };
  $("file").oncancel=()=>{ choosing=false; };
  $("file").onchange=()=>{
    const file=$("file").files?.[0];
    $("file").value="";
    selectPhoto(file);
  };
  $("remove").onclick=()=>{ clearPhoto(); sync(); };
  function label(button, text) {
    button.setAttribute("aria-label",text);
    button.title = text;
  }
  function notice(text, warn = false) {
    $("status").textContent = text;
    $("status").toggleAttribute("data-warn",warn);
    $("status").hidden = !text;
    $("answer").hidden = !expanded || !(text || reply.textContent);
  }
  function sync() {
    const busy = !!current || voice.speaking;
    const active = busy || voice.listening;
    box.classList.toggle("open", expanded);
    box.dataset.state = current ? "waiting" : stage;
    host.dataset.theme = document.body.classList.contains("light") ? "light" : "dark";
    $("logo").setAttribute("aria-expanded", String(expanded));
    label($("logo"), t(expanded ? "close" : "open"));
    for (const id of ["send","stop","read","copy","close","erase"]) label($(id),t(id));
    field.hidden = mic.hidden = $("more").hidden = $("close").hidden = !expanded;
    label($("more"),tr("AXIOM tools","Outils AXIOM"));
    label($("remove"),tr("Remove screenshot","Retirer la capture"));
    $("pick").textContent=tr("Screenshot","Capture");
    $("art").textContent="Image";
    $("off").textContent=tr("Turn off","Désactiver");
    $("consent").textContent=tr("Send shares this image and your question with cloud vision.","Envoi de cette image et de ta question au modèle en ligne avec la flèche.");
    $("thumb").alt=tr("Preview","Aperçu");
    $("mark").toggleAttribute("hidden",active);
    $("bars").hidden = !active;
    field.placeholder = t(voice.listening ? "listening" : "ask");
    field.setAttribute("aria-label", t("ask"));
    mic.setAttribute("aria-pressed", String(voice.listening));
    label(mic,t(voice.listening ? "mute" : busy ? "interrupt" : "mic"));
    $("stop").hidden = !expanded || !busy;
    $("send").hidden = !expanded || busy || !(field.value.trim() || pendingPhoto);
    $("read").hidden = !voice.canSpeak;
    $("actions").hidden = !answer || busy || answer === t("sketch") || answer === t("marked") || answer === t("done");
    $("forge").hidden = !code?.html;
    $("forge").textContent = t("forge");
    if (voice.listening) notice(t("service"));
    else if (active) notice(t(voice.speaking ? "speaking" : "waiting"));
    else notice("");
  }
  function resetAnswer() {
    clearOffer();
    answer = ""; code = null;
    reply.textContent = "";
    reply.removeAttribute("data-code");
    reply.removeAttribute("aria-busy");
    $("prompt").hidden = true;
    $("prompt").textContent = "";
  }
  function cancel(show = true) {
    const pending = current;
    current = null;
    pending?.abort();
    voice.stop();
    if (pending) resetAnswer();
    if (show) notice(t("stopped"));
  }
  function expand(value, focus = false) {
    expanded = value;
    if (!expanded) {
      choosing=false;
      clearPhoto(); tray(false);
      cancel(false);
      field.blur();
      resetAnswer();
      history = [];
      lastRead = "";
    }
    sync();
    position();
    if (focus) (expanded ? field : $("logo")).focus({preventScroll:true});
  }
  function finish(text, forceRead = false) {
    answer = text;
    code = core.codeBlock(text);
    lastRead = code ? t("code") : text;
    reply.textContent = text;
    reply.scrollTop = 0;
    reply.toggleAttribute("data-code",!!code);
    reply.removeAttribute("aria-busy");
    stage = "idle";
    sync();
    ink.place();
    if (forceRead || voice.active) voice.speak(lastRead);
  }

  const dialog = () => document.querySelector("dialog[open]");
  const overlay = () => document.querySelector(".overlay:not([hidden]),.workspace-overlay:not([hidden]),.canvas-overlay:not([hidden])");
  function workspace() {
    const modal = dialog();
    if (modal?.id === "odPanel") return page("odTitle").textContent;
    if (modal?.id === "orivane-chessy-pane") return "Chessy";
    if (modal?.id === "orivaneLocalDialog") return "AI backend";
    if (overlay()?.id === "settingsOverlay") return "Settings";
    return modal || overlay() ? "ORIVANE" : "Chat";
  }

  // Never look up a selector supplied by a user, an iframe or the AI.
  const targets = {
    send:'#chatForm button[type="submit"]', mic:'#chatForm button[aria-label="Live voice"]',
    prompt:"#promptInput", tools:".top-right .od-chat-tools", mode:"#modePicker",
    menu:"#menuButton", attach:'#chatForm button[aria-controls="odTools"]',
    drive:"#chatForm .od-drive", gif:"#gifButton"
  };
  function openView(id, html) {
    if (dialog() || overlay()) return t("blocked");
    ink.clear();
    field.blur();
    if (id === "chess") page("chessyOpen")?.click();
    else if (id === "backend") window.OrivaneLocal?.show();
    else if (id === "settings") page("settingsOpen")?.click();
    else window.OrivaneDesk?.open(id,html);
    if (!dialog() && !overlay()) return t("unavailable");
    attach();
    return workspace();
  }
  function perform(command) {
    switch (command.kind) {
      case "help": return t("help");
      case "view": return "ORIVANE · " + workspace() + " · " + (window.OrivaneLocal?.backendLabel() || "—");
      case "read": return lastRead || t("help");
      case "clear": ink.clear(); return t("done");
      case "draw": field.blur(); ink.draw(command.shape,command.color); return t("sketch");
      case "color": return ink.recolor(command.color) ? t("done") : t("drawing");
      case "control": {
        if (dialog() || overlay() || !["menu","mode","tools","prompt"].includes(command.id)) return t("unavailable");
        const el=document.querySelector(targets[command.id]);
        if (!el || el.disabled || !el.getClientRects().length || el.closest("[inert]")) return t("unavailable");
        if (command.id==="prompt") el.focus();
        else el.click();
        return t("done");
      }
      case "point": {
        if (dialog() || overlay()) return t("unavailable");
        const el = document.querySelector(targets[command.id]);
        return ink.point(el) ? t("marked") : t("unavailable");
      }
      case "open": return openView(command.id);
      case "theme": {
        if (document.body.classList.contains("light") !== command.light) page("themeToggle")?.click();
        return document.body.classList.contains("light") === command.light ? t("done") : t("unavailable");
      }
      case "draft": {
        if (dialog() || overlay()) return t("blocked");
        const prompt = page("promptInput");
        if (!prompt || window.OrivaneDesk?.tools.busy || prompt.disabled) return t("unavailable");
        const value = (prompt.value ? prompt.value + "\n" : "") + command.text;
        if (value.length > (prompt.maxLength > 0 ? prompt.maxLength : 6000)) return t("long");
        prompt.value = value;
        prompt.dispatchEvent(new Event("input",{bubbles:true}));
        prompt.scrollIntoView({block:"nearest"});
        return t("draft");
      }
      case "scroll": {
        if (overlay() || (dialog() && dialog().id !== "odPanel")) return t("unavailable");
        const el = dialog()?.querySelector(".od-view") || document.scrollingElement;
        const dir = command.direction;
        const top = dir === "top" ? 0 : dir === "bottom" ? el.scrollHeight :
          el.scrollTop + (/^(up|haut|omhoog|oben)$/.test(dir) ? -1 : 1) * el.clientHeight * .72;
        el.scrollTo({top,behavior:"instant"});
        return t("done");
      }
    }
  }

  async function submit(raw, spoken = false) {
    if (!setup.enabled() || host.hidden) return;
    if (spoken && pendingPhoto) { voice.stop(); return; }
    const image=pendingPhoto;
    const text = raw.trim() || (image ? tr("What’s on this screen?","Que vois-tu sur cet écran ?") : "");
    if (!text) return;
    if (image && !requireCloud()) return;
    tray(false);
    clearPhoto();
    if (!spoken) cancel(false);
    if (text.length > 4000) { cancel(false); notice(t("long"),true); return; }
    if (!spoken) field.value = "";
    resetAnswer();
    const command = image ? {kind:"ask"} : core.route(text);
    if (command.kind==="setup") { setup.show(); return; }
    if (command.kind==="youtube") {
      cancel(false);
      if (setup.youtube()) { window.location.assign("https://www.youtube.com/"); return; }
      finish(lang()==="fr" ? "Autorise YouTube dans AXIOM → Web ou utilise ce lien." :
          "Enable YouTube in AXIOM → Web, or use this link.");
      const link=document.createElement("a");
      link.href="https://www.youtube.com/"; link.textContent=" YouTube ↗";
      link.style.color="var(--sky)"; link.rel="noopener noreferrer"; link.target="_blank";
      reply.append(link); return;
    }
    if (command.kind === "stop") { cancel(); ink.clear(); return; }
    if (spoken) {
      $("prompt").textContent = text;
      $("prompt").hidden = false;
    }
    const drawing = command.kind === "illustrate";
    if (drawing && cloud() && text.length<=500) {
      review({tool:"image",value:text});
      return;
    }
    let timer, job;
    try {
      if (command.kind !== "ask" && !drawing) {
        finish(perform(command), command.kind === "read");
        return;
      }
      const ai = window.OrivaneLocal, speed = window.OrivaneSpeed;
      const mode = ai.mode();
      if (mode !== backend) { history = []; backend = mode; }
      const quick = !image && !drawing && speed.quick(text,lang(),!history.length);
      let result = quick?.answer;
      if (!result) {
        job = current = new AbortController();
        const signal = job.signal;
        timer = setTimeout(() => job.abort(), 95000);
        const info = {text, lang:lang(), history, workspace:workspace(), kind:command.kind, tone:setup.style(), tools:availableTools(), image};
        const skip = drawing || OrivaneGuard.allow(text,core.payload(info).developerMode);
        reply.setAttribute("aria-busy","true");
        sync();
        result = await core.ask(info, {
          ai, speed, mode, signal, token:orivaneStreamToken, guard:OrivaneGuard.loopGuard(skip),
          onText:value => {
            if (job !== current || signal.aborted || drawing || /^\s*(?:\{|`{1,3}(?:json)?\s*\{?)/i.test(value)) return;
            reply.textContent = value;
            if (value) notice("");
          }
        });
        if (job !== current) return;
        signal.throwIfAborted();
        if (mode !== ai.mode()) throw Error("changed");
        const offer=!drawing && !image && tools.proposal(result,"web",info.tools);
        if (offer) { current=null; review(offer); return; }
        result = OrivaneGuard.clean(result,skip);
        if (drawing) {
          let strokes;
          try { strokes = core.lines(result); } catch { throw Error("drawing"); }
          field.blur();
          ink.draw(null,command.color,strokes);
          result = t("sketch");
        } else {
          result = orivaneReadableReply(result) || result;
        }
      }
      if (!image && !drawing) history = [...history,{role:"user",content:text},{role:"assistant",content:result}].slice(-6);
      current = null;
      finish(result);
    } catch (error) {
      if (job && current !== job) return;
      current = null;
      voice.stop();
      resetAnswer();
      if (!field.value && !spoken) field.value = text;
      sync();
      notice(t(["model","local","quota","changed","drawing"].includes(error.message) ? error.message : "model"),true);
    } finally { clearTimeout(timer); }
  }

  function toggleVoice() {
    if (pendingPhoto) return;
    clearOffer(); tray(false);
    const listening = voice.listening;
    cancel(false);
    if (listening) return;
    if (page("voiceMode")?.hidden === false) { notice(t("blocked"),true); return; }
    field.blur();
    voice.listen();
  }
  $("bar").onsubmit = event => {
    event.preventDefault();
    event.stopPropagation();
    submit(field.value);
  };
  field.oninput = () => { clearOffer(); tray(false); if (current || voice.active || voice.speaking) cancel(false); sync(); };
  field.onkeydown = event => {
    if (event.isComposing && event.key === "Enter") event.preventDefault();
  };
  mic.onclick = toggleVoice;
  $("stop").onclick = () => cancel();
  $("close").onclick = () => expand(false,true);
  $("read").onclick = () => { cancel(false); voice.speak(lastRead); };
  $("copy").onclick = async () => {
    const value = code?.code || answer;
    if (voice.active || voice.speaking) cancel(false);
    try { await navigator.clipboard.writeText(value); if (value === (code?.code || answer)) notice(t("copied")); }
    catch { notice(t("select")); }
  };
  $("forge").onclick = () => {
    if (!code?.html) return;
    cancel(false);
    notice(openView("forge",code.code));
  };
  $("erase").onclick = () => { ink.clear(); if (answer === t("sketch")) { resetAnswer(); sync(); } };

  // Keep the centre position where possible without covering the existing navigation.
  function position() {
    if (host.hidden) return;
    const viewport = window.visualViewport;
    const width = viewport?.width || innerWidth, offset = viewport?.offsetLeft || 0;
    const controls = box.getBoundingClientRect().width || (expanded ? 366 : 52);
    const half = controls/2, margin = 9;
    let left = margin + half, right = width - margin - half;
    let y = 6;
    if (host.parentElement === document.body && !overlay()) {
      const header = document.querySelector(".topbar")?.getBoundingClientRect();
      if (header?.bottom > 4 && header.top <= 10) {
        y = Math.max(4,(header.height-46)/2);
        const crumb = document.querySelector(".breadcrumbs");
        const range = document.createRange();
        if (crumb) range.selectNodeContents(crumb);
        const edge = Math.max(crumb ? range.getBoundingClientRect().right : 0,
          page("menuButton")?.getBoundingClientRect().right || 0);
        const buttons = document.querySelector(".top-right")?.getBoundingClientRect();
        const a = edge + margin + half, b = (buttons?.left || width) - margin - half;
        if (b >= a && b >= left && a <= right) { left = Math.max(left,a); right = Math.min(right,b); }
        else y = header.bottom + 5;
      }
    }
    const desired = dock === "left" ? left : dock === "right" ? right : width/2;
    const center = left > right ? width/2 : Math.max(left,Math.min(right,desired));
    box.style.setProperty("--x", Math.round(offset + center) + "px");
    box.style.setProperty("--y", Math.round((viewport?.offsetTop || 0) + y) + "px");
    ink.place();
  }
  const logo = $("logo");
  logo.onpointerdown = event => {
    if (!event.isPrimary || event.button !== 0) return;
    moved = false;
    drag = { start:event.clientX, id:event.pointerId };
    logo.setPointerCapture?.(event.pointerId);
  };
  logo.onpointermove = event => {
    if (event.pointerId !== drag?.id || Math.abs(event.clientX-drag.start) < 8 && !moved) return;
    moved = true;
    const half = box.getBoundingClientRect().width / 2 + 9;
    box.style.setProperty("--x", Math.max(half,Math.min(innerWidth-half,event.clientX))+"px");
  };
  logo.onpointerup = event => {
    if (drag?.id !== event.pointerId) return;
    if (moved) dock = event.clientX < innerWidth/3 ? "left" : event.clientX > innerWidth*2/3 ? "right" : "center";
    drag = null;
    position();
  };
  logo.onpointercancel = () => { drag=null; moved=false; position(); };
  logo.onclick = event => { if (!moved || event.detail === 0) expand(!expanded,true); moved=false; };

  // A modal makes its siblings inert. Move this control only into trusted first-party workspaces.
  function attach() {
    const panel = dialog();
    const parent = panel && ["odPanel","orivane-chessy-pane","orivaneLocalDialog"].includes(panel.id) ? panel : document.body;
    if (parent !== host.parentElement) {
      if (host.hasAttribute("popover")) { host.hidePopover(); host.removeAttribute("popover"); }
      parent.append(host);
      if (parent !== document.body && host.showPopover) {
        host.setAttribute("popover","manual");
        try { host.showPopover(); } catch { host.removeAttribute("popover"); }
      }
      position();
    }
    if (panel && parent !== panel && (voice.active || current || voice.speaking)) cancel(false);
  }
  document.addEventListener("pointerdown", event => {
    if (expanded && !event.composedPath().includes(host)) expand(false);
  },true);
  document.addEventListener("keydown", event => {
    if (!expanded || event.isComposing) return;
    if (event.key === "Escape") {
      event.preventDefault(); event.stopImmediatePropagation();
      if (current || voice.active || voice.speaking) cancel();
      else expand(false,true);
    } else if (event.metaKey && event.key.toLowerCase() === "d" && shadow.activeElement) {
      event.preventDefault(); toggleVoice();
    }
  },true);
  const leave = () => { expand(false); ink.clear(); };
  document.addEventListener("visibilitychange",() => { if (document.hidden && !choosing) leave(); });
  window.addEventListener("pagehide",leave);
  page("newChat")?.addEventListener("click",leave);
  page("chatForm")?.addEventListener("submit",() => ink.clear(),true);
  page("voiceInput")?.addEventListener("click",leave,true);
  let frame;
  function refresh() {
    if (frame) return;
    frame = requestAnimationFrame(() => { frame = null; position(); });
  }
  window.addEventListener("resize",refresh);
  window.addEventListener("scroll",refresh,{passive:true,capture:true});
  window.visualViewport?.addEventListener("resize",refresh);
  window.visualViewport?.addEventListener("scroll",refresh);
  new MutationObserver(attach).observe(document.body,{subtree:true,attributes:true,attributeFilter:["open"]});
  new MutationObserver(() => { sync(); refresh(); }).observe(document.documentElement,{attributes:true,attributeFilter:["lang"]});
  new MutationObserver(() => { host.dataset.theme = document.body.classList.contains("light") ? "light" : "dark"; })
    .observe(document.body,{attributes:true,attributeFilter:["class"]});
  if (window.ResizeObserver) {
    const resize = new ResizeObserver(refresh);
    resize.observe(box);
    for (const element of document.querySelectorAll(".top-right,.topbar,.breadcrumbs,#welcome,#chatForm")) resize.observe(element);
  }
  attach();
  sync();
  refresh();
  setup.start({
    pause:leave,
    disable() {
      leave(); field.value=""; host.hidden=true;
    },
    open(draft) {
      host.hidden=false;
      if (draft) field.value=draft;
      expand(true,true);
      refresh();
    }
  });
})();
