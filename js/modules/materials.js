/*
  A collection of materials (caseStudy.js materialsBlock, THE ALCHEMIST textures, 2026-12-06).
  - The pieces drift a little with the pointer, each by its own depth, so the field feels layered.
  - Hovering one brings it forward and quiets the others (CSS).
  - Clicking one opens it large at its own proportions, growing out of where it lay; from there
    the arrows (buttons or keys) move through the collection, Escape or Close returns to the field.
  Reduced motion: no drift, no grow animation (a simple fade).
*/
import { prefersReducedMotion } from './utils.js';

export function initMaterials(root) {
  root.querySelectorAll('[data-materials]').forEach(setup);
}

function setup(el) {
  const field = el.querySelector('.mat__field');
  const items = Array.from(el.querySelectorAll('.mat__item'));
  const focus = el.querySelector('[data-mat-focus]');
  const big = focus.querySelector('.mat__big');
  const nameEl = focus.querySelector('[data-mat-name]');
  const countEl = focus.querySelector('[data-mat-count]');
  const closeBtn = focus.querySelector('[data-mat-close]');
  let data = [];
  try {
    data = JSON.parse(el.querySelector('[data-mat-data]').textContent);
  } catch {
    return;
  }
  const n = data.length;
  let current = -1;
  let opener = null;

  /* ---------- Drift ---------- */
  let raf = 0;
  let tx = 0;
  let ty = 0;
  let cx = 0;
  let cy = 0;
  const tick = () => {
    cx += (tx - cx) * 0.08;
    cy += (ty - cy) * 0.08;
    field.style.setProperty('--px', cx.toFixed(4));
    field.style.setProperty('--py', cy.toFixed(4));
    raf = Math.abs(tx - cx) + Math.abs(ty - cy) > 0.001 ? requestAnimationFrame(tick) : 0;
  };
  const aim = (x, y) => {
    tx = x;
    ty = y;
    if (!raf) raf = requestAnimationFrame(tick);
  };
  if (!prefersReducedMotion() && matchMedia('(hover: hover)').matches) {
    el.addEventListener('pointermove', (e) => {
      const r = el.getBoundingClientRect();
      aim((e.clientX - r.left) / r.width - 0.5, (e.clientY - r.top) / r.height - 0.5);
    });
    el.addEventListener('pointerleave', () => aim(0, 0));
  }

  /* ---------- Focus view ---------- */
  function show(i, from) {
    current = (i + n) % n;
    const d = data[current];
    big.src = d.src;
    big.alt = d.alt;
    big.width = d.w;
    big.height = d.h;
    big.style.setProperty('--ar', (d.w / d.h).toFixed(4));
    nameEl.textContent = d.name;
    countEl.textContent = `${current + 1} / ${n}`;
    items.forEach((it, k) => it.classList.toggle('is-current', k === current));
    if (from && !prefersReducedMotion()) grow(from);
  }

  // The large image grows out of the thumbnail's place (FLIP), or crossfades when moving between pieces.
  function grow(from) {
    const a = from.getBoundingClientRect();
    const b = big.getBoundingClientRect();
    if (!b.width || !a.width) return;
    const sx = a.width / b.width;
    const sy = a.height / b.height;
    const dx = a.left + a.width / 2 - (b.left + b.width / 2);
    const dy = a.top + a.height / 2 - (b.top + b.height / 2);
    big.animate(
      [
        { transform: `translate(${dx}px, ${dy}px) scale(${sx}, ${sy})`, opacity: 0.6 },
        { transform: 'none', opacity: 1 },
      ],
      { duration: 650, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' }
    );
  }

  function open(i, btn) {
    opener = btn;
    focus.hidden = false;
    el.classList.add('is-focused');
    show(i, btn);
    closeBtn.focus({ preventScroll: true });
  }

  function close() {
    if (focus.hidden) return;
    const back = items[current]?.querySelector('.mat__btn');
    el.classList.remove('is-focused');
    items.forEach((it) => it.classList.remove('is-current'));
    if (!prefersReducedMotion() && back) {
      const a = back.getBoundingClientRect();
      const b = big.getBoundingClientRect();
      if (a.width && b.width) {
        const anim = big.animate(
          [
            { transform: 'none', opacity: 1 },
            {
              transform: `translate(${a.left + a.width / 2 - (b.left + b.width / 2)}px, ${a.top + a.height / 2 - (b.top + b.height / 2)}px) scale(${a.width / b.width}, ${a.height / b.height})`,
              opacity: 0.4,
            },
          ],
          { duration: 450, easing: 'cubic-bezier(0.4, 0, 0.2, 1)' }
        );
        anim.onfinish = () => (focus.hidden = true);
      } else focus.hidden = true;
    } else focus.hidden = true;
    (back || opener)?.focus({ preventScroll: true });
    current = -1;
  }

  const step = (dir) => {
    show(current + dir);
    if (!prefersReducedMotion()) big.animate([{ opacity: 0, transform: `translateX(${dir * 24}px)` }, { opacity: 1, transform: 'none' }], { duration: 420, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' });
  };

  el.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-mat]');
    if (btn) return open(Number(btn.dataset.mat), btn);
    if (e.target.closest('[data-mat-prev]')) return step(-1);
    if (e.target.closest('[data-mat-next]')) return step(1);
    if (e.target.closest('[data-mat-close]') || e.target === focus) close();
  });

  // Arrows move through the collection while it is open (instead of moving to the next panel).
  focus.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      e.stopPropagation();
      close();
    } else if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      e.preventDefault();
      e.stopPropagation();
      step(e.key === 'ArrowRight' ? 1 : -1);
    }
  });

  // Leaving the panel puts the piece back.
  new IntersectionObserver((entries) => entries.forEach((en) => !en.isIntersecting && close()), { threshold: 0.2 }).observe(el);
}
