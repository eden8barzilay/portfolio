import { tracklist } from '../data/tracks.js';
import { esc } from './utils.js';

/*
  SIDE A — WHAT I DO: the tracklist, played on a record.

  Desktop (≥ 1080 px, motion allowed): the stage pins for about four screens of scroll. On the
  left a flat record turns while the section is active and a tonearm travels from the outer edge
  towards the label as the scroll goes on (first thought → final feeling). The label shows the
  track that is playing and rolls to the next one. On the right, the panel: "Now playing" with
  the track count, the five tracks (the playing one in wine italic with its description open; the
  others legible, at 42 %, and each one a button that glides the scroll to it), and under them the
  side's waveform, one segment per track, filling in wine with the scroll, so it is clear at a
  glance where on the side you are and that there is more to play ("Scroll to play ↓").
  Mobile (motion allowed): no pin. The five tracks stack, each with a small turning record beside
  its title; rows and descriptions reveal as they arrive.
  Reduced motion, or no GSAP: a static list, everything readable, nothing moves.

  The label and title above the stage use motion.js (data-reveal); the stage handles its own
  motion, since its scroll is taken over by the pin. Copy: js/data/tracks.js (capitals in CSS).
*/

const EASE = 'expo.out';

// The deck, in the tonearm SVG's 0–100 box: the record's centre and radius, the arm's bearing and length
const REC = { x: 44, y: 52, r: 40 };
const PIVOT = { x: 92, y: 12 };
const ARM = 64;

export function renderTracklist(root) {
  const { title, emphasis, tracks } = tracklist;
  const section = root.closest('.tracks');
  const titleHTML = emphasis ? esc(title).replace(esc(emphasis), `<em>${esc(emphasis)}</em>`) : esc(title);

  root.innerHTML = `
    <div class="tracks__head">
      <p class="tracks__ask" data-reveal="lines">So… what do I actually do?</p>
      <h2 class="tracks__title" id="tracks-title" data-reveal="statement">${titleHTML}</h2>
    </div>

    <div class="tracks__stage" data-tracks-stage>
      <div class="tracks__deck" aria-hidden="true">
        <div class="deck__record" data-deck-record></div>
        <div class="deck__sheen"></div>
        <div class="deck__label"><div class="deck__label-roll" data-deck-label></div></div>
        <svg class="deck__arm" viewBox="0 0 100 100" preserveAspectRatio="xMidYMid meet">
          <g data-deck-arm>
            <rect class="deck__arm-weight" x="${PIVOT.x - 2.6}" y="${PIVOT.y - 9}" width="5.2" height="5" rx="1" />
            <line class="deck__arm-tube" x1="${PIVOT.x}" y1="${PIVOT.y - 4}" x2="${PIVOT.x}" y2="${PIVOT.y + ARM - 4}" />
            <rect class="deck__arm-head" x="${PIVOT.x - 1.8}" y="${PIVOT.y + ARM - 5}" width="3.6" height="6" rx="0.6" />
          </g>
          <circle class="deck__arm-base" cx="${PIVOT.x}" cy="${PIVOT.y}" r="4.6" />
          <circle class="deck__arm-cap" cx="${PIVOT.x}" cy="${PIVOT.y}" r="1.6" />
        </svg>
      </div>

      <div class="tracks__panel">
        <ol class="tracks__list">
          ${tracks
            .map(
              (t, i) => `
            <li class="track${i === 0 ? ' is-active' : ''}" data-track>
              <span class="rule track__rule"></span>
              <div class="track__row">
                <span class="t-label track__no"><span class="track__dot" aria-hidden="true">●</span></span>
                <h3 class="track__name"><span class="track__vinyl" aria-hidden="true"></span><span class="track__title">${esc(t.name)}</span></h3>
                <div class="track__more">
                  <div class="track__more-inner"><p class="track__text">${esc(t.text)}</p></div>
                </div>
              </div>
            </li>`
            )
            .join('')}
        </ol>
        <div class="tracks__wave" aria-hidden="true">
          <div class="wave__bars wave__bars--base">${waveBars(tracks.length)}</div>
          <div class="wave__bars wave__bars--played">${waveBars(tracks.length)}</div>
          <span class="wave__head"></span>
        </div>
        <p class="t-label tracks__foot" aria-hidden="true">
          <span class="tracks__cue">Scroll to play <span class="tracks__cue-arrow">↓</span></span>
        </p>
      </div>
    </div>
  `;

  const stage = root.querySelector('[data-tracks-stage]');
  const items = [...root.querySelectorAll('[data-track]')];
  const labelEl = root.querySelector('[data-deck-label]');
  setLabel(labelEl, tracks[0], false);

  const gsap = window.gsap;
  if (!gsap || !window.ScrollTrigger) return;
  const mm = gsap.matchMedia();
  mm.add('(min-width: 1080px) and (prefers-reduced-motion: no-preference)', () =>
    pinned({
      gsap,
      section,
      stage,
      items,
      labelEl,
      tracks,
      arm: root.querySelector('[data-deck-arm]'),
      record: root.querySelector('[data-deck-record]'),
      count: root.querySelector('[data-track-count]'),
    })
  );
  mm.add('(max-width: 1079px) and (prefers-reduced-motion: no-preference)', () => stacked({ gsap, items }));
}

/**
 * the side's waveform: one segment per track, short bars of varying height (fixed, so it is the
 * same on every visit), quieter at each track's start and end like the gaps between songs
 */
function waveBars(n, per = 22) {
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  let out = '';
  for (let t = 0; t < n; t++) {
    out += '<span class="wave__seg">';
    for (let b = 0; b < per; b++) {
      const edge = Math.sin((Math.PI * (b + 0.5)) / per); // softer at the track's ends
      const h = 0.18 + 0.82 * edge * (0.35 + 0.65 * rnd());
      out += `<i style="--h:${h.toFixed(2)}"></i>`;
    }
    out += '</span>';
  }
  return out;
}

/** the centre label: track number + name; rolls vertically to the next track */
function setLabel(el, track, animate) {
  const next = document.createElement('span');
  next.className = 'deck__label-item';
  next.innerHTML = `<span class="deck__label-name">${esc(track.name)}</span>`;
  const prev = el.querySelector('.deck__label-item:last-child');
  el.append(next);
  const gsap = window.gsap;
  if (!animate || !gsap || !prev) {
    if (prev) prev.remove();
    return;
  }
  gsap.fromTo(next, { yPercent: 110 }, { yPercent: 0, duration: 0.5, ease: EASE });
  gsap.to(prev, { yPercent: -110, duration: 0.5, ease: EASE, onComplete: () => prev.remove() });
}

/** swing angle (degrees, about the bearing) at which the stylus sits at radius r of the record */
function angleForRadius(r) {
  const tip = (deg) => {
    const a = (deg * Math.PI) / 180;
    return { x: PIVOT.x - ARM * Math.sin(a), y: PIVOT.y + ARM * Math.cos(a) };
  };
  const dist = (deg) => Math.hypot(tip(deg).x - REC.x, tip(deg).y - REC.y);
  // the arm swings in from 0° (pointing down, off the record) towards the centre
  let closest = 0;
  for (let d = 0; d <= 90; d += 0.5) if (dist(d) < dist(closest)) closest = d;
  let lo = 0;
  let hi = closest;
  for (let k = 0; k < 40; k++) {
    const m = (lo + hi) / 2;
    if (dist(m) > r) lo = m;
    else hi = m;
  }
  return (lo + hi) / 2;
}

// ---------- desktop: pinned, the record plays through the tracks ----------
function pinned({ gsap, section, stage, items, labelEl, tracks, arm, record, count }) {
  section.classList.add('tracks--pinned');
  const REST = angleForRadius(REC.r * 1.12);
  const OUTER = angleForRadius(REC.r * 0.93);
  const INNER = angleForRadius(REC.r * 0.4);
  const setArm = (deg) => arm.setAttribute('transform', `rotate(${deg.toFixed(2)} ${PIVOT.x} ${PIVOT.y})`);
  setArm(REST);

  // descriptions: split into masked lines once, raised each time their track starts
  const splits = items.map((item) => {
    const text = item.querySelector('.track__text');
    const state = { lines: [] };
    state.split = window.SplitText
      ? window.SplitText.create(text, {
          type: 'lines',
          mask: 'lines',
          linesClass: 'reveal-line',
          autoSplit: true,
          onSplit: (self) => {
            state.lines = self.lines;
          },
        })
      : null;
    return state;
  });

  let active = -1;
  const activate = (i) => {
    if (i === active) return;
    const first = active === -1;
    active = i;
    items.forEach((item, k) => item.classList.toggle('is-active', k === i));
    setLabel(labelEl, tracks[i], !first);
    if (count) count.textContent = tracks[i].no;
    const lines = splits[i].lines;
    if (lines.length) gsap.fromTo(lines, { yPercent: 100 }, { yPercent: 0, duration: 1, ease: EASE, stagger: 0.07, delay: first ? 0 : 0.15 });
  };
  activate(0);

  const st = window.ScrollTrigger.create({
    trigger: stage,
    start: 'top top',
    end: () => `+=${window.innerHeight * 4}`,
    pin: true,
    scrub: true,
    onUpdate: (self) => {
      const p = self.progress;
      // the arm settles onto the lead-in, then travels in with the scroll
      setArm(p < 0.04 ? REST + (OUTER - REST) * (p / 0.04) : OUTER + (INNER - OUTER) * ((p - 0.04) / 0.96));
      activate(Math.min(tracks.length - 1, Math.floor(p * tracks.length)));
      // the waveform fills with the scroll: how far through the side, at a glance
      section.style.setProperty('--p', p.toFixed(4));
      section.classList.toggle('is-started', p > 0.03);
    },
    onToggle: (self) => record.classList.toggle('is-spinning', self.isActive),
  });

  // a track can be chosen: the page glides to the middle of its part of the side
  let glide = 0;
  const goTo = (i) => {
    const to = st.start + ((i + 0.5) / tracks.length) * (st.end - st.start);
    const from = window.scrollY;
    const dur = Math.min(1200, 450 + Math.abs(to - from) * 0.25);
    const t0 = performance.now();
    cancelAnimationFrame(glide);
    const step = (now) => {
      const t = Math.min(1, (now - t0) / dur);
      const e = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
      window.scrollTo(0, from + (to - from) * e);
      if (t < 1) glide = requestAnimationFrame(step);
    };
    glide = requestAnimationFrame(step);
  };
  const stopGlide = () => cancelAnimationFrame(glide);
  window.addEventListener('wheel', stopGlide, { passive: true });
  window.addEventListener('touchstart', stopGlide, { passive: true });
  const clicks = items.map((item, i) => {
    const row = item.querySelector('.track__row');
    row.setAttribute('role', 'button');
    row.tabIndex = 0;
    row.setAttribute('aria-label', `Play ${tracks[i].name}`);
    const go = (e) => {
      if (e.type === 'keydown' && e.key !== 'Enter' && e.key !== ' ') return;
      e.preventDefault();
      goTo(i);
    };
    row.addEventListener('click', go);
    row.addEventListener('keydown', go);
    return () => {
      row.removeEventListener('click', go);
      row.removeEventListener('keydown', go);
      row.removeAttribute('role');
      row.removeAttribute('tabindex');
      row.removeAttribute('aria-label');
    };
  });

  return () => {
    st.kill();
    clicks.forEach((off) => off());
    window.removeEventListener('wheel', stopGlide);
    window.removeEventListener('touchstart', stopGlide);
    splits.forEach((s) => s.split && s.split.revert());
    section.classList.remove('tracks--pinned');
    record.classList.remove('is-spinning');
    items.forEach((item, k) => item.classList.toggle('is-active', k === 0));
  };
}

// ---------- mobile: stacked; rows and descriptions reveal as they arrive ----------
function stacked({ gsap, items }) {
  const splits = [];
  items.forEach((item) => {
    const row = item.querySelector('.track__row');
    const rule = item.querySelector('.track__rule');
    const text = item.querySelector('.track__text');
    const trigger = { trigger: item, start: 'top 85%', once: true };
    gsap.fromTo(rule, { scaleX: 0, transformOrigin: '0% 50%' }, { scaleX: 1, duration: 1, ease: EASE, scrollTrigger: trigger });
    gsap.fromTo(row, { autoAlpha: 0, y: 12 }, { autoAlpha: 1, y: 0, duration: 1, ease: EASE, scrollTrigger: { ...trigger } });
    if (window.SplitText) {
      splits.push(
        window.SplitText.create(text, {
          type: 'lines',
          mask: 'lines',
          linesClass: 'reveal-line',
          autoSplit: true,
          onSplit: (self) =>
            gsap.from(self.lines, { yPercent: 100, duration: 1, ease: EASE, stagger: 0.07, delay: 0.1, scrollTrigger: { ...trigger } }),
        })
      );
    }
  });
  return () => splits.forEach((s) => s.revert());
}
