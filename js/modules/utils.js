export const prefersReducedMotion = () =>
  window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export function el(tag, className, html) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (html !== undefined) node.innerHTML = html;
  return node;
}

export const esc = (s = '') =>
  String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);


/**
 * Real image or video. Keeps the asset's native aspect ratio (no cropping)
 * unless `fit: 'cover'` is passed and the wrapper is given a size by CSS.
 */
export function mediaHTML(item, { sizes = '100vw', eager = false, cls = '', fit = '' } = {}) {
  if (!item || !item.src) return '';
  const ar = item.w && item.h ? `${item.w} / ${item.h}` : '16 / 9';
  const classes = ['media', cls, fit === 'cover' ? 'media--cover' : ''].filter(Boolean).join(' ');

  if (item.type === 'video') {
    const poster = item.poster?.src ? ` poster="${item.poster.src}"` : '';
    // sound: a film with its soundtrack. It waits on its poster and plays, with sound, when the
    // visitor presses play (browsers never start sound by themselves). Otherwise: a silent loop
    // that plays while in view (controls: the visitor can also pause and scrub it).
    if (item.sound) {
      return `<div class="${classes} media--video media--film" style="--ar:${ar}">
      <video src="${item.src}"${poster} controls playsinline preload="metadata" aria-label="${esc(item.alt || '')}"></video>
    </div>`;
    }
    return `<div class="${classes} media--video" style="--ar:${ar}">
      <video src="${item.src}"${poster} muted loop playsinline${item.controls ? ' controls' : ''} preload="${eager ? 'auto' : 'metadata'}" data-autoplay aria-label="${esc(item.alt || '')}"></video>
    </div>`;
  }

  const srcset = item.sm ? ` srcset="${item.sm} 900w, ${item.src} ${item.w}w" sizes="${sizes}"` : '';
  return `<div class="${classes}" style="--ar:${ar}">
    <img src="${item.src}"${srcset} width="${item.w}" height="${item.h}" alt="${esc(item.alt || '')}" loading="${eager ? 'eager' : 'lazy'}" decoding="async" />
  </div>`;
}

/** Plays muted loops only while visible; respects reduced motion (shows controls instead). */
export function initVideos(root = document) {
  // films with sound: they pause when the visitor moves on to another panel
  const films = root.querySelectorAll('.media--film video');
  if (films.length && 'IntersectionObserver' in window) {
    const fio = new IntersectionObserver(
      (entries) => entries.forEach(({ target, isIntersecting }) => !isIntersecting && target.pause()),
      { threshold: 0.15 }
    );
    films.forEach((v) => fio.observe(v));
  }
  const videos = root.querySelectorAll('video[data-autoplay]');
  if (!videos.length) return;
  if (prefersReducedMotion() || !('IntersectionObserver' in window)) {
    videos.forEach((v) => (v.controls = true));
    return;
  }
  const io = new IntersectionObserver(
    (entries) =>
      entries.forEach(({ target, isIntersecting }) => {
        if (isIntersecting) target.play().catch(() => (target.controls = true));
        else target.pause();
      }),
    { threshold: 0.15 }
  );
  videos.forEach((v) => io.observe(v));
}
