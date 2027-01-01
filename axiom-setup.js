/* AXIOM setup lives in the ORIVANE header. Native permissions always belong to the OS. */
(() => {
  "use strict";
  const key="orivane.axiom.web.1";
  const entry=document.getElementById("axiomEntry");
  if (!entry || !window.OrivaneAxiomCore) return;
  const core=window.OrivaneAxiomCore;
  const deep=new URLSearchParams(location.search).get("axiom");
  let saved={};
  try { saved=JSON.parse(localStorage.getItem(key)) || {}; } catch {}
  let enabled=saved.enabled===true && deep!=="0";
  let youtube=enabled && saved.youtube===true;
  let tone=["playful","calm","direct"].includes(saved.tone)?saved.tone:"playful";
  const launch=core.launch({link:deep,enabled});
  let draft="";
  if (location.hash.startsWith("#axiom-draft=")) {
    try {
      const s=decodeURIComponent(location.hash.slice("#axiom-draft=".length));
      if (deep==="1" && s.length<=1500) draft=s.replace(/[\u0000-\u001F]/g," ");
    } catch {}
    try { history.replaceState(history.state,"",location.pathname+location.search); } catch {}
  }
  const android=/Android/i.test(navigator.userAgent);
  let page=android?"android":/Windows/i.test(navigator.userAgent)?"windows":"web";
  const dialog=document.createElement("dialog");
  dialog.id="axiomSetup";
  dialog.setAttribute("aria-labelledby","axTitle");
  dialog.setAttribute("aria-describedby","axIntro");
  document.body.append(dialog);
  const mark='<svg aria-hidden="true" viewBox="0 0 32 30"><path fill="currentColor" d="M2 25 13.8 4.9a2.55 2.55 0 0 1 4.4 0l1.58 2.75L9.66 25Z"/><path fill="#62baff" d="m18.63 15.15 3.2-5.48L30.7 25h-7.02zM12.93 25l4.08-6.95L21 25Z"/></svg>';
  entry.innerHTML=mark+"<span>AXIOM</span>";
  const icon=p=>'<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="'+p+'"/></svg>';
  const images={ web:"M3 5h18v14H3z M3 9h18 M6 7h.1 M9 7h.1",android:"M7 2h10q2 0 2 2v16q0 2-2 2H7q-2 0-2-2V4q0-2 2-2M10 19h4",windows:"M3 4h18v13H3z M12 17v4 M8 21h8" };
  const builds="https://github.com/jessicaridelle-beep/Nexus-ai/actions/runs/";
  const download={android:builds+"53060853497/artifacts/18369821228",windows:builds+"53059152580/artifacts/18368636801"};
  const tr=(en,fr)=>document.documentElement.lang.split("-")[0]==="fr"?fr:en;
  let controller;
  const id=name=>dialog.querySelector("#"+name);
  const sync=()=>{
    entry.dataset.enabled=String(enabled);
    entry.title=tr("Set up AXIOM","Configurer AXIOM");
    entry.setAttribute("aria-expanded",String(dialog.open));
  };
  function choose(name) {
    page=name;
    for(const tab of dialog.querySelectorAll("[data-platform]")) {
      tab.setAttribute("aria-pressed",String(tab.dataset.platform===name));
    }
    const a=name==="android";
    const line=(title,body)=>'<li><div><strong>'+title+'</strong><p>'+body+'</p></div></li>';
    let info;
    if(name==="web") info=[
      line(tr("Open the floating A","Ouvre le A flottant"),tr("Tap to type or use the mic. Stop interrupts a reply. Drag A to move the bar.","Touche le bouton pour écrire ou parler. Arrête une réponse à tout moment. Fais glisser le A pour le déplacer.")),
      line(tr("Use tools on this page","Utilise les outils de cette page"),tr("AXIOM can open Forge, highlight a button or sketch on the page. Choose Android or Windows for controls outside ORIVANE.","AXIOM peut ouvrir Forge, montrer un bouton ou dessiner. Choisis Android ou Windows pour agir hors de cette page."))];
    else if(a) info=[
      line(tr("AXIOM for Android · 1.2.0","AXIOM pour Android · 1.2.0"),tr("Sign in to GitHub and extract the test ZIP. Use only AXIOM-Android-1.2.0.apk. Keep Play Protect on. If Android blocks the install, stop and choose Web.","Connecte-toi à GitHub et décompresse le ZIP de test. Utilise uniquement AXIOM-Android-1.2.0.apk. Garde Play Protect activé. Si Android bloque l’installation, arrête-toi et choisis Web.")),
      line(tr("Open apps by voice","Ouvrir des applis à la voix"),tr("Enable app launches and instant voice commands in AXIOM. For a floating A, allow display over other apps and tap OK. Hold A, release, then say “Open YouTube”. Quick Settings works without the overlay.","Active l’ouverture des applis et les commandes vocales directes dans AXIOM. Pour le A flottant, autorise la superposition et touche OK. Maintiens le A, relâche et dis « Ouvre YouTube ». Les réglages rapides fonctionnent sans superposition.")),
      line(tr("Optional visual pointer","Pointeur visuel en option"),tr("With the floating button on, select Visual pointer and tap OK. Open ◎ and slide on the pad to aim. You tap the screen yourself. AXIOM cannot click inside other apps.","Avec le bouton flottant, coche Pointeur visuel et touche OK. Ouvre ◎ et glisse sur le pavé pour viser. Touche toi-même l’écran. AXIOM ne peut pas cliquer dans les autres applis."))];
    else info=[
      line(tr("Install AXIOM for Windows","Installe AXIOM pour Windows"),tr("Sign in to GitHub, extract the test ZIP and run AXIOM-Windows.exe. Choose a shortcut in Setup.","Connecte-toi à GitHub, décompresse le ZIP de test et lance AXIOM-Windows.exe. Choisis un raccourci dans Setup.")),
      line(tr("Choose your apps","Choisis tes applis"),tr("Enable Floating A, allow YouTube or add a program. Enable instant voice launches and press OK. Right-click A and say “Open YouTube”.","Active Floating A, autorise YouTube ou ajoute un programme. Active le lancement vocal direct et clique sur OK. Fais un clic droit sur A et dis « Ouvre YouTube ».")),
      line(tr("Optional virtual mouse","Souris virtuelle en option"),tr("Select Virtual mouse and press OK. Use ◎, drag on the pad and press Click. Quit from the tray to stop AXIOM.","Coche Virtual mouse et clique sur OK. Ouvre ◎, glisse sur le pavé puis clique sur Click. Quitte AXIOM via la zone de notification."))];
    id("axSteps").innerHTML=info.join("");
    id("axNative").hidden=name==="web";
    id("axAndroidOpen").hidden=!a;
    const link=id("axBuild");
    if (name!=="web") {
      link.href=download[name];
      link.textContent=tr("Get ","Télécharger ")+(a?"Android 1.2.0":"Windows")+" ZIP ↗";
    }
    id("axScope").textContent=name==="web"
      ? tr("The mic starts when you tap it. Your browser may use online speech services.","Le micro démarre quand tu le touches. Le navigateur peut utiliser un service vocal en ligne.")
      : tr("OK below enables the web bar only. Approve device controls in the companion.","Le bouton OK ci-dessous active la barre web. Confirme les contrôles de l’appareil dans AXIOM.");
    id("axWebChoices").hidden=name!=="web";
    id("axContent").scrollTop=0;
  }
  function show() {
    if (dialog.open) return;
    if (enabled) controller.pause();
    // Only fixed translations, SVG paths and platform names enter this template.
    dialog.innerHTML=`
      <header>
        <div class="axMark">${mark}</div>
        <div><h2 id="axTitle">${tr("Set up AXIOM","Configurer AXIOM")}</h2>
        <p id="axIntro">${tr("A floating voice and text assistant for ORIVANE and your device.","Un assistant flottant pour ORIVANE et ton appareil, à la voix ou par écrit.")}</p></div>
        <button id="axCancel" type="button" aria-label="${tr("Close setup","Fermer la configuration")}">${icon("M6 6l12 12M18 6 6 18")}</button>
      </header>
      <div class="axTabs" role="group" aria-label="${tr("Setup instructions","Instructions")}">
        ${Object.keys(images).map(k=>'<button type="button" data-platform="'+k+'">'+icon(images[k])+({web:"Web",android:"Android",windows:"Windows"}[k])+'</button>').join("")}
      </div>
      <section id="axContent" tabindex="0">
        <ol id="axSteps"></ol>
        <div id="axNative">
          <a id="axBuild" target="_blank" rel="noopener noreferrer"></a>
          <a id="axAndroidOpen" href="axiom://setup">${tr("Open Android setup","Configurer sur Android")}</a>
        </div>
        <div id="axWebChoices">
          <label for="axTone">${tr("Voice and chat style","Style des réponses")}
          <select id="axTone"><option value="playful">${tr("Playful","Joueur")}</option><option value="calm">${tr("Calm","Calme")}</option><option value="direct">Direct</option></select></label>
          <label><input id="axYoutube" type="checkbox">${tr("Let “Open YouTube” take this tab to YouTube","Autoriser « Ouvre YouTube » à ouvrir YouTube dans cet onglet")}</label>
        </div>
        <p id="axScope"></p>
      </section>
      <footer>
        <button type="button" id="axOff">${enabled?tr("Turn off here","Désactiver ici"):tr("Not now","Plus tard")}</button>
        <button type="button" id="axOK">${enabled?tr("OK, open AXIOM","OK, ouvrir AXIOM"):tr("OK, enable in ORIVANE","OK, activer dans ORIVANE")}</button>
      </footer>`;
    id("axTone").value=tone;
    id("axYoutube").checked=youtube;
    for(const b of dialog.querySelectorAll("[data-platform]")) b.onclick=()=>choose(b.dataset.platform);
    choose(page);
    id("axCancel").onclick=()=>dialog.close();
    id("axOff").onclick=()=>enabled?save(false):dialog.close();
    id("axOK").onclick=()=>save(true);
    dialog.showModal();
    sync();
    dialog.querySelector('[aria-pressed="true"]').focus({preventScroll:true});
  }
  function save(value) {
    enabled=value; youtube=value && id("axYoutube").checked;
    tone=id("axTone")?.value || tone;
    try { localStorage.setItem(key,JSON.stringify({enabled,youtube,tone})); } catch {}
    dialog.close();
    sync();
    if (enabled) controller.open(draft);
    else controller.disable();
    draft="";
  }
  dialog.onclose=()=>{sync(); draft="";};
  entry.onclick=show;
  sync();
  window.OrivaneAxiomSetup={
    start(api) {
      controller=api;
      if (launch==="setup") show();
      else if (launch==="open") controller.open(draft);
      if (launch!=="setup") draft="";
    },
    show, disable:()=>save(false), enabled:()=>enabled, youtube:()=>youtube, style:()=>tone
  };
})();
