/*
  The turntable's own sounds: the needle touching down, the crackle of the groove under the music,
  and the record being stopped.

  Recorded files win. Put them at these paths and they are used exactly as they are, with no code
  change needed:
    assets/sounds/needle-drop.mp3     a one-shot, starting right at the contact (it is high-passed on
                                      playback, so a recording's low thump never comes through)
    assets/sounds/crackle-loop.mp3    a loop that joins seamlessly (it repeats while music plays)
    assets/sounds/vinyl-stop.mp3      played when the music is stopped mid-play (supplied)
  Needle and crackle are generated below until those files exist (a missing file just shows one 404
  in the network log). The stop sound has no generated stand-in: without the file, the music still
  cuts quickly, just silently.

  The files are fetched ahead of time (prefetchVinylSounds, on idle after page load) so they play
  with no delay. They are only decoded once the visitor has played a record.
*/
export const SOUND_FILES = {
  needle: '/assets/sounds/needle-drop.mp3',
  crackle: '/assets/sounds/crackle-loop.mp3',
  stop: '/assets/sounds/vinyl-stop.mp3',
};

const generators = { needle: makeNeedleDrop, crackle: makeCrackleLoop };

const bytes = {}; // name → Promise<ArrayBuffer | null>
function fetchBytes(name) {
  return fetch(SOUND_FILES[name])
    .then((r) => {
      const type = r.headers.get('content-type') || '';
      // a host that answers a missing file with a page (200, text/html) is a miss too
      return r.ok && /audio|octet-stream/.test(type) ? r.arrayBuffer() : null;
    })
    .catch(() => null);
}

/** start downloading every sound file (no audio context needed) */
export function prefetchVinylSounds() {
  for (const name of Object.keys(SOUND_FILES)) if (!bytes[name]) bytes[name] = fetchBytes(name);
}

/** → Promise<AudioBuffer | null>: the recorded file, else the generated sound, else null. Never rejects. */
export function loadVinylSound(ctx, name, decode) {
  prefetchVinylSounds();
  return bytes[name]
    .then((ab) => (ab ? decode(ab) : null))
    .catch(() => null)
    .then((buf) => buf || (generators[name] ? generators[name](ctx) : null));
}

// ---------- generated sounds ----------

const noise = () => Math.random() * 2 - 1;

/** RBJ biquad high-pass, as a per-sample filter function */
function highPass(sr, f, q = 0.707) {
  const w = (2 * Math.PI * f) / sr;
  const alpha = Math.sin(w) / (2 * q);
  const cos = Math.cos(w);
  const a0 = 1 + alpha;
  const b0 = (1 + cos) / 2 / a0;
  const b1 = -(1 + cos) / a0;
  const a1 = (-2 * cos) / a0;
  const a2 = (1 - alpha) / a0;
  let x1 = 0;
  let x2 = 0;
  let y1 = 0;
  let y2 = 0;
  return (x) => {
    const y = b0 * x + b1 * x1 + b0 * x2 - a1 * y1 - a2 * y2;
    x2 = x1;
    x1 = x;
    y2 = y1;
    y1 = y;
    return y;
  };
}

/** a short pop: a few samples of decaying noise, written around the loop if `wrap` */
function addPop(chans, sr, at, amp, decayMs, pan = 0, wrap = false) {
  const len = chans[0].length;
  const start = Math.round(at * sr);
  const n = Math.round(sr * decayMs * 0.006);
  const k = 1 / (sr * decayMs * 0.001);
  const gains = [1 - Math.max(0, pan), 1 + Math.min(0, pan)];
  let sign = Math.random() < 0.5 ? -1 : 1;
  for (let j = 0; j < n; j++) {
    let i = start + j;
    if (wrap) i %= len;
    else if (i >= len) break;
    const v = amp * Math.exp(-j * k) * (j === 0 ? sign : sign * 0.6 + noise() * 0.4);
    sign = -sign;
    chans.forEach((c, ch) => (c[i] += v * gains[ch]));
  }
}

/**
  A soft stylus touchdown: a tiny contact tick and a light brush of surface noise, about 150 ms.
  Everything below ~300 Hz is filtered out, so there is no thump, and it is quiet (peak 0.3).
*/
function makeNeedleDrop(ctx) {
  const sr = ctx.sampleRate;
  const len = Math.round(sr * 0.22);
  const buf = ctx.createBuffer(2, len, sr);
  const chans = [buf.getChannelData(0), buf.getChannelData(1)];
  chans.forEach((c, ch) => {
    const hp = highPass(sr, 300);
    let lp = 0;
    for (let i = 0; i < len; i++) {
      const t = i / sr;
      // the brush: in over 4 ms, gone by ~150 ms
      const brush = noise() * (1 - Math.exp(-t / 0.004)) * Math.exp(-t / 0.04) * 0.5;
      // the contact: a tick about a millisecond long
      const tick = noise() * Math.exp(-t / 0.0004) * (ch ? 0.5 : 0.6);
      lp += (brush + tick - lp) * 0.45; // take the edge off the very top
      c[i] = hp(lp);
    }
  });
  // the groove taking hold: two faint pops
  addPop(chans, sr, 0.06, 0.05, 0.25, -0.3);
  addPop(chans, sr, 0.13, 0.035, 0.2, 0.3);
  let peak = 0;
  chans.forEach((c) => c.forEach((v) => (peak = Math.max(peak, Math.abs(v)))));
  const k = 0.3 / (peak || 1);
  chans.forEach((c) => {
    for (let i = 0; i < len; i++) c[i] *= k;
    // a short fade at the very end, so the buffer never stops on a click
    const tail = Math.round(sr * 0.02);
    for (let i = 0; i < tail; i++) c[len - 1 - i] *= i / tail;
  });
  return buf;
}

/** surface noise and pops over three turns of the record at 33⅓ rpm (5.4 s), joining seamlessly */
function makeCrackleLoop(ctx) {
  const sr = ctx.sampleRate;
  const SEC = 5.4;
  const len = Math.round(sr * SEC);
  const buf = ctx.createBuffer(2, len, sr);
  const chans = [buf.getChannelData(0), buf.getChannelData(1)];
  // hiss: band-limited noise, filtered twice round the loop so the filters are settled where it joins
  chans.forEach((c) => {
    let lp = 0;
    let hp = 0;
    for (let pass = 0; pass < 2; pass++) {
      for (let i = 0; i < len; i++) {
        lp += (noise() - lp) * 0.22;
        hp += (lp - hp) * 0.012;
        if (pass) c[i] = (lp - hp) * 0.05;
      }
    }
  });
  // pops: mostly tiny, now and then a bigger one
  const count = Math.round(SEC * 14);
  for (let k = 0; k < count; k++) {
    const amp = 0.05 + Math.pow(Math.random(), 6) * 0.55;
    addPop(chans, sr, Math.random() * SEC, amp, 0.25 + Math.random() * 0.7, noise() * 0.7, true);
  }
  // a scratch that comes round once a turn, at the same place each time
  for (let r = 0; r < 3; r++) addPop(chans, sr, 0.37 + r * 1.8, 0.32, 1.1, 0.15, true);
  return buf;
}
