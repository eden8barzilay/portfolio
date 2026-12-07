/*
  THE logo on every case study (2026-12-07).

  The same stacked mark that docks in the homepage's top-left corner (.logo, css/base.css: Fraunces,
  "EDEN" over "BARZILAY", centred, line-height 0.86), at the same 19px per line and the same spot:
  left edge on the nav's content edge, centred in the nav's height. It sits outside the nav, because
  the nav is drawn with mix-blend-mode: difference (it inverts whatever colour it is given), so the
  logo can carry its own colour: each project sets it in css/case-themes.css (--case-logo).
  The nav's one-line name is hidden on these pages (the logo replaces it, also as the link home).
*/
export function renderCaseLogo(navRoot) {
  const inner = navRoot?.querySelector('.nav__inner');
  const mark = navRoot?.querySelector('.nav__mark');
  if (!inner) return;

  const a = document.createElement('a');
  a.className = 'case-logo';
  a.href = '/';
  a.setAttribute('aria-label', 'Eden Barzilay, home');
  a.innerHTML = '<span class="logo" aria-hidden="true"><span class="logo__line">Eden</span><span class="logo__line">Barzilay</span></span>';
  navRoot.after(a);
  if (mark) {
    mark.setAttribute('aria-hidden', 'true');
    mark.setAttribute('tabindex', '-1');
  }
  document.documentElement.classList.add('has-case-logo');

  const place = () => {
    const left = Math.round(inner.getBoundingClientRect().left);
    const navH = navRoot.querySelector('.nav')?.offsetHeight || 84;
    const top = Math.round((navH - a.offsetHeight) / 2);
    a.style.transform = `translate(${left}px, ${top}px)`;
  };
  place();
  window.addEventListener('resize', place);
  document.fonts?.ready.then(place);
}
