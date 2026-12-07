import { projects, projectHref } from '../data/projects.js';
import { esc, prefersReducedMotion } from './utils.js';

/*
  SELECTED WORK: the homepage overview (styles: css/work-archive.css). The case studies
  themselves are not touched; every strip links to its page.

  A wine title band, then the five projects as horizontal strips on warm white, the name centred
  in each. Pointer hover (or keyboard focus): the project's main image opens behind the strip,
  from its centre line outwards, slightly taller than the strip (clip-path, so nothing below
  moves); the name turns ivory over a soft veil, and the image drifts a little against the cursor.
  Touch screens (no hover): the first tap opens the strip (it grows, the image shows, a
  "View project" link appears); a second tap, or that link, opens the case study.

  The image is each project's cover (js/data/projects.js), cropped for a wide strip; the crop is
  set per project below so no wordmark printed on an image sits behind the centred name.
  Some strips have their own picture on the homepage (HOME, built by tools/build-work-strips.ps1;
  the case studies keep theirs). Where the picture carries the project's own logo or wordmark,
  that mark takes the name's place while the strip is open (the typeset name fades), so the name
  is never shown twice:
    VU              photographed soap bubbles, its cream logo large in the middle
    VOID303         the site's hero, with its own wordmark
  (The Alchemist has the crystal macro photograph, with its typeset name.)
    Mother Tracker  the logo alone, centred
*/

const ORDER = ['vu', 'lucien', 'void303', 'the-alchemist', 'mother-tracker'];
const CROP = {
  lucien: '50% 92%', // the golden dunes, below the printed logo
};
const S = '/build/assets/home/strips/';
const HOME = {
  // VU: real soap bubbles, photographed against black (the reference supplied for VU); its cream
  // logo large and clear in the middle, over a soft pool of shadow so no bubble ever crosses it
  vu: {
    cover: { src: `${S}vu-bubbles.jpg`, sm: `${S}vu-bubbles-sm.jpg`, w: 1672, h: 941 },
    crop: '50% 46%', // the band with the large bubbles either side and dark space in the middle
    logo: { src: `${S}vu-logo.png`, w: 286, h: 300, cls: 'strip__logo--vu' },
  },
  // The Alchemist: the crystal macro photograph
  'the-alchemist': {
    cover: { src: `${S}alchemist-crystal.jpg`, sm: `${S}alchemist-crystal-sm.jpg`, w: 1456, h: 816 },
    crop: '50% 42%', // the tall crystal and its iridescent fleck
  },
  void303: {
    cover: { src: `${S}void303-hero.jpg`, sm: `${S}void303-hero-sm.jpg`, w: 1614, h: 975 },
    crop: '50% 50%', // the wordmark, its tagline and the halftone face
    ownMark: true, // the wordmark is in the picture
  },
  // Mother Tracker: the logo alone, centred and whole, on a deep cinema-red ground (no screens)
  'mother-tracker': {
    cover: null,
    noScreens: true,
    bg: 'radial-gradient(ellipse 42% 120% at 50% 50%, #4a1714 0%, #24100e 52%, #120909 100%)',
    logo: { src: `${S}mother-tracker-logo.png`, w: 875, h: 360, cls: 'strip__logo--mt' },
  },
};

const MAGNET = 0.05; // how far the image drifts against the cursor (fraction of its size)

const list = ORDER.map((slug) => projects.find((p) => p.slug === slug)).filter(Boolean);

// a category for the strip: the dash of the data ("UX/UI — App Design") reads as a dot here
const tag = (s) => esc((s || '').replace(/\s+[—–-]\s+/g, ' · '));

function stripMarkup(p, i) {
  const href = p.status === 'live' ? projectHref(p) : '#';
  const home = HOME[p.slug] || {};
  const c = 'cover' in home ? home.cover : p.cover; // cover: null → the ground alone (VU)
  const crop = home.crop || CROP[p.slug] || '50% 50%';
  // App screens (portrait, shown whole on their own ground, as in the project's hover set): two at
  // each end of the strip, the name between them. Everything else: the cover, cropped wide.
  const screens = !home.noScreens && p.hover?.fit === 'contain' && p.hover.media?.length >= 2;
  const img = screens
    ? p.hover.media
        .slice(0, 4)
        .map((s) => `<img src="${s.src}" width="${s.w}" height="${s.h}" alt="" loading="lazy" decoding="async" />`)
        .join('')
    : c
      ? `<img src="${c.src}"${c.sm ? ` srcset="${c.sm} 900w, ${c.src} ${c.w}w" sizes="(min-width: 1080px) 90vw, 100vw"` : ''} width="${c.w}" height="${c.h}" alt="" loading="lazy" decoding="async" style="object-position:${crop}" />`
      : '';
  const mediaClass = screens ? 'strip__img strip__img--screens' : 'strip__img';
  const ground = home.bg || (screens && p.hover.bg);
  const mediaStyle = ground ? ` style="background:${ground}"` : '';
  const L = home.logo;
  // the logo sits in the middle of the strip, over the picture (never cropped: it is sized to the
  // strip's height and centred); the typeset name gives way to it
  const logo = L ? `<span class="strip__logo ${L.cls}"><img src="${L.src}" width="${L.w}" height="${L.h}" alt="" loading="lazy" decoding="async" /></span>` : '';
  const marked = !!(L || home.ownMark);
  return `
    <li class="strip${marked ? ' strip--mark' : ''}" data-strip>
      <span class="rule strip__rule" data-reveal="rule"></span>
      <a class="strip__link" href="${href}" aria-label="${esc(p.title)}, ${tag(p.category)}">
        <span class="strip__media" aria-hidden="true"${mediaStyle}><span class="${mediaClass}">${img}</span>${logo}</span>
        <span class="strip__title" data-reveal="fade">${esc(p.title)}</span>
        <span class="strip__tags" aria-hidden="true"><span class="strip__tag">${tag(p.category)}</span></span>
        <span class="t-label strip__cta" aria-hidden="true">View project<span class="strip__arrow">→</span></span>
      </a>
    </li>`;
}

export function renderWorkArchive(root) {
  root.innerHTML = `
    <header class="work__head" data-dark-band data-tone="#5a1822" data-tone-at="0.78" data-title-fly>
      <div class="container work__head-inner" data-recede>
        <h2 class="work__title" data-reveal="statement" data-reveal-self>Selected <em>work</em></h2>
      </div>
    </header>
    <div class="container work__body" data-tone="#f8f4ed" data-tone-at="0.6">
      <ol class="strips" data-strips>${list.map(stripMarkup).join('')}</ol>
      <span class="rule strip__rule strip__rule--end" data-reveal="rule"></span>
    </div>
  `;
  setupStrips(root);
}

function setupStrips(root) {
  const strips = [...root.querySelectorAll('[data-strip]')];
  const touch = window.matchMedia('(hover: none), (pointer: coarse)');

  strips.forEach((strip) => {
    const link = strip.querySelector('.strip__link');

    // pointer: the image drifts against the cursor while over a strip
    let frame = 0;
    link.addEventListener('pointermove', (e) => {
      if (e.pointerType !== 'mouse' || prefersReducedMotion()) return;
      const r = link.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width - 0.5;
      const y = (e.clientY - r.top) / r.height - 0.5;
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        strip.style.setProperty('--mx', `${(-x * MAGNET * 100).toFixed(2)}%`);
        strip.style.setProperty('--my', `${(-y * MAGNET * 100).toFixed(2)}%`);
      });
    });
    link.addEventListener('pointerleave', () => {
      cancelAnimationFrame(frame);
      strip.style.setProperty('--mx', '0%');
      strip.style.setProperty('--my', '0%');
    });

    // touch: first tap opens the strip, the second follows the link
    link.addEventListener('click', (e) => {
      if (!touch.matches || strip.classList.contains('is-open')) return;
      e.preventDefault();
      strips.forEach((s) => s.classList.toggle('is-open', s === strip));
      // the strips above may have closed: keep the opened one in view once it has grown
      setTimeout(() => {
        const r = strip.getBoundingClientRect();
        if (r.top < 0 || r.bottom > window.innerHeight) strip.scrollIntoView({ block: 'center', behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
        window.ScrollTrigger && window.ScrollTrigger.refresh();
      }, 720);
    });
  });

  // a tap anywhere outside the list closes the open strip
  document.addEventListener('click', (e) => {
    if (!touch.matches || e.target.closest('[data-strips]')) return;
    strips.forEach((s) => s.classList.remove('is-open'));
  });
}
