import { siteInfo } from '../data/site.js';
import { esc, prefersReducedMotion } from './utils.js';

/*
  THE FOOTER: the finale, "give me a ring". It sits fixed underneath the page, and the page lifts
  away to reveal it on the last scroll: #footer-root stays in the flow as a spacer exactly as tall
  as the footer. If the footer is taller than the screen (small phones), it scrolls in normally.

  The telephone is a photograph (assets/footer/telephone.jpg, tools/build-footer-phone.ps1): a
  burgundy handset hanging from its coiled cord, which starts at the footer's top edge, as if it
  hung down from the page above. Its white ground is multiplied into the footer's paper. It is the
  contact link itself: it rings once (a small jolt on its cord) when the footer is revealed; on
  hover / focus it swings gently; a click opens an email. The address is always written out
  beside it, so contacting never depends on the picture.

  The name is not repeated large here: the logo stays in the top-left corner over the footer
  (stickyName.js); the label row signs off with it, small, on the left.

  Reveals come from motion.js; data-reveal-trigger makes them wait for the spacer, because the
  footer itself is always on screen (fixed) underneath the page.
*/
export function renderFooter(root) {
  const mail = `mailto:${esc(siteInfo.email)}`;
  root.innerHTML = `
    <footer class="footer" data-reveal-trigger="#footer-root">
      <div class="footer__inner">
        <div class="footer__main">
          <div class="footer__cta">
            <h2 class="footer__line" data-reveal="lines">Every good story starts with a conversation.</h2>
            <p class="footer__answer" data-reveal="fade"><em>Let’s start one.</em></p>
            <p class="footer__text" data-reveal="fade">Have a project in mind, an idea to share, or just feel like saying hello? I’d love to hear from you.</p>
            <div class="footer__contact" data-reveal="fade">
              <p class="t-label footer__contact-label">Give me a ring, or write</p>
              <div class="footer__ways">
                <a class="footer__email footer__tel" href="tel:${esc(siteInfo.phone.tel)}" aria-label="Call ${esc(siteInfo.phone.label)}"><span dir="ltr">${esc(siteInfo.phone.label)}</span></a>
                <a class="footer__email" href="${mail}">${esc(siteInfo.email)}</a>
              </div>
            </div>
            <nav class="footer__social" aria-label="Social" data-reveal="fade">
              <a class="t-label footer__link" href="${siteInfo.instagram.href}" target="_blank" rel="noreferrer">${esc(siteInfo.instagram.label)}</a>
              <a class="t-label footer__link" href="${siteInfo.linkedin.href}" target="_blank" rel="noreferrer">${esc(siteInfo.linkedin.label)}</a>
            </nav>
          </div>

          <figure class="footer__phone">
            <a class="phone" href="${mail}" aria-label="Pick up the phone: email ${esc(siteInfo.email)}" data-phone>
              <img class="phone__img" src="/assets/footer/telephone.jpg?v=2" width="941" height="1670" alt="" loading="lazy" decoding="async" />
            </a>
            <figcaption class="t-label footer__phone-caption" aria-hidden="true" data-reveal="fade">
              <span class="footer__phone-idle">Pick up the receiver</span>
              <span class="footer__phone-live">Dialling Eden…</span>
            </figcaption>
          </figure>
        </div>

        <div class="footer__bar">
          <span class="rule footer__rule" data-reveal="rule"></span>
          <p class="t-label footer__item footer__sign" data-reveal="fade">Eden Barzilay&ensp;©&thinsp;${new Date().getFullYear()}</p>
          <p class="t-label footer__item footer__open" data-reveal="fade">
            <span class="footer__dot" aria-hidden="true"></span>Open for work
          </p>
          <button class="t-label footer__link footer__top" type="button" data-back-top data-reveal="fade">Back to side A ↑</button>
        </div>
      </div>
    </footer>
  `;

  const footer = root.querySelector('.footer');
  root.querySelector('[data-back-top]').addEventListener('click', () => {
    window.scrollTo({ top: 0, behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
  });

  revealFooter(root, footer);
  ringOnce(root, footer.querySelector('[data-phone]'));
  springOnTouch(footer.querySelector('[data-phone]'));
}

/** the receiver springs on its cord when the cursor arrives, on a tap, or on keyboard focus
    (css/footer.css .is-bouncing); each new touch starts it again, and it always finishes */
function springOnTouch(phone) {
  if (!phone || prefersReducedMotion()) return;
  const bounce = () => {
    phone.classList.remove('is-ringing', 'is-bouncing');
    void phone.offsetWidth; // restart the animation
    phone.classList.add('is-bouncing');
  };
  phone.addEventListener('pointerenter', (e) => {
    if (e.pointerType === 'mouse') bounce();
  });
  phone.addEventListener('pointerdown', (e) => {
    if (e.pointerType !== 'mouse') bounce();
  });
  phone.addEventListener('focus', () => {
    if (phone.matches(':focus-visible')) bounce();
  });
  phone.addEventListener('animationend', (e) => {
    if (e.animationName === 'phone-bounce') phone.classList.remove('is-bouncing');
  });
}

/** the telephone rings once, the first time the footer is (mostly) revealed */
function ringOnce(root, phone) {
  if (!phone || prefersReducedMotion() || !('IntersectionObserver' in window)) return;
  const io = new IntersectionObserver(
    (entries) => {
      if (!entries.some((e) => e.isIntersecting)) return;
      io.disconnect();
      setTimeout(() => {
        phone.classList.add('is-ringing');
        setTimeout(() => phone.classList.remove('is-ringing'), 2600);
      }, 500);
    },
    { threshold: 0.7 }
  );
  io.observe(root);
}

/** fixed underneath with a spacer of its height, or in the flow when it does not fit the screen */
function revealFooter(root, footer) {
  let mode = '';
  let height = 0;
  let refreshTimer = 0;
  const fit = () => {
    const h = footer.offsetHeight;
    const next = h <= window.innerHeight ? 'reveal' : 'flow';
    if (next === mode && Math.abs(h - height) < 1) return;
    mode = next;
    height = h;
    footer.classList.toggle('is-reveal', mode === 'reveal');
    root.style.height = mode === 'reveal' ? `${h}px` : '';
    // the page got longer or shorter: let the scroll triggers re-measure
    clearTimeout(refreshTimer);
    refreshTimer = setTimeout(() => window.ScrollTrigger && window.ScrollTrigger.refresh(), 120);
  };
  fit();
  window.addEventListener('resize', fit);
  if ('ResizeObserver' in window) new ResizeObserver(fit).observe(footer);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(fit);
}
