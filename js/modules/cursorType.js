import { prefersReducedMotion } from './utils.js';

/*
  HOMEPAGE ONLY: the cursor, gently answered (styles: css/atelier.css, CURSOR).

  · The headlines: their words (split by motion.js, .type-word) lean away from the cursor as it
    passes: a few pixels, a slight slant, eased back when it leaves. Nothing bounces; the lines
    and the reveal stay as they are (the words move inside their lines).
  · The gold: the gold-leaf words catch the light where the cursor is, a soft, warm sheen on the
    metal (--gx/--gy/--gl on each word), never a glow around it.
  · The portrait (About): dodged as in the darkroom, a pool of light follows the cursor and the
    print draws a little closer (data-portrait, .is-lit, --px/--py).

  Mouse only (touch screens keep the page still); reduced motion keeps the light, not the
  movement. Work happens only while the cursor is near a headline and settles to rest.
*/

const HEADLINES = '.statement__text, .tracks__title, .work__title, .interlude__line, .about__intro, .about__quote';
const REACH = 190; // px: how far from a word the cursor is felt
const PUSH = 5; // px: the furthest a word moves
const SLANT = 3.5; // deg
const LIGHT = 240; // px: how far the gold catches the light

const smooth = (e0, e1, x) => {
  const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
};

export function initCursorType(root = document) {
  const fine = window.matchMedia('(hover: hover) and (pointer: fine)');
  portrait(root, fine);
  if (!fine.matches) return;

  const still = prefersReducedMotion();
  const heads = [...root.querySelectorAll(HEADLINES)];
  if (!heads.length) return;

  const state = new WeakMap(); // word → { x, y, s, l, cx, cy, w, h, gold }
  let words = []; // the words of the headline(s) in reach, with their cached geometry
  let mouse = { x: -1e4, y: -1e4 };
  let raf = 0;
  let cachedAt = 0;
  let near = [];

  const atRest = (s) => Math.abs(s.x) + Math.abs(s.y) + Math.abs(s.k) < 0.01 && s.l < 0.003;
  const measure = () => {
    cachedAt = performance.now();
    // words of a headline the cursor has left keep easing home until they are at rest
    const settling = words.filter((w) => !atRest(state.get(w)));
    words = [];
    near.forEach((h) =>
      h.querySelectorAll('.type-word').forEach((w) => {
        let s = state.get(w);
        if (!s) {
          s = { x: 0, y: 0, k: 0, l: 0, gold: !!w.closest('em') };
          state.set(w, s);
        }
        const r = w.getBoundingClientRect();
        // the rest position: without the offset currently applied
        s.cx = r.left + r.width / 2 - s.x;
        s.cy = r.top + r.height / 2 - s.y;
        s.w = r.width;
        s.h = r.height;
        s.left = r.left - s.x;
        s.top = r.top - s.y;
        words.push(w);
      })
    );
    settling.forEach((w) => !words.includes(w) && words.push(w));
  };

  const frame = () => {
    raf = 0;
    if (performance.now() - cachedAt > 260) measure(); // the lines move while they reveal
    let busy = false;
    for (const w of words) {
      const s = state.get(w);
      const dx = s.cx - mouse.x;
      const dy = s.cy - mouse.y;
      const d = Math.hypot(dx, dy) || 1;
      const f = still ? 0 : smooth(REACH, 0, d);
      const tx = (dx / d) * PUSH * f;
      const ty = (dy / d) * PUSH * 0.6 * f - f * 2;
      const tk = Math.max(-1, Math.min(1, dx / REACH)) * SLANT * f;
      const tl = s.gold ? smooth(LIGHT, 0, d) : 0;
      const e = 0.16;
      s.x += (tx - s.x) * e;
      s.y += (ty - s.y) * e;
      s.k += (tk - s.k) * e;
      s.l += (tl - s.l) * 0.12;
      const moving = Math.abs(tx - s.x) > 0.02 || Math.abs(ty - s.y) > 0.02 || Math.abs(tk - s.k) > 0.01 || Math.abs(tl - s.l) > 0.003;
      if (moving) busy = true;
      if (!still) w.style.transform = Math.abs(s.x) + Math.abs(s.y) + Math.abs(s.k) < 0.01 ? '' : `translate3d(${s.x.toFixed(2)}px, ${s.y.toFixed(2)}px, 0) skewX(${(-s.k).toFixed(2)}deg)`;
      if (s.gold) {
        w.style.setProperty('--gx', `${(mouse.x - s.left).toFixed(1)}px`);
        w.style.setProperty('--gy', `${(mouse.y - s.top).toFixed(1)}px`);
        w.style.setProperty('--gl', s.l.toFixed(3));
      }
    }
    if (busy) raf = requestAnimationFrame(frame);
  };
  const kick = () => {
    if (!raf) raf = requestAnimationFrame(frame);
  };

  const inReach = (h) => {
    const r = h.getBoundingClientRect();
    return mouse.x > r.left - REACH && mouse.x < r.right + REACH && mouse.y > r.top - REACH && mouse.y < r.bottom + REACH;
  };
  const refresh = () => {
    const now = heads.filter(inReach);
    const changed = now.length !== near.length || now.some((h, i) => h !== near[i]);
    // the words of a headline the cursor has left still ease home
    if (changed) {
      near = now;
      measure();
    }
    if (words.length) kick();
  };

  window.addEventListener(
    'pointermove',
    (e) => {
      if (e.pointerType !== 'mouse') return;
      mouse = { x: e.clientX, y: e.clientY };
      refresh();
    },
    { passive: true }
  );
  // scrolling moves the words under a still cursor
  window.addEventListener('scroll', () => words.length && refresh(), { passive: true });
  document.documentElement.addEventListener('mouseleave', () => {
    mouse = { x: -1e4, y: -1e4 };
    kick();
  });
}

/** the About portrait: a pool of light under the cursor, the print a little closer */
function portrait(root, fine) {
  const frame = root.querySelector('[data-portrait]');
  if (!frame || !fine.matches) return;
  let raf = 0;
  let pos = { x: 50, y: 40 };
  frame.addEventListener('pointerenter', (e) => {
    if (e.pointerType === 'mouse') frame.classList.add('is-lit');
  });
  frame.addEventListener('pointerleave', () => frame.classList.remove('is-lit'));
  frame.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return;
    const r = frame.getBoundingClientRect();
    pos = { x: ((e.clientX - r.left) / r.width) * 100, y: ((e.clientY - r.top) / r.height) * 100 };
    if (!raf)
      raf = requestAnimationFrame(() => {
        raf = 0;
        frame.style.setProperty('--px', `${pos.x.toFixed(1)}%`);
        frame.style.setProperty('--py', `${pos.y.toFixed(1)}%`);
      });
  });
}
