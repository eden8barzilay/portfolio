import { prefersReducedMotion } from './utils.js';

/*
  HOMEPAGE ONLY — the layered motion of the art direction (styles: css/atelier.css).
  The entrances (lines, words, curtains, fades) stay in motion.js; this adds depth while scrolling:

    data-drift="-18"     a ghost word (huge, tone-on-tone) slides sideways by that many % of its
                         own width while its section passes — the page seems to move in layers.
    data-recede          a chapter's content lags and dims as it scrolls away (the scene cut).
    data-parallax="8"    an element moves vertically by ±that many % of its height, against the
                         page, while it crosses the screen (pictures inside their frames, the lace).

  Scrubbed to the scroll (GSAP ScrollTrigger), so they reverse on the way back. Reduced motion or
  no GSAP: everything stays still in its place.
*/
export function initAtelier(root = document) {
  const gsap = window.gsap;
  if (!gsap || !window.ScrollTrigger || prefersReducedMotion()) return;

  root.querySelectorAll('[data-drift]').forEach((el) => {
    const d = parseFloat(el.dataset.drift) || 0;
    const section = el.closest('section') || el.parentElement;
    gsap.fromTo(
      el,
      { xPercent: -d / 2 },
      { xPercent: d / 2, ease: 'none', scrollTrigger: { trigger: section, start: 'top bottom', end: 'bottom top', scrub: 0.8 } }
    );
  });

  // data-recede: as a chapter scrolls away, its content lags a little behind and dims, so the next
  // chapter seems to slide over it (the cut between scenes). Starts only once it has been read.
  root.querySelectorAll('[data-recede]').forEach((el) => {
    const section = el.closest('section, header') || el.parentElement;
    gsap.fromTo(
      el,
      { y: 0, opacity: 1 },
      {
        y: () => window.innerHeight * 0.14,
        opacity: 0.15,
        ease: 'none',
        scrollTrigger: { trigger: section, start: 'bottom 70%', end: 'bottom top', scrub: true, invalidateOnRefresh: true },
      }
    );
  });

  root.querySelectorAll('[data-parallax]').forEach((el) => {
    const d = parseFloat(el.dataset.parallax) || 0;
    gsap.fromTo(
      el,
      { yPercent: -d },
      {
        yPercent: d,
        ease: 'none',
        scrollTrigger: { trigger: el.parentElement, start: 'top bottom', end: 'bottom top', scrub: true },
      }
    );
  });
}
