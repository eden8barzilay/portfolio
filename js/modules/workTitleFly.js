import { prefersReducedMotion } from './utils.js';

/*
  "Selected work", carried into place by the scroll (2026-12-07).

  The entrance (2026-12-07, third pass): as the page turns burgundy under the television stack, the
  whole phrase pops in as one: from transparent and a little small (0.8x) it fades up and grows,
  overshoots by a hair (about 3 %) and settles at its centred size (up to 1.15x), with a slight
  rise. Both words always move together: only the heading as a whole is scaled and faded.
  It rises just beneath the stack; once the
  stack has gone up past it, the heading holds in the lower half of the screen (70 %) while
  its band scrolls up under it, and eases to its own size and across to the left. Then its place in
  the band arrives beneath it, and from there it simply scrolls with the page, exactly where it
  always was. (Its line reveal in motion.js is off: data-reveal-self.)

  The TV stack recedes (2026-12-07): from the moment the heading begins to appear, the whole stack
  goes gradually out of focus with the scroll, up to BLUR_MAX px once the heading holds, and comes
  back into focus scrolling up. Only a blur: its size, place and opacity never change, and at rest
  (above the moment) it has no filter at all, so the screens' blended light is exactly as before.

  Everything is a pure function of the scroll position (no timers, no pinning, no locking), so it
  follows the scroll at any speed and plays backwards when scrolling up. Only a transform on the
  heading changes: the band, the projects and the layout are untouched.
  Reduced motion: the heading stays in its place.
*/

const HOLD = 0.7; // where it holds, of the screen's height (in the lower half; was 0.6, then 0.66)
const ENTER_AT = 0.79; // the entrance starts when the band's top is here, with the burgundy (0.78)
const ENTER_LEN = 0.42; // and takes this much scroll, in screen heights
const BLUR_MAX = 9; // px, the TV stack at its most out of focus
const BLUR_LEN = 0.75; // the scroll over which it blurs, in screen heights (from the entrance's start)
const GAP = 0.06; // space between the stack and the heading, in screen heights
const K = 36; // softness of the turns between rising, holding and scrolling on, in px

const smax = (a, b) => (Math.abs(a - b) > 12 * K ? Math.max(a, b) : K * Math.log(Math.exp(a / K) + Math.exp(b / K)));
const smin = (a, b) => -smax(-a, -b);
const outCubic = (t) => 1 - Math.pow(1 - Math.min(1, Math.max(0, t)), 3);
const BACK = 2.6; // the pop's overshoot
const backOut = (t) => 1 + (BACK + 1) * Math.pow(t - 1, 3) + BACK * Math.pow(t - 1, 2);
const smooth = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));

export function initWorkTitleFly(root = document) {
  const head = root.querySelector('[data-title-fly]');
  const title = head?.querySelector('.work__title');
  const tv = root.querySelector('.tv');
  const stack = tv?.querySelector('.tv__set');
  let lastBlur = -1;
  const blurStack = (px) => {
    if (!stack) return;
    const v = Math.round(px * 20) / 20;
    if (v === lastBlur) return;
    lastBlur = v;
    stack.style.filter = v > 0 ? `blur(${v}px)` : '';
  };
  if (!head || !title || prefersReducedMotion()) return;

  head.classList.add('has-fly');
  const pageTop = (el) => {
    let y = 0;
    for (let e = el; e; e = e.offsetParent) y += e.offsetTop;
    return y;
  };
  const pageLeft = (el) => {
    let x = 0;
    for (let e = el; e; e = e.offsetParent) x += e.offsetLeft;
    return x;
  };

  // where the words themselves sit inside the heading box (the box is wider than the text)
  let textLeft = 0;
  let textW = 0;
  const measureText = () => {
    const prev = title.style.transform;
    title.style.transform = 'none';
    const box = title.getBoundingClientRect();
    let l = Infinity;
    let r = -Infinity;
    const walk = document.createTreeWalker(title, NodeFilter.SHOW_TEXT);
    const range = document.createRange();
    for (let n = walk.nextNode(); n; n = walk.nextNode()) {
      if (!n.textContent.trim()) continue;
      range.selectNodeContents(n);
      for (const rc of range.getClientRects()) {
        l = Math.min(l, rc.left);
        r = Math.max(r, rc.right);
      }
    }
    title.style.transform = prev;
    if (l < r) {
      textLeft = l - box.left;
      textW = r - l;
    } else {
      textLeft = 0;
      textW = title.offsetWidth;
    }
    title.style.transformOrigin = `${(textLeft + textW / 2).toFixed(1)}px 50%`;
  };

  let on = false;
  const update = () => {
    frame = 0;
    const H = window.innerHeight;
    const W = document.documentElement.clientWidth;
    const s = window.scrollY;
    const half = title.offsetHeight / 2;
    const rest = pageTop(title) + half - s; // the heading's own place, on screen (centre)
    const below = tv ? pageTop(tv) + tv.offsetHeight - s + GAP * H + half : rest; // just under the stack
    const mid = H * HOLD;
    // the stack goes out of focus as the heading arrives (a pure function of the scroll: reversible)
    const headTop = pageTop(head) - s;
    blurStack(BLUR_MAX * smooth((ENTER_AT * H - headTop) / (BLUR_LEN * H)));

    // far from the moment: the heading is simply where it is
    if (rest < mid - 6 * K || below > H * 1.6) {
      if (on) {
        title.style.transform = '';
        enter(1);
        title.classList.remove('is-flying');
        on = false;
      }
      return;
    }

    // rising under the stack -> holding at the middle -> scrolling on in its place
    const y = smax(below, smin(mid, rest));
    // across and down to size while it holds (from when the stack clears the middle to when its place arrives)
    const holdLen = Math.max(1, rest - below);
    // (it stays centred for the first fifth of the hold, so the centred heading has its moment)
    const q = smooth((mid - below - holdLen * 0.2) / (holdLen * 0.8));
    const restX = pageLeft(title) + textLeft + textW / 2;
    const dx = (W / 2 - restX) * (1 - q);
    const big = Math.min(1.15, (W * 0.92) / Math.max(1, textW));
    // the entrance: the phrase pops in as one (fades up, grows, overshoots a hair, settles)
    const a = Math.min(1, Math.max(0, (ENTER_AT * H - (pageTop(head) - s)) / (ENTER_LEN * H)));
    enter(a);
    const pop = 0.8 + 0.2 * backOut(a);
    const rise = (1 - outCubic(a)) * 22;
    const k = (1 + (Math.max(1, big) - 1) * (1 - q)) * pop;
    title.style.transform = `translate(${dx.toFixed(2)}px, ${(y - rest + rise).toFixed(2)}px) scale(${k.toFixed(4)})`;
    if (!on) {
      title.classList.add('is-flying');
      on = true;
    }
  };

  // the heading fades as one piece (its words are never moved apart)
  let lastA = -1;
  function enter(a) {
    if (Math.abs(a - lastA) < 0.0005) return;
    lastA = a;
    title.style.opacity = a >= 1 ? '' : smooth(Math.min(1, a * 2.2)).toFixed(3);
  }

  let frame = 0;
  const request = () => {
    if (!frame) frame = requestAnimationFrame(update);
  };
  const refresh = () => {
    measureText();
    request();
  };

  window.addEventListener('scroll', request, { passive: true });
  window.addEventListener('resize', refresh);
  window.addEventListener('load', refresh);
  document.fonts?.ready.then(() => requestAnimationFrame(refresh));
  if (window.ResizeObserver) new ResizeObserver(refresh).observe(title);
  refresh();
}
