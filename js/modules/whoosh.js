/*
  HOMEPAGE — a soft "whoosh" as one record passes the next in the listening room's collection.

  Synthesised (no file to load): a short burst of filtered noise, its band sweeping up and back
  down like air moved by a sleeve, very low in level. Rules that keep it from becoming a nuisance:
    · nothing until the visitor has interacted with the page (no context is created before a user
      gesture, so the browser never complains about blocked audio)
    · at most one whoosh every 110 ms; a fast drag through many records gives a few, quieter,
      shorter ones, not a rattle
    · only when a record actually passes the front (a browse), never on load or while idle
*/

const MIN_GAP = 0.11; // s between two whooshes
const LEVEL = 0.07; // peak gain of a single, unhurried whoosh

export function createWhoosh() {
  const AC = window.AudioContext || window.webkitAudioContext;
  let ctx = null;
  let noise = null;
  let lastAt = -1;

  const activated = () => {
    const ua = navigator.userActivation;
    return ua ? ua.hasBeenActive : true;
  };

  function ensure() {
    if (!AC) return false;
    if (!ctx) {
      if (!activated()) return false;
      try {
        ctx = new AC();
      } catch (e) {
        return false;
      }
      // half a second of soft (pinkish) noise, made once
      const len = Math.floor(ctx.sampleRate * 0.5);
      noise = ctx.createBuffer(1, len, ctx.sampleRate);
      const d = noise.getChannelData(0);
      let b0 = 0;
      let b1 = 0;
      let b2 = 0;
      for (let i = 0; i < len; i++) {
        const w = Math.random() * 2 - 1;
        b0 = 0.99765 * b0 + w * 0.099046;
        b1 = 0.963 * b1 + w * 0.2965164;
        b2 = 0.57 * b2 + w * 1.0526913;
        d[i] = (b0 + b1 + b2 + w * 0.1848) * 0.2;
      }
    }
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    return ctx.state !== 'closed';
  }

  /** dir: +1 / -1 (pans the air a touch towards the side it travels to) */
  function play(dir = 1) {
    if (!ensure() || ctx.state !== 'running') return;
    const now = ctx.currentTime;
    const since = lastAt < 0 ? 1 : now - lastAt;
    if (since < MIN_GAP) return;
    lastAt = now;
    // in a quick run, each one is quieter and shorter
    const quick = Math.min(1, Math.max(0, (0.4 - since) / 0.29));
    const dur = 0.34 - quick * 0.14;
    const peak = LEVEL * (1 - quick * 0.55);

    const src = ctx.createBufferSource();
    src.buffer = noise;
    const band = ctx.createBiquadFilter();
    band.type = 'bandpass';
    band.Q.value = 0.9;
    band.frequency.setValueAtTime(380, now);
    band.frequency.exponentialRampToValueAtTime(1900, now + dur * 0.45);
    band.frequency.exponentialRampToValueAtTime(700, now + dur);
    const soft = ctx.createBiquadFilter();
    soft.type = 'lowpass';
    soft.frequency.value = 3200;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(peak, now + dur * 0.4);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    let out = gain;
    if (ctx.createStereoPanner) {
      const pan = ctx.createStereoPanner();
      pan.pan.setValueAtTime(-0.25 * dir, now);
      pan.pan.linearRampToValueAtTime(0.25 * dir, now + dur);
      gain.connect(pan);
      out = pan;
    }
    src.connect(band).connect(soft).connect(gain);
    out.connect(ctx.destination);
    src.start(now, Math.random() * 0.1, dur + 0.02);
    src.onended = () => {
      try {
        out.disconnect();
      } catch (e) {
        /* already gone */
      }
    };
  }

  return { play };
}
