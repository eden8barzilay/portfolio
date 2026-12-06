import { navLinks, contactLink, siteInfo } from '../data/site.js';

function linkMarkup(link, cls) {
  const disabled = !link.enabled;
  return `<a class="${cls}" href="${disabled ? '#' : link.href}" ${disabled ? 'aria-disabled="true" tabindex="-1"' : ''}>
    ${link.label}${disabled ? ' <span class="sr-only">(coming soon)</span>' : ''}
  </a>`;
}

export function renderNav(root, { active = '' } = {}) {
  root.innerHTML = `
    <nav class="nav" data-nav>
      <div class="nav__inner">
        <a class="nav__mark" href="/index.html">${siteInfo.name}</a>
        <div class="nav__links">
          ${navLinks
            .map((l) => linkMarkup({ ...l }, `nav__link${l.anchor === active ? ' is-active' : ''}`))
            .join('')}
        </div>
        ${linkMarkup(contactLink, 'nav__contact')}
        <button class="nav__toggle" data-nav-toggle aria-expanded="false" aria-controls="nav-overlay" aria-label="Open menu">
          <span class="nav__toggle-bar"></span>
          <span class="nav__toggle-bar"></span>
          <span class="nav__toggle-bar"></span>
        </button>
      </div>
    </nav>
    <div class="nav-overlay" id="nav-overlay" data-nav-overlay>
      <div class="nav-overlay__links">
        ${navLinks.map((l) => linkMarkup(l, 'nav-overlay__link')).join('')}
        ${linkMarkup(contactLink, 'nav-overlay__link')}
      </div>
      <div class="nav-overlay__meta">
        <span>${siteInfo.email}</span>
        <span>${siteInfo.role}</span>
      </div>
    </div>
  `;

  const navEl = root.querySelector('[data-nav]');
  const toggle = root.querySelector('[data-nav-toggle]');
  const overlay = root.querySelector('[data-nav-overlay]');

  toggle.addEventListener('click', () => {
    const isOpen = navEl.classList.toggle('is-open');
    overlay.classList.toggle('is-open', isOpen);
    toggle.setAttribute('aria-expanded', String(isOpen));
    toggle.setAttribute('aria-label', isOpen ? 'Close menu' : 'Open menu');
    document.body.classList.toggle('is-locked', isOpen);
  });

  overlay.querySelectorAll('a').forEach((a) =>
    a.addEventListener('click', () => {
      navEl.classList.remove('is-open');
      overlay.classList.remove('is-open');
      toggle.setAttribute('aria-expanded', 'false');
      document.body.classList.remove('is-locked');
    })
  );

  const hero = document.getElementById('hero');
  const updateOverHero = () => {
    const over = !!hero && hero.getBoundingClientRect().bottom > navEl.offsetHeight;
    navEl.classList.toggle('is-over-hero', over);
  };
  updateOverHero();

  let lastY = window.scrollY;
  let ticking = false;
  window.addEventListener('scroll', () => {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => {
      const y = window.scrollY;
      updateOverHero();
      if (!navEl.classList.contains('is-open')) {
        if (y > lastY && y > 160) {
          navEl.classList.add('is-hidden');
        } else {
          navEl.classList.remove('is-hidden');
        }
      }
      lastY = y;
      ticking = false;
    });
  });

  return navEl;
}
