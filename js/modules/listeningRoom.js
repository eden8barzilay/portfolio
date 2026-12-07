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
    0.81 – 0.86  the collection is interactive; "Pick a record, any record.", "Drag to browse" and
                 "Drag" come up with the scroll (fully visible at 0.86)
    0.87 – 1.55  the scroll presents the records: every record comes to the front in turn
                 (BROWSE, a third of a screen each; they ease at the front without ever stopping)
    1.55 – 1.62  a short stretch to browse in at the last record
    1.62         the end of the track: the stage scrolls away with the page

  The records (2026-12-07, second pass): the camera keeps its pace (p 0 – 0.81 takes the same
  scroll as always: 3.8 screens, 3 on a phone) and the track ends just after the collection is
  complete, all the albums up and both instructions fully visible (p 0.86), plus a short stretch
  to browse in (to 0.91): from there the page simply scrolls on (css/room.css sets the length to match). The scroll
  no longer turns the records one by one (that held visitors in the room long after everything
  was on screen); dragging, clicking and a sideways swipe browse as before. With a mouse wheel or
  trackpad a fast fling is eased from the moment the albums start to rise until the collection is
  complete (never faster than VMAX screens a second), so the reveal cannot be skipped; this applies
  only once the collection is loaded and only going down, and it ends the moment everything is up.
  "Continue exploring" still glides straight on. The collection loads in the background from the start.

  The records (2026-12-07, third pass, a guided browse): after the collection is complete, the stage
  stays pinned while the scroll turns the records past the front one by one (absolute: the same
  scroll position always shows the same record, so scrolling back returns to them), the name of
  each under it. The wheel guard now runs to the last record, at a gentler pace through the
  browse (VMAX_BROWSE), so a fling still moves the records, steadily, and is never dropped or
  frozen. Only then does the page move on. css/room.css sets the length from --room-p (P_END).

  One interaction is enough (2026-12-07, fourth pass): the guided browse holds the stage only until
  the visitor has done one meaningful thing in the room: chosen a record (one click places it on
  the platter), taken the tonearm, or pressed Play. At that moment the room lets go (unlock): the
  track is cut short right where the visitor is (--room-p shrinks to the current progress; the
  scroll position and the picture stay exactly where they are, as progress is measured from the
  top of the track), the wheel guard ends and the scroll stops turning the records. The next scroll
  down carries the stage away to the next section.
*/

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => {
  const t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const easeInOutSine = (t) => -(Math.cos(Math.PI * t) - 1) / 2;

const MOVE = [0.02, 0.66];
const P_ROOM = 0.81; // the collection opens; the scroll after it belongs to the records
// the end of the track: the collection complete (0.86), then a short stretch to browse in (about
// a fifth of a screen, one ordinary wheel gesture; 2026-12-07, was 0.875, then 0.97) before the page
// goes on. Distance, never a timer.
const UI_IN = [0.81, 0.86]; // the instructions come up with the scroll; complete at 0.86
// the guided browse: the scroll turns the records past the front, every record once
const BROWSE_FROM = 0.87;
const BROWSE_STEP = 0.068; // per record: a third of a screen (a quarter on a phone)
const BROWSE_STEPS = records.length - 1; // from the first record to the last
const BROWSE_TO = BROWSE_FROM + BROWSE_STEPS * BROWSE_STEP;
// the records slow at the front and speed between: 0 would be an even pace, 1 a full stop (never)
const DETENT = 0.6;
const P_END = BROWSE_TO + 0.07; // then a third of a screen at the last record before the page goes on
const GUARD_FROM = 0.72; // the wheel is eased from here (the albums begin to rise)…
const GUARD_TO = BROWSE_TO; // …to the last record at the front
const browseOffset = (pp) => {
  const x = clamp((pp - BROWSE_FROM) / BROWSE_STEP, 0, BROWSE_STEPS);
  return x - (DETENT * Math.sin(2 * Math.PI * x)) / (2 * Math.PI);
};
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
  // scroll share q → progress p: one even pace, from the wide room to the complete collection
  let pEnd = P_END; // the end of the track; cut short once the visitor has interacted (unlock)
  const pOf = (q) => q * pEnd;
  const qOf = (pp) => pp / pEnd;
  let room3d = null;
  let ready3d = false;
  let loading = null;
  let interactive = false;
  let failed = false;
  let lastOff = 0; // the records turned by the scroll, as last handed to the collection
  let fbOff = 0;
  root.style.setProperty('--room-p', P_END.toFixed(4)); // the length of the track (css/room.css)

  // One meaningful interaction (a record chosen, the arm taken, Play) releases the room at once.
  // Progress is measured from the top of the track at a fixed rate (the track's length is
  // 100svh + pEnd x a fixed number of screens, css/room.css), so cutting the track short to the
  // current progress moves nothing on screen: it only removes what lay ahead.
  let unlocked = false;
  function unlock() {
    if (unlocked) return;
    unlocked = true;
    // a guided glide under way stops where it is (it would carry the page on by itself)
    wTarget = null;
    wLast = 0;
    cancelAnimationFrame(wRaf);
    wRaf = 0;
    readScroll();
    pEnd = Math.min(P_END, Math.max(pTarget, P_ROOM) + 0.004);
    root.style.setProperty('--room-p', pEnd.toFixed(4));
    readScroll();
    window.ScrollTrigger?.refresh(); // the sections below have moved up
  }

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
    if ((phase === 'ready' || onDeck) && room3d && cueOffset) {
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
    // (2026-12-07) with a record on the turntable, "Drag" shows exactly while the needle is parked
    // on its rest beside the record, ready to be taken; it goes as soon as the arm leaves the rest
    // (playing, paused over the record, or in the hand) and comes back when the arm is home again,
    // through every change of record. followNeedle checks the arm on every frame.
    const deck = live && onDeck;
    const resting = deck && room3d.armResting;
    if (waiting || resting) placeDragCue();
    dragCue?.classList.toggle('is-on', live && (first || resting));
    followNeedle(deck);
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
    const nowInteractive = p > P_ROOM && ((room3d && ready3d) || failed);
    if (nowInteractive !== interactive) {
      interactive = nowInteractive;
      ui.classList.toggle('is-on', interactive);
      ui.inert = !interactive;
    }
    // the instructions follow the scroll (both ways), complete at UI_IN[1], before the track ends
    ui.style.opacity = interactive && !reduced ? smooth(UI_IN[0], UI_IN[1], p).toFixed(3) : '';
    // the guided browse: the scroll turns the records; each one's name shows as it comes forward
    const off = browseOffset(p);
    // (once the visitor has interacted the scroll no longer turns the records: the row stays
    // where the visitor left it, with the chosen record going onto the platter)
    if (unlocked) {
      // nothing to turn
    } else if (room3d && ready3d && Math.abs(off - lastOff) > 1e-4) {
      lastOff = off;
      room3d.browseTo(off);
    } else if (failed && Math.round(off) !== fbOff) {
      fbStep(Math.round(off) - fbOff, true);
      fbOff = Math.round(off);
    }
    ui.classList.toggle('is-browsing', interactive && p >= BROWSE_FROM);
    showDragCue();
    if (failed) fallback.style.opacity = show.toFixed(3);

    const r = root.getBoundingClientRect();
    // the Deezer credit shows with the open collection (and, once a record is on, everywhere)
    soundUI.setRoom(interactive && r.bottom > H * 0.5);
    room3d?.setActive(show > 0 && r.bottom > 0 && r.top < H);
    if (p > 0.15) ensure3D();
  }

  // ---------- the reveal cannot be flung past (mouse wheel / trackpad) ----------
  // Scrolling down from the moment the albums begin to rise until the collection is complete (all
  // up, the instructions fully visible), and only once the collection is loaded (never while
  // anything is still loading: there the browser scrolls as ever), wheel scrolling is carried out
  // here: the same distance, eased, never faster than VMAX screens a second. That stretch is under a
  // screen long, so it costs at most about half a second. Slow frames never slow it (it moves by the
  // time that has passed). Scrolling up, and everything after the collection is complete (the short
  // browsing stretch and the way on), is the browser's own.
  const VMAX = 1.3;
  const VMAX_BROWSE = 0.8; // through the records: about two and a half records a second at most
  let wTarget = null;
  let wPos = 0;
  let wRaf = 0;
  let wLast = 0;
  // the guarded stretch, in page px: from the albums beginning to rise to the moment the collection
  // is complete, and on through the guided browse to the last record (GUARD_TO; 2026-12-07, third
  // pass: VMAX_BROWSE through the records). After that the wheel is the browser's own again, so the
  // short stretch at the last record and the way on are never slowed.
  function guardWindow() {
    const len = root.offsetHeight - H;
    return [root.offsetTop + qOf(GUARD_FROM) * len, root.offsetTop + qOf(GUARD_TO) * len];
  }
  // a wheel movement from y by dy that would touch the stretch (one hard flick can be well over a
  // screen, so where it would land counts, not only where the page is)
  function inCollection(y, dy) {
    if (unlocked || !room3d || !ready3d) return false; // loaded: the albums can rise; released: free
    const [a, b] = guardWindow();
    return Math.max(y, y + dy) >= a - 2 && Math.min(y, y + dy) < b - 1;
  }
  function wheelStep(now) {
    wRaf = 0;
    const dt = Math.min(0.12, wLast ? (now - wLast) / 1000 : 0.016);
    wLast = now;
    if (Math.abs(window.scrollY - wPos) > 3) {
      // moved by something else (scrollbar, keys, a touch): hand straight back, never pull back
      wTarget = null;
      wLast = 0;
      return;
    }
    const diff = wTarget - wPos;
    if (Math.abs(diff) < 0.5) {
      wTarget = null;
      wLast = 0;
      return;
    }
    // the steady pace holds through the stretch; before and after it the glide runs free
    const [ga, gb] = guardWindow();
    const inside = wPos >= ga - 1 && wPos < gb - 1 && room3d && ready3d;
    const browsing = wPos >= root.offsetTop + qOf(BROWSE_FROM) * (root.offsetHeight - H) - 1;
    const vmax = (inside ? (browsing ? VMAX_BROWSE : VMAX) : 8) * H * dt;
    let next = wPos + (clamp(diff * (1 - Math.pow(0.004, dt)), -vmax, vmax) || Math.sign(diff) * 0.5);
    // The release: a glide going down leaves the stretch only once the collection is complete on
    // screen (the albums up, the instructions fully visible). The camera eases a little behind the
    // scroll, so a fast fling can reach the end first: it waits there the moment it takes the
    // picture to catch up (a fraction of a second; scrolling at an ordinary pace never meets it).
    const complete = unlocked || (interactive && p >= GUARD_TO - 0.003);
    if (diff > 0 && wPos < gb - 1 && next >= gb - 1 && room3d && ready3d && !complete) next = gb - 2;
    wPos = next;
    window.scrollTo({ top: wPos, behavior: 'instant' });
    wRaf = requestAnimationFrame(wheelStep);
  }
  window.addEventListener(
    'wheel',
    (e) => {
      if (reduced || e.defaultPrevented || e.ctrlKey || !H) return;
      const unit = e.deltaMode === 1 ? 33 : e.deltaMode === 2 ? H : 1;
      const dy = e.deltaY * unit;
      if (Math.abs(e.deltaX * unit) > Math.abs(dy)) return;
      // Only scrolling down through the reveal, before the collection is complete, is eased.
      // Scrolling up, and everything once the collection is complete, is the browser's own: a glide
      // under way stops and the browser takes this event as it is (2026-12-07).
      const complete = unlocked || (interactive && p >= GUARD_TO - 0.003);
      if (dy <= 0 || complete || (wTarget === null && !inCollection(window.scrollY, dy))) {
        if (wTarget !== null && (dy <= 0 || complete)) {
          wTarget = null;
          wLast = 0;
          cancelAnimationFrame(wRaf);
          wRaf = 0;
        }
        return;
      }
      e.preventDefault();
      cancelAnimationFrame(gliding);
      if (wTarget === null) wPos = wTarget = window.scrollY;
      const max = document.documentElement.scrollHeight - window.innerHeight;
      // a hard fling queues at most about a screen past the stretch's start (the way to it is not lost)
      const [ga] = guardWindow();
      const edge = Math.max(0, ga - wPos);
      const q = H + edge;
      wTarget = clamp(clamp(wTarget + dy, wPos - q, wPos + q), 0, max);
      if (!wRaf) wRaf = requestAnimationFrame(wheelStep);
    },
    { passive: false }
  );

  // ---------- scroll, eased ----------
  let raf = 0;
  let last = 0;
  function readScroll() {
    const r = root.getBoundingClientRect();
    pTarget = pOf(clamp(-r.top / Math.max(1, root.offsetHeight - H)));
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
          onPick: unlock, // a record chosen (one click): the room lets go at once
          onArmGrab: () => {
            unlock(); // the turntable used: the room lets go at once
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
  // a record is on the turntable (kept through 'placing' while one record replaces another)
  let onDeck = false;
  // while a record is down, the cue watches the arm: on while it rests, following the needle
  let followRaf = 0;
  function followNeedle(on) {
    if (!on) {
      cancelAnimationFrame(followRaf);
      followRaf = 0;
      return;
    }
    if (followRaf) return;
    const step = () => {
      followRaf = onDeck && interactive ? requestAnimationFrame(step) : 0;
      if (!followRaf) return;
      const resting = room3d.armResting;
      if (resting !== dragCue.classList.contains('is-on')) dragCue.classList.toggle('is-on', resting);
      if (resting) placeDragCue();
    };
    followRaf = requestAnimationFrame(step);
  }
  function setState(s) {
    phase = s.phase;
    if (phase === 'idle') onDeck = false;
    else if (phase !== 'placing') onDeck = true;
    announce(s);
    // a record chosen or played (the 3D scene, Play, or the flat fallback): the room lets go
    if (s.phase === 'placing' || s.phase === 'loading' || s.phase === 'playing') unlock();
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
  function fbStep(dir, byScroll = false) {
    if (!byScroll) {
      choose();
      import('./whoosh.js').then(({ createWhoosh }) => (fbWhoosh ||= createWhoosh()).play(Math.sign(dir))).catch(() => {});
    }
    fbIndex = (((fbIndex + dir) % records.length) + records.length) % records.length;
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
  // the collection loads in the background from the start (Three.js, the covers, the discs, the
  // arm; the scene is compiled and its textures uploaded a piece per idle moment), so it is ready
  // long before the camera reaches the turntable: at the first idle moment, at the latest after
  // two seconds, or at the first scroll, whichever comes first
  const early = () => ensure3D();
  if (window.requestIdleCallback) requestIdleCallback(early, { timeout: 2000 });
  else setTimeout(early, 1200);
  window.addEventListener('scroll', early, { once: true, passive: true });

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
