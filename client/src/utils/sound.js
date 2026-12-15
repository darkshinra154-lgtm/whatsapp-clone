/** Tiny synthesized sounds (no audio files needed). Browsers only allow audio after a user interaction. */
let ctx = null;
const getCtx = () => {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === 'suspended') ctx.resume().catch(() => {});
  return ctx;
};

function tone(freq, start, duration, volume = 0.08, type = 'sine') {
  const c = getCtx();
  if (!c) return;
  const osc = c.createOscillator();
  const gain = c.createGain();
  osc.type = type;
  osc.frequency.value = freq;
  gain.gain.setValueAtTime(0, c.currentTime + start);
  gain.gain.linearRampToValueAtTime(volume, c.currentTime + start + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + start + duration);
  osc.connect(gain).connect(c.destination);
  osc.start(c.currentTime + start);
  osc.stop(c.currentTime + start + duration + 0.05);
}

export function playMessageSound() {
  tone(880, 0, 0.12);
  tone(1320, 0.09, 0.16);
}

/** Repeating ring pattern; returns a stop() function. */
export function startRinging(kind = 'incoming') {
  const pattern = () => {
    if (kind === 'incoming') {
      tone(784, 0, 0.35, 0.1, 'triangle');
      tone(988, 0.4, 0.35, 0.1, 'triangle');
    } else {
      tone(440, 0, 0.9, 0.05);
      tone(480, 0, 0.9, 0.05);
    }
  };
  pattern();
  const id = setInterval(pattern, kind === 'incoming' ? 1800 : 3000);
  return () => clearInterval(id);
}

export function unlockAudio() {
  getCtx();
}
