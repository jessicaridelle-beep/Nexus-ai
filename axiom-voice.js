/* One foreground conversation. Listening and speaking never run together. */
(function (root) {
  "use strict";
  function create({ device, locale, state, heard, partial, problem, visible }) {
    let recognizer, speech, timer, active = false;
    const canSpeak = !!(device.speechSynthesis && device.SpeechSynthesisUtterance);
    const Recognition = device.SpeechRecognition || device.webkitSpeechRecognition;

    function cut() {
      clearTimeout(timer);
      // Clear identity first. Some browsers fire end synchronously, others much later.
      const current = recognizer;
      recognizer = null;
      if (current) { try { current.abort(); } catch {} }
      if (speech) {
        speech = null;
        try { device.speechSynthesis.cancel(); } catch {}
      }
    }
    function stop() {
      active = false;
      cut();
      state("idle");
    }
    function fail(key) {
      stop();
      problem(key);
    }
    function listen() {
      cut();
      if (!visible()) return stop();
      if (!Recognition) return fail("dictate");
      try {
        active = true;
        const rec = recognizer = new Recognition();
        rec.lang = locale();
        rec.continuous = false;
        rec.interimResults = true;
        rec.maxAlternatives = 1;
        rec.onresult = event => {
          if (rec !== recognizer) return;
          if (!visible()) return stop();
          const results = Array.from(event.results);
          const text = results.map(row => row[0]?.transcript || "").join(" ").trim();
          if (!text || results.some(row => !row.isFinal)) return partial(text);
          cut();
          state("waiting");
          heard(text);
        };
        rec.onerror = event => {
          if (rec !== recognizer) return;
          const errors = {"not-allowed":"denied", "service-not-allowed":"denied", "audio-capture":"denied",
            "language-not-supported":"dictate", "no-speech":"quiet", "network":"voiceOffline"};
          fail(errors[event.error] || "dictate");
        };
        rec.onend = () => { if (rec === recognizer) fail("quiet"); };
        state("listening");
        timer = setTimeout(() => { if (rec === recognizer) fail("quiet"); }, 45000);
        rec.start();
      } catch { fail("dictate"); }
    }
    function speak(raw) {
      cut();
      if (!visible()) return stop();
      if (!canSpeak) return fail("silent");
      const text = raw.replace(/```[\s\S]*?(?:```|$)/g, " ").replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
        .replace(/https?:\/\/\S+|[*#_`]/g, " ").replace(/\s+/g," ").trim().slice(0,1200);
      if (!text) return stop();
      // Short utterances also avoid browser timeouts on long answers.
      const parts = text.match(/.{1,175}(?:[.!?](?=\s|$)|\s|$)|.{1,175}/gu) || [text];
      function next() {
        if (!visible()) return stop();
        if (!parts.length) return active ? listen() : stop();
        try {
          const u = speech = new device.SpeechSynthesisUtterance(parts.shift());
          u.lang = locale();
          u.onend = () => {
            if (speech !== u) return;
            speech = null;
            clearTimeout(timer);
            next();
          };
          u.onerror = () => { if (speech === u) fail("silent"); };
          state("speaking");
          timer = setTimeout(() => { if (speech === u) fail("silent"); }, 30000);
          device.speechSynthesis.speak(u);
        } catch { fail("silent"); }
      }
      next();
    }
    return Object.freeze({ listen, speak, stop, canSpeak,
      get active() { return active; }, get speaking() { return !!speech; }, get listening() { return !!recognizer; } });
  }
  root.OrivaneAxiomVoice = Object.freeze({ create });
})(globalThis);
