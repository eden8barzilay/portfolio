import { prefersReducedMotion } from './utils.js';

/*
  THE LOGO — the intro and the corner.

  First screen: "Come in, mind the records." and the logo, set on the wall of the listening room to the
  left of the pictures — a personal introduction, not a poster: the name is about a fifth of the
  room's width. Its place is measured on the room photograph itself (the hero fills the screen
  like a cover image), so it keeps the same spot on the wall at any window shape; on a phone, or
  wherever that spot would fall off-screen, it is centred near the top instead.
  Scrolling the first half-screen: the small line fades out first, then the logo shrinks and moves
  into the top-left corner, scrubbed to the scroll (GSAP ScrollTrigger; reverses on the way back
  up). Once it lands it stays there for the whole page, over the footer too (fixed: css/editorial.css),
  and the nav links fade in (html.logo-docked).

  One element only: the logo is set at its large size and scaled DOWN (transform), so it stays
  sharp. The listening room's camera move runs on as before underneath.
  Reduced motion: the logo starts in the corner, nothing animates.
  The progress is also published as --name-p on the hero.
*/
const SMALL_FONT_PX = 19; // size of each line in the corner
const DOCK_RANGE = 0.5; // of the viewport height: the scroll over which the logo docks
// On the wall: the room photograph is 1916 x 1080; the name is centred at (440, 262) of it and is
// 350 px wide there — left of the Matisse, level with the upper half of the pictures.
// The lockup: "Hi, I'm" over the name (the logo), "Visual storyteller & designer" under it. Kept
// moderate so the wall stays calm: about a sixth of the room's width.
const ROOM = { w: 1916, h: 1080, cx: 440, cy: 300, width: 330, maxH: 0.165 };
const PHONE = { width: 0.56, cy: 0.19 }; // centred, of the viewport

const clamp = (v) => Math.min(1, Math.max(0, v));
const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const lerp = (a, b, t) => a + (b - a) * t;

// how far the first letter's ink sits right of where its text starts (the side bearing), in px
let inkCtx;
function inkLeft(el, px) {
  const cs = getComputedStyle(el);
  let text = el.textContent.trim();
  if (cs.textTransform === 'uppercase') text = text.toUpperCase();
  inkCtx ||= document.createElement('canvas').getContext('2d');
  if (!inkCtx || !text) return 0;
  inkCtx.font = `${cs.fontStyle} ${cs.fontWeight} ${px}px ${cs.fontFamily}`;
  inkCtx.textAlign = 'left';
  return -inkCtx.measureText(text[0]).actualBoundingBoxLeft || 0;
}

export function initStickyName(wrap, hero) {
  const link = wrap.querySelector('[data-name-link]');
  const hello = wrap.querySelector('[data-name-hello]');
  const aside = wrap.querySelector('[data-name-aside]');
  const navInner = document.querySelector('.nav__inner');
  const html = document.documentElement;
  if (!link || !hero) return;

  const reduced = prefersReducedMotion();
  let small = { x: 0, y: 0, s: 1 };
  let big = { x: 0, y: 0, s: 1 };
  let progress = reduced ? 1 : 0;

  function measure() {
    const W = window.innerWidth;
    const H = window.innerHeight;
    // measure at the large set size (the docked state renders at the real small size, see apply)
    link.style.fontSize = '';
    wrap.classList.remove('is-docked');
    // natural size of the logo at its set (large) font size
    const w = link.offsetWidth;
    const h = link.offsetHeight;
    const fontPx = parseFloat(getComputedStyle(link).fontSize) || 100;
    const navH = wrap.offsetHeight;
    const s = SMALL_FONT_PX / fontPx;
    const left = navInner ? navInner.getBoundingClientRect().left : 24;
    small = { x: left, y: (navH - h * s) / 2, s };

    // on the wall: the hero covers the screen like a cover image
    const cs = Math.max(W / ROOM.w, H / ROOM.h);
    const ox = (W - ROOM.w * cs) / 2;
    const oy = (H - ROOM.h * cs) / 2;
    let bs = Math.min((ROOM.width * cs) / w, (H * ROOM.maxH) / h);
    let cx = ox + ROOM.cx * cs;
    let cy = oy + ROOM.cy * cs;
    const margin = Math.max(20, W * 0.034);
    if (W < 700 || cx - (w * bs) / 2 < margin) {
      bs = Math.min((W * PHONE.width) / w, (H * 0.14) / h);
      cx = W / 2;
      cy = H * PHONE.cy;
    }
    big = { x: cx - (w * bs) / 2, y: cy - (h * bs) / 2, s: bs };

    if (hello) {
      // the introduction: a short line in the display italic centred over the name, sized from the
      // name so the two always read as one lockup; the gap is about a third of a line of the name
      const lineH = (h * bs) / 2;
      hello.style.fontSize = `${Math.min(30, Math.max(18, lineH * 0.36)).toFixed(2)}px`;
      hello.style.left = `${cx}px`;
      hello.style.top = `${big.y - hello.offsetHeight - lineH * 0.3}px`;
    }
    if (aside) {
      // the role: in the same display italic as the line above. Raised (2026-12-06) to nearly the
      // size of "Hi, I'm" so the profession is read at first glance. Aligned (2026-12-08) to the
      // left edge of "BARZILAY": the ink of its B, not the text box, meets the ink of the role's V
      const lineH = (h * bs) / 2;
      aside.style.fontSize = `${Math.min(29, Math.max(18, lineH * 0.35)).toFixed(2)}px`;
      aside.style.top = `${big.y + h * bs + lineH * 0.26}px`;
      const surname = link.querySelectorAll('.logo__line')[1];
      if (surname) {
        // where the surname's text starts inside the logo, at the logo's natural (unscaled) size
        const linkRect = link.getBoundingClientRect();
        const range = document.createRange();
        range.selectNodeContents(surname);
        const textRect = range.getBoundingClientRect();
        const now = linkRect.width / w || 1; // the scale the logo is drawn at right now
        const textX = (textRect.left - linkRect.left) / now + inkLeft(surname, fontPx);
        const asideStyle = getComputedStyle(aside);
        const asidePx = parseFloat(asideStyle.fontSize);
        const pad = parseFloat(asideStyle.paddingLeft) || 0;
        let x = big.x + textX * bs - pad - inkLeft(aside, asidePx);
        // never past the right edge of a narrow screen
        x = Math.min(x, W - aside.offsetWidth - margin);
        aside.style.transform = 'none';
        aside.style.left = `${x.toFixed(2)}px`;
      } else {
        aside.style.left = `${cx}px`;
      }
    }
  }

  function apply(p) {
    progress = p;
    // the line goes first, then the logo moves
    const t = easeInOut(clamp((p - 0.18) / 0.82));
    const s = Math.exp(lerp(Math.log(big.s), Math.log(small.s), t)); // even perceived shrink
    const docked = p >= 0.98;
    /*
      Small-size sharpness (2026-12-06). While it moves, the logo is the large text scaled down (a
      smooth, scrubbed shrink). Once docked it is no longer a shrunken picture of the 219px logo: it
      is set as real 19px text, whole-pixel aligned, with no transform scale and no compositing layer,
      so the browser draws (and hints) each letter at the size it is seen. Same face, same drawing;
      css/hero.css (.is-docked) only nudges Fraunces' own optical size axis so the hairlines hold
      up at 19px.
    */
    if (docked) {
      link.style.fontSize = `${SMALL_FONT_PX}px`;
      link.style.willChange = 'auto';
      link.style.transform = `translate(${Math.round(small.x)}px, ${Math.round(small.y)}px)`;
    } else {
      link.style.fontSize = '';
      link.style.willChange = 'transform';
      link.style.transform = `translate3d(${lerp(big.x, small.x, t).toFixed(2)}px, ${lerp(big.y, small.y, t).toFixed(2)}px, 0) scale(${s.toFixed(5)})`;
    }
    wrap.classList.toggle('is-docked', docked);
    // a variable, not inline opacity, so the first-visit fade (html.is-intro) can still hold it at 0
    if (hello) hello.style.setProperty('--hello', (1 - clamp(p / 0.22)).toFixed(3));
    if (aside) aside.style.setProperty('--hello', (1 - clamp(p / 0.22)).toFixed(3));
    hero.style.setProperty('--name-p', easeInOut(p).toFixed(3));
    wrap.classList.toggle('is-compact', docked);
    html.classList.toggle('logo-docked', docked);
  }

  function updateOverHero() {
    // colour flips when the hero's lower edge crosses the middle of the (compact) name
    wrap.classList.toggle('is-over-hero', hero.getBoundingClientRect().bottom > wrap.offsetHeight / 2);
  }

  function refresh() {
    measure();
    apply(progress);
    updateOverHero();
  }

  refresh();
  wrap.classList.add('is-ready');
  window.addEventListener('scroll', updateOverHero, { passive: true });
  window.addEventListener('resize', refresh);
  if (document.fonts?.ready) document.fonts.ready.then(refresh);

  if (!reduced) {
    const range = () => window.innerHeight * DOCK_RANGE;
    if (window.gsap && window.ScrollTrigger) {
      window.ScrollTrigger.create({
        start: 0,
        end: range,
        scrub: 0.6,
        onUpdate: (self) => apply(self.progress),
        onRefresh: (self) => apply(self.progress),
      });
    } else {
      const onScroll = () => apply(clamp(window.scrollY / range()));
      window.addEventListener('scroll', onScroll, { passive: true });
      onScroll();
    }
  }

  link.addEventListener('click', (evt) => {
    if (location.pathname === '/' || location.pathname.endsWith('/index.html')) {
      evt.preventDefault();
      window.scrollTo({ top: 0, behavior: reduced ? 'auto' : 'smooth' });
    }
  });
}
