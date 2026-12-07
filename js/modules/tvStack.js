import { tracklist } from '../data/tracks.js';
import { esc, prefersReducedMotion } from './utils.js';

/*
  SIDE A — WHAT I DO: the television stack (2026-12-07; it replaced the record and its tracklist).

  The artwork (build/assets/tv/tv-stack.png, tools/build-tv-stack.ps1) is shown whole, at its own
  proportions, never cropped. Nothing is drawn in place of it: the screens' light is laid OVER the
  glass, in four buttons placed exactly on the four screens (js/data/tracks.js, % of the picture).

  Desktop (2026-12-07, round 6): the stack stands on the right in the headline's own space (centred
  in its columns), its top level with the headline's last line ("to final feeling."). Just off its
  left side, a small cue in the hand of the hero's "Drag" (burgundy italic "Hover", the same fine
  curved arrow, pointing at the stack). Hovering a screen shows its short line on the RIGHT of the
  stack, large, level with that screen's middle; every line on the same left edge, one line where
  it fits and two at most. It goes when the cursor leaves the screen. No heading, no lines.
  Phones: the stack, centred, under the headline; under it the cue ("Tap") and the tapped line.

  At rest the four screens are blank: the picture shown is the artwork with its titles taken off the
  glass (tools/build-tv-blank.ps1). Which screen is "on":
    - the one under the cursor (desktop);
    - else the one tapped last (touch; tap it again, or anywhere else, to let it go);
    - else none: the section is back at rest, every screen blank, no description shown.
  Turning on: a short CRT flicker; the screen's title comes up on the glass (the original artwork,
  clipped to that screen, fades in over the blank one, so the lettering is exactly as painted); a
  steady warm light from the glass spills a little onto the cabinet, with faint scanlines.
  Everywhere over the stack a soft reflection on the glass drifts with the cursor.
  The first time the stack comes into view the four screens switch on once, top to bottom.
  Reduced motion: no flicker, no rolling lines, no switching on; the light simply appears.
*/

export function renderTracklist(root) {
  const { title, emphasis, ask, image, tracks } = tracklist;
  const section = root.closest('.tracks');
  const titleHTML = emphasis ? esc(title).replace(esc(emphasis), `<em>${esc(emphasis)}</em>`) : esc(title);
  const pct = (v) => `${v}%`;

  root.innerHTML = `
    <div class="tracks__head">
      <p class="tracks__ask" data-reveal="lines">${esc(ask)}</p>
      <h2 class="tracks__title" id="tracks-title" data-reveal="statement">${titleHTML}</h2>
    </div>

    <div class="tv" data-tv>
      <div class="tv__notes">
        <div class="tv__says">${tracks
          .map(
            (t, i) => `
          <p class="tv__note" data-tv-note="${i}" id="tv-note-${i}" style="--y:${pct(t.screen[1] + t.screen[3] / 2)}"><span aria-hidden="true">${esc(t.line || t.text)}</span><span class="sr-only">${esc(t.name)}: ${esc(t.text)}</span></p>`
          )
          .join('')}
        </div>
      </div>

      <figure class="tv__set" data-tv-set style="--ar:${image.w} / ${image.h}">
        <p class="tv__hint" aria-hidden="true">
          <span class="tv__hint-word"><span class="hint-pointer">Hover</span><span class="hint-touch">Tap</span></span>
          <svg class="tv__hint-arrow" viewBox="0 0 90 30" focusable="false">
            <path d="M3 25 C 30 27, 60 22, 84 6" />
            <path d="M74.5 5.2 L 85 5 L 81.5 14.5" />
          </svg>
        </p>
        <picture>
          <source type="image/webp" srcset="${image.small} 640w, ${image.src} 1024w" sizes="(max-width: 900px) 78vw, 30vw" />
          <img class="tv__img" src="${image.fallback}" width="${image.w}" height="${image.h}" alt="${esc(image.alt)}" loading="lazy" decoding="async" draggable="false" />
        </picture>
        ${tracks
          .map((t, i) => {
            const [l, top, w, h] = t.screen;
            return `
        <button class="tv__screen" type="button" data-tv-screen="${i}" style="--l:${pct(l)};--t:${pct(top)};--w:${pct(w)};--h:${pct(h)}" aria-label="${esc(t.name)}" aria-describedby="tv-note-${i}">
          <span class="tv__bloom"></span>
          <span class="tv__glass"><span class="tv__titled" style="--sl:${l};--st:${top};--sw:${w};--sh:${h}"><picture><source type="image/webp" srcset="${image.titled.small} 640w, ${image.titled.src} 1024w" sizes="(max-width: 900px) 78vw, 30vw" /><img src="${image.titled.fallback}" alt="" decoding="async" draggable="false" /></picture></span><span class="tv__light"></span><span class="tv__lines"></span><span class="tv__glare"></span></span>
        </button>`;
          })
          .join('')}
      </figure>
    </div>
  `;

  // no native drag on the TV pictures: the browser would show a ghost copy by the cursor
  // (pointer events are untouched, so hovering the screens works as ever)
  root.querySelector('[data-tv-set]')?.addEventListener('dragstart', (e) => e.preventDefault());
  initTv(root.querySelector('[data-tv]'), section);
}

function initTv(tv, section) {
  const set = tv.querySelector('[data-tv-set]');
  const screens = [...tv.querySelectorAll('[data-tv-screen]')];
  const notes = [...tv.querySelectorAll('[data-tv-note]')];
  const reduced = prefersReducedMotion();
  if (reduced) tv.classList.add('is-still');

  let hover = null; // index under the cursor
  let tapped = null; // index chosen by a tap
  let on = null;

  const update = () => {
    const next = hover ?? tapped;
    if (next === on) return;
    on = next;
    screens.forEach((s, i) => {
      const lit = i === on;
      s.classList.toggle('is-on', lit);
      s.setAttribute('aria-pressed', lit ? 'true' : 'false');
      if (lit && !reduced) {
        // the flicker restarts each time a screen is tuned in
        s.classList.remove('is-tuning');
        void s.offsetWidth;
        s.classList.add('is-tuning');
      }
    });
    notes.forEach((n, i) => n.classList.toggle('is-on', i === on));
    tv.classList.toggle('has-on', on !== null);
  };
  screens.forEach((s) =>
    s.addEventListener('animationend', (e) => {
      if (e.animationName === 'tv-flicker') s.classList.remove('is-tuning');
    })
  );

  // ---- pointer: a screen ----
  // the kind of pointer that pressed last: a tap (touch or pen) chooses, a mouse click does not (hover does)
  let pressedBy = 'mouse';
  tv.addEventListener('pointerdown', (e) => (pressedBy = e.pointerType), true);
  const bind = (el, i) => {
    el.addEventListener('pointerenter', (e) => {
      if (e.pointerType !== 'mouse') return;
      hover = i;
      update();
    });
    el.addEventListener('pointerleave', (e) => {
      if (e.pointerType !== 'mouse') return;
      if (hover === i) hover = null;
      update();
    });
  };
  screens.forEach(bind);

  // touch (and keyboard): a tap tunes a screen in, a second tap lets it go
  const choose = (i) => {
    tapped = tapped === i ? null : i;
    update();
  };
  screens.forEach((s, i) => s.addEventListener('click', () => (pressedBy === 'mouse' ? null : choose(i))));
  screens.forEach((s, i) =>
    s.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        choose(i);
      }
    })
  );
  document.addEventListener('pointerdown', (e) => {
    if (tapped !== null && e.pointerType !== 'mouse' && !tv.contains(e.target)) {
      tapped = null;
      update();
    }
  });

  // ---- the reflection on the glass follows the cursor ----
  let gFrame = 0;
  let gEvent = null;
  set.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse' || reduced) return;
    gEvent = e;
    if (gFrame) return;
    gFrame = requestAnimationFrame(() => {
      gFrame = 0;
      const r = set.getBoundingClientRect();
      set.style.setProperty('--gx', (((gEvent.clientX - r.left) / r.width) * 2 - 1).toFixed(3));
      set.style.setProperty('--gy', (((gEvent.clientY - r.top) / r.height) * 2 - 1).toFixed(3));
    });
  });
  set.addEventListener('pointerleave', () => {
    set.style.setProperty('--gx', '0');
    set.style.setProperty('--gy', '0');
  });

  // ---- desktop: the stack rises into the headline's space, its top level with the line that ends
  //      in "feeling" (the headline's last line); the cue and the descriptions stay below the headline ----
  const head = section?.querySelector('.tracks__title');
  const wide = window.matchMedia('(min-width: 901px)');
  // measured from the layout (offsetTop), never from the screen: the headline's words are still
  // sliding in (motion.js) when this first runs, and their transforms must not count
  const pageTop = (el) => {
    let y = 0;
    for (let e = el; e; e = e.offsetParent) y += e.offsetTop;
    return y;
  };
  const place = () => {
    let lift = 0;
    const words = head ? head.querySelectorAll('em .type-word, em') : [];
    const last = words[words.length - 1]; // "feeling" once split into words, else the italic phrase
    if (wide.matches && last) lift = Math.max(0, Math.round(pageTop(tv) - pageTop(last)));
    tv.style.setProperty('--lift', `${lift}px`);
    if (wide.matches) shift();
    else tv.classList.remove('is-placed');
    if (wide.matches) span();
    fit();
  };

  // across: the stack moves in towards the headline, its top cabinet (they start ~13% into the
  // picture) a step (14% of the section) after the end of the line it stands beside ("to final feeling.")
  const shift = () => {
    if (!head) return;
    const tr = tv.getBoundingClientRect();
    const rects = [];
    const walk = document.createTreeWalker(head, NodeFilter.SHOW_TEXT);
    const range = document.createRange();
    for (let n = walk.nextNode(); n; n = walk.nextNode()) {
      if (!n.textContent.trim()) continue;
      range.selectNodeContents(n);
      for (const r of range.getClientRects()) if (r.width) rects.push(r);
    }
    if (!rects.length) return;
    tv.classList.add('is-placed'); // first, so the stack is measured at its placed size
    const lastTop = Math.max(...rects.map((r) => r.top));
    const lineEnd = Math.max(...rects.filter((r) => r.top > lastTop - r.height / 2).map((r) => r.right));
    const w = set.offsetWidth;
    const step = Math.min(240, Math.max(48, tr.width * 0.14)); // 2026-12-07: further right (was 5%), then a touch back (18 → 14%)
    const sx = Math.round(Math.min(tr.width - w, Math.max(0, lineEnd - tr.left + step - w * 0.13)));
    tv.style.setProperty('--sx', `${sx}px`);
  };

  // the descriptions' one left edge: just clear of the cabinets on the right (they end ~90% across
  // the picture), up to the section's right edge
  const span = () => {
    const left = Math.round(set.offsetLeft + set.offsetWidth * 0.9 + Math.max(24, tv.offsetWidth * 0.022));
    tv.style.setProperty('--nl', `${left}px`);
    tv.style.setProperty('--nw', `${Math.max(160, tv.offsetWidth - left)}px`);
  };

  // one line where it can, two at most: the type steps down (28px to 18px) until every line fits
  const fit = () => {
    if (!wide.matches) {
      tv.style.removeProperty('--fs');
      return;
    }
    let fs = 28;
    const tooLong = () =>
      notes.some((n) => n.offsetHeight > parseFloat(getComputedStyle(n).lineHeight) * 2 + 1);
    tv.style.setProperty('--fs', `${fs}px`);
    while (fs > 18 && tooLong()) {
      fs -= 0.5;
      tv.style.setProperty('--fs', `${fs}px`);
    }
  };
  let pFrame = 0;
  const replace = () => {
    cancelAnimationFrame(pFrame);
    pFrame = requestAnimationFrame(place);
  };
  window.addEventListener('resize', replace);
  wide.addEventListener?.('change', replace);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(replace);
  // the headline settles late (its font, then motion.js splitting it into words): follow it
  if ('ResizeObserver' in window) {
    const ro = new ResizeObserver(replace);
    if (head) ro.observe(head);
    if (head?.parentElement) ro.observe(head.parentElement);
    if (section) ro.observe(section);
    ro.observe(tv);
  }
  window.addEventListener('load', replace);
  replace();

  // ---- in view: the screens switch on once, top to bottom (light only, never the titles) ----
  if ('IntersectionObserver' in window) {
    let powered = false;
    new IntersectionObserver(
      (entries) => {
        const e = entries[0];
        if (e.isIntersecting) replace();
        if (e.isIntersecting && e.intersectionRatio > 0.3 && !powered && !reduced) {
          powered = true;
          tv.classList.add('is-powering');
          setTimeout(() => tv.classList.remove('is-powering'), 2400);
        }
      },
      { threshold: [0, 0.3, 0.6] }
    ).observe(set);
  }
  section?.classList.add('tracks--tv');
}
