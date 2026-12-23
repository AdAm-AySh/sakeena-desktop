/* ══════════════════════════════════════════════════════════════════
   سَكِينَة — Offline Web Audio API Chime & Click Synthesizer
   ══════════════════════════════════════════════════════════════════ */

(function (global) {
  let ctx = null;
  function getCtx() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) ctx = new AC();
    }
    if (ctx && ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  function playClick() {
    const c = getCtx();
    if (!c) return;
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(520, c.currentTime);
    osc.frequency.exponentialRampToValueAtTime(220, c.currentTime + 0.045);
    gain.gain.setValueAtTime(0.08, c.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, c.currentTime + 0.055);
    osc.connect(gain);
    gain.connect(c.destination);
    osc.start();
    osc.stop(c.currentTime + 0.06);
  }

  function playChime() {
    const c = getCtx();
    if (!c) return;
    const notes = [523.25, 659.25, 783.99]; // C5, E5, G5 warm soft triad
    notes.forEach((freq, i) => {
      const osc = c.createOscillator();
      const gain = c.createGain();
      osc.type = 'triangle';
      const t = c.currentTime + i * 0.09;
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.08, t + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0008, t + 0.9);
      osc.connect(gain);
      gain.connect(c.destination);
      osc.start(t);
      osc.stop(t + 0.95);
    });
  }

  function playAdhanChime() {
    const c = getCtx();
    if (!c) return;
    // Calm Hijaz-inspired soft chime phrase (non-intrusive offline prayer reminder)
    const seq = [
      { f: 293.66, t: 0.0, d: 0.9 },  // D4
      { f: 311.13, t: 0.55, d: 0.7 }, // Eb4
      { f: 369.99, t: 1.05, d: 1.1 }, // F#4
      { f: 392.00, t: 1.85, d: 1.2 }, // G4
      { f: 440.00, t: 2.75, d: 1.6 }  // A4
    ];
    seq.forEach((n) => {
      const osc = c.createOscillator();
      const osc2 = c.createOscillator();
      const gain = c.createGain();
      osc.type = 'sine';
      osc2.type = 'triangle';
      osc.frequency.setValueAtTime(n.f, c.currentTime + n.t);
      osc2.frequency.setValueAtTime(n.f * 2, c.currentTime + n.t);
      gain.gain.setValueAtTime(0.001, c.currentTime + n.t);
      gain.gain.linearRampToValueAtTime(0.11, c.currentTime + n.t + 0.12);
      gain.gain.exponentialRampToValueAtTime(0.0008, c.currentTime + n.t + n.d);
      const g2 = c.createGain();
      g2.gain.value = 0.18;
      osc.connect(gain);
      osc2.connect(g2);
      g2.connect(gain);
      gain.connect(c.destination);
      osc.start(c.currentTime + n.t);
      osc2.start(c.currentTime + n.t);
      osc.stop(c.currentTime + n.t + n.d + 0.05);
      osc2.stop(c.currentTime + n.t + n.d + 0.05);
    });
  }

  global.SakeenaSound = { playClick, playChime, playAdhanChime };
})(window);
