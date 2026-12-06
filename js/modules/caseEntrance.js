import { prefersReducedMotion } from './utils.js';

/*
  Case studies: a quiet entrance. The first time a panel comes into view (the first one as the page
  opens, the others as the visitor moves along), its content fades in and rises a few pixels, the
  text a beat before the pictures. Once in, it stays in. Styles: css/case-study.css (html.cs-enter).

  Only opacity and `translate` change, so nothing a panel already does with transforms, scrolling or
  snapping is touched. Without IntersectionObserver, or with reduced motion, nothing is hidden.
*/
export function initCaseEntrance(track) {
  if (!track || prefersReducedMotion() || !('IntersectionObserver' in window)) return;
  const panels = [...track.querySelectorAll('[data-panel]')];
  if (!panels.length) return;
  document.documentElement.classList.add('cs-enter');
  const io = new IntersectionObserver(
    (entries) => {
      entries.forEach((e) => {
        if (!e.isIntersecting || e.intersectionRatio < 0.3) return;
        e.target.classList.add('is-in');
        io.unobserve(e.target);
      });
    },
    { threshold: [0, 0.3] }
  );
  panels.forEach((p) => io.observe(p));
  // a safety net: whatever happens, nothing stays hidden for long after the page has loaded
  window.addEventListener('load', () => setTimeout(() => panels.forEach((p) => p.getBoundingClientRect().right > 0 && p.getBoundingClientRect().left < window.innerWidth && p.classList.add('is-in')), 1500));
}
