import { records, topShot, deckPhoto } from '../data/records.js';
import { roomFrames } from '../data/roomFrames.js';
import { createFrameSequence } from './frameSequence.js';
import { createTurntableAudio } from './turntableAudio.js';
import { createSoundToggle } from './soundToggle.js';
import { prefersReducedMotion } from './utils.js';

/*
  HOMEPAGE HERO — the listening room.

  A tall section with a pinned stage (css/room.css). Scrolling moves a camera into the room: one
  continuous filmed move (wide room → top-down turntable, js/data/roomFrames.js; only its sharp
  frames are used) is scrubbed on a canvas (frameSequence.js). One sharp frame is on screen at a
  time, carried along the measured camera move between frames — never blended, so no ghosting;
  the frames are paced by the measured motion between them, so the camera travels at an even speed
  (the film itself starts and ends slowly); and the scroll position is eased (inertia), so the camera
  glides rather than stepping with the wheel.

  As the move settles over the turntable the picture is reframed — the turntable rises into the
  upper part of the frame to make room for the album collection — and the last frame hands over to
  the top-down photograph it was matched to (top.jpg; same picture, so the swap is invisible), which
  becomes the floor of a Three.js scene (listeningRoom3d.js, loaded on demand). The photograph's
  own tonearm is handed over to the 3D layer: the page swaps to the same photograph without its arm
  (top-clean) at the moment the 3D arm — the identical cut-out — is in place.

  "Continue exploring" glides on to the next section; scrolling simply carries on past the room too.
  No WebGL → a flat fallback. Reduced motion → the first frame and the turntable cross-fade, no move.

  Scroll map (p = progress through the section):
    0    – 0.12  the headline over the wide room, an invitation to scroll
    0.02 – 0.66  the camera moves through the room to the turntable (the frames)
    0.36 – 0.68  the picture is reframed: turntable up, room for the albums below (spread over
                 the approach, so it never reads as a separate zoom)
    0.68 – 0.71  the last frame hands over to the top-down photograph
    0.72 – 0.83  the 3D layer takes over, the albums rise
    0.81 – 1     the collection is interactive; then the stage scrolls away
*/

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => {
  const t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const easeInOutSine = (t) => -(Math.cos(Math.PI * t) - 1) / 2;

const MOVE = [0.02, 0.66];
const REFRAME = [0.36, 0.68];
const HANDOVER = [0.68, 0.71];
// the plinth in the top-down photograph (source px), used to frame the turntable
const PLINTH = { cx: 839, top: 200, bottom: 705, width: 640 };

// ---- pacing: scroll → frame at an even speed through the room ----
const N = roomFrames.count;
const cum = [0];
// a floor on the per-frame motion so the last, nearly still frames still take some scroll
roomFrames.motion.forEach((m, i) => cum.push(cum[i] + Math.max(m, 1)));
const total = cum[N - 1];
function frameAt(u) {
  const even = clamp(u) * total;
  let lo = 0;
  let hi = N - 1;
  while (hi - lo > 1) {
    const m = (lo + hi) >> 1;
    if (cum[m] <= even) lo = m;
    else hi = m;
  }
  const evenIdx = lo + (even - cum[lo]) / Math.max(1e-6, cum[hi] - cum[lo]);
  // mostly an even pace, with a little of the film's own rhythm kept
  return clamp(lerp(u * (N - 1), evenIdx, 0.8), 0, N - 1);
}

export function initListeningRoom(root) {
  if (!root) return;
  const stage = root.querySelector('[data-room-stage]');
  const photos = root.querySelector('[data-room-photos]');
  const canvas = root.querySelector('[data-room-canvas]');
  const intro = root.querySelector('[data-room-intro]');
  const invite = root.querySelector('[data-room-invite]');
  const ui = root.querySelector('[data-room-ui]');
  const caption = root.querySelector('[data-room-caption]');
  const dragCue = root.querySelector('[data-room-drag]');
  const swipeCue = root.querySelector('[data-room-swipe]');
  const pick = root.querySelector('[data-room-pick]');
  const playBtn = root.querySelector('[data-room-play]');
  const prevBtn = root.querySelector('[data-room-prev]');
  const nextBtn = root.querySelector('[data-room-next]');
  const exitBtn = root.querySelector('[data-room-exit]');
  const fallback = root.querySelector('[data-room-fallback]');
  const reduced = prefersReducedMotion();

  // the sound (needle, crackle, Deezer preview); silent until the visitor plays a record
  const sound = createTurntableAudio({ volume: 1, muted: false });
  // the one music control outside the deck: the sticky three-line toggle (pause / resume from
  // anywhere on the page), with the Deezer credit beside it
  const soundUI = createSoundToggle({ onToggle: () => (room3d ? room3d.togglePause() : fbToggle()) });

  // the first frame is already in the markup, so it paints straight away; the move is drawn on a
  // canvas under it, which takes over as soon as it has the sharp first frame
  const poster = photos.querySelector('[data-shot="wide"]');
  const POSTER_W = Number(poster.getAttribute('width')) || roomFrames.hi;
  const framesCanvas = document.createElement('canvas');
  framesCanvas.className = 'room__frames';
  photos.prepend(framesCanvas);
  let posterOn = true;
  let fpos = 0;
  const frames = reduced
    ? null
    : createFrameSequence({
        canvas: framesCanvas,
        data: roomFrames,
        onDraw: ({ hi }) => {
          if (posterOn && (hi || fpos > 0.6)) {
            posterOn = false;
            poster.style.visibility = 'hidden';
          }
        },
      });
  if (!frames) framesCanvas.hidden = true;

  // the top-down photograph, as filmed and without its tonearm (under the 3D arm)
  const makeTop = (src) => {
    const img = new Image(topShot.w, topShot.h);
    img.className = 'room__shot room__shot--top';
    img.alt = '';
    img.decoding = 'async';
    img.src = src;
    img.style.visibility = 'hidden';
    photos.append(img);
    return img;
  };
  const topImg = makeTop(topShot.src);
  const clean = makeTop(topShot.clean);

  let W = 0;
  let H = 0;
  let mobile = false;
  let cover = null;
  let final = null;
  let pTarget = 0;
  let p = 0;
  let room3d = null;
  let ready3d = false;
  let loading = null;
  let interactive = false;
  let failed = false;

  // ---------- framing ----------
  // Placements are in source-frame pixels: screen = s * framePx + (tx, ty).
  // The last frame lines up with top.jpg: framePx = toTop.s * topPx + (toTop.dx, toTop.dy).
  const TT = roomFrames.toTop;
  const anchor = { x: TT.s * topShot.fx + TT.dx, y: TT.s * topShot.fy + TT.dy }; // the record, last frame
  function measure() {
    W = stage.clientWidth;
    H = stage.clientHeight;
    mobile = W < 700;
    // the move fills the screen
    const sc = Math.max(W / roomFrames.w, H / roomFrames.h);
    cover = { s: sc, tx: (W - roomFrames.w * sc) / 2, ty: (H - roomFrames.h * sc) / 2 };
    // the turntable in the upper part of the frame; the lower part belongs to the albums
    const band = mobile ? 0.36 : 0.5;
    const top = mobile ? 0.075 : 0.065;
    const sf = Math.min((H * band) / (PLINTH.bottom - PLINTH.top), (W * (mobile ? 0.96 : 0.9)) / PLINTH.width);
    final = {
      S: sf, // top.jpg px → screen
      fx: W / 2 - (PLINTH.cx - topShot.fx) * sf,
      fy: H * top + (topShot.fy - PLINTH.top) * sf,
    };
    frames?.resize(W, H);
    placeDragCue();
    placeSwipeCue();
    if (room3d) room3d.setFraming({ width: W, height: H, scale: final.S, fx: final.fx, fy: final.fy });
    if (fallbackDisc) placeFallbackDisc();
  }

  // the "Drag" cue: its arrow's tip just below-left of the stylus, as photographed (top.jpg px)
  const DRAG_AT = { x: 886, y: 586 };
  let dragUsed = false; // the arm has been taken by hand, or a record has been played: the cue retires
  // With a record laid on the platter and waiting ('ready'), the cue points at the needle again,
  // wherever the arm now rests: the same offset from the stylus as in the photograph.
  let cueOffset = null;
  let playedOnce = false; // once a record has played, the visitor knows the way: no more cue
  const uiBox = () => (dragCue.offsetParent || root).getBoundingClientRect();
  function placeDragCue() {
    if (!dragCue || !final) return;
    const x = final.fx + (DRAG_AT.x - topShot.fx) * final.S;
    const y = final.fy + (DRAG_AT.y - topShot.fy) * final.S;
    if (room3d && ready3d && !room3d.armMoved) {
      const s = room3d.stylusScreen();
      const b = uiBox();
      cueOffset = { x: x - (s.x - b.left), y: y - (s.y - b.top) };
    }
    if (phase === 'ready' && room3d && cueOffset) {
      const s = room3d.stylusScreen();
      const b = uiBox();
      dragCue.style.left = `${(s.x - b.left + cueOffset.x).toFixed(1)}px`;
      dragCue.style.top = `${(s.y - b.top + cueOffset.y).toFixed(1)}px`;
    } else {
      dragCue.style.left = `${x.toFixed(1)}px`;
      dragCue.style.top = `${y.toFixed(1)}px`;
    }
    dragCue.style.setProperty('--k', Math.min(1.15, Math.max(0.62, final.S * 1.08)).toFixed(3));
  }
  function showDragCue() {
    const live = interactive && !!room3d && ready3d;
    if (live && !room3d.armMoved && !cueOffset) placeDragCue();
    const waiting = phase === 'ready' && !playedOnce; // a record on the platter, not yet played
    const first = !dragUsed && !room3d?.armMoved && phase === 'idle'; // the arm as photographed
    if (waiting) placeDragCue();
    dragCue?.classList.toggle('is-on', live && (first || waiting));
    // the browsing cue stays (quieter once the visitor has browsed): the records go round endlessly
    swipeCue?.classList.toggle('is-on', interactive && ((!!room3d && ready3d) || failed));
    swipeCue?.classList.toggle('is-used', chosen);
  }

  // The heading and the browsing cue: above the collection, on the left. The collection's row is
  // laid out by listeningRoom3d.js (setFraming): centred, its middle at 74.5 % of the height
  // (71.5 % on phones), the front cover coverPx wide; the covers fan out to about 2.1 covers either
  // side, the side ones turned away, so their tops sit lower than the front cover's. The block's
  // left edge lines up with the left end of the fan, its foot just above the covers on that side,
  // clear of the turntable. On phones it is centred in the gap between turntable and covers (css).
  let chosen = false; // the visitor has browsed, hovered or clicked the albums
  function placeSwipeCue() {
    if (!pick || !W) return;
    const coverPx = mobile ? Math.min(W * 0.6, H * 0.3) : Math.min(H * 0.34, W * 0.24);
    const rowY = H * (mobile ? 0.715 : 0.745);
    const k = Math.min(1, Math.max(0.62, coverPx / 320));
    pick.style.setProperty('--k', k.toFixed(3));
    // "Drag" is written at the heading's size
    dragCue?.style.setProperty('--pk', (k * (mobile ? 24 / 25 : 1)).toFixed(3));
    if (mobile) {
      pick.style.left = '';
      pick.style.top = '';
      return;
    }
    // Centred over the left side of the fan (2026-12-06, round 2): midway between the fan's left
    // end and the turntable's plinth, and never closer than `gap` to the plinth (heading and browse
    // line are centred on each other in css, so the block's centre is both lines' centre).
    const fanLeft = W / 2 - coverPx * 2.06;
    const plinthLeft = final ? W / 2 - (PLINTH.width / 2) * final.S : W * 0.35;
    const gap = 22 * k;
    const w = pick.offsetWidth;
    let cx = (fanLeft + plinthLeft - gap) / 2;
    cx = Math.min(cx, plinthLeft - gap - w / 2);
    cx = Math.max(cx, Math.max(24, fanLeft) + w / 2);
    pick.style.left = `${(cx - w / 2).toFixed(1)}px`;
    // its foot: clear above the covers' tops (the front cover's top is rowY - coverPx / 2)
    pick.style.top = `${(rowY - coverPx * 0.5 - 34 * k).toFixed(1)}px`;
  }
  document.fonts?.ready.then(() => placeSwipeCue()); // the block's width depends on the italic face
  function choose() {
    if (chosen) return;
    chosen = true;
    ui.classList.add('is-chosen');
    showDragCue();
  }

  /** the camera placement (frame px → screen) for a reframing amount k (0 = full screen, 1 = final) */
  function placement(k) {
    const sF = final.S / TT.s;
    const s = cover.s * Math.pow(sF / cover.s, k); // scale moves at a constant perceived rate
    const ax = lerp(cover.s * anchor.x + cover.tx, final.fx, k);
    const ay = lerp(cover.s * anchor.y + cover.ty, final.fy, k);
    return { s, tx: ax - s * anchor.x, ty: ay - s * anchor.y, fade: k };
  }
  const css = (s, tx, ty) => `translate3d(${tx.toFixed(2)}px, ${ty.toFixed(2)}px, 0) scale(${s.toFixed(5)})`;

  // ---------- the camera ----------
  function apply() {
    let topOp;
    let v;
    if (reduced) {
      // no move: the first frame and the turntable, each at its own framing, cross-fade
      v = placement(1);
      topOp = smooth(0.42, 0.52, p);
      poster.style.transform = css((cover.s * roomFrames.w) / POSTER_W, cover.tx, cover.ty);
      poster.style.opacity = (1 - topOp).toFixed(3);
    } else {
      const u = easeInOutSine(clamp((p - MOVE[0]) / (MOVE[1] - MOVE[0])));
      fpos = frameAt(u);
      v = placement(easeInOutSine(clamp((p - REFRAME[0]) / (REFRAME[1] - REFRAME[0]))));
      topOp = smooth(HANDOVER[0], HANDOVER[1], p);
      // the canvas stays under the photograph until it is fully covered (no see-through dip)
      frames.set(fpos, v);
      framesCanvas.style.visibility = topOp >= 0.999 ? 'hidden' : '';
      if (posterOn) poster.style.transform = css((v.s * roomFrames.w) / POSTER_W, v.tx, v.ty);
    }
    // the top-down photograph sits exactly on the last frame
    const tf = css(v.s * TT.s, v.s * TT.dx + v.tx, v.s * TT.dy + v.ty);
    for (const el of [topImg, clean]) {
      el.style.transform = tf;
      el.style.opacity = topOp.toFixed(3);
    }
    topImg.style.visibility = topOp < 0.001 ? 'hidden' : '';

    // headline + invitation step back as soon as the visitor starts to move in
    const out = smooth(0.015, 0.13, p);
    if (intro) {
      intro.style.setProperty('--out', out.toFixed(3));
      intro.style.visibility = out > 0.999 ? 'hidden' : '';
    }
    if (invite) invite.style.setProperty('--out', smooth(0, 0.05, p).toFixed(3));

    // the 3D layer takes over the turntable
    const show = smooth(0.72, 0.77, p);
    const reveal = smooth(0.75, 0.83, p);
    if (room3d) {
      // hand the tonearm over: the photograph without its arm, under the identical 3D arm
      const handOver = ready3d && topOp >= 0.999 && (show >= 0.999 || (room3d.armMoved && show > 0));
      // Once the arm has left its photographed pose, the 3D layer is never half-transparent over the
      // arm-free plate: a faded canvas there reads as a see-through, ghosted tonearm. It stays fully
      // opaque while the plate is under it and hands back to the photograph in one step at show = 0.
      canvas.style.opacity = !ready3d ? '0' : handOver && room3d.armMoved ? '1' : show.toFixed(3);
      room3d.setReveal(ready3d ? reveal : 0);
      clean.style.visibility = handOver ? '' : 'hidden';
      if (handOver) topImg.style.visibility = 'hidden';
    } else {
      clean.style.visibility = 'hidden';
    }
    const nowInteractive = p > 0.81 && ((room3d && ready3d) || failed);
    if (nowInteractive !== interactive) {
      interactive = nowInteractive;
      ui.classList.toggle('is-on', interactive);
      ui.inert = !interactive;
    }
    showDragCue();
    if (failed) fallback.style.opacity = show.toFixed(3);

    const r = root.getBoundingClientRect();
    // the Deezer credit shows with the open collection (and, once a record is on, everywhere)
    soundUI.setRoom(interactive && r.bottom > H * 0.5);
    room3d?.setActive(show > 0 && r.bottom > 0 && r.top < H);
    if (p > 0.15) ensure3D();
  }

  // ---------- scroll, eased ----------
  let raf = 0;
  let last = 0;
  function readScroll() {
    const r = root.getBoundingClientRect();
    pTarget = clamp(-r.top / Math.max(1, root.offsetHeight - H));
  }
  function tick(now) {
    raf = 0;
    const dt = Math.min(0.05, last ? (now - last) / 1000 : 0.016);
    last = now;
    // inertia: the camera follows the scroll position with a soft lag
    p += (pTarget - p) * (reduced ? 1 : 1 - Math.pow(0.003, dt));
    if (Math.abs(pTarget - p) < 0.0002) p = pTarget;
    apply();
    if (p !== pTarget) raf = requestAnimationFrame(tick);
    else last = 0;
  }
  function onScroll() {
    readScroll();
    if (!raf) raf = requestAnimationFrame(tick);
  }

  // ---------- 3D (loaded on demand) ----------
  function webglOK() {
    try {
      const c = document.createElement('canvas');
      return !!(window.WebGL2RenderingContext && c.getContext('webgl2')) || !!c.getContext('webgl');
    } catch (e) {
      return false;
    }
  }

  function ensure3D() {
    if (loading || failed) return loading;
    if (!webglOK()) {
      useFallback();
      return null;
    }
    loading = import('./listeningRoom3d.js')
      .then(({ createRoom3D }) => {
        room3d = createRoom3D({
          canvas,
          sound,
          reduced,
          onFocus: (i, rec) => setCaption(rec),
          onState: (s) => setState(s),
          onHandle: choose,
          onArmGrab: () => {
            dragUsed = true;
            playedOnce = true; // the visitor has found the arm: the cue is no longer needed
            showDragCue();
          },
          onReady: () => {
            ready3d = true;
            apply();
          },
        });
        room3d.setFraming({ width: W, height: H, scale: final.S, fx: final.fx, fy: final.fy });
        setCaption(records[0]);
        apply();
      })
      .catch((err) => {
        console.warn('[listening room] 3D unavailable, using the flat fallback.', err);
        useFallback();
      });
    return loading;
  }

  // ---------- UI ----------
  function setCaption(rec) {
    caption.innerHTML = `<span class="room__artist">${rec.artist}</span><span class="room__dash" aria-hidden="true">·</span><i class="room__album">${rec.title}</i>`;
  }

  // phase: 'placing' (a chosen record on its way to the platter) · 'ready' (on the platter, silent,
  // waiting for Play or the needle) · 'loading' (the arm going down) · 'playing' · 'paused' · 'ended'
  let phase = 'idle';
  function setState(s) {
    phase = s.phase;
    announce(s);
    if (s.phase === 'loading' || s.phase === 'playing') {
      dragUsed = true;
      playedOnce = true;
    }
    if (s.phase === 'ready' || s.phase === 'placing') placeDragCue();
    showDragCue();
  }

  // the rest of the page listens (the sticky sound toggle, soundToggle.js); the record played
  // last is remembered between visits. No track details are shown anywhere.
  function announce(s) {
    const record = records[s.index] || null;
    if (s.phase === 'playing' && record) {
      try {
        localStorage.setItem('listening-room-last', record.slug);
      } catch (e) {
        /* storage unavailable */
      }
    }
    window.dispatchEvent(new CustomEvent('turntable', { detail: { phase: s.phase, record } }));
  }

  prevBtn.addEventListener('click', () => (room3d ? room3d.prev() : fbStep(-1)));
  nextBtn.addEventListener('click', () => (room3d ? room3d.next() : fbStep(1)));
  playBtn.addEventListener('click', () => (room3d ? room3d.playFocused() : fbPlay()));
  stage.addEventListener('keydown', (e) => {
    if (!interactive) return;
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      nextBtn.click();
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      prevBtn.click();
    }
  });

  // ---------- leaving the room: a glide down to the next section ----------
  let gliding = 0;
  exitBtn.addEventListener('click', () => {
    const next = root.nextElementSibling;
    const to = root.offsetTop + root.offsetHeight;
    const from = window.scrollY;
    if (reduced) {
      window.scrollTo(0, to);
    } else {
      const dur = Math.min(1600, 700 + Math.abs(to - from) * 0.35);
      const t0 = performance.now();
      const html = document.documentElement;
      const prevBehaviour = html.style.scrollBehavior;
      html.style.scrollBehavior = 'auto';
      cancelAnimationFrame(gliding);
      const step = (now) => {
        const t = clamp((now - t0) / dur);
        window.scrollTo(0, lerp(from, to, easeInOutSine(t)));
        if (t < 1) gliding = requestAnimationFrame(step);
        else html.style.scrollBehavior = prevBehaviour;
      };
      gliding = requestAnimationFrame(step);
    }
    if (next) {
      next.setAttribute('tabindex', '-1');
      setTimeout(() => next.focus({ preventScroll: true }), reduced ? 0 : 900);
    }
  });
  // a wheel / touch during the glide hands control back to the visitor
  ['wheel', 'touchstart', 'keydown'].forEach((t) =>
    window.addEventListener(t, () => cancelAnimationFrame(gliding), { passive: true })
  );

  // ---------- fallback: no WebGL ----------
  let fbIndex = 0;
  let fallbackDisc = null;
  function useFallback() {
    if (failed) return;
    failed = true;
    ui.classList.add('is-fallback'); // no tonearm to drop by hand: the Play button shows (room.css)
    canvas.hidden = true;
    fallback.hidden = false;
    fallbackDisc = document.createElement('div');
    fallbackDisc.className = 'room__fb-wrap';
    fallbackDisc.style.transform = `scaleY(${deckPhoto.squash})`;
    fallbackDisc.innerHTML = '<img class="room__fb-disc" alt="" />';
    fallback.append(fallbackDisc);
    setCaption(records[0]);
    placeFallbackDisc();
    apply();
  }
  function placeFallbackDisc() {
    const d = topShot.fd * final.S;
    Object.assign(fallbackDisc.style, { width: `${d}px`, height: `${d}px`, left: `${final.fx - d / 2}px`, top: `${final.fy - d / 2}px` });
  }
  let fbWhoosh = null;
  function fbStep(dir) {
    choose();
    import('./whoosh.js').then(({ createWhoosh }) => (fbWhoosh ||= createWhoosh()).play(dir)).catch(() => {});
    fbIndex = (fbIndex + dir + records.length) % records.length;
    setCaption(records[fbIndex]);
  }
  // the flat fallback plays the same sound: needle, crackle, then the preview
  let fbPlaying = -1;
  let fbTimer = 0;
  const fbImg = () => fallbackDisc.firstElementChild;
  function fbPlay() {
    if (!fallbackDisc) return;
    const i = fbIndex;
    const img = fbImg();
    sound.unlock();
    sound.load(records[i]);
    setState({ phase: 'loading', index: i });
    img.src = records[i].disc;
    img.classList.add('is-on');
    img.classList.remove('is-paused');
    fbPlaying = i;
    clearTimeout(fbTimer);
    fbTimer = setTimeout(() => {
      sound.drop();
      setState({ phase: 'playing', index: i });
    }, 700);
  }
  function fbToggle() {
    if (fbPlaying < 0 || phase === 'loading') return;
    const img = fbImg();
    if (phase === 'playing') {
      sound.pause();
      img.classList.add('is-paused');
      setState({ phase: 'paused', index: fbPlaying });
    } else {
      sound.unlock();
      if (phase === 'ended') sound.seek(0);
      sound.drop({ delay: 0.45, fadeIn: 0.5 });
      img.classList.remove('is-paused');
      setState({ phase: 'playing', index: fbPlaying });
    }
  }
  sound.on('ended', () => {
    if (!failed || fbPlaying < 0) return; // the 3D scene handles its own ending
    fbImg().classList.add('is-paused');
    setState({ phase: 'ended', index: fbPlaying });
  });

  // ---------- start ----------
  measure();
  readScroll();
  p = pTarget;
  apply();
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', () => {
    measure();
    readScroll();
    p = pTarget;
    apply();
  });
  (window.requestIdleCallback || ((f) => setTimeout(f, 1500)))(() => ensure3D());

  // first visit: the room fades up, then the headline; the rest of the move loads behind it
  const html = document.documentElement;
  let started = false;
  const ready = () => {
    root.classList.add('is-revealing');
    html.classList.remove('is-intro');
    root.classList.add('is-ready');
    setTimeout(() => root.classList.remove('is-revealing'), 1600);
    if (!started) {
      started = true;
      frames?.start();
    }
  };
  if (poster.complete) ready();
  else {
    poster.addEventListener('load', ready, { once: true });
    poster.addEventListener('error', ready, { once: true });
  }
}
