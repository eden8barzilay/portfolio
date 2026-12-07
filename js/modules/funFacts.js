import { prefersReducedMotion } from './utils.js';

/*
  FUN FACTS: the five collectible cards (markup: index.html, styles: css/atelier.css).

  Idle: every card is completely still (2026-12-07: no float, no parallax drift).
  Pointer (hover-capable, motion allowed): only the card under the cursor moves: it lifts,
    straightens and comes up to full size (.is-up), and its light and shadow follow the cursor
    (--tx / --ty, -1..1). Flat 2D only, so the text stays sharp. The other cards never move.
  Touch: a tap picks a card up (.is-picked) and puts the previous one down; a tap outside, or on the
  same card again, puts it down. Nothing depends on hover: the text is always readable.
  Reduced motion: no lift; the cards stay as they are laid out.
*/

/*
  The heading, "A few random facts about me" (2026-12-07): when the pointer enters the words
  themselves (not the empty width of the heading), the words scatter a little, as if the type had
  been shaken loose: each lifts and turns by its own small random amount (new each time), with a
  short spring, one after another. When the pointer leaves they settle back, one after another.
  Whole words move, never single letters, so the face's kerning is untouched; at rest nothing has a
  transform. On touch screens a tap plays it once and the words settle by themselves.
*/
function initFactsTitle(root) {
  const title = root?.querySelector('.facts__title');
  if (!title || title.querySelector('.facts__title-text')) return;
  // wrap the words: <span class="facts__title-text"><span class="facts__word">A</span> <span ...>few</span> ...
  const text = title.textContent.trim();
  title.setAttribute('aria-label', text);
  const wrap = document.createElement('span');
  wrap.className = 'facts__title-text';
  wrap.setAttribute('aria-hidden', 'true');
  text.split(/\s+/).forEach((w, i, all) => {
    const s = document.createElement('span');
    s.className = 'facts__word';
    s.textContent = w;
    s.style.setProperty('--i', i);
    wrap.append(s);
    if (i < all.length - 1) wrap.append(' ');
  });
  title.replaceChildren(wrap);
  const words = [...wrap.querySelectorAll('.facts__word')];

  const scatter = () => {
    if (prefersReducedMotion()) return;
    words.forEach((w, i) => {
      const side = i % 2 ? 1 : -1; // alternate the turn so the line reads as jostled, not tipped
      w.style.setProperty('--wy', `${(-(3 + Math.random() * 7)).toFixed(1)}px`);
      w.style.setProperty('--wx', `${((Math.random() - 0.5) * 4).toFixed(1)}px`);
      w.style.setProperty('--wr', `${(side * (1.5 + Math.random() * 4)).toFixed(2)}deg`);
    });
    title.classList.add('is-shaken');
  };
  const settle = () => title.classList.remove('is-shaken');

  const fine = window.matchMedia('(hover: hover) and (pointer: fine)');
  wrap.addEventListener('pointerenter', (e) => {
    if (e.pointerType === 'mouse') scatter();
  });
  wrap.addEventListener('pointerleave', (e) => {
    if (e.pointerType === 'mouse') settle();
  });
  let tapTimer = 0;
  wrap.addEventListener('click', () => {
    if (fine.matches) return;
    scatter();
    clearTimeout(tapTimer);
    tapTimer = setTimeout(settle, 900);
  });
}

export function initFunFacts(root) {
  initFactsTitle(root);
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

  // ---- hover play (2026-12-07): a hop and a glint once, when a card is picked up; the class goes
  //      when the hop has landed, so leaving early never cuts it short ----
  const hop = (card) => {
    if (prefersReducedMotion()) return;
    card.classList.remove('is-hopping');
    void card.offsetWidth; // restart
    card.classList.add('is-hopping');
  };
  cards.forEach((card) =>
    card.querySelector('.fact__card')?.addEventListener('animationend', (e) => {
      if (e.animationName === 'fact-hop') card.classList.remove('is-hopping');
    })
  );

  // ---- the card leans toward the cursor (a few pixels, eased), and back to rest when it leaves ----
  const lean = new Map(); // card -> { x, y, tx, ty }
  let leanFrame = 0;
  const leanStep = () => {
    leanFrame = 0;
    let moving = false;
    lean.forEach((s, card) => {
      s.x += (s.tx - s.x) * 0.14;
      s.y += (s.ty - s.y) * 0.14;
      if (Math.abs(s.tx - s.x) < 0.05 && Math.abs(s.ty - s.y) < 0.05) {
        s.x = s.tx;
        s.y = s.ty;
      } else moving = true;
      card.style.setProperty('--mx', `${s.x.toFixed(2)}px`);
      card.style.setProperty('--my', `${s.y.toFixed(2)}px`);
      if (!s.tx && !s.ty && !s.x && !s.y) {
        lean.delete(card);
        card.style.removeProperty('--mx');
        card.style.removeProperty('--my');
      }
    });
    if (moving) leanFrame = requestAnimationFrame(leanStep);
  };
  const leanTo = (card, x, y) => {
    const s = lean.get(card) || { x: 0, y: 0, tx: 0, ty: 0 };
    s.tx = x * 7;
    s.ty = y * 5;
    lean.set(card, s);
    if (!leanFrame) leanFrame = requestAnimationFrame(leanStep);
  };

  // ---- pointer: only the card under the cursor reacts (its light follows the cursor) ----
  let frame = 0;
  let last = null;
  const paint = () => {
    frame = 0;
    if (!last) return;
    cards.forEach((card) => {
      if (!card.classList.contains('is-up')) return;
      const c = card.getBoundingClientRect();
      const x = Math.max(-1, Math.min(1, ((last.clientX - c.left) / c.width - 0.5) * 2));
      const y = Math.max(-1, Math.min(1, ((last.clientY - c.top) / c.height - 0.5) * 2));
      // the light and the shadow follow the cursor (flat: a 3D tilt would blur the text, 2026-12-06)
      card.style.setProperty('--tx', x.toFixed(3));
      card.style.setProperty('--ty', y.toFixed(3));
      leanTo(card, x, y);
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
  });

  cards.forEach((card) => {
    card.addEventListener('pointerenter', (e) => {
      if (e.pointerType !== 'mouse' || !allowed()) return;
      card.classList.add('is-up', 'is-tilting');
      hop(card);
    });
    card.addEventListener('pointerleave', (e) => {
      if (e.pointerType !== 'mouse') return;
      card.classList.remove('is-up', 'is-tilting');
      card.style.setProperty('--tx', '0');
      card.style.setProperty('--ty', '0');
      leanTo(card, 0, 0);
    });

    // ---- touch (and pen): a tap picks a card up, the previous one goes down ----
    card.addEventListener('click', () => {
      if (fine.matches) return;
      const on = !card.classList.contains('is-picked');
      cards.forEach((c) => c.classList.toggle('is-picked', c === card && on));
      if (on) hop(card);
    });
  });

  document.addEventListener('click', (e) => {
    if (fine.matches || e.target.closest('[data-fact]')) return;
    cards.forEach((c) => c.classList.remove('is-picked'));
  });
}
