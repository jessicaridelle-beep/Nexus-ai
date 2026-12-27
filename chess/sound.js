// Short, non-musical impacts generated locally. A softer second contact gives
// each piece a distinct landing without shipping samples or needing a network.
const hits = {
  move:    [[0, 490, .078, .66], [.026, 310, .048, .17]],
  capture: [[0, 800, .055, .6], [.041, 266, .135, .94]],
  castle:  [[0, 375, .09, .65], [.12, 513, .085, .72]],
  promote: [[0, 500, .08, .58], [.074, 1350, .22, .45]],
  check:   [[0, 1190, .245, .49]],
  end:     [[0, 243, .19, .8], [.13, 184, .24, .67]],
  undo:    [[0, 690, .075, .38]]
};

function impact(ctx, frequency, duration) {
  const rate = ctx.sampleRate;
  const buffer = ctx.createBuffer(1, Math.ceil(rate * duration), rate);
  const channel = buffer.getChannelData(0);
  for (let i = 0; i < channel.length; i++) {
    const t = i / rate, phase = 2 * Math.PI * frequency * t;
    const ring = .54 * Math.sin(phase) + .25 * Math.sin(1.63 * phase) + .13 * Math.sin(3.13 * phase);
    const knock = .48 * (2 * Math.random() - 1) * Math.exp(-490 * t);
    channel[i] = Math.min(1, t * 1700) * (knock + ring * Math.exp(-6 * t / duration));
  }
  return buffer;
}

export function createSounds(button, notify) {
  let ctx, output, enabled = true;
  const buffers = new Map();
  try { enabled = localStorage.getItem('orivane.chess.sound') !== 'off'; } catch {}
  function sync() {
    button.setAttribute('aria-pressed', String(enabled));
    button.title = enabled ? 'Mute sounds' : 'Enable sounds';
    if (output) output.gain.value = enabled ? .57 : 0;
  }
  function unavailable() {
    enabled = false;
    sync();
    notify('Audio unavailable. You can still play.');
  }
  // Mobile browsers need the first resume in a genuine tap or key event.
  function unlock() {
    if (!enabled) return;
    try {
      if (!ctx) {
        ctx = new (window.AudioContext || window.webkitAudioContext)();
        output = ctx.createGain();
        output.connect(ctx.destination);
        sync();
      }
      if (ctx.state !== 'running') ctx.resume().catch(unavailable);
    } catch { unavailable(); }
  }
  function play(name, delay = 0) {
    if (!ctx || !enabled || document.hidden || window.frameElement?.closest('dialog:not([open])')) return;
    try {
      const now = ctx.currentTime + delay;
      for (const [offset, hz, duration, level] of hits[name]) {
        const key = hz + '/' + duration;
        if (!buffers.has(key)) buffers.set(key, impact(ctx, hz, duration));
        const source = ctx.createBufferSource(), gain = ctx.createGain();
        gain.gain.value = level;
        source.buffer = buffers.get(key);
        source.connect(gain).connect(output);
        source.start(now + offset);
      }
    } catch { unavailable(); }
  }
  button.onclick = () => {
    enabled = !enabled;
    sync();
    try { localStorage.setItem('orivane.chess.sound', enabled ? 'on' : 'off'); } catch {}
    if (enabled) {
      unlock();
      play('move');
    }
    if (ctx || !enabled) notify(enabled ? 'Sound on' : 'Sound off');
  };
  sync();
  return {unlock, play};
}
