/*
  Renders a project as a horizontal sequence of full-screen panels.

  Panel kinds
    cover   full-width introduction (title / logo, meta, brief + concept blocks, links)
    intro   introduction with a side visual (legacy layout)
    split   text column + visual
    stack   wide heading + text across the top, large visual below
    visual  caption bar + visual
  Visual layouts
    single | row | grid | feature | tiles (captioned grid, `cols`)
  Fitting: every media group gets its combined aspect ratio (--r), its number of
  rows (--rows) and a gap multiplier (--k) so CSS sizes it to the largest box
  that fits the panel without cropping (see css/case-study.css).
*/
import { mediaHTML, esc } from './utils.js';
import { projectHref } from '../data/projects.js';
import { siteInfo } from '../data/site.js';

const pad = (n) => String(n).padStart(2, '0');

/** Inline background for a textured surface: { color, texture }. */
const surfaceStyle = (s) =>
  s ? `background-color:${s.color};${s.texture ? `background-image:url('${s.texture}');background-repeat:repeat;` : ''}` : '';
const ratio = (item) => (item && item.w && item.h ? item.w / item.h : 16 / 9);

/** Geometry for the fit-to-panel sizing in CSS. */
function geometry(layout, items, panel) {
  const r = items.map(ratio);
  switch (layout) {
    case 'grid': {
      const rows = items.length > 2 ? 2 : 1;
      const row = r.slice(0, 2);
      return { rows, sum: row.reduce((a, b) => a + b, 0), k: 1, cols: row.map((x) => `${x.toFixed(3)}fr`).join(' ') };
    }
    case 'feature': {
      const [big, ...rest] = r;
      const side = rest.length ? Math.max(...rest) : 0;
      return { rows: 2, sum: 2 * big + side, k: 1 + big, cols: `${(2 * big).toFixed(3)}fr ${side.toFixed(3)}fr` };
    }
    case 'tiles': {
      const cols = panel.cols || Math.min(items.length, 4);
      const rows = Math.ceil(items.length / cols);
      const cell = panel.cellRatio || Math.max(...r);
      return { rows, sum: cols * cell, k: cols - 1, cols: `repeat(${cols}, minmax(0, 1fr))` };
    }
    case 'row':
      return { rows: 1, sum: r.reduce((a, b) => a + b, 0), k: items.length - 1, cols: r.map((x) => `${x.toFixed(3)}fr`).join(' ') };
    default:
      return { rows: 1, sum: r[0] || 16 / 9, k: 0, cols: '1fr' };
  }
}

function itemHTML(item, panel, sizes) {
  const media = mediaHTML(item, { sizes });
  const nw = panel.native && item.w ? ` style="--nw:${item.w}px"` : '';
  const body = panel.native ? media.replace('class="media', `data-nw class="media`).replace('style="--ar', `style="--nw:${item.w}px;--ar`) : media;
  if (!item.caption && !item.note) return body;
  return `<figure class="tile"${nw}>
      ${body}
      <figcaption class="tile__cap">
        ${item.caption ? `<span class="tile__name">${esc(item.caption)}</span>` : ''}
        ${item.note ? `<span class="tile__note">${esc(item.note)}</span>` : ''}
      </figcaption>
    </figure>`;
}

function mediaGroup(panel) {
  const items = (panel.media || []).filter(Boolean);
  if (!items.length) return '';
  const layout = items.length === 1 && panel.layout !== 'tiles' ? 'single' : panel.layout;
  const g = geometry(layout, items, panel);
  const sizes = panel.full ? '100vw' : layout === 'single' ? '(min-width: 781px) 90vw, 100vw' : '(min-width: 781px) 50vw, 50vw';
  const attrs = [
    `data-layout="${layout}"`,
    panel.native ? 'data-native' : '',
    panel.frame ? `data-frame="${panel.frame}"` : '',
    items.some((i) => i.caption || i.note) ? 'data-captions' : '',
  ].join(' ');
  return `
    <div class="pm" ${attrs}
         style="--r:${g.sum.toFixed(3)};--rows:${g.rows};--k:${g.k.toFixed(3)};--mcols:${panel.mobileCols || 1};${panel.scale ? `--s:${panel.scale};` : ''}grid-template-columns:${g.cols}">
      ${items.map((it) => itemHTML(it, panel, sizes)).join('')}
    </div>`;
}

/* ---------- Non-image blocks ---------- */

function flowBlock(extra) {
  return `
    <ol class="flow" aria-label="${esc(extra.label)}">
      ${extra.steps
        .map(
          (s, i) => `
        <li class="flow__step${s.branch ? ' flow__step--branch' : ''}">
          <span class="flow__num">${pad(i + 1)}</span>
          <span class="flow__title">${esc(s.title)}</span>
          <span class="flow__note">${esc(s.note)}</span>
        </li>`
        )
        .join('')}
    </ol>`;
}

function paletteBlock(extra) {
  return `
    <div class="extra">
      <h3 class="extra__label">${esc(extra.label)}</h3>
      <ul class="palette">
        ${extra.colors
          .map(
            (c) => `
          <li class="palette__chip">
            <span class="palette__swatch" style="background:${c.hex}"></span>
            <span class="palette__name">${esc(c.name)}</span>
            <span class="palette__hex">${esc(c.hex)}</span>
          </li>`
          )
          .join('')}
      </ul>
    </div>`;
}

function typeBlock(extra) {
  return `
    <div class="extra">
      <h3 class="extra__label">${esc(extra.label)}</h3>
      <dl class="typefaces">
        ${extra.faces
          .map((f) => `<div class="typefaces__row"><dt>${esc(f.name)}</dt><dd>${esc(f.role)}</dd></div>`)
          .join('')}
      </dl>
    </div>`;
}

/** Large colour + type board, rendered live (real fonts where the project's faces are web-available). */
function systemBlock(extra) {
  const colors = extra.colors || [];
  const faces = extra.faces || [];
  return `
    <div class="system">
      ${
        colors.length
          ? `<div class="system__col">
        <h3 class="extra__label">${esc(extra.colorLabel || 'Colour')}</h3>
        <ul class="system__swatches" style="--n:${colors.length}">
          ${colors
            .map(
              (c) => `<li class="system__swatch">
              <span class="system__chip" style="background:${c.hex}"></span>
              ${c.name ? `<span class="system__name">${esc(c.name)}</span>` : ''}
              <span class="system__hex">${esc(c.hex)}</span>
            </li>`
            )
            .join('')}
        </ul>
      </div>`
          : ''
      }
      ${
        faces.length
          ? `<div class="system__col">
        <h3 class="extra__label">${esc(extra.typeLabel || 'Typography')}</h3>
        <div class="system__faces">
          ${faces
            .map(
              // A live "Aa" sample only for faces that are actually loaded; others are named, never faked.
              (f) => `<div class="specimen${f.css ? '' : ' specimen--named'}">
              ${f.css ? `<span class="specimen__aa" style="${esc(f.css)}">Aa</span>` : ''}
              <div class="specimen__meta">
                <span class="specimen__name"${f.css ? ` style="${esc(f.css)}"` : ''}>${esc(f.name)}</span>
                ${f.role ? `<span class="specimen__role">${esc(f.role)}</span>` : ''}
                ${
                  f.css
                    ? `<span class="specimen__glyphs" style="${esc(f.css)}">abcdefghijklmnopqrstuvwxyz<br />ABCDEFGHIJKLMNOPQRSTUVWXYZ</span>`
                    : ''
                }
              </div>
            </div>`
            )
            .join('')}
        </div>
      </div>`
          : ''
      }
    </div>`;
}

/*
  A collection of materials (THE ALCHEMIST textures, 2026-12-06): a few chosen images placed freely at
  different sizes and depths instead of a grid. They drift with the pointer (js/modules/materials.js);
  each opens large, at its own proportions, and the visitor can move through the collection from there.
  Item: { ...media, name, x, y (centre, % of the field), s (width, share of the field), d (depth 0..1) }
*/
function materialsBlock(extra) {
  const items = (extra.items || []).filter((it) => it && it.src);
  const img = (it, sizes) =>
    `<img src="${it.src}"${it.sm ? ` srcset="${it.sm} 900w, ${it.src} ${it.w}w" sizes="${sizes}"` : ''} width="${it.w}" height="${it.h}" alt="${esc(it.alt || '')}" loading="lazy" decoding="async" draggable="false" />`;
  return `
    <div class="mat no-drag" data-materials>
      <ul class="mat__field" aria-label="${esc(extra.label || 'Materials')}">
        ${items
          .map(
            (it, i) => `
          <li class="mat__item" style="--x:${it.x};--y:${it.y};--s:${it.s};--d:${it.d ?? 0.5};--ar:${(it.w / it.h).toFixed(4)};--i:${i}">
            <button class="mat__btn" type="button" data-mat="${i}" aria-label="${esc(it.name)}: view larger">
              ${img(it, '(min-width: 781px) 30vw, 60vw')}
            </button>
            <span class="mat__name" aria-hidden="true">${esc(it.name)}</span>
          </li>`
          )
          .join('')}
      </ul>
      <div class="mat__focus" data-mat-focus hidden role="dialog" aria-modal="false" aria-label="Material">
        <figure class="mat__stage">
          <img class="mat__big" alt="" decoding="async" draggable="false" />
          <figcaption class="mat__cap"><span class="mat__cap-name" data-mat-name></span><span class="mat__cap-count" data-mat-count></span></figcaption>
        </figure>
        <button class="mat__nav mat__nav--prev" type="button" data-mat-prev aria-label="Previous material">←</button>
        <button class="mat__nav mat__nav--next" type="button" data-mat-next aria-label="Next material">→</button>
        <button class="mat__close" type="button" data-mat-close aria-label="Back to the collection">Close</button>
      </div>
      <script type="application/json" data-mat-data>${JSON.stringify(
        items.map((it) => ({ src: it.src, w: it.w, h: it.h, alt: it.alt || '', name: it.name }))
      ).replace(/</g, '\\u003c')}</script>
    </div>`;
}

function sideExtra(extra) {
  if (!extra) return '';
  if (extra.type === 'palette') return paletteBlock(extra);
  if (extra.type === 'type') return typeBlock(extra);
  if (extra.type === 'materials' && extra.hint) return `<p class="panel__note mat__hint">${esc(extra.hint)}</p>`;
  return '';
}

const isVisualExtra = (extra) => extra && (extra.type === 'flow' || extra.type === 'system');

function linksHTML(links = []) {
  if (!links.length) return '';
  return `<p class="panel__links">${links
    .map(
      (l) =>
        `<a class="panel__cta" href="${esc(l.href)}" target="_blank" rel="noopener">${esc(l.label)} <span aria-hidden="true">↗</span><span class="sr-only"> (opens in a new tab)</span></a>`
    )
    .join('')}</p>`;
}

/* ---------- Text blocks ---------- */

function metaList(meta = {}) {
  const rows = [
    ['Year', meta.year],
    ['Design Field', meta.field],
    ['Client', meta.client],
    ['Design Collaboration', meta.collaboration],
  ].filter(([, v]) => v);
  if (!rows.length) return '';
  return `<dl class="panel__meta">${rows
    .map(([k, v]) => `<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`)
    .join('')}</dl>`;
}

const paragraphs = (text = []) => text.map((t) => `<p>${esc(t)}</p>`).join('');

const hint = `
  <p class="panel__hint" aria-hidden="true">
    <span class="hint-desktop">Scroll, drag or use the arrow keys</span>
    <span class="hint-touch">Swipe to explore</span>
    <span class="panel__hint-arrow">→</span>
  </p>`;

/*
  One layout for every panel (2026-12-06): the text column on the LEFT, the visual on the RIGHT.
  In the text column the heading always comes first and everything that supports it (note, lead,
  paragraphs, links) sits underneath it, never beside it. On phones the column simply stacks:
  text first, then the visual.
*/
function coverPanel(project, section, headingId) {
  const mark = section.mark
    ? `<img class="cover__mark" src="${section.mark.src}" width="${section.mark.w}" height="${section.mark.h}" alt="${esc(project.title)}" />`
    : esc(project.title);
  return `
    <div class="panel__text cover" data-scroll>
      <h1 class="cover__title${section.mark ? ' cover__title--mark' : ''}" id="${headingId}">${mark}</h1>
      ${section.quote ? `<p class="cover__quote">${esc(section.quote)}</p>` : ''}
      ${metaList(project.meta)}
      ${linksHTML(section.links)}
      ${hint}
    </div>`;
}

/** One of the cover's text blocks (The Brief, The Concept...) on its own panel; `join` blocks follow below. */
function blockText(group, headingId) {
  const [first, ...rest] = group;
  return `
    <div class="panel__text" data-scroll>
      <h2 class="panel__title" id="${headingId}">${esc(first.label)}</h2>
      <div class="panel__body">${paragraphs(first.text)}</div>
      ${rest
        .map(
          (b) => `
        <h3 class="panel__lead">${esc(b.label)}</h3>
        <div class="panel__body">${paragraphs(b.text)}</div>`
        )
        .join('')}
    </div>`;
}

function introText(project, section, headingId) {
  return `
    <div class="panel__text" data-scroll>
      <span class="panel__index">${project.number}</span>
      <h1 class="panel__title panel__title--display" id="${headingId}">${esc(project.title)}</h1>
      ${metaList(project.meta)}
      ${section.lead ? `<h2 class="panel__lead">${esc(section.lead)}</h2>` : ''}
      <div class="panel__body">${paragraphs(section.text)}</div>
      ${hint}
    </div>`;
}

/** First panel of a section: heading, then (below it) the panel note, lead, text, extras and links. */
function sectionText(section, num, headingId, panel, extra) {
  return `
    <div class="panel__text" data-scroll>
      <span class="panel__eyebrow">${pad(num)}</span>
      <h2 class="panel__title" id="${headingId}">${esc(section.title)}</h2>
      ${panel.note ? `<p class="panel__note">${esc(panel.note)}</p>` : ''}
      ${section.lead ? `<h3 class="panel__lead">${esc(section.lead)}</h3>` : ''}
      <div class="panel__body">${paragraphs(section.text)}</div>
      ${sideExtra(extra)}
      ${linksHTML(section.links)}
    </div>`;
}

/** Visual-only panels: the section name with the panel note under it. On a section's first panel it is
    the full section heading (same size as every section heading, 2026-12-06); on the panels that
    follow it repeats quieter. */
function captionText(section, num, headingId, panel, pi = 1) {
  return `
    <div class="panel__text panel__text--caption">
      <span class="panel__eyebrow">${pad(num)}</span>
      <h2 class="panel__title${pi === 0 ? '' : ' panel__title--small'}" id="${headingId}">${esc(section.title)}</h2>
      ${panel.note ? `<p class="panel__note">${esc(panel.note)}</p>` : ''}
    </div>`;
}

/* ---------- Panels ---------- */

/** Groups a cover's blocks: each starts a panel, a block with `join` continues the one before. */
function blockGroups(blocks = []) {
  const groups = [];
  blocks.forEach((b) => (b.join && groups.length ? groups[groups.length - 1].push(b) : groups.push([b])));
  return groups;
}

/** Flattens sections into panel descriptors (one per screen). */
export function buildPanels(project) {
  const list = [];
  project.sections.forEach((section, si) => {
    if (section.kind === 'cover') {
      // the cover itself, then each text block on its own panel, each with its own visual
      const groups = blockGroups(section.blocks);
      const parts = 1 + groups.length;
      list.push({ section, si, panel: { media: [section.visual].filter(Boolean) }, pi: 0, parts });
      groups.forEach((group, gi) => list.push({ section, si, group, panel: { media: [group[0].media].filter(Boolean) }, pi: gi + 1, parts }));
      return;
    }
    const panels = section.panels && section.panels.length ? section.panels : [{}];
    panels.forEach((panel, pi) => list.push({ section, si, panel, pi, parts: panels.length }));
  });
  list.push({ next: true });
  return list;
}

function panelHTML(project, entry, index, total) {
  const id = `panel-${index + 1}`;
  const headingId = `${id}-title`;
  const label = `${index + 1} of ${total}`;

  if (entry.next) return nextPanel(project, id, headingId, label);

  const { section, si, panel, pi, parts } = entry;
  const num = si + 1;
  const panelId = pi === 0 ? section.id : `${section.id}-${pi + 1}`;
  const open = (kind, extraCls = '', style = '') => `
    <section class="panel panel--${kind}${panel.wide ? ' panel--wide' : ''}${panel.full ? ' panel--full' : ''}${panel.cls ? ` ${panel.cls}` : ''}${extraCls}" id="${panelId}"
             data-panel data-section="${si}" role="group" aria-roledescription="panel"
             aria-labelledby="${headingId}" aria-describedby="${id}-pos"${style ? ` style="${style}"` : ''}>
      <span class="sr-only" id="${id}-pos">Panel ${label}</span>`;

  if (section.kind === 'cover') {
    const text = pi === 0 ? coverPanel(project, section, headingId) : blockText(entry.group, headingId);
    return `${open(pi === 0 ? 'cover' : 'split', pi === 0 ? '' : ' panel--block', pi === 0 ? surfaceStyle(section.surface) : '')}
      <div class="panel__inner">
        ${text}
        <div class="panel__visual">${mediaGroup(panel)}</div>
      </div>
    </section>`;
  }

  const isIntro = section.kind === 'intro' && pi === 0;
  const hasText = pi === 0 && (isIntro || (section.text && section.text.length) || (panel.extra && !isVisualExtra(panel.extra)) || section.links);

  let text;
  if (isIntro) text = introText(project, section, headingId);
  else if (hasText) text = sectionText(section, num, headingId, panel, isVisualExtra(panel.extra) ? null : panel.extra);
  else text = captionText(section, num, headingId, panel, pi);

  let visual = '';
  if (panel.extra?.type === 'flow') visual = flowBlock(panel.extra);
  else if (panel.extra?.type === 'system') visual = systemBlock(panel.extra) + mediaGroup(panel);
  else if (panel.extra?.type === 'materials') visual = materialsBlock(panel.extra);
  else visual = mediaGroup(panel);

  // Detailed diagrams can be opened at full resolution (useful on small screens).
  if (panel.zoom) {
    const items = (panel.media || []).filter(Boolean);
    visual += `<p class="pm__zoom">${items
      .map(
        (it, k) =>
          `<a href="${it.src}" target="_blank" rel="noopener">View full size${items.length > 1 ? ` ${k + 1}` : ''} <span aria-hidden="true">↗</span><span class="sr-only">: ${esc(it.alt || '')} (opens in a new tab)</span></a>`
      )
      .join('')}</p>`;
  }

  const kind = isIntro ? 'intro' : 'split';
  const visualCls = isVisualExtra(panel.extra) ? ' panel__visual--flow' : '';

  return `${open(kind, hasText || isIntro ? '' : ' panel--quiet')}
      <div class="panel__inner">
        ${text}
        <div class="panel__visual${visualCls}">${visual}</div>
      </div>
    </section>`;
}
function nextPanel(project, id, headingId, label) {
  const next = project.__next;
  const banner = (next?.banner || []).filter(Boolean);
  const showNext = next && next.slug !== project.slug;
  return `
    <section class="panel panel--next" id="next" data-panel data-section="next" role="group"
             aria-roledescription="panel" aria-labelledby="${headingId}" aria-describedby="${id}-pos">
      <span class="sr-only" id="${id}-pos">Panel ${label}</span>
      <div class="panel__inner">
        <div class="next">
          <h2 class="sr-only" id="${headingId}">Continue</h2>
          ${
            showNext
              ? `<a class="next__link" href="${projectHref(next)}">
                  <span class="next__eyebrow">Next Project</span>
                  <span class="next__title">${esc(next.title)} <span aria-hidden="true">→</span></span>
                  <span class="next__visual" style="--count:${banner.length}">
                    ${banner.map((b) => mediaHTML(b, { fit: 'cover', sizes: `${Math.round(60 / banner.length)}vw` })).join('')}
                  </span>
                </a>`
              : ''
          }
          <div class="next__foot">
            <a class="next__all" href="/index.html#work">← All Work</a>
            <button class="next__restart" type="button" data-goto="0">Back to start ↺</button>
            ${(project.links || []).map((l) => `<a class="next__ext" href="${esc(l.href)}" target="_blank" rel="noopener">${esc(l.label)} ↗</a>`).join('')}
            <a class="next__mail" href="mailto:${siteInfo.email}">${siteInfo.email}</a>
          </div>
        </div>
      </div>
    </section>`;
}

/*
  Zoom sequence: one stage pinned (position: sticky) across two snap stops. The stage is the
  first flex child with a negative right margin, so the stops scroll over it while it stays put;
  js/modules/zoomSequence.js maps the scroll between the stops to --z (0 → 1).
*/
function sequenceStage(section) {
  const s = section.sequence;
  const v = s.media;
  return `
    <div class="zseq__stage" style="${surfaceStyle(s.surface)}">
      <div class="zseq__frame" aria-hidden="true">
        <video src="${v.src}" muted loop playsinline preload="metadata" data-zoom-video></video>
      </div>
      <p class="sr-only">${esc(v.alt || '')}</p>
      <button class="zseq__toggle" type="button" data-zoom-toggle aria-pressed="false">Pause</button>
    </div>`;
}

export function renderCase(root, project, next) {
  project.__next = next;
  const entries = buildPanels(project);
  let html = '';
  entries.forEach((e, i) => {
    const seq = !e.next && e.section.sequence;
    if (seq && e.pi === 0) html += `<div class="zseq" data-zoom-seq>${sequenceStage(e.section)}`;
    html += panelHTML(project, e, i, entries.length);
    if (seq && e.pi === e.parts - 1) html += '</div>';
  });
  root.innerHTML = html;
  return entries;
}

/** Bottom bar: back link, section markers, counter, prev/next and a progress line. */
export function renderHud(root, project, entries) {
  const markers = [];
  entries.forEach((e, i) => {
    if (e.next) markers.push({ i, title: 'Next' });
    else if (e.pi === 0) markers.push({ i, title: e.si === 0 ? 'Intro' : e.section.title });
  });

  root.innerHTML = `
    <a class="hud__back" href="/index.html#work"><span aria-hidden="true">←</span> All Work</a>
    <nav class="hud__markers" aria-label="${esc(project.title)} sections">
      <ol>
        ${markers
          .map(
            (mk) => `
          <li><button type="button" class="hud__marker" data-goto="${mk.i}" data-marker="${mk.i}">
            <span class="hud__marker-tick" aria-hidden="true"></span>
            <span class="hud__marker-label">${esc(mk.title)}</span>
          </button></li>`
          )
          .join('')}
      </ol>
    </nav>
    <div class="hud__right">
      <span class="hud__count" aria-hidden="true"><span data-count>01</span> / ${pad(entries.length)}</span>
      <button type="button" class="hud__arrow" data-prev aria-label="Previous panel">←</button>
      <button type="button" class="hud__arrow" data-next aria-label="Next panel">→</button>
    </div>
    <div class="hud__progress" aria-hidden="true"><span data-progress></span></div>
    <p class="sr-only" aria-live="polite" data-live></p>
  `;
  return markers;
}
