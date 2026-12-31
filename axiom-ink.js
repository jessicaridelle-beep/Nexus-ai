/* Original strokes with an SVG viewBox of 0 0 100 100. No executable image content. */
(function (root) {
  "use strict";
  const shapes = {
    cat:[
      "M22 30 Q18 18 20 7 Q21 4 25 6 L42 17 Q51 15 59 17 L76 6 Q80 4 80 10 L78 30 C92 57 70 68 50 68 C25 68 9 54 22 30Z",
      "M26 23 L25 13 L34 20 M66 20 L75 13 L74 23",
      "M30 41 Q35 33 41 41 M59 41 Q65 33 70 41",
      "M47 46 Q50 45 53 46 L50 49 Z M50 49 C47 54 43 53 42 51 M50 49 C53 54 57 53 58 51",
      "M28 47 L7 44 M28 51 L6 54 M72 47 L93 44 M72 51 L94 54",
      "M30 64 Q20 73 24 83 Q26 88 37 87 M70 64 Q79 72 76 82 Q75 88 63 87",
      "M38 73 L38 83 C29 88 36 94 44 92 Q49 91 48 86 L48 78 M52 78 L52 86 Q51 91 56 92 C64 94 71 88 62 83 L62 73",
      "M77 81 C87 83 92 76 87 69 C84 64 91 62 94 68 Q102 91 69 88",
      "M43 17 L44 24 M50 16 L50 26 M57 17 L56 24"
    ],
    planet:[
      "M18 54 A32 32 0 1 1 28 73 M35 78 A32 32 0 0 0 82 48",
      "M18 51 C-20 78 21 73 60 56 C98 40 112 18 78 30",
      "M14 56 C-4 70 29 62 55 51 C83 39 96 26 80 33",
      "M24 33 Q40 34 58 20 M19 45 Q53 41 69 25 M49 80 Q73 69 79 60",
      "M12 13 L12 25 M6 19 L18 19 M85 73 L85 83 M80 78 L90 78 M68 9 L68 12"
    ],
    heart:["M50 88 C41 78 5 56 6 32 C7 6 38 4 50 27 C62 4 93 6 94 32 C95 56 59 78 50 88Z","M15 33 Q16 22 26 21"],
    star:["M50 5 L63 36 L96 39 L70 60 L78 93 L50 75 L22 93 L30 60 L4 39 L37 36Z","M69 8 L69 20 M63 14 L75 14"],
    circle:["M50 6 A44 44 0 1 1 49.99 6"],
    flower:["M50 61 Q47 78 52 96 M50 88 Q28 89 21 73 Q42 71 50 88 M50 81 Q56 66 77 66 Q72 82 50 81",
      "M43 22 C28 -2 72 -2 57 22 C76 0 95 36 65 34 C94 37 76 69 57 46 C72 73 28 73 43 46 C21 68 5 38 35 34 C5 36 23 0 43 22Z",
      "M50 24 A10 10 0 1 1 49.99 24"],
    house:["M5 46 L50 10 L95 46 M15 39 V90 H85 V39","M64 21 V9 H76 V30 M31 90 V56 H48 V90 M43 74 H44","M59 55 H76 V72 H59Z M67 55 V72 M59 63 H76"],
    smile:["M50 6 A44 44 0 1 1 49.99 6", "M34 33 V44 M66 33 V44","M28 59 Q50 86 72 59"]
  };
  function create(box, svg, ring, bar) {
    const welcome = document.getElementById("welcome");
    const composer = document.getElementById("chatForm");
    let target, timeout, previous;
    function restoreWelcome() {
      if (previous !== undefined) welcome.style.visibility = previous;
      previous = undefined;
      box.removeAttribute("data-home");
      box.style.removeProperty("width");
      box.style.removeProperty("left");
      box.style.removeProperty("top");
    }
    function positionSketch() {
      if (box.hidden) return;
      const rect = welcome?.getBoundingClientRect();
      if (!rect?.width || welcome.hidden || !composer || document.querySelector("dialog[open],.overlay:not([hidden])")) {
        restoreWelcome();
        return;
      }
      const floor = Math.min(composer.getBoundingClientRect().top - 22, innerHeight - 36);
      const ceiling = Math.max(70, bar.getBoundingClientRect().bottom + 35);
      // Temporarily use the welcome artwork's space, without moving the editor or its draft.
      if (previous === undefined) previous = welcome.style.visibility || "";
      welcome.style.visibility = "hidden";
      box.dataset.home = "";
      const size = Math.max(84, Math.min(290, rect.width - 64, floor - ceiling));
      box.style.width = size + "px";
      box.style.left = rect.left + rect.width / 2 + "px";
      box.style.top = Math.max(ceiling + size / 2, (floor + ceiling) / 2) + "px";
    }
    function clear() {
      clearTimeout(timeout);
      restoreWelcome();
      box.hidden = ring.hidden = true;
      svg.replaceChildren();
      target = null;
    }
    function draw(shape, color, strokes) {
      clear();
      const paths = strokes || shapes[shape];
      box.dataset.color = color || "blue";
      for (const [i, d] of paths.entries()) {
        const path = document.createElementNS(svg.namespaceURI,"path");
        path.setAttribute("d",d);
        path.setAttribute("pathLength","1");
        path.style.animationDelay = Math.round(i * Math.min(290,2800 / paths.length)) + "ms";
        svg.append(path);
      }
      box.hidden = false;
      positionSketch();
    }
    function place() {
      positionSketch();
      if (!target) return;
      const rect = target.getBoundingClientRect();
      if (rect.width < 1 || rect.bottom < 0 || rect.top >= innerHeight) return clear();
      Object.assign(ring.style, { top:(rect.top-5)+"px", left:(rect.left-5)+"px",
        width:(rect.width+10)+"px", height:(rect.height+10)+"px" });
    }
    function point(el) {
      if (!el?.getBoundingClientRect().width) return false;
      clear();
      target = el;
      el.scrollIntoView({block:"nearest",behavior:"instant"});
      ring.hidden = false;
      place();
      timeout = setTimeout(clear, 7000);
      return !!target;
    }
    function recolor(color) {
      if (box.hidden) return false;
      box.dataset.color = color;
      return true;
    }
    return { point, draw, clear, place, recolor, get shown() { return !box.hidden || !ring.hidden; } };
  }
  root.OrivaneAxiomInk = Object.freeze({create});
})(globalThis);
