/* Read-only interpretation of chat text. Never execute a corrected command. */
(function(root){
  "use strict";

  // A small project vocabulary keeps the guesses bounded and predictable.
  const vocabulary = new Set([
    "blender", "texture", "textures", "material", "materials", "render", "transition", "transitions", "export", "import",
    "roblox", "unity", "unreal", "script", "mobile", "model", "animation", "modelisation", "exporter", "bewerken",
    "actually", "change", "code", "create", "design", "doing", "editor", "editing",
    "found", "game", "help", "image", "memory", "modeling", "open", "orivane",
    "please", "project", "settings", "studio", "that", "video", "voice", "what", "work",
    "aide", "ajoute", "bonjour", "changer", "editeur", "ouvre", "parametres", "reglages",
    "instellingen", "openen", "github", "connect", "council", "observatory", "forge", "vision", "evolution", "overdrive", "genesis", "timeline", "personality", "workspaces"
  ]);
  const aliases = new Map(Object.entries({
    smt:"something", smth:"something", abt:"about", btw:"by the way", atm:"at the moment", frfr:"for real",
    stpp:"s’il te plaît", mrc:"merci", vdo:"video", mss:"misschien", gwn:"gewoon",
    teh:"the", pls:"please", plz:"please", thx:"thanks", nvm:"never mind",
    idk:"I don't know", rn:"right now", wsp:"what's up", wyd:"what are you doing",
    dont:"don't", cant:"can't", stp:"s’il te plaît", svp:"s’il vous plaît",
    bjr:"bonjour", slt:"salut", pq:"pourquoi", th8ng:"thing", th8ngs:"things",
    alr:"alright",tbh:"to be honest",ngl:"not gonna lie",brb:"be right back",bc:"because",pk:"pourquoi",mdr:"mort de rire",jsp:"je sais pas",ff:"even",aub:"alsjeblieft",openn:"open", viosin:"vision", orivqne:"orivane", nevermind:"never mind"
  }));
  const variants = new Map();
  function candidate(spelling, word){
    if (!variants.has(spelling)) variants.set(spelling,word);
    else if (variants.get(spelling)!==word) variants.set(spelling,null);
  }
  for(const word of vocabulary){
    for(let i=0;i<word.length;i++){
      const left=word.slice(0,i), right=word.slice(i+1);
      if(right) candidate(left+right[0]+word[i]+right.slice(1),word);
      if(word.length>=6) candidate(left+right,word);
      candidate(left+word[i]+word[i]+right,word);
    }
  }
  const fold = value => value.toLowerCase().normalize("NFD").replace(/\p{M}/gu,"").replace(/[’‘]/g,"'");
  const literals = /[\x60]{3}[\s\S]*?(?:[\x60]{3}|$)|\x60[^\x60\n]*(?:\x60|$)|"[^"\n]*"|“[^”\n]*”|«[^»\n]*»|(?:^|\s)'[^'\n]+'/gu;
  function interpret(input){
    const text=String(input).trim();
    // Exclude literal requests and programming syntax from spelling suggestions.
    const literal=/^(?:please\s+)?(?:repeat|quote|echo|spell|translate|copy|recopie|traduis|répète)\b|\b(?:verbatim|exactly as written|mot pour mot)\b/i.test(text);
    const hints=new Set();
    const plain=text.replace(literals," ").replace(/\S+/gu,part=>/[@/\\_#=]|:\S|\w\.\w/.test(part)?" ":part);
    const skipHints=literal || /[{}();]/.test(plain);
    const query=fold(plain.replace(/[\p{L}\d]+/gu,(raw,index)=>{
      if(skipHints || raw.length>20 || /[a-z][A-Z]/.test(raw))return raw;
      const word=raw.toLowerCase(), tail=plain.slice(index+raw.length,index+raw.length+20);
      if(vocabulary.has(word))return raw;
      let guess=aliases.get(word) || variants.get(word);
      if(word==="ad" && /^\s+(?:that|taht|this|it)\b/i.test(tail))guess="add";
      if(raw==="r" && /^\s+u\b/i.test(tail))guess="are";
      if(raw==="u" && /\b(?:r|are|can|could|do|did|would|how)\s+$/i.test(plain.slice(Math.max(0,index-18),index)))guess="you";
      if(raw==="ts" && /^\s+(?:is|was|looks|feels)\b/i.test(tail))guess="this";
      if(!guess || guess===word)return raw;
      if(hints.size<8)hints.add(word+" → "+guess);
      return guess;
    })).replace(/[^\p{L}\d']+/gu," ").trim();
    const greeting=/^(?:(?:hey|hi+|hello|yo+|bonjour|salut|coucou|hallo) )?(?:hi+|hello|hey|yo+|bonjour|salut|coucou|hallo|how are you(?: doing)?|how's it going|what are you doing|what's up|ca va|comment vas tu|hoe gaat het)(?: (?:orivane|ori|bro|today|aujourd'hui))?$/.test(query);
    const topicChange=/^(?:switch topics|on another note|nieuw onderwerp|changeons de sujet|new topic|new question|different question|unrelated|change of subject|autre sujet|autre question|rien a voir|ander onderwerp)\b/.test(query) ||
      /^(?:anyways?|bref|sinon|trouwens)\b/.test(query) && !/\b(?:back to|continue|it|that|this|again|reprends|ca)\b/.test(query);
    const resolved=/^(?:never mind|forget it|laisse tomber|laat maar)(?: (?:i found it|got it|j'ai trouve|lol))?$/.test(query);
    const noStudio=/\b(?:(?:don't|do not|never|stop) (?:use|open|mention|bring|show|talk|suggest|using|mentioning|talking|bringing)|avoid|not about|without|forget)\b/.test(query);
    const studio=!noStudio && /\b(?:3d (?:studio|editor|scene|modeling)|model(?:l)?ing studio|studio (?:de modelisation|3d)|orivane 3d)\b/.test(query);
    const devVerb=/\b(?:build|create|make|write|develop|implement|debug|fix|refactor|design|generate|cree|coder|programme|corrige|maak|bouw)\b/.test(query);
    const devTarget=/\b(?:code|game|app|application|website|site|editor|program|script|component|function|algorithm|api|bot|python|java|javascript|lua|luau|html|css|unity|unreal|ue5|roblox|blender|jeu|editeur|fonction|spel)\b/.test(query);
    const development=!literal && !/\b(?:don't|do not|never|stop|no need to|ne pas)\s+(?:code|build|create|make|write|program|implement|generate)\b/.test(query) &&
      ((devVerb && devTarget && !/^(?:what is|what's|what does|why is|i love|i like|my favorite)\b/.test(query)) ||
       /^(?:please )?(?:can you |could you )?(?:debug|refactor|(?:code|program) (?:me|a|an|this|that|it|my|the|un|une|moi))\b/.test(query));
    return {query,hints:[...hints],literal,noStudio,canSuggest:!skipHints&&plain===text,studio,development,reset:greeting||topicChange||resolved,smallTalk:greeting||resolved};
  }

  const ignore = new Set(("anyway anyways today bref nouvelle question new topic autre now the and for are was you your yours how what which when why who this that can could would about with from " +
    "please tell have does doing know need help want remember again like use make give show just really bro lol orivane favorite favourite prefere prefer preferes best about from some things " +
    "les une des pour mon mes ton tes est sont dans sur quel quelle comment qui que avec peux moi toi veux aussi " +
    "het een van mijn wat hoe kan wil over").split(" "));
  const related = new Map();
  for(const group of ["pc computer desktop ordinateur gpu cpu processor graphics rtx", "color colour couleur kleur",
    "cat cats chaton chats kat", "settings parametres reglages instellingen", "game games jeu jeux spel",
    "video videos montage", "coding code programmation", "roblox luau", "unreal ue5", "texture textures texturing",
    "materials material materiaux", "animation animations animer", "export exports exporter", "transition transitions"]){
    const words=group.split(" ");
    for(const word of words)related.set(word,words[0]);
  }
  function terms(text){
    const words=fold(text).match(/[\p{L}\d]+/gu)||[];
    return new Set(words.filter(w=>(w.length>=3||w==="pc"||w==="3d")&&!ignore.has(w)).map(w=>related.get(w)||w));
  }
  function relevantFacts(facts,turn){
    if(!Array.isArray(facts)||turn.smallTalk||turn.literal)return [];
    if(/\b(?:ignore (?:my )?(?:memories|memory|saved notes)|(?:do not|don't) use (?:my )?(?:memories|memory|saved notes))\b/.test(turn.query))return [];
    const wanted=terms(turn.query);
    const recall=/^(?:what (?:do you know|do you remember|have you saved) about me|what do you remember|que sais tu de moi)$/.test(turn.query);
    if(!wanted.size&&!recall)return [];
    const video=/\b(?:video|montage|clips?|footage|transitions?)\b/.test(turn.query);
    const model=/\b(?:3d|modeling|mesh|blender|modele|modelisation)\b/.test(turn.query);
    const scores=new Map();
    for(const item of facts.slice(0,100)){
      if(typeof item?.text!=="string")continue;
      const fact=item.text.slice(0,300).trim();
      if(!fact||scores.has(fact)||turn.noStudio&&/\b3d studio\b/i.test(fact))continue;
      if(video&&!model&&/\b(?:3d|blender|modeling)\b/i.test(fact)&&!/\b(?:video|montage|clip)\b/i.test(fact))continue;
      if(model&&!video&&/\b(?:video|montage|footage)\b/i.test(fact)&&!/\b(?:3d|blender|modeling)\b/i.test(fact))continue;
      let score=0;
      for(const token of terms(fact))if(wanted.has(token))score++;
      if(score||recall)scores.set(fact,score);
    }
    return [...scores.keys()].sort((a,b)=>scores.get(b)-scores.get(a)).slice(0,3);
  }

  // Keep the transcript intact. Apply topic boundaries only to the outgoing copy.
  function recentMessages(conversation,turn){
    const recent=conversation.slice(-12);
    let start=recent.length-1;
    const independentQuestion=/^(?:what is|what's|who is|why is|where is|qu'est ce que|qui est|wat is)\b/.test(turn.query) &&
      !/\b(?:it|its|that|this|there|they|those|them|3d|studio|scene|model|editor|tool|project|orivane|ca|dit|dat)\b/.test(turn.query);
    if(!turn.reset){
      while(start>0){
        // A prior launcher card is a poor answer to a new, unrelated question.
        if((independentQuestion||turn.noStudio) && recent[start-1].role==="assistant" &&
            recent[start-1].content.includes('"op":"open","view":"modeling"'))break;
        start--;
        const m=recent[start];
        if(m.role==="user" && interpret(m.content.slice(0,400)).reset)break;
      }
    }
    if(recent[start]?.role==="assistant")start++;
    // A continuation needs the stopping point more than the start of a long response.
    const continuing=/^(?:continue|go on|keep going|carry on|la suite|poursuis|ga verder|verder|weiter|contin[uú]a)\b/i.test(turn.query);
    return recent.slice(start).map((m,i,items)=>({
      role:m.role,
      content:i===items.length-1?m.content:
        continuing&&i===items.length-2&&m.role==="assistant"&&m.content.length>2000?
          m.content.slice(0,210)+"\n[…]\n"+m.content.slice(-1780):m.content.slice(0,2000)
    }));
  }
  root.OrivaneChat=Object.freeze({interpret,relevantFacts,recentMessages});
})(globalThis);
