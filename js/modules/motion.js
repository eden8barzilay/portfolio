import { prefersReducedMotion } from './utils.js';

/*
  THE SITE'S MOTION LANGUAGE — one module, five reveals. Mark an element with data-reveal and it
  animates the same way everywhere (GSAP + ScrollTrigger + SplitText, loaded in index.html).

    data-reveal="lines"   split into lines (SplitText); each line rises from its own mask,
                          y 100% → 0. Re-splits on resize / font load without replaying.
    data-reveal="statement"  the large statements: lines rise and sharpen, scrubbed to the scroll.
    data-reveal="words"   words fill from 15% opacity to full ink, scrubbed to the scroll.
    data-reveal="image"   a clip-path curtain opens from the bottom while the image inside
                          scales 1.15 → 1. Put it on the frame (overflow hidden), not the <img>.
    data-reveal="rule"    a hairline draws from the left (scaleX 0 → 1). Use <span class="rule">.
    data-reveal="fade"    small things (labels, tags, links): opacity 0 → 1, y 12px → 0.
                          Neighbours entering together are staggered.

  Optional: data-reveal-delay="0.2" (seconds).
  Optional, on a container: data-reveal-trigger="#selector" — everything inside starts when that
  element enters instead of itself (the fixed footer waits for its spacer this way).

  Shared: ease expo.out, 1.0 s (images 1.4 s), stagger 0.07 s, starts when the element's top
  reaches 85% of the viewport, plays once. No bounce, rotation or blur.
  Reduced motion, or GSAP missing: nothing is hidden, every element simply shows its final state.
  The hero never uses data-reveal.
*/

const EASE = 'expo.out';
const DUR = 1.0;
const DUR_IMAGE = 1.4;
const STAGGER = 0.07;
const START = 'top 85%';

export function initMotion(root = document) {
  const gsap = window.gsap;
  const ScrollTrigger = window.ScrollTrigger;
  if (!gsap || !ScrollTrigger || prefersReducedMotion()) return;

  const pick = (type) => [...root.querySelectorAll(`[data-reveal="${type}"]`)].filter((el) => !el.dataset.revealDone);
  const delayOf = (el) => parseFloat(el.dataset.revealDelay) || 0;
  const triggerOf = (el) => {
    const scope = el.closest('[data-reveal-trigger]');
    return (scope && document.querySelector(scope.dataset.revealTrigger)) || el;
  };
  const once = (el) => {
    el.dataset.revealDone = '1';
    return el;
  };

  // ---- lines ----
  const lineEls = pick('lines').map(once);
  if (lineEls.length && window.SplitText) {
    const split = () =>
      lineEls.forEach((el) => {
        window.SplitText.create(el, {
          type: 'lines',
          mask: 'lines',
          linesClass: 'reveal-line',
          autoSplit: true,
          // returned animation: SplitText keeps its progress when it re-splits (resize, fonts)
          onSplit: (self) =>
            gsap.from(self.lines, {
              yPercent: 100,
              duration: DUR,
              ease: EASE,
              stagger: STAGGER,
              delay: delayOf(el),
              scrollTrigger: { trigger: triggerOf(el), start: START, once: true },
            }),
        });
      });
    // split once the real fonts are in, so the lines are the lines people see
    (document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve()).then(split);
  }

  // ---- statement: the large sentences, revealed by the scroll itself ----
  // Each line rises out of its mask, from transparent and slightly soft to sharp, one after the
  // other while the sentence travels from the lower edge of the screen to just above the middle.
  // Scrubbed (it follows the scroll both ways) and never pinned: reading speed is the reader's.
  const statementEls = pick('statement').map(once);
  if (statementEls.length && window.SplitText) {
    const split = () =>
      statementEls.forEach((el) => {
        window.SplitText.create(el, {
          // the words too: they answer the cursor (cursorType.js), the lines carry the reveal
          type: 'lines,words',
          mask: 'lines',
          linesClass: 'reveal-line',
          wordsClass: 'type-word',
          autoSplit: true,
          // (data-reveal-self: split only; the heading makes its own entrance, workTitleFly.js)
          onSplit: (self) =>
            el.hasAttribute('data-reveal-self') ? undefined : gsap.fromTo(
              self.lines,
              { yPercent: 70, opacity: 0, filter: 'blur(6px)' },
              {
                yPercent: 0,
                opacity: 1,
                filter: 'blur(0px)',
                ease: 'power2.out',
                stagger: 0.35,
                // (a heading that is carried by the scroll, workTitleFly.js, is timed to its band instead)
                scrollTrigger: {
                  trigger: (el.dataset.revealTrigger && el.closest(el.dataset.revealTrigger)) || el,
                  start: el.dataset.revealStart || 'top 90%',
                  end: el.dataset.revealEnd || 'bottom 62%',
                  scrub: 0.8,
                },
              }
            ),
        });
      });
    (document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve()).then(split);
  }

  // ---- words: scrubbed fill ----
  pick('words')
    .map(once)
    .forEach((el) => {
      const words = window.SplitText ? window.SplitText.create(el, { type: 'words', wordsClass: 'reveal-word' }).words : [el];
      gsap.fromTo(
        words,
        { opacity: 0.15 },
        {
          opacity: 1,
          ease: 'none',
          stagger: 0.1,
          // starts as soon as the text enters, complete by the time it reaches the middle
          scrollTrigger: { trigger: el, start: 'top 95%', end: 'center 45%', scrub: 0.6 },
        }
      );
    });

  // ---- image: curtain + settle ----
  pick('image')
    .map(once)
    .forEach((el) => {
      const img = el.querySelector('img, video');
      const st = { trigger: triggerOf(el), start: START, once: true };
      gsap.fromTo(
        el,
        { clipPath: 'inset(100% 0% 0% 0%)' },
        { clipPath: 'inset(0% 0% 0% 0%)', duration: DUR_IMAGE, ease: EASE, delay: delayOf(el), scrollTrigger: st }
      );
      if (img) {
        gsap.fromTo(
          img,
          { scale: 1.15 },
          { scale: 1, duration: DUR_IMAGE, ease: EASE, delay: delayOf(el), scrollTrigger: { ...st } }
        );
      }
    });

  // ---- rule and fade: neighbours entering together are staggered ----
  const batch = (all, from, to) => {
    if (!all.length) return;
    gsap.set(all, from);
    // elements with a borrowed trigger play together, in document order, when it enters
    const scoped = new Map();
    const els = all.filter((el) => {
      const t = triggerOf(el);
      if (t === el) return true;
      if (!scoped.has(t)) scoped.set(t, []);
      scoped.get(t).push(el);
      return false;
    });
    scoped.forEach((group, trigger) =>
      gsap.to(group, { ...to, duration: DUR, ease: EASE, stagger: STAGGER, scrollTrigger: { trigger, start: START, once: true } })
    );
    if (!els.length) return;
    ScrollTrigger.batch(els, {
      start: START,
      once: true,
      onEnter: (group) =>
        gsap.to(group, {
          ...to,
          duration: DUR,
          ease: EASE,
          stagger: STAGGER,
          delay: Math.max(...group.map(delayOf)),
        }),
    });
  };
  batch(pick('rule').map(once), { scaleX: 0, transformOrigin: '0% 50%' }, { scaleX: 1 });
  batch(pick('fade').map(once), { autoAlpha: 0, y: 12 }, { autoAlpha: 1, y: 0 });
}
