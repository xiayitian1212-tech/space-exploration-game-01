// Tiny synthesised sound effects — no audio files, no network. A short
// oscillator blip per event, silenced with M. Created lazily on first use so
// browsers that need a user gesture do not complain at load.

let ctx = null;

function audio() {
  if (!ctx) {
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      ctx = new AC();
    } catch {
      ctx = null;
    }
  }
  if (ctx && ctx.state === 'suspended') void ctx.resume();
  return ctx;
}

function blip(freq, dur, type, vol, when = 0) {
  const ac = audio();
  if (!ac) return;
  const t = ac.currentTime + when;
  const osc = ac.createOscillator();
  const gain = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  gain.gain.setValueAtTime(vol, t);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(gain);
  gain.connect(ac.destination);
  osc.start(t);
  osc.stop(t + dur + 0.02);
}

export function playSound(name, muted) {
  if (muted) return;
  switch (name) {
    case 'ore':
      blip(880, 0.12, 'sine', 0.12);
      blip(1320, 0.14, 'sine', 0.08, 0.06);
      break;
    case 'fuel':
      blip(520, 0.12, 'triangle', 0.12);
      blip(780, 0.16, 'triangle', 0.1, 0.07);
      break;
    case 'scan':
      blip(440, 0.1, 'sine', 0.1);
      blip(660, 0.1, 'sine', 0.1, 0.1);
      blip(990, 0.22, 'sine', 0.12, 0.2);
      break;
    case 'hit':
      blip(160, 0.25, 'sawtooth', 0.14);
      break;
    case 'win':
      [523, 659, 784, 1046].forEach((f, i) => blip(f, 0.25, 'sine', 0.12, i * 0.12));
      break;
    case 'over':
      [330, 262, 196].forEach((f, i) => blip(f, 0.3, 'triangle', 0.12, i * 0.16));
      break;
    default:
      break;
  }
}
