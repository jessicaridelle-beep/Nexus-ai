/* ORIVANE compact navigation. Reuses existing controls, preserving their listeners. */
(()=>{
"use strict";
const $=id=>document.getElementById(id), side=$("sidebar"), history=$("chatHistory"), footer=side?.querySelector(".sidebar-bottom");
if(!side||!history||!footer||side.dataset.compact==="1")return;
side.dataset.compact="1";document.body.classList.add("orivane-compact");
const node=(tag,cls)=>{const e=document.createElement(tag);if(cls)e.className=cls;return e};
const paths={chat:'<path d="M21 11.5a8.4 8.4 0 0 1-8.8 8.2 9 9 0 0 1-3.5-.7L3 21l1.9-5A8 8 0 0 1 4 11.5a8.5 8.5 0 0 1 17 0Z"/>',image:'<rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="m3 17 5-5 4 4 4-6 5 7"/>',folder:'<path d="M3 7V5a2 2 0 0 1 2-2h5l2 3h7a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z"/><path d="M3 10h18"/>',code:'<path d="m9 6-6 6 6 6m6-12 6 6-6 6m-2-15-2 18"/>',grid:'<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',settings:'<path d="M3 6h18M3 12h18M3 18h18"/><circle cx="8" cy="6" r="2" fill="var(--compact-side)"/><circle cx="16" cy="12" r="2" fill="var(--compact-side)"/><circle cx="9" cy="18" r="2" fill="var(--compact-side)"/>',more:'<circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/>',search:'<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/>',edit:'<path d="M12 4H5a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h13a2 2 0 0 0 2-2v-7"/><path d="m10 14 2-.4L21 5l-3-3-9 9-.4 3Z"/>',user:'<circle cx="12" cy="8" r="4"/><path d="M4 21v-2a8 8 0 0 1 16 0v2"/>',box:'<path d="m12 3 9 5v8l-9 5-9-5V8Z M3 8l9 5 9-5m-9 5v8"/>',spark:'<path d="m12 3 2.5 6.5L21 12l-6.5 2.5L12 21l-2.5-6.5L3 12l6.5-2.5Z"/>'};
function icon(kind){const svg=document.createElementNS("http://www.w3.org/2000/svg","svg");svg.setAttribute("viewBox","0 0 24 24");svg.setAttribute("aria-hidden","true");svg.setAttribute("fill","none");svg.setAttribute("stroke","currentColor");svg.setAttribute("stroke-width","1.7");svg.setAttribute("stroke-linecap","round");svg.setAttribute("stroke-linejoin","round");svg.classList.add("compact-icon");svg.innerHTML=paths[kind]||paths.box;return svg}
const brand=side.querySelector(".brand"), head=node("div","compact-brand-row");
if(brand){brand.before(head);head.append(brand)}
const searchButton=node("button","compact-icon-button");searchButton.type="button";searchButton.title="Search chats";searchButton.setAttribute("aria-label","Search chats");searchButton.append(icon("search"));head.append(searchButton);
const primary=node("nav","compact-primary"), more=node("details","compact-more");primary.setAttribute("aria-label","Workspace navigation");
const summary=node("summary");summary.append(icon("more"),document.createTextNode("More tools"));more.append(summary);
const inner=node("div","compact-more-items");more.append(inner);
const heading=side.querySelector(".history-heading");side.insertBefore(primary,heading||history);side.insertBefore(more,heading||history);
function tidy(el,kind){if(!el)return;for(const child of [...el.childNodes])if(child.nodeType===3&&child.textContent.trim()){const cleaned=child.textContent.replace(/^[^\p{L}\p{N}]+/u,"");if(cleaned.trim())child.textContent=cleaned;else child.remove()}el.prepend(icon(kind));el.classList.add("compact-link");}
const nav=[...side.querySelectorAll(".side-link")];
const main=[[nav.find(b=>b.dataset.studio==="dashboard"),"grid"],[$("projectsOpen"),"folder"],[nav.find(b=>b.dataset.studio==="image"),"image"],[$("developerWorkspaceOpen"),"code"],[$("pluginsOpen"),"grid"]];
for(const [el,k] of main){if(el){tidy(el,k);primary.append(el)}}
function proxy(label,kind,target,parent){if(!target)return;const b=node("button","side-link compact-link");b.type="button";b.append(icon(kind),document.createTextNode(label));b.onclick=()=>{side.classList.remove("open");target.click()};parent.append(b);return b}
proxy("Canvas","box",$("canvasOpen"),primary);proxy("Settings","settings",$("settingsOpen"),primary);
for(const el of nav){if(primary.contains(el))continue;tidy(el,el.dataset.view==="chat"?"chat":el.dataset.studio==="code"?"code":"box");inner.append(el)}
const dock=document.querySelector(".tool-dock");
if(dock){inner.append(dock);dock.classList.add("compact-tool-dock");dock.addEventListener("click",e=>{if(e.target.closest("button"))side.classList.remove("open")})}
const convTools=document.querySelector(".orivane-conversation-tools");if(convTools){const label=node("div","compact-tool-label");label.textContent="Conversation tools";inner.append(label,convTools);convTools.classList.add("compact-conversation-tools");}
const chat=$("newChat");const bottom=node("div","compact-bottom");
footer.before(bottom);if(chat){tidy(chat,"edit");chat.querySelector("span")?.replaceChildren(document.createTextNode("Chat"));bottom.append(chat)}
const profile=proxy("Profile","user",$("profileOpen"),bottom);if(profile){profile.className="compact-profile";profile.setAttribute("aria-label","Open profile")}
bottom.append(footer);
const searchTools=side.querySelector(".orivane-history-tools");if(searchTools)searchTools.classList.add("compact-search-tools");
searchButton.onclick=()=>{const tools=side.querySelector(".orivane-history-tools");if(tools){tools.classList.toggle("compact-search-open");if(tools.classList.contains("compact-search-open"))tools.querySelector("input")?.focus()}else{const input=node("input","compact-fallback-search");input.type="search";input.placeholder="Search chats…";input.setAttribute("aria-label","Search chats");history.before(input);input.oninput=()=>history.querySelectorAll(".history-item").forEach(row=>row.hidden=!row.textContent.toLowerCase().includes(input.value.toLowerCase()));input.focus();searchButton.onclick=()=>{input.hidden=!input.hidden;if(!input.hidden)input.focus()}}};
history.addEventListener("click",e=>{if(e.target.closest(".history-open"))side.classList.remove("open")});
const st=node("style");st.textContent=`
body.orivane-compact{--compact-side:#171717;--compact-hover:#292929;--compact-border:#333;--compact-main:#212121;font-family:system-ui,-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif}
body.orivane-compact.light{--compact-side:#f8f8f8;--compact-hover:#e9e9e9;--compact-border:#ddd;--compact-main:#fff}
.orivane-compact .ambient,.orivane-compact .orivane-ambient{display:none!important}
#dashboardParking[hidden]{display:none!important}
#orivaneDashboardMount{display:grid;gap:12px;min-width:0}
#orivaneDashboardMount .orivane-dashboard,#orivaneDashboardMount .early-access-banner{width:100%;margin:0;box-shadow:none;border-radius:8px;min-width:0}
#orivaneDashboardMount .orivane-widget-grid{grid-template-columns:repeat(auto-fit,minmax(150px,1fr))}
.compact-tool-label{color:var(--muted);font:500 11px system-ui;padding:12px 10px 4px}
.orivane-compact .compact-conversation-tools{display:flex;flex-direction:column;align-items:stretch;gap:4px;padding:0;margin:0;background:transparent;border:0;box-shadow:none}
.orivane-compact .compact-conversation-tools>button{border:0;background:transparent;box-shadow:none;text-align:left;padding:9px 11px;min-height:40px;border-radius:6px;color:var(--text);font:500 13px system-ui}
.orivane-compact .compact-conversation-tools>button:hover{background:var(--compact-hover)}
.orivane-compact .compact-conversation-tools .orivane-find-panel,.orivane-compact .compact-conversation-tools .orivane-saved-replies{max-width:100%;min-width:0;overflow:auto}
.orivane-compact .chat-toolbar{margin:0 0 8px;justify-content:flex-end}
.orivane-compact .chat-toolbar button{background:transparent;border:0;box-shadow:none;min-height:34px;padding:7px 8px}
.orivane-compact .main .early-access-banner,.orivane-compact .main #orivaneDashboard{display:none!important}
.orivane-compact .sidebar{width:274px;padding:17px 12px 0;background:var(--compact-side);border-color:var(--compact-border);backdrop-filter:none;box-shadow:none;gap:2px;overflow:auto;scrollbar-width:thin}
.orivane-compact .main{margin-left:274px}
.orivane-compact .sidebar .brand{padding:10px 8px;letter-spacing:-.7px;font:700 23px system-ui;color:var(--text);gap:8px}
.orivane-compact .sidebar .brand-mark{display:none}
.orivane-compact .sidebar .brand-accent{color:inherit}
.compact-brand-row{display:flex;align-items:center;justify-content:space-between;margin-bottom:16px;flex-shrink:0}
.compact-icon-button{border:0;background:transparent;color:var(--text);width:42px;height:42px;border-radius:8px;display:grid;place-items:center}
.compact-icon{width:22px;height:22px;flex:0 0 22px;display:inline-block;vertical-align:middle}
.compact-icon-button:hover,.compact-profile:hover{background:var(--compact-hover)}
.compact-primary,.compact-more-items{display:grid;gap:2px;flex-shrink:0}
.orivane-compact .sidebar .side-link,.compact-more>summary{display:flex;align-items:center;gap:13px;width:100%;padding:10px 12px;min-height:44px;font:500 14px system-ui;color:var(--text);background:transparent;border:0;border-radius:7px;box-shadow:none;margin:0;text-align:left;cursor:pointer}
.orivane-compact .sidebar .side-link:hover,.orivane-compact .sidebar .side-link.active,.compact-more>summary:hover{background:var(--compact-hover);box-shadow:none}
.compact-more{margin:4px 0 12px;flex-shrink:0}.compact-more>summary{list-style:none}.compact-more>summary::-webkit-details-marker{display:none}.compact-more>summary:after{content:"⌄";margin-left:auto;color:var(--muted)}.compact-more[open]>summary:after{content:"⌃"}
.compact-more-items{padding-left:6px;border-left:1px solid var(--compact-border);margin-left:10px}
.orivane-compact .sidebar .side-label,.orivane-compact .sidebar-scroll-controls{display:none!important}
.orivane-compact .history-heading{border-top:1px solid var(--compact-border);margin:10px 9px 5px;padding:15px 3px 4px;color:var(--muted);font:500 12px system-ui;letter-spacing:0}
.orivane-compact .chat-history{max-height:none;overflow:visible;flex-shrink:0;gap:1px}
.orivane-compact .history-open{font:400 14px system-ui;padding:11px 9px;min-height:43px;color:var(--text);border-radius:6px}
.orivane-compact .history-item:hover{background:var(--compact-hover);border-radius:6px}
.orivane-compact .history-item .history-folder,.orivane-compact .history-item .history-delete{opacity:.55;font-size:10px;max-width:65px}
.orivane-compact .history-item:not(:hover):not(:focus-within) .history-folder{max-width:19px}
.orivane-compact .orivane-history-tools:not(.compact-search-open){display:none}
.orivane-compact .orivane-history-tools.compact-search-open{display:flex;flex-direction:column;gap:5px;padding:5px 8px}
.compact-fallback-search{width:100%;min-height:38px;border:1px solid var(--compact-border);background:transparent;color:inherit;padding:8px;border-radius:6px}
.compact-bottom{position:sticky;bottom:0;margin-top:auto;padding:12px 5px 12px;background:var(--compact-side);display:flex;align-items:center;gap:8px;flex-wrap:wrap;border-top:1px solid var(--compact-border);z-index:2;flex-shrink:0}
.orivane-compact .sidebar .new-chat{display:flex;align-items:center;justify-content:center;gap:8px;background:var(--accent);color:#171717;border:0;border-radius:9px;min-height:44px;padding:10px 17px;margin:0;flex:1;font:650 15px system-ui}
.compact-profile{display:flex;align-items:center;gap:5px;background:transparent;border:0;border-radius:8px;padding:8px;color:var(--text)}
.orivane-compact .sidebar-bottom{margin:0;padding:5px 0 0;border:0;width:100%;opacity:.8}
.orivane-compact .sidebar-bottom button{border:0}
.orivane-compact .compact-tool-dock{width:100%;margin:0;padding:0;background:none;border:0;box-shadow:none;border-radius:0;transform:none!important;opacity:1!important;animation:none!important}
.orivane-compact .compact-tool-dock .tool-dock-heading,.orivane-compact .compact-tool-dock .tool-card small,.orivane-compact .compact-tool-dock .tool-card i,.orivane-compact .compact-tool-dock .tool-dock-note{display:none}
.orivane-compact .compact-tool-dock .tool-dock-grid{display:grid;grid-template-columns:1fr;gap:1px}
.orivane-compact .compact-tool-dock .tool-card{background:transparent;border:0;box-shadow:none;min-height:42px;border-radius:7px;padding:9px 11px;gap:10px;transform:none;color:var(--text)}
.orivane-compact .compact-tool-dock .tool-card:hover,.orivane-compact .compact-tool-dock .tool-card[aria-pressed=true]{background:var(--compact-hover)}
.orivane-compact .compact-tool-dock .tool-card-icon{width:22px;height:22px;flex:0 0 22px;background:none;border:0;font-size:17px;color:var(--text)}
.orivane-compact .compact-tool-dock .tool-card b{font:500 13px system-ui}
.orivane-compact .compact-tool-dock .tool-dock-footer{margin:0;padding:5px 0;border:0}
.orivane-compact .compact-tool-dock .tool-quick-actions{display:grid;gap:1px;width:100%}
.orivane-compact .compact-tool-dock .tool-quick-actions button{background:transparent;border:0;box-shadow:none;text-align:left;min-height:40px;padding:9px 12px}
.orivane-compact .topbar{border-color:var(--compact-border);padding:0 18px;min-height:56px;box-shadow:none;background:var(--bg)}
.orivane-compact .topbar .header-action,.orivane-compact .topbar .canvas-launcher{border:0;border-radius:7px;background:transparent;box-shadow:none}
.orivane-compact .welcome .orb-wrap,.orivane-compact .feature-strip,.orivane-compact .main>footer{display:none!important}
.orivane-compact .welcome{margin:auto 0 24px;padding-top:12px}
.orivane-compact .welcome h1{font-family:system-ui;font-weight:600;letter-spacing:-1.6px;font-size:clamp(25px,4vw,36px)}
.orivane-compact .suggestions{display:flex;flex-wrap:wrap;justify-content:center;gap:6px}
.orivane-compact .suggestion{background:none;border:1px solid var(--compact-border);box-shadow:none;min-height:40px;padding:8px 11px;border-radius:7px}
.orivane-compact .suggestion small{display:none}
.orivane-compact .chat-form{border-radius:14px;box-shadow:none;border-color:var(--compact-border)}
.orivane-compact .chat-form textarea{font:15px/1.5 system-ui}
.orivane-compact .chat-shell{max-width:820px;min-height:calc(100dvh - 60px)}
.orivane-compact .orivane-project-artifact{border-color:var(--compact-border)!important;border-radius:8px!important;box-shadow:none}
.orivane-compact .orivane-artifact-button{border-radius:6px;box-shadow:none;background:transparent}
.orivane-compact .studio-card-grid,.orivane-compact .plugin-grid,.orivane-compact .workspace-grid{grid-template-columns:1fr}
.orivane-compact .studio-launch,.orivane-compact .plugin-card,.orivane-compact .project-card{border-radius:7px;box-shadow:none;background:transparent}
.orivane-compact .studio-launch{min-height:44px}
@media(min-width:801px){body.orivane-compact.sidebar-collapsed .main{margin-left:0}}
@media(max-width:800px){.orivane-compact .sidebar{width:min(88vw,330px);padding:14px 12px 0;box-shadow:8px 0 30px #0003}.orivane-compact .main{margin-left:0}.orivane-compact .sidebar .side-link,.compact-more>summary{font-size:16px;min-height:49px}.orivane-compact .history-open{font-size:15px;min-height:46px}.orivane-compact .topbar .settings-action,.orivane-compact .topbar .canvas-launcher{display:none}.orivane-compact .topbar{padding:0 12px}.orivane-compact .chat-shell{padding:10px 14px 0}.orivane-compact .sidebar-bottom{padding-bottom:env(safe-area-inset-bottom)}}
@media(prefers-reduced-motion:reduce){.orivane-compact .sidebar,.orivane-compact .main{transition:none!important}}
`;document.head.append(st);
})();
