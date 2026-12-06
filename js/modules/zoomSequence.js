/*
  Scroll-linked zoom for [data-zoom-seq] blocks (see caseStudy.js → sequenceStage).
  The horizontal scroll between the block's two snap stops is mapped to --z (0 → 1), which CSS
  turns into scale + corner radius: the video starts small and distant on the textured surface
  and grows until it fills the panel.

  - Smooth: driven by the track's own (smooth, snapped) scroll, one rAF per frame, eased.
  - Reduced motion: no scrubbing; the video is shown at its full size and does not autoplay
    (the Play button starts it).
  - The video only plays while its stage is on screen; the Pause/Play button overrides that.
*/
import { prefersReducedMotion } from './utils.js';

const ease = (p) => (p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2);

export function initZoomSequences(track) {
  const seqs = [...track.querySelectorAll('[data-zoom-seq]')].map((el) => ({
    el,
    stop: el.querySelector('[data-panel]'),
    video: el.querySelector('[data-zoom-video]'),
    toggle: el.querySelector('[data-zoom-toggle]'),
    userPaused: false,
    visible: false,
  }));
  if (!seqs.length) return;

  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let raf = 0;

  const update = () => {
    raf = 0;
    const w = track.clientWidth || 1;
    for (const s of seqs) {
      let p = prefersReducedMotion() ? 1 : (track.scrollLeft - s.stop.offsetLeft) / w;
      p = Math.min(1, Math.max(0, p));
      s.el.style.setProperty('--z', ease(p).toFixed(4));
    }
  };
  const schedule = () => {
    if (!raf) raf = requestAnimationFrame(update);
  };
  track.addEventListener('scroll', schedule, { passive: true });
  window.addEventListener('resize', schedule);
  motion.addEventListener?.('change', () => {
    seqs.forEach(sync);
    schedule();
  });
  update();

  // Playback
  const sync = (s) => {
    const shouldPlay = s.visible && !s.userPaused && !(prefersReducedMotion() && !s.userStarted);
    if (shouldPlay) s.video.play().catch(() => {});
    else s.video.pause();
    const playing = shouldPlay;
    s.toggle.textContent = playing ? 'Pause' : 'Play';
    s.toggle.setAttribute('aria-pressed', String(!playing));
    s.toggle.setAttribute('aria-label', playing ? 'Pause the television video' : 'Play the television video');
  };

  seqs.forEach((s) => {
    s.toggle.addEventListener('click', () => {
      const playing = !s.video.paused;
      s.userPaused = playing;
      s.userStarted = !playing;
      sync(s);
    });
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(
        ([e]) => {
          s.visible = e.isIntersecting;
          sync(s);
        },
        { threshold: 0.2 }
      ).observe(s.el.querySelector('.zseq__stage'));
    }
    sync(s);
  });
}
