/*
  HOMEPAGE ONLY: the page's ground. Each chapter names its colour (data-tone="#hex"). The
  chapters themselves are see-through (css/atelier.css, html.has-tone); the ground behind them is
  <main>'s background, which eases from one chapter's colour to the next as a chapter's top passes
  the middle of the screen. One colour fills the screen at a time, so there is never a hard seam
  between a dark and a light chapter: the whole page changes its light, like a room.

  The corner logo and the nav follow the ground (dark ground: ivory; light ground: wine), so they
  change with it rather than at a section's edge.
  Without this module (no JS), every chapter keeps its own background.
*/

const luminance = (hex) => {
  const n = parseInt(hex.slice(1), 16);
  const c = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => {
    v /= 255;
    return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
};

export function initPageTone(main = document.getElementById('main')) {
  if (!main) return;
  const chapters = [...main.querySelectorAll('[data-tone]')];
  if (!chapters.length) return;
  const html = document.documentElement;
  const name = document.querySelector('[data-sticky-name]');
  const nav = document.querySelector('[data-nav]');
  html.classList.add('has-tone');

  let current = null;
  const apply = (el) => {
    if (el === current) return;
    current = el;
    const tone = el.dataset.tone;
    const dark = luminance(tone) < 0.18;
    main.style.backgroundColor = tone;
    html.dataset.ground = dark ? 'dark' : 'light';
    name?.classList.toggle('is-over-dark', dark);
    nav?.classList.toggle('is-over-dark', dark);
  };

  let ticking = false;
  const update = () => {
    ticking = false;
    const h = window.innerHeight;
    // the last chapter whose top has passed the middle of the screen (or its own line:
    // data-tone-at="0.8" takes over when its top is at 80 % of the screen's height)
    let pick = chapters[0];
    for (const el of chapters) {
      if (el.getBoundingClientRect().top <= h * (parseFloat(el.dataset.toneAt) || 0.5)) pick = el;
      else break;
    }
    apply(pick);
  };
  const onScroll = () => {
    if (!ticking) {
      ticking = true;
      requestAnimationFrame(update);
    }
  };
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll);
  // the first colour lands without easing
  main.style.transition = 'none';
  update();
  requestAnimationFrame(() => requestAnimationFrame(() => (main.style.transition = '')));
}
