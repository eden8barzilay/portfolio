import { prefersReducedMotion } from './utils.js';

/*
  HOMEPAGE ONLY — behaviour for the homepage sections (markup in index.html,
  styles in css/editorial.css). The scroll reveals live in motion.js (data-reveal).
    [data-dark-band]  the dark chapters (the corner name turns cream over them)
    #about       the portrait drifts slowly inside its frame
  Nothing here is loaded by the case-study pages.
*/

export const LAST_RECORD_KEY = 'listening-room-last';

export function initEditorial(root = document) {
  nameOverDark(root);
  if (!prefersReducedMotion()) aboutDrift(root);
}

/** The burgundy corner name turns off-white while the burgundy interlude passes under it.
    (With the eased page ground, pageTone.js does this instead, in step with the colour.) */
function nameOverDark(root) {
  if (document.documentElement.classList.contains('has-tone')) return;
  const name = document.querySelector('[data-sticky-name]');
  const dark = [...root.querySelectorAll('[data-dark-band]')];
  if (!name || !dark.length) return;
  let ticking = false;
  const update = () => {
    ticking = false;
    const mid = name.offsetHeight / 2;
    const over = dark.some((el) => {
      const r = el.getBoundingClientRect();
      return r.top < mid && r.bottom > mid;
    });
    name.classList.toggle('is-over-dark', over);
  };
  window.addEventListener(
    'scroll',
    () => {
      if (!ticking) {
        ticking = true;
        requestAnimationFrame(update);
      }
    },
    { passive: true }
  );
  update();
}

/** The portrait moves a little slower than its frame as the page scrolls. */
function aboutDrift(root) {
  const gsap = window.gsap;
  const drift = root.querySelector('[data-about-drift]');
  if (!gsap || !window.ScrollTrigger || !drift) return;
  gsap.fromTo(
    drift,
    { yPercent: -6 },
    {
      yPercent: 6,
      ease: 'none',
      scrollTrigger: { trigger: drift.parentElement, start: 'top bottom', end: 'bottom top', scrub: true },
    }
  );
}
