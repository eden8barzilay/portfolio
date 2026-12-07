import { siteInfo } from '../data/site.js';
import { esc, prefersReducedMotion } from './utils.js';

/*
  THE FOOTER: the finale, "give me a ring". It sits fixed underneath the page, and the page lifts
  away to reveal it on the last scroll: #footer-root stays in the flow as a spacer exactly as tall
  as the footer. If the footer is taller than the screen (small phones), it scrolls in normally.

  The telephone is a photograph (assets/footer/telephone.jpg, tools/build-footer-phone.ps1): a
  burgundy handset hanging from its coiled cord, which starts at the footer's top edge, as if it
  hung down from the page above. Its white ground is multiplied into the footer's paper. It is purely
  visual, not a link: it rings once (a small jolt on its cord) when the footer is revealed; on
  hover it swings gently; clicking it does nothing. The phone number and email are written out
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
            <div class="phone" aria-hidden="true" data-phone>
              <img class="phone__img" src="/assets/footer/telephone.jpg?v=2" width="941" height="1670" alt="" loading="lazy" decoding="async" draggable="false" />
            </div>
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
  // no native drag on the phone: the browser would show a ghost copy of the picture by the cursor
  // (pointer events are untouched, so the hover swing and the bounce work as ever)
  footer.querySelector('[data-phone]')?.addEventListener('dragstart', (e) => e.preventDefault());
  ringOnce(root, footer.querySelector('[data-phone]'));
  springOnTouch(footer.querySelector('[data-phone]'));
  swingOnCord(footer.querySelector('[data-phone]'));
}

/*
  The receiver on its cord, played with (2026-12-07). A small spring simulation drives the CSS
  `rotate` and `translate` properties of the picture (they compose with the keyframe hop and ring,
  which use `transform`), always about the top of the cord, so the cord never leaves the page edge.
    mouse   while the cursor is over it, it leans a little towards the cursor and lifts slightly, as
            if about to be picked up; brushing across it gives it a push in that direction; pressing
            tugs it up. When the cursor leaves it swings home and settles exactly where it hung.
    touch   a tap pushes it from where the finger landed and shows "Dialling Eden…"; a sideways
            drag swings it with the finger. The phone is not a link: it never opens anything.
  Reduced motion: none of this; the picture just hangs still.
*/
function swingOnCord(phone) {
  if (!phone || prefersReducedMotion()) return;
  const img = phone.querySelector('.phone__img');
  const figure = phone.closest('.footer__phone');
  const MAX = 6; // degrees: the swing eases towards this, never stops against it
  let angle = 0; // degrees
  let vel = 0;
  let lift = 0; // px, negative = up
  let liftVel = 0;
  let lean = 0; // target angle while the cursor is over it
  let liftTarget = 0;
  let raf = 0;
  let last = 0;

  const step = (now) => {
    const dt = Math.min(0.034, (now - last) / 1000 || 0.016);
    last = now;
    // a pendulum on a springy cord: stiff enough to come home, light damping so it sways a little
    vel += (-(angle - lean) * 38 - vel * 3.4) * dt;
    angle += vel * dt;
    liftVel += (-(lift - liftTarget) * 90 - liftVel * 9) * dt;
    lift += liftVel * dt;
    img.style.rotate = `${(MAX * Math.tanh(angle / MAX)).toFixed(3)}deg`; // a soft limit
    img.style.translate = `0 ${lift.toFixed(2)}px`;
    const resting = Math.abs(angle - lean) < 0.01 && Math.abs(vel) < 0.01 && Math.abs(lift - liftTarget) < 0.05 && Math.abs(liftVel) < 0.05;
    if (resting && lean === 0 && liftTarget === 0) {
      img.style.rotate = '';
      img.style.translate = '';
      raf = 0;
      return;
    }
    raf = requestAnimationFrame(step);
  };
  const wake = () => {
    if (raf) return;
    last = performance.now();
    raf = requestAnimationFrame(step);
  };
  const push = (v) => {
    vel = Math.max(-34, Math.min(34, vel + v));
    wake();
  };
  // where the pointer is, across the picture: -1 (left edge) .. 1 (right edge)
  const across = (e) => {
    const r = phone.getBoundingClientRect();
    return Math.max(-1, Math.min(1, ((e.clientX - r.left) / r.width - 0.454) * 2.2));
  };

  // ---- mouse ----
  let lastX = null;
  let lastT = 0;
  phone.addEventListener('pointerenter', (e) => {
    if (e.pointerType !== 'mouse') return;
    lastX = e.clientX;
    lastT = performance.now();
    liftTarget = -6;
    wake();
  });
  phone.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return;
    // the bottom of a hanging thing swings away from the cursor's push and leans after its pull
    lean = -across(e) * 2.2;
    const now = performance.now();
    if (lastX !== null) {
      const v = (e.clientX - lastX) / Math.max(8, now - lastT); // px per ms
      if (Math.abs(v) > 0.25) push(v * 4);
    }
    lastX = e.clientX;
    lastT = now;
    wake();
  });
  phone.addEventListener('pointerleave', (e) => {
    if (e.pointerType !== 'mouse') return;
    lean = 0;
    liftTarget = 0;
    lastX = null;
    wake();
  });
  phone.addEventListener('pointerdown', (e) => {
    if (e.pointerType !== 'mouse') return;
    liftVel -= 320; // a tug on the receiver
    wake();
  });

  // ---- touch ----
  let liveTimer = 0;
  let touch = null;
  const setLive = (on) => {
    figure?.classList.toggle('is-live', on);
    clearTimeout(liveTimer);
    if (on) liveTimer = setTimeout(() => figure?.classList.remove('is-live'), 4000);
  };
  phone.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse') return;
    touch = { x: e.clientX, t: performance.now(), moved: false };
  });
  phone.addEventListener('pointermove', (e) => {
    if (!touch || e.pointerType === 'mouse') return;
    const dx = e.clientX - touch.x;
    if (Math.abs(dx) > 6) touch.moved = true;
    const now = performance.now();
    push((dx / Math.max(8, now - touch.t)) * 10);
    touch.x = e.clientX;
    touch.t = now;
  });
  phone.addEventListener('pointerup', (e) => {
    if (!touch || e.pointerType === 'mouse') return;
    if (!touch.moved) {
      const at = across(e);
      push(-(Math.sign(at) || 1) * (16 + Math.abs(at) * 22)); // pushed away from where the finger landed
    }
    if (!touch.moved) setLive(true); // a tap shows "Dialling Eden…"; the phone opens nothing
    touch = null;
  });
  phone.addEventListener('pointercancel', () => (touch = null));
}

/** the receiver springs on its cord when the cursor arrives, or on a tap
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
