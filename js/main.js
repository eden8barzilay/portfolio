import { renderNav } from './modules/nav.js';
import { renderFooter } from './modules/footer.js';
import { initListeningRoom } from './modules/listeningRoom.js';
import { initStickyName } from './modules/stickyName.js';
import { renderTracklist } from './modules/tvStack.js';
import { renderWorkArchive } from './modules/workArchive.js';
import { initEditorial } from './modules/editorial.js';
import { initMotion } from './modules/motion.js';
import { initAtelier } from './modules/atelier.js';
import { initPageTone } from './modules/pageTone.js';
import { initCursorType } from './modules/cursorType.js';
import { initFunFacts } from './modules/funFacts.js';
import { initWorkTitleFly } from './modules/workTitleFly.js';

if (window.gsap && window.ScrollTrigger) {
  window.gsap.registerPlugin(window.ScrollTrigger);
  if (window.SplitText) window.gsap.registerPlugin(window.SplitText);
}

renderNav(document.getElementById('nav-root'), { active: 'work' });
renderFooter(document.getElementById('footer-root'));

const heroRoot = document.getElementById('hero');
const nameRoot = document.querySelector('[data-sticky-name]');
if (nameRoot && heroRoot) initStickyName(nameRoot, heroRoot);
if (heroRoot) initListeningRoom(heroRoot);

const tracksRoot = document.getElementById('tracks-root');
if (tracksRoot) renderTracklist(tracksRoot);

const archiveRoot = document.getElementById('work-archive-root');
if (archiveRoot) renderWorkArchive(archiveRoot);

// the page's ground eases between the chapters' colours (before editorial.js, which defers to it)
initPageTone(document.getElementById('main'));
initEditorial(document.getElementById('main'));
// one motion language for everything below the hero (everything rendered above is in the DOM now)
initMotion(document);
// the layered depth of the art direction: drifting ghost words, parallax pictures and lace
initAtelier(document.getElementById('main'));
// the headlines and the gold answer the cursor; the portrait is dodged under it
initCursorType(document.getElementById('main'));
// the fun facts: cards that answer the cursor (or a tap)
initFunFacts(document.getElementById('fun-facts'));
// "Selected work" is carried by the scroll from the middle of the screen into its place
initWorkTitleFly(document);

if (window.ScrollTrigger) {
  window.addEventListener('load', () => window.ScrollTrigger.refresh());
  // the display face changes the height of every statement once it arrives: measure again
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(() => requestAnimationFrame(() => window.ScrollTrigger.refresh()));
  }
}

// Same-page links (#work, #about, #contact) glide; CSS smooth scrolling is off on this page
// (it upsets ScrollTrigger's measuring, see css/atelier.css).
document.addEventListener('click', (e) => {
  const a = e.target.closest('a[href*="#"]');
  if (!a || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey) return;
  const url = new URL(a.href, location.href);
  if (url.pathname.replace(/index\.html$/, '') !== location.pathname.replace(/index\.html$/, '') || !url.hash) return;
  const target = document.getElementById(decodeURIComponent(url.hash.slice(1)));
  if (!target) return;
  e.preventDefault();
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const top = url.hash === '#contact' ? document.documentElement.scrollHeight : target.getBoundingClientRect().top + window.scrollY;
  window.scrollTo({ top, behavior: reduced ? 'auto' : 'smooth' });
  // the address bar stays a clean barzieden.com: no #work / #about
});

// Arriving from a case study ("All Work" links to /#work): let the browser land on
// the section, then drop the hash from the address bar.
window.addEventListener('load', () => {
  if (!location.hash) return;
  setTimeout(() => history.replaceState(null, '', location.pathname + location.search), 400);
});
