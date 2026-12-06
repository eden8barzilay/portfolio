import { prefersReducedMotion } from './utils.js';

/*
  FUN FACTS: the five collectible cards (markup: index.html, styles: css/atelier.css).

  Pointer (hover-capable, motion allowed):
    - parallax: while the cursor is over the section, the set drifts a few pixels with it, each card
      by its own depth (--px / --py on the list, --depth inline on each card);
    - the card under the cursor lifts, straightens and comes up to full size (.is-up), and its light
      and shadow follow the cursor (--tx / --ty, -1..1). Flat 2D transforms only, so the text
      stays sharp (2026-12-06: the earlier 3D tilt blurred it).
  Touch: a tap picks a card up (.is-picked) and puts the previous one down; a tap outside, or on the
  same card again, puts it down. Nothing depends on hover: the text is always readable.
  Reduced motion: no parallax and no tilt; the cards stay as they are laid out.
*/

export function initFunFacts(root) {
  const list = root?.querySelector('[data-facts]');
  if (!list) return;
  const cards = [...list.querySelectorAll('[data-fact]')];
  const section = list.closest('.facts') || list;
  const fine = window.matchMedia('(hover: hover) and (pointer: fine)');

  // ---- each cell keeps its card's resting height (--h0): the lifted card grows over its cell,
  //      never pushing the layout (css/atelier.css, .is-measured). Re-measured on resize. ----
  const measure = () => {
    list.classList.remove('is-measured');
    cards.forEach((card) => card.style.removeProperty('--h0'));
    const heights = cards.map((card) => card.querySelector('.fact__card')?.offsetHeight || 0);
    cards.forEach((card, i) => card.style.setProperty('--h0', `${heights[i]}px`));
    list.classList.add('is-measured');
  };
  measure();
  document.fonts?.ready.then(measure);
  let resizeFrame = 0;
  window.addEventListener('resize', () => {
    cancelAnimationFrame(resizeFrame);
    resizeFrame = requestAnimationFrame(measure);
  });

  // ---- pointer: parallax over the section, lift and tilt on the card under the cursor ----
  let frame = 0;
  let last = null;
  const paint = () => {
    frame = 0;
    if (!last) return;
    const r = section.getBoundingClientRect();
    const px = ((last.clientX - r.left) / r.width - 0.5) * 2;
    const py = ((last.clientY - r.top) / r.height - 0.5) * 2;
    list.style.setProperty('--px', px.toFixed(3));
    list.style.setProperty('--py', py.toFixed(3));
    cards.forEach((card) => {
      if (!card.classList.contains('is-up')) return;
      const c = card.getBoundingClientRect();
      const x = Math.max(-1, Math.min(1, ((last.clientX - c.left) / c.width - 0.5) * 2));
      const y = Math.max(-1, Math.min(1, ((last.clientY - c.top) / c.height - 0.5) * 2));
      // the light and the shadow follow the cursor (flat: a 3D tilt would blur the text, 2026-12-06)
      card.style.setProperty('--tx', x.toFixed(3));
      card.style.setProperty('--ty', y.toFixed(3));
    });
  };
  const allowed = () => fine.matches && !prefersReducedMotion();

  section.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse' || !allowed()) return;
    last = e;
    if (!frame) frame = requestAnimationFrame(paint);
  });
  section.addEventListener('pointerleave', () => {
    last = null;
    list.style.setProperty('--px', '0');
    list.style.setProperty('--py', '0');
  });

  cards.forEach((card) => {
    card.addEventListener('pointerenter', (e) => {
      if (e.pointerType !== 'mouse' || !allowed()) return;
      card.classList.add('is-up', 'is-tilting');
    });
    card.addEventListener('pointerleave', (e) => {
      if (e.pointerType !== 'mouse') return;
      card.classList.remove('is-up', 'is-tilting');
      card.style.setProperty('--tx', '0');
      card.style.setProperty('--ty', '0');
    });

    // ---- touch (and pen): a tap picks a card up, the previous one goes down ----
    card.addEventListener('click', () => {
      if (fine.matches) return;
      const on = !card.classList.contains('is-picked');
      cards.forEach((c) => c.classList.toggle('is-picked', c === card && on));
    });
  });

  document.addEventListener('click', (e) => {
    if (fine.matches || e.target.closest('[data-fact]')) return;
    cards.forEach((c) => c.classList.remove('is-picked'));
  });
}
