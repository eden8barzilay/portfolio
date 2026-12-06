/*
  Horizontal, panel-by-panel navigation for a native scroll-snap track.
  - Trackpad horizontal swipes and touch swipes: native scrolling + snap.
  - Vertical mouse wheel / vertical trackpad gestures: one panel per gesture.
  - Mouse drag, prev/next buttons, section markers, keyboard.
  - Reduced motion: instant jumps instead of smooth scrolling.
*/
import { prefersReducedMotion } from './utils.js';

const pad = (n) => String(n).padStart(2, '0');

function canScrollY(el, dy) {
  if (!el || el.scrollHeight <= el.clientHeight + 1) return false;
  const oy = getComputedStyle(el).overflowY;
  if (oy !== 'auto' && oy !== 'scroll') return false;
  return dy > 0 ? el.scrollTop + el.clientHeight < el.scrollHeight - 1 : el.scrollTop > 0;
}

/** True if `from` or an ancestor up to (and including) its panel can scroll vertically in that direction. */
function innerCanScrollY(from, dy) {
  for (let el = from; el && el.nodeType === 1; el = el.parentElement) {
    if (canScrollY(el, dy)) return true;
    if (el.hasAttribute('data-panel')) break;
  }
  return false;
}

export function initHorizontalCase({ track, hud, titles }) {
  const panels = Array.from(track.querySelectorAll('[data-panel]'));
  const total = panels.length;
  const prevBtn = hud.querySelector('[data-prev]');
  const nextBtn = hud.querySelector('[data-next]');
  const countEl = hud.querySelector('[data-count]');
  const progressEl = hud.querySelector('[data-progress]');
  const liveEl = hud.querySelector('[data-live]');
  const markers = Array.from(hud.querySelectorAll('[data-marker]')).map((b) => ({ el: b, i: Number(b.dataset.marker) }));

  let current = -1;

  const behavior = () => (prefersReducedMotion() ? 'auto' : 'smooth');
  const indexFromScroll = () => {
    const w = track.clientWidth || 1;
    return Math.max(0, Math.min(total - 1, Math.round(track.scrollLeft / w)));
  };

  function goTo(i, { announce = true } = {}) {
    const target = Math.max(0, Math.min(total - 1, i));
    // Long jumps (Home/End, distant markers) cut instead of sliding through every panel.
    const far = Math.abs(target - indexFromScroll()) > 2;
    track.scrollTo({ left: panels[target].offsetLeft, behavior: far ? 'auto' : behavior() });
    if (announce && liveEl) liveEl.textContent = `${titles[target]}, panel ${target + 1} of ${total}`;
  }
  const step = (dir) => goTo(indexFromScroll() + dir);

  /* ---------- State / HUD ---------- */
  function update() {
    const max = track.scrollWidth - track.clientWidth;
    const p = max > 0 ? track.scrollLeft / max : 0;
    progressEl.style.transform = `scaleX(${Math.max(0.02, p)})`;

    const i = indexFromScroll();
    if (i === current) return;
    current = i;
    countEl.textContent = pad(i + 1);
    prevBtn.disabled = i === 0;
    nextBtn.disabled = i === total - 1;

    let active = markers[0];
    markers.forEach((mk) => {
      if (mk.i <= i) active = mk;
    });
    markers.forEach((mk) => {
      const on = mk === active;
      mk.el.classList.toggle('is-active', on);
      if (on) mk.el.setAttribute('aria-current', 'step');
      else mk.el.removeAttribute('aria-current');
    });

    panels.forEach((p, k) => p.classList.toggle('is-current', k === i));

    const id = panels[i].id;
    if (id && history.replaceState) history.replaceState(null, '', i === 0 ? location.pathname : `#${id}`);
  }

  let ticking = false;
  track.addEventListener(
    'scroll',
    () => {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(() => {
        ticking = false;
        update();
      });
    },
    { passive: true }
  );

  /* ---------- Buttons & markers ---------- */
  prevBtn.addEventListener('click', () => step(-1));
  nextBtn.addEventListener('click', () => step(1));
  document.addEventListener('click', (e) => {
    const t = e.target.closest('[data-goto]');
    if (t) goTo(Number(t.dataset.goto));
  });

  /* ---------- Wheel: vertical intent becomes one panel step ---------- */
  let lastWheel = 0;
  let lockedAt = -Infinity;
  let accum = 0;
  track.addEventListener(
    'wheel',
    (e) => {
      if (e.ctrlKey) return; // pinch-zoom
      let dy = e.deltaY;
      const dx = e.deltaX;
      if (Math.abs(dx) >= Math.abs(dy)) return; // horizontal trackpad swipe: native
      if (innerCanScrollY(e.target, dy)) return; // tall panel content scrolls first
      e.preventDefault();
      if (e.deltaMode === 1) dy *= 40;
      else if (e.deltaMode === 2) dy *= track.clientHeight;

      const now = performance.now();
      const gap = now - lastWheel;
      lastWheel = now;
      if (gap > 300) accum = 0;
      // Ignore the rest of a gesture (incl. trackpad inertia) after a step.
      if (now - lockedAt < 450 || (gap < 160 && now - lockedAt < 1400)) return;

      accum += dy;
      if (Math.abs(accum) < 24) return;
      step(accum > 0 ? 1 : -1);
      accum = 0;
      lockedAt = now;
    },
    { passive: false }
  );

  /* ---------- Mouse drag ---------- */
  let drag = null;
  track.addEventListener('pointerdown', (e) => {
    if (e.pointerType !== 'mouse' || e.button !== 0) return;
    if (e.target.closest('a, button, input, video[controls], .no-drag')) return;
    drag = { x: e.clientX, left: track.scrollLeft, start: indexFromScroll(), moved: false, id: e.pointerId };
  });
  track.addEventListener('pointermove', (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const dx = e.clientX - drag.x;
    if (!drag.moved && Math.abs(dx) < 6) return;
    if (!drag.moved) {
      drag.moved = true;
      track.classList.add('is-dragging');
      track.setPointerCapture(e.pointerId);
    }
    track.scrollLeft = drag.left - dx;
  });
  const endDrag = (e) => {
    if (!drag || (e && e.pointerId !== drag.id)) return;
    const d = drag;
    drag = null;
    if (!d.moved) return;
    const dx = track.scrollLeft - d.left;
    const w = track.clientWidth;
    let target = d.start;
    if (Math.abs(dx) > Math.min(120, w * 0.12)) target = d.start + (dx > 0 ? 1 : -1);
    // Restore snapping only after the jump starts, so it doesn't fight the drag.
    track.classList.remove('is-dragging');
    goTo(target, { announce: false });
    // Swallow the click that follows a drag (and only that one).
    const swallow = (ev) => {
      ev.preventDefault();
      ev.stopPropagation();
    };
    track.addEventListener('click', swallow, { capture: true, once: true });
    setTimeout(() => track.removeEventListener('click', swallow, true), 50);
  };
  track.addEventListener('pointerup', endDrag);
  track.addEventListener('pointercancel', endDrag);
  track.addEventListener('dragstart', (e) => e.preventDefault());

  /* ---------- Keyboard ---------- */
  document.addEventListener('keydown', (e) => {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    const tag = e.target.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || e.target.isContentEditable) return;
    if (document.body.classList.contains('is-locked')) return; // mobile menu open
    const panel = panels[indexFromScroll()];
    let dir = 0;
    switch (e.key) {
      case 'ArrowRight':
      case 'PageDown':
        dir = 1;
        break;
      case 'ArrowLeft':
      case 'PageUp':
        dir = -1;
        break;
      case 'ArrowDown':
        if (canScrollY(panel, 1) || canScrollY(panel.querySelector('.panel__text'), 1)) return;
        dir = 1;
        break;
      case 'ArrowUp':
        if (canScrollY(panel, -1) || canScrollY(panel.querySelector('.panel__text'), -1)) return;
        dir = -1;
        break;
      case ' ':
        if (tag === 'BUTTON' || tag === 'A' || tag === 'VIDEO') return;
        dir = e.shiftKey ? -1 : 1;
        break;
      case 'Home':
        e.preventDefault();
        goTo(0);
        return;
      case 'End':
        e.preventDefault();
        goTo(total - 1);
        return;
      default:
        return;
    }
    if (tag === 'VIDEO' && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) return; // seeking
    e.preventDefault();
    step(dir);
  });

  /* ---------- Keep the current panel on resize ---------- */
  let resizeTimer;
  window.addEventListener('resize', () => {
    const keep = current;
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      if (keep >= 0) track.scrollTo({ left: panels[keep].offsetLeft, behavior: 'auto' });
      update();
    }, 120);
  });

  /* ---------- Deep link ---------- */
  const start = location.hash ? panels.findIndex((p) => `#${p.id}` === location.hash) : -1;
  if (start > 0) track.scrollTo({ left: panels[start].offsetLeft, behavior: 'auto' });
  update();

  return { goTo };
}
