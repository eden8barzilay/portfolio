import { loadVinylSound, prefetchVinylSounds } from './vinylSounds.js';

/*
  THE LISTENING ROOM'S SOUND: the needle, the crackle and the official Deezer 30-second preview.

  Nothing makes a sound until the visitor plays a record: the audio context is created and unlocked
  inside that click or tap (unlock()), which is the only time browsers, mobile Safari above all,
  allow sound to start.

  A record's preview:
    load(rec)  runs in the click, while the disc is still flying to the platter. It asks Deezer for a
               fresh, signed preview URL with JSONP (a plain fetch to api.deezer.com is blocked by
               CORS), then reads the MP3 into memory and decodes it. Deezer's preview CDN allows
               cross-origin reads. Nothing is written to disk, and the page has no audio element, so
               there is no download control.
    drop()     runs when the needle touches down: the needle sound, then the crackle loop, then about
               1 s later the clip fades in. If the clip has not loaded yet, it starts the moment it
               arrives. If it never does (no preview, API down, offline), the needle and crackle carry
               on alone, with no error.
  Every level runs through Web Audio gain nodes, because iOS ignores audio.volume, so fades and
  volume only work this way.

  Stopping:
    pause() / load() while a clip is audible (the pause button, the tonearm lifted by hand, another
    record chosen) play the vinyl-stop sound and cut the music under it in ~200 ms, slowing the
    record down as it goes (playbackRate falls; a buffer source has no pitch preservation, so the
    pitch drops with it, like a real platter). The clip's natural end keeps its gentle fade instead.

  Levels (LEVEL below; balance by ear): music 70%, crackle 15%, needle 35% (high-passed at 250 Hz),
  stop 45% (the file is mastered close to 0 dB). All of them sit under a master volume and mute.
  Events (on): 'music' (true/false: a clip is audible, for the Deezer credit), 'ended' (the clip ran
  out), 'unavailable' (this record has no preview).
*/

const API = 'https://api.deezer.com';
const LEVEL = { music: 0.7, crackle: 0.15, needle: 0.35, stop: 0.32 }; // stop: softer since 2026-12-06 (file trimmed to 0.73 s; original kept as vinyl-stop-original.mp3)
const NEEDLE_HIGHPASS = 250; // Hz: no thump from the needle, generated or recorded
const FADE_OUT = 2.5; // the clip's own end fades over its last seconds
const CUT = 0.2; // s: the music ducks under the stop sound this fast
const CRACKLE_IN = 0.5; // s: the crackle fades in after the needle
const JSONP_TIMEOUT = 7000;
const FETCH_TIMEOUT = 15000;

// ---------- Deezer ----------
let jsonpSeq = 0;
/** JSONP: the response comes back as a script calling a one-off global callback */
function jsonp(url, timeout = JSONP_TIMEOUT) {
  return new Promise((resolve, reject) => {
    const name = `__deezer_${Date.now().toString(36)}_${jsonpSeq++}`;
    const script = document.createElement('script');
    let done = false;
    const finish = (fn, v) => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      script.remove();
      window[name] = () => {}; // a late answer (after a timeout) lands harmlessly
      fn(v);
    };
    const timer = setTimeout(() => finish(reject, new Error('Deezer API timed out')), timeout);
    window[name] = (data) => finish(resolve, data);
    script.onerror = () => finish(reject, new Error('Deezer API unreachable'));
    script.async = true;
    script.src = `${url}${url.includes('?') ? '&' : '?'}output=jsonp&callback=${name}`;
    document.head.append(script);
  });
}

/** a fresh signed preview URL for a track (they expire after a few hours, so never cached) */
async function previewUrl(trackId) {
  const data = await jsonp(`${API}/track/${encodeURIComponent(trackId)}`);
  if (!data || data.error) throw new Error((data && data.error && data.error.message) || 'Deezer API error');
  if (!data.preview) throw new Error('no preview for this track');
  return data.preview.replace(/^http:/, 'https:');
}

export function createTurntableAudio({ volume = 1, muted = false } = {}) {
  const AC = window.AudioContext || window.webkitAudioContext;
  let ctx = null;
  let master = null;
  const bus = {};
  const sounds = {}; // needle / crackle / stop → Promise<AudioBuffer | null>
  let stopBuf = null; // decoded as soon as the context exists, so a stop is instant
  // the sound files download on idle after page load (nothing plays until a record is played)
  (window.requestIdleCallback || ((f) => setTimeout(f, 1200)))(() => prefetchVinylSounds());
  const listeners = { music: new Set(), ended: new Set(), unavailable: new Set() };
  const emit = (type, v) =>
    listeners[type].forEach((fn) => {
      try {
        fn(v);
      } catch (e) {
        console.warn('[turntable audio]', e);
      }
    });

  let session = null; // the record whose preview is loaded / loading: { rec, buffer, failed }
  let music = null; // the clip that is sounding: { src, gain, startedAt, from }
  let crackle = null; // { src, gain }
  let crackleSeq = 0;
  let offset = 0; // where the clip resumes (s)
  let pending = null; // { at, fadeIn }: start the clip as soon as it has loaded
  let musicOn = false;

  const decode = (data) =>
    new Promise((resolve, reject) => {
      // older Safari only knows the callback form
      const p = ctx.decodeAudioData(data, resolve, reject);
      if (p && p.then) p.then(resolve, reject);
    });

  function setMusic(on) {
    if (on === musicOn) return;
    musicOn = on;
    emit('music', on);
  }

  function applyMaster() {
    if (!master) return;
    const v = muted ? 0 : volume;
    master.gain.cancelScheduledValues(ctx.currentTime);
    master.gain.setTargetAtTime(v, ctx.currentTime, 0.04);
  }

  /** must run inside a click / tap */
  function unlock() {
    if (!AC) return false;
    try {
      if (!ctx) {
        // iOS 17+: play through the ring/silent switch, like a media player
        try {
          if (navigator.audioSession) navigator.audioSession.type = 'playback';
        } catch (e) {
          /* not supported */
        }
        ctx = new AC();
        master = ctx.createGain();
        master.gain.value = muted ? 0 : volume;
        master.connect(ctx.destination);
        for (const k of Object.keys(LEVEL)) {
          bus[k] = ctx.createGain();
          bus[k].gain.value = LEVEL[k];
          bus[k].connect(master);
        }
        // the needle through a high-pass: only the light tick and brush come through
        const hp = ctx.createBiquadFilter();
        hp.type = 'highpass';
        hp.frequency.value = NEEDLE_HIGHPASS;
        hp.Q.value = 0.707;
        bus.needle.disconnect();
        bus.needle.connect(hp);
        hp.connect(master);
        sounds.needle = loadVinylSound(ctx, 'needle', decode);
        sounds.crackle = loadVinylSound(ctx, 'crackle', decode);
        sounds.stop = loadVinylSound(ctx, 'stop', decode);
        sounds.stop.then((b) => (stopBuf = b));
      }
      if (ctx.state !== 'running') ctx.resume().catch(() => {});
      // older iOS only unlocks once a buffer has been started inside the gesture
      const s = ctx.createBufferSource();
      s.buffer = ctx.createBuffer(1, 1, 22050);
      s.connect(ctx.destination);
      s.start(0);
      return true;
    } catch (e) {
      return false;
    }
  }

  // ---------- sources ----------
  function fadeOut(n, dur) {
    if (!n) return;
    const now = ctx.currentTime;
    const p = n.gain.gain;
    try {
      p.cancelScheduledValues(now);
      p.setValueAtTime(p.value, now);
      p.linearRampToValueAtTime(0, now + dur);
      n.src.stop(now + dur + 0.05);
    } catch (e) {
      try {
        n.src.stop();
      } catch (err) {
        /* already stopped */
      }
    }
  }

  /** everything that is sounding fades out (fast, so two records never overlap) */
  function silence(dur) {
    pending = null;
    crackleSeq++;
    if (!ctx) return;
    const m = music;
    music = null; // first, so its onended knows it was stopped on purpose
    fadeOut(m, dur);
    fadeOut(crackle, dur);
    crackle = null;
    setMusic(false);
  }

  /**
    The music stopped mid-play: the vinyl-stop sound, and the music cut quickly under it while the
    record slows. Nothing audible yet (still loading, or before the fade-in): just a quiet fade.
  */
  function cut() {
    const m = music;
    if (!ctx || !m || ctx.currentTime < m.at) return silence(0.25);
    const now = ctx.currentTime;
    if (stopBuf) {
      const s = ctx.createBufferSource();
      s.buffer = stopBuf;
      s.connect(bus.stop);
      s.start(now);
    }
    try {
      const rate = m.src.playbackRate;
      rate.cancelScheduledValues(now);
      rate.setValueAtTime(rate.value, now);
      rate.linearRampToValueAtTime(0.35, now + CUT + 0.05);
    } catch (e) {
      /* the slow-down is a nicety */
    }
    silence(CUT);
  }

  function startCrackle(at) {
    const seq = ++crackleSeq;
    sounds.crackle.then((buf) => {
      if (seq !== crackleSeq || !buf) return; // paused or stopped meanwhile
      const t = Math.max(at, ctx.currentTime + 0.01);
      const gain = ctx.createGain();
      gain.connect(bus.crackle);
      gain.gain.setValueAtTime(0, t);
      gain.gain.linearRampToValueAtTime(1, t + CRACKLE_IN);
      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.loop = true;
      src.connect(gain);
      // a random point in the loop, so it never sounds like the same start twice
      src.start(t, Math.random() * buf.duration);
      crackle = { src, gain };
    });
  }

  function startMusic(at, fadeIn) {
    pending = null;
    const buf = session.buffer;
    if (offset >= buf.duration - 0.05) offset = 0;
    const remain = buf.duration - offset;
    const fi = Math.min(fadeIn, remain / 2);
    const fo = Math.min(FADE_OUT, remain / 2);
    const gain = ctx.createGain();
    gain.connect(bus.music);
    gain.gain.setValueAtTime(0, at);
    gain.gain.linearRampToValueAtTime(1, at + fi);
    gain.gain.setValueAtTime(1, at + remain - fo);
    gain.gain.linearRampToValueAtTime(0, at + remain);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.connect(gain);
    src.start(at, offset);
    const m = { src, gain, at, startedAt: at - offset, from: offset };
    music = m;
    src.onended = () => {
      if (music !== m) return; // stopped on purpose, not the end of the clip
      music = null;
      offset = 0;
      setMusic(false);
      const c = crackle;
      crackle = null;
      crackleSeq++;
      fadeOut(c, 1.2);
      emit('ended', session && session.rec);
    };
    setTimeout(() => music === m && setMusic(true), Math.max(0, (at - ctx.currentTime) * 1000));
  }

  async function fetchClip(url) {
    const ctrl = window.AbortController ? new AbortController() : null;
    const timer = ctrl && setTimeout(() => ctrl.abort(), FETCH_TIMEOUT);
    try {
      const r = await fetch(url, { mode: 'cors', credentials: 'omit', signal: ctrl && ctrl.signal });
      if (!r.ok) throw new Error(`preview HTTP ${r.status}`);
      return await decode(await r.arrayBuffer());
    } finally {
      clearTimeout(timer);
    }
  }

  // ---------- the record ----------
  /** a new record: whatever plays stops (the stop sound), and its preview starts loading (call in the click, after unlock) */
  function load(rec) {
    cut();
    offset = 0;
    const s = { rec, buffer: null, failed: false };
    session = s;
    const d = rec && rec.deezer;
    const ready = ctx && d && d.trackId ? previewUrl(d.trackId).then(fetchClip) : Promise.reject(new Error('no Deezer track'));
    ready
      .then((buf) => {
        if (session !== s) return;
        s.buffer = buf;
        if (pending) startMusic(Math.max(pending.at, ctx.currentTime + 0.05), pending.fadeIn);
      })
      .catch((err) => {
        if (session !== s) return;
        s.failed = true;
        pending = null;
        console.info(`[listening room] no preview for "${rec && rec.title}", needle and crackle only (${err.message || err}).`);
        emit('unavailable', rec);
      });
  }

  /** the needle touches down: needle, crackle, and after `delay` s the clip fades in from where it was */
  function drop({ delay = 1, fadeIn = 1.2 } = {}) {
    if (!ctx) return;
    if (ctx.state !== 'running') ctx.resume().catch(() => {});
    silence(0.08);
    const t0 = ctx.currentTime + 0.02;
    sounds.needle.then((buf) => {
      if (!buf) return;
      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.connect(bus.needle);
      src.start(Math.max(t0, ctx.currentTime));
    });
    startCrackle(t0 + 0.06);
    const at = t0 + delay;
    if (!session || session.failed) return;
    if (session.buffer) startMusic(at, fadeIn);
    else pending = { at, fadeIn };
  }

  /** the needle lifts (pause, or the arm taken by hand): the stop sound, a quick cut, the clip remembers its place */
  function pause() {
    if (music) offset = currentTime();
    cut();
  }

  /** stop and forget the place (the record is going back in its sleeve) */
  function stop(dur = 0.35) {
    silence(dur);
    offset = 0;
  }

  /** move the needle: a fraction of the clip (the arm put down by hand) */
  function seek(fraction) {
    if (music) silence(0.15);
    const d = session && session.buffer && session.buffer.duration;
    offset = d ? Math.min(1, Math.max(0, fraction)) * d : 0;
  }

  function currentTime() {
    if (!music) return offset;
    const d = session.buffer.duration;
    return Math.min(d, Math.max(music.from, ctx.currentTime - music.startedAt));
  }

  // iOS suspends the context while the page is hidden; pick up again on return
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && ctx && ctx.state !== 'running' && (music || crackle)) ctx.resume().catch(() => {});
  });

  return {
    unlock,
    load,
    drop,
    pause,
    stop,
    seek,
    /** how far through the clip (0–1) while it plays, else null */
    position() {
      return music && session && session.buffer ? currentTime() / session.buffer.duration : null;
    },
    setVolume(v) {
      volume = v;
      applyMaster();
    },
    setMuted(v) {
      muted = !!v;
      applyMaster();
    },
    get muted() {
      return muted;
    },
    on(type, fn) {
      listeners[type].add(fn);
      return () => listeners[type].delete(fn);
    },
  };
}
