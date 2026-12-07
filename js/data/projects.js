/*
  Project content for the horizontal case studies.
  Visuals come from assets/works via the generated media map
  (tools/build-assets.ps1 -> js/data/media.js).

  Copy is the client-supplied text only. Metadata that hasn't been supplied
  stays '' and is simply not rendered (no TODO markers on the live site).

  Shape:
    sections: [{ id, title, text: [paragraphs], panels: [panel, ...] }]
    panel:    { layout, media: [...], wide?, mobileCols?, extra? }
      layout: 'single' | 'row' (shared height, widths follow each asset's ratio)
              | 'grid' (2 x 2) | 'feature' (one large + a stack)
      extra:  optional non-image block: { type: 'flow' | 'palette' | 'type', ... }
    The first panel of a section carries its title + text; following panels
    of the same section are visual continuations.
*/
import { media as baseMedia } from './media.js';
import { mediaExtra } from './mediaExtra.js'; // second-round assets (tools/build-final-assets.ps1)
import { mediaPosters } from './mediaPosters.js'; // the definitive VU posters (tools/build-vu-posters.ps1)
import { mediaProduct } from './mediaProduct.js'; // the VU product photographs (tools/build-vu-product.ps1)

const media = { ...baseMedia, ...mediaExtra, ...mediaPosters, ...mediaProduct };

function m(key, alt) {
  const item = media[key];
  if (!item) {
    console.warn(`[projects] missing media: ${key}`);
    return null;
  }
  return { key, ...item, alt };
}

const video = (key, alt, { w = 1920, h = 1080, poster = null } = {}) => {
  const item = m(key, alt);
  return item ? { ...item, w, h, poster: poster ? media[poster] : null } : null;
};

/* The final films supplied on 2026-12-06, encoded for the web from the originals in the project
   root (same picture, only black side bars cropped where noted). sound: plays with its soundtrack
   when the visitor presses play; controls: a silent loop the visitor can also pause and scrub. */
const clip = (src, alt, w, h, extra = {}) => ({ type: 'video', src, alt, w, h, ...extra });
export const projects = [
  /* ------------------------------------------------------------------ */
  // VOID303 — story follows the project PDF (assets/works/VOID303/VOID303.pdf):
  // concept → logo → palette + type → visual language → posters → pass → merch → mockups → social → landing page.
  {
    number: '01',
    slug: 'void303',
    title: 'VOID303',
    status: 'live',
    meta: { year: '', field: 'Creative Code', client: '' },
    category: 'Creative Code',
    description: 'Identity for a futuristic acid techno festival, designed in code, with a landing page as the final application.',
    links: [{ label: 'Live site', href: 'https://eden8barzilay.github.io/VOID303/' }],
    cover: m('void303/poster-01', 'VOID303 poster: halftone portrait in sunglasses above the VOID303 wordmark'),
    // Work-archive hover band (wide crop of the project's own imagery)
    hover: { media: [m('void303/mockup-tee-group', '')], position: 'center 40%' },
    banner: [
      m('void303/poster-01', ''),
      m('void303/poster-02', ''),
      m('void303/poster-03', ''),
      m('void303/poster-04', ''),
    ],
    sections: [
      {
        id: 'intro',
        kind: 'cover',
        title: 'VOID303',
        mark: m('void303/wordmark', 'VOID303'),
        // the cover's key visual, then each block on its own panel with its own picture (2026-12-06)
        visual: m('void303/poster-01', 'VOID303 poster: halftone portrait in sunglasses above the VOID303 wordmark'),
        blocks: [
          {
            label: 'The Brief',
            media: m('void303/landing-hero', 'The VOID303 landing page, built in code: the hero with the halftone portrait and the wordmark'),
            text: [
              'For a Creative Code course, create the identity for a futuristic festival. The work was designed in code, with a landing page as the final application.',
            ],
          },
          {
            label: 'The Concept',
            media: m('void303/poster-04', 'VOID303 poster: a halftone moon in the dark'),
            text: [
              'I chose an acid techno festival. “VOID” felt mysterious and atmospheric, while “303” refers to the famous synthesizer associated with the sound of techno.',
            ],
          },
        ],
        links: [{ label: 'Visit the live site', href: 'https://eden8barzilay.github.io/VOID303/' }],
      },
      {
        id: 'name',
        title: 'Name & Logo',
        panels: [
          {
            layout: 'row',
            mobileCols: 1,
            note: 'VOID, the atmosphere. 303, the synthesizer.',
            media: [
              m('void303/logo', 'VOID303 logo: distressed white wordmark on black'),
              m('void303/tb-303', 'Halftone illustration of the 303 bass synthesizer'),
            ],
          },
        ],
      },
      {
        id: 'visual-system',
        title: 'Visual System',
        panels: [
          {
            layout: 'none',
            note: 'Colour palette and typography',
            extra: {
              type: 'system',
              colors: [{ hex: '#000000' }, { hex: '#FFFFFF' }, { hex: '#78F702' }],
              faces: [
                { name: 'Monument Extended', role: 'Display' },
                { name: 'IBM Plex Sans', role: 'Text', css: "font-family:'IBM Plex Sans',sans-serif" },
              ],
            },
          },
          {
            layout: 'row',
            mobileCols: 3,
            note: 'Graphic elements',
            media: [
              m('void303/element-crosshair', 'Acid green crosshair graphic element'),
              m('void303/element-globe', 'Acid green wireframe globe graphic element'),
              m('void303/moon', 'Halftone moon'),
            ],
          },
        ],
      },
      {
        id: 'visual-language',
        title: 'Visual Language',
        panels: [
          {
            layout: 'row',
            mobileCols: 2,
            note: 'Halftone portraits',
            media: [
              m('void303/model-01', 'Halftone portrait in wraparound sunglasses, hands clasped'),
              m('void303/model-03', 'Halftone portrait in narrow sunglasses and a high collar'),
              m('void303/model-04', 'Halftone portrait, hand to sunglasses, chain necklace'),
              m('void303/model-05', 'Halftone portrait, arms crossed, sunglasses'),
              m('void303/model-02', 'Halftone figure in platform boots, striding'),
            ],
          },
        ],
      },
      {
        id: 'posters',
        title: 'Posters',
        panels: [
          {
            layout: 'row',
            mobileCols: 2,
            media: [
              m('void303/poster-01', 'Poster 1: halftone portrait in sunglasses'),
              m('void303/poster-02', 'Poster 2: halftone close up of an eye'),
              m('void303/poster-03', 'Poster 3: halftone figure striding in platform boots'),
              m('void303/poster-04', 'Poster 4: halftone moon'),
            ],
          },
          {
            layout: 'row',
            mobileCols: 1,
            note: 'Posters in use',
            media: [
              m('void303/mockup-poster-street', 'VOID303 poster in a street display case at night'),
              m('void303/mockup-poster-subway', 'VOID303 poster on a subway platform'),
            ],
          },
        ],
      },
      {
        id: 'pass',
        title: 'Pass Card',
        panels: [
          { layout: 'single', media: [m('void303/ticket', 'VOID303 pass card on a phone screen: moon artwork, pass details and a QR code')] },
        ],
      },
      {
        id: 'merch',
        title: 'Merch',
        panels: [
          {
            layout: 'grid',
            mobileCols: 2,
            media: [
              m('void303/merch-tee', 'VOID303 tees, front and back'),
              m('void303/merch-beanie', 'VOID303 beanie'),
              m('void303/merch-shades', 'VOID303 shield sunglasses'),
              m('void303/merch-chain', 'VOID303 chain necklace'),
            ],
          },
          {
            layout: 'row',
            mobileCols: 1,
            note: 'Mockups',
            media: [
              m('void303/mockup-tee-held', 'VOID303 moon tee held up in a dark venue'),
              m('void303/mockup-tee-group', 'Group wearing VOID303 apparel'),
            ],
          },
        ],
      },
      {
        id: 'social',
        title: 'Social',
        panels: [
          {
            layout: 'row',
            mobileCols: 2,
            // the promo film (VOID.mp4) beside the still post
            media: [
              clip('/build/assets/works/void303/promo.mp4', 'VOID303 promo film: the wordmark over black and white crowd scenes', 1080, 1920, { poster: { src: '/build/assets/works/void303/promo-poster.jpg' } }),
              m('void303/social-story', 'VOID303 vertical social post: wordmark over a motion blurred crowd'),
            ],
          },
        ],
      },
      {
        id: 'landing',
        title: 'Landing Page',
        stack: true,
        lead: 'Final application',
        text: ['The identity comes together in the coded landing page, the final application of the project.'],
        links: [{ label: 'Visit the live site', href: 'https://eden8barzilay.github.io/VOID303/' }],
        panels: [
          {
            layout: 'feature',
            frame: 'browser',
            mobileCols: 1,
            media: [
              m('void303/landing-hero', 'VOID303 landing page: hero with the wordmark and a halftone portrait'),
              m('void303/landing-about', 'VOID303 landing page: about section'),
              m('void303/landing-merch', 'VOID303 landing page: merchandise section'),
            ],
          },
          {
            layout: 'row',
            frame: 'browser',
            mobileCols: 1,
            note: 'Artists and tickets',
            media: [
              m('void303/landing-artists', 'VOID303 landing page: top artists section'),
              m('void303/landing-tickets', 'VOID303 landing page: tickets section'),
            ],
          },
          {
            layout: 'row',
            mobileCols: 2,
            note: 'On mobile',
            // VOID1.mp4: the site scrolled on a phone (black side bars cropped), beside the pass card
            media: [
              clip('/build/assets/works/void303/mobile-scroll.mp4', 'VOID303 site on a phone: scrolling through the passes and the pass card', 640, 1080, { poster: { src: '/build/assets/works/void303/mobile-scroll-poster.jpg' } }),
              m('void303/ticket', 'VOID303 pass card on a phone screen'),
            ],
          },
        ],
      },
    ],
  },

  /* ------------------------------------------------------------------ */
  // VU — branding. Brief → concept → name → identity → app → posters → merch → social.
  {
    number: '02',
    slug: 'vu',
    title: 'VU',
    status: 'live',
    meta: { year: '', field: 'Branding', client: '' },
    category: 'Branding',
    description: 'A candy brand about the little things that sweeten the day, built around a stylish, playful pause with soap bubbles.',
    cover: m('vu/poster-final-03', 'VU poster: glowing pause symbol over a blurred crowd: A better pause. A better view.'),
    hover: { media: [m('vu/mockup-tshirt', '')], position: 'center 38%' },
    banner: [m('vu/book-01', '')],
    sections: [
      {
        id: 'intro',
        kind: 'cover',
        title: 'VU',
        mark: m('vu/logo-black', 'VU'),
        visual: m('vu/poster-final-03', 'VU poster: glowing pause symbol over a blurred crowd: A better pause. A better view.'),
        blocks: [
          {
            label: 'The Brief',
            media: m('vu/mockup-packaging', 'VU packaging: a slim black box with the pause symbol and a prism of colour'),
            text: [
              'Create a candy brand.',
              'I read “candy” more widely than the sweet itself, as everything that sweetens our day. The small moments, experiences and little pleasures that make everyday life feel a little sweeter. The task remained to create a distinctive candy brand and its visual identity.',
            ],
          },
          {
            label: 'The Concept',
            media: m('vu/poster-final-01', 'VU poster: a woman reading on a bench, soap bubbles drifting past the glowing pause symbol: One pause can change the view.'),
            text: [
              'The little pleasure VU sweetens the day with is a pause. I built the brand around taking a “smoke break” in the middle of the day, even for people who do not smoke. Instead of a cigarette, VU offers adults a stylish moment with soap bubbles.',
              'The brand treats blowing bubbles as a small, playful pause for adults. It should feel stylish and considered, not childish.',
            ],
          },
        ],
      },
      {
        id: 'name',
        title: 'The Name',
        stack: true,
        text: ['The name VU is meant to read like “view,” with the umlaut over the U shaping the pronunciation.'],
        panels: [
          { layout: 'single', media: [m('vu/book-04', 'Brand book: logo construction: VÜ pronounced “View”')] },
        ],
      },
      {
        id: 'logo',
        title: 'Logo',
        panels: [
          {
            layout: 'row',
            mobileCols: 1,
            // the logo animation (VU logo_1.mp4, cropped to its cream frame) beside the logo sheet
            media: [
              clip('/build/assets/works/vu/logo-motion.mp4', 'The VÜ logo drawing itself, letter by letter', 608, 1080, { poster: { src: '/build/assets/works/vu/logo-motion-poster.jpg' } }),
              m('vu/book-05', 'VÜ logo in black and in off white'),
            ],
          },
        ],
      },
      {
        id: 'brand-idea',
        title: 'Brand Idea',
        panels: [
          {
            layout: 'single',
            note: 'Design system and brand idea flow, from the brand book',
            media: [m('vu/book-12', 'Brand book: design system and brand idea flow: world, pause, bubbles, new view')],
          },
        ],
      },
      {
        id: 'identity',
        title: 'Visual Identity',
        panels: [
          {
            layout: 'row',
            mobileCols: 1,
            note: 'Colour and typography',
            media: [
              m('vu/book-06', 'Colour palette: black, off white and a prism spectrum accent'),
              m('vu/book-07', 'Typography: General Sans primary font and DIN Condensed for the logo'),
            ],
          },
          {
            layout: 'tiles',
            cols: 4,
            mobileCols: 2,
            note: 'Graphic elements',
            media: [
              { ...m('vu/el-pause', 'Glowing pause symbol'), caption: 'Pause' },
              { ...m('vu/el-light', 'Diagonal beam of light'), caption: 'Light' },
              { ...m('vu/el-prism', 'Prism spectrum'), caption: 'Prism spectrum' },
              { ...m('vu/el-rainbow', 'Rainbow light trail'), caption: 'Rainbow' },
            ],
          },
          {
            layout: 'row',
            mobileCols: 1,
            note: 'Icons and verbal language',
            media: [
              m('vu/book-10', 'Icon set: presence, pause, connection, new view, reset'),
              m('vu/book-09', 'Verbal language: “One Pause Changes The View.”, “Take a VÜ.” and other lines'),
            ],
          },
          {
            layout: 'single',
            note: 'Photographic language',
            media: [m('vu/book-11', 'Photographic language: black and white, motion blurred crowds')],
          },
        ],
      },
      {
        id: 'app',
        title: 'App',
        panels: [
          {
            layout: 'row',
            mobileCols: 2,
            media: [
              m('vu/app-01', 'VU app: “Take a VÜ” home screen with a pause symbol and prism light'),
              m('vu/app-05', 'VU app: 01:30 timer with a soap bubble: “Take a breath. Blow.”'),
              m('vu/app-02', 'VU app: “Step outside” screen'),
              m('vu/app-03', 'VU app: “How do you feel?” screen: clearer, lighter, focused'),
              m('vu/app-04', 'VU app: “Take a VÜ together” screen'),
              m('vu/app-06', 'VU app: “VÜ moments” list'),
            ],
          },
        ],
      },
      {
        id: 'posters',
        title: 'Posters',
        panels: [
          {
            layout: 'row',
            mobileCols: 1,
            media: [
              // the definitive posters, supplied 2026-12-06 (the old poster-05/06/07 are no longer used)
              m('vu/poster-final-01', 'VU poster: a woman reading on a bench, soap bubbles rising: One pause can change the view.'),
              m('vu/poster-final-03', 'VU poster: pause symbol over a blurred crowd, a man blowing bubbles: A better pause. A better view.'),
              m('vu/poster-final-04', 'VU poster: pause symbol over a crowded staircase, a woman blowing bubbles: Same world. Different view.'),
              // the poster in place, on the street (moved here from the old Applications, 2026-12-07)
              m('vu/mockup-billboard', 'VU poster on a street billboard'),
            ],
          },
        ],
      },
      {
        // Merch (was "Applications", curated 2026-12-07): the merchandise itself, each product once.
        // Dropped as repeats: book-13 (the same three tee photos), mockup-objects + mockup-packaging
        // (both inside book-14) and mockup-phone (inside book-15, and the app has its own section).
        id: 'merch',
        title: 'Merch',
        panels: [
          {
            layout: 'row',
            mobileCols: 1,
            note: 'Apparel',
            media: [
              m('vu/mockup-tshirt', 'VU tee, front and back, worn in the studio'),
              m('vu/mockup-street', 'VU tee worn in a motion blurred crowd'),
              m('vu/mockup-subway', 'VU tee back print in a subway corridor'),
            ],
          },
        ],
      },
      {
        // The Product (2026-12-07): the bubble wand and its box, the model's photograph left out
        // (tools/build-vu-product.ps1 cuts the three product photographs out of brand book page 14)
        id: 'product',
        title: 'The Product',
        panels: [
          {
            layout: 'row',
            mobileCols: 1,
            note: 'The bubble wand and its box',
            media: [
              m('vu/product-wand', 'The VU bubble wand, white with a black grip, standing beside its clear case'),
              m('vu/product-detail', 'The wand and its case lying side by side, and standing together'),
              m('vu/product-box', 'The slim black VU box, 9 cm tall and 2.8 cm wide, with the pause symbol and “One pause can change the view.”'),
            ],
          },
        ],
      },
      {
        // the social media page, kept as its own final slide
        id: 'social',
        title: 'Social',
        panels: [
          {
            layout: 'single',
            media: [m('vu/book-15', 'The VU app on a phone beside the vu.pause Instagram profile')],
          },
        ],
      },
    ],
  },

  /* ------------------------------------------------------------------ */
  // LUCIEN — UX/UI & Art Direction. Visuals are the standalone assets used in the Behance presentation
  // (assets/works/lucien/הגשה/beahance), not the exported slides.
  {
    number: '03',
    slug: 'lucien',
    title: 'LUCIEN',
    status: 'live',
    meta: { year: '', field: 'UX/UI & ART DIRECTION', client: '', collaboration: 'Eden Barzilay & Tomer Moalem' },
    category: 'UX/UI & ART DIRECTION',
    description: 'A speculative interface for exploring, interpreting, and reshaping dreams.',
    cover: m('lucien/slide-01', 'LUCIEN logo inside a ring of golden sand particles: “Every dream ever dreamed lives here.”'),
    hover: { media: [m('lucien/screen-transition-3', '')], position: 'center 50%' },
    banner: [m('lucien/mockup-monitor', '')],
    sections: [
      {
        id: 'intro',
        kind: 'cover',
        title: 'LUCIEN',
        mark: m('lucien/logo', 'LUCIEN'),
        visual: m('lucien/slide-01', 'LUCIEN logo inside a ring of golden sand particles: “Every dream ever dreamed lives here.”'),
        quote: 'Dreams are the language of the subconscious. Lucien was designed to become its translator.',
        blocks: [
          // From the course brief (__בריף 2026_.pdf: Advanced Design for Interaction, HIT, year three, 2026)
          {
            label: 'The Brief',
            media: m('lucien/slide-15', 'Lucien product screens laid out together: the archive, dream analytics, archetypes and dream crystals'),
            text: [
              'Create a complex system that provides a solution to a specific problem.',
              'A semester project in digital product design for complex content: research a subject, then plan and design a layered digital product around its users, through information architecture, user journeys and a clear order of content.',
            ],
          },
          {
            label: 'The Concept',
            media: m('lucien/slide-13', 'Lucien archetypes drawn in golden particles: the Shadow and the Serpent rising from the sand'),
            text: [
              'Lucien is a speculative interface for exploring, interpreting, and reshaping dreams. Inspired by The Sandman and Jungian psychology, it turns the subconscious into a living archive where dreams can be revisited, analyzed, and understood.',
              'Dreams are treated as living records rather than forgotten memories. Archetypes, symbols, and emotional patterns help reveal connections between dreams and the user’s inner world.',
            ],
          },
          {
            label: 'The Problem',
            media: m('lucien/slide-12', 'Dream crystals: amber stones, each holding a dream'),
            text: [
              'Dreams are one of the subconscious mind’s primary ways of communicating, yet their messages often fade upon waking or become misunderstood. While people remember fragments, emotions and symbols, interpreting their true meaning remains deeply challenging.',
            ],
          },
          {
            label: 'The Solution',
            join: true, // shares the Problem's panel, underneath it
            text: ['Lucien bridges the gap between the subconscious and the conscious mind.'],
          },
        ],
      },
      {
        id: 'user-flow',
        title: 'User Flow',
        stack: true,
        lead: 'The Experience',
        text: [
          'Users can record and revisit dreams, explore archetypes, review patterns, and edit a dream narrative. The interface combines an archive, dream timelines, interpretation tools, and visualizations.',
        ],
        panels: [
          // One diagram only (2026-12-06): the detailed flow, fitted whole on the screen (no scrolling).
          // The picture is the flow with its empty dark margin cropped away (tools/build-lucien-flow.ps1).
          {
            layout: 'single',
            zoom: true,
            cls: 'panel--diagram',
            media: [{ ...m('lucien/userflow-detail', 'Lucien user flow: the monitoring home screen branching to dream editing, the archive dashboard and the archetype screens'), src: '/build/assets/works/lucien/userflow-tight.png', sm: null, w: 2440, h: 1158 }], // tools/build-lucien-flow-tight.ps1; sm: null, always the sharp full-size file
          },
        ],
      },
      {
        id: 'wireframes',
        title: 'Wireframes',
        panels: [
          {
            layout: 'row',
            mobileCols: 1,
            media: [
              m('lucien/wire-01', 'Wireframe: home screen with a central dream visual, list and panels'),
              m('lucien/wire-02', 'Wireframe: dream list beside a central visual'),
            ],
          },
          {
            layout: 'row',
            mobileCols: 1,
            media: [
              m('lucien/wire-03', 'Wireframe: archive list, central visual and detail panels'),
              m('lucien/wire-04', 'Wireframe: archive dashboard with a chart, profile card and table'),
            ],
          },
        ],
      },
      {
        id: 'design-system',
        title: 'Design System',
        stack: true,
        text: [
          'A visual language built around deep blue and violet tones, warm sand and copper accents, expressive typography, symbolic icons, and crystalline dream objects.',
        ],
        panels: [
          {
            layout: 'none',
            // the palette and the typefaces centred under the heading and its text (panel--center, 2026-12-06)
            cls: 'panel--center panel--system',
            extra: {
              type: 'system',
              colors: [
                { hex: '#060115' },
                { hex: '#36387C' },
                { hex: '#8A38F5' },
                { hex: '#FCE5A5' },
                { hex: '#FFFFFF' },
                { hex: '#BD5C1F' },
                { hex: '#AC8359' },
              ],
              faces: [
                { name: 'Sora', role: 'System typography', css: "font-family:'Sora',sans-serif" },
                { name: 'Roboto Serif', role: 'Dream narrative & titles', css: "font-family:'Roboto Serif',serif;font-style:italic;font-weight:300" },
              ],
            },
          },
          // scale: the logo at about half the free width, with room around it (2026-12-06)
          { layout: 'single', note: 'Logo', scale: 0.48, media: [m('lucien/logo', 'LUCIEN logotype in gold, the C drawn as a crescent')] },
        ],
      },
      {
        id: 'components',
        title: 'Components & Visualizations',
        panels: [
          {
            layout: 'tiles',
            cols: 3,
            native: true,
            scale: 0.8,
            cellRatio: 3.2,
            mobileCols: 1,
            note: 'Buttons: normal and hover states',
            media: [
              { ...m('lucien/el-btn-morph', '“Morph Dream” button'), caption: 'Morph Dream' },
              { ...m('lucien/el-btn-back', '“Back to Monitoring” button'), caption: 'Back to Monitoring' },
              { ...m('lucien/el-btn-explore', '“Explore Archetypes” button'), caption: 'Explore Archetypes' },
              { ...m('lucien/el-apply-default', '“Apply” button, default'), caption: 'Apply', note: 'Default' },
              { ...m('lucien/el-apply-hover', '“Apply” button, hover'), caption: 'Apply', note: 'Hover' },
              { ...m('lucien/el-apply-inactive', '“Apply” button, inactive'), caption: 'Apply', note: 'Inactive' },
            ],
          },
          {
            layout: 'tiles',
            cols: 3,
            native: true,
            scale: 0.8,
            cellRatio: 1.5,
            mobileCols: 2,
            note: 'Toggle, anomaly and archetype buttons',
            media: [
              { ...m('lucien/el-toggle-a', 'Main toggle, monitoring state'), caption: 'Main toggle' },
              { ...m('lucien/el-card-hover', 'Anomaly button, hover'), caption: 'Anomaly button', note: 'Hover' },
              { ...m('lucien/el-archetype-btn', 'Archetype button: The Serpent'), caption: 'Archetype button' },
              { ...m('lucien/el-toggle-b', 'Main toggle, archive state'), caption: 'Main toggle', note: 'Second state' },
              { ...m('lucien/el-card-clicked', 'Anomaly button, clicked'), caption: 'Anomaly button', note: 'Clicked' },
              { ...m('lucien/el-archetype-card', 'Archetype card on hover: Serpent'), caption: 'Archetype card', note: 'Hover' },
            ],
          },
          {
            layout: 'tiles',
            cols: 3,
            native: true,
            scale: 0.8,
            cellRatio: 1.45,
            mobileCols: 2,
            note: 'Graphs',
            media: [
              { ...m('lucien/viz-stability', 'Stability gauge: 87% stable'), caption: 'Stability' },
              { ...m('lucien/viz-severity', 'Anomaly severity graph: 91'), caption: 'Anomaly severity' },
              { ...m('lucien/viz-heart', 'Heart rate graph: 90'), caption: 'Heart rate' },
              { ...m('lucien/viz-night-arc', 'Night arc graph: 03:33'), caption: 'Night arc' },
              { ...m('lucien/viz-logged', 'Ring chart: 189M dreams logged'), caption: 'Dreams logged' },
              { ...m('lucien/viz-message', 'Dream status card: “Message Unsent”, stable'), caption: 'Dream status' },
            ],
          },
          {
            layout: 'tiles',
            cols: 1,
            native: true,
            scale: 0.8,
            cellRatio: 3.2,
            mobileCols: 1,
            note: 'Timelines',
            media: [
              { ...m('lucien/viz-timeline-anomaly', 'Anomaly timeline: a glowing, disrupted gold line'), caption: 'Anomaly timeline' },
              { ...m('lucien/viz-timeline', 'Default timeline: a calm gold line'), caption: 'Default timeline' },
            ],
          },
          // (2026-12-06, round 3: the slide of the six "sand crystal" stones was removed at the user's request;
          //  the crystal slides below stay, centred under the heading: panel--center)
          // The dream crystals from גבישים (2026-12-06): transparent originals, the red ones mark anomalies
          {
            layout: 'tiles',
            cols: 3,
            mobileCols: 2,
            scale: 0.74,
            cellRatio: 1.35,
            cls: 'panel--center',
            note: 'Dream crystals: anomalies',
            media: [1, 2, 3, 4, 5, 6].map((n) => m(`lucien/dream-red-${n}`, `Anomaly dream crystal ${n}: a dream scene inside a crystal glowing red at its edges`)),
          },
          // the golden stable dreams are small originals (about 330px): shown at their own size at most
          {
            layout: 'tiles',
            cols: 5,
            mobileCols: 3,
            native: true,
            scale: 0.8, // a little more air around each stone (2026-12-06, round 4)
            cellRatio: 1.2,
            cls: 'panel--center',
            note: 'Dream crystals: stable dreams',
            media: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => m(`lucien/dream-gold-${n}`, `Stable dream crystal ${n}: a soft golden dream scene inside amber`)),
          },
        ],
      },
      {
        id: 'archetypes',
        title: 'Archetypes',
        stack: true,
        text: [
          'Research into Jungian psychology shaped the project’s use of archetypes as a framework for exploring recurring symbols and the subconscious.',
        ],
        panels: [
          // Archetypes (transparent, 2026-12-06): every group scaled down so each figure stands on its own
          {
            layout: 'tiles',
            cols: 2,
            mobileCols: 1,
            scale: 0.62,
            media: [
              { ...m('lucien/archetype-shadow', 'The Shadow: a figure of golden particles'), caption: 'The Shadow', note: 'Hidden Self • Unknown' },
              { ...m('lucien/archetype-serpent', 'The Serpent: a coiled snake of golden particles'), caption: 'The Serpent', note: 'Transformation' },
            ],
          },
          // All the small archetypes together on one screen, centred under the heading (2026-12-06,
          // round 3: the two slides of 8 and 6 became one grid of 14, 7 by 2, equal cells)
          {
            layout: 'tiles',
            cols: 7,
            mobileCols: 2,
            cellRatio: 1,
            scale: 0.92,
            cls: 'panel--center panel--archetypes',
            media: [
              { ...m('lucien/archetype-labyrinth', 'The Labyrinth: golden spiral'), caption: 'The Labyrinth', note: 'Journey • Inner Path' },
              { ...m('lucien/archetype-broken-mirror', 'The Broken Mirror: cracked oval mirror'), caption: 'The Broken Mirror', note: 'Truth • Reflection' },
              { ...m('lucien/archetype-mentor', 'The Mentor: robed figure with a staff'), caption: 'The Mentor', note: 'Guidance • Wisdom' },
              { ...m('lucien/archetype-anima', 'The Anima: eight pointed star'), caption: 'The Anima', note: 'Celestial Guide • Intuition' },
              { ...m('lucien/archetype-endless-fall', 'The Endless Fall: falling figure'), caption: 'The Endless Fall', note: 'Surrender • Descent' },
              { ...m('lucien/archetype-eternal-child', 'The Eternal Child: child with open arms'), caption: 'The Eternal Child', note: 'Innocence • Potential' },
              { ...m('lucien/archetype-wild-beast', 'The Wild Beast: wolf head'), caption: 'The Wild Beast', note: 'Instinct • Freedom' },
              { ...m('lucien/archetype-abyss', 'The Abyss: swirling void'), caption: 'The Abyss', note: 'Depth • Unconscious' },
              { ...m('lucien/archetype-house', 'The House: house drawn in golden particles'), caption: 'The House', note: 'Shelter • Self • Roots' },
              { ...m('lucien/archetype-armchair', 'The Armchair: wingback armchair'), caption: 'The Armchair', note: 'Rest • Reflection • Solitude' },
              { ...m('lucien/archetype-dining-table', 'The Dining Table: candlelit table for two'), caption: 'The Dining Table', note: 'Gathering • Nourishment • Connection' },
              { ...m('lucien/archetype-lover', 'The Lover: profile of a figure'), caption: 'The Lover', note: 'Desire • Union • Mystery' },
              { ...m('lucien/archetype-mountain', 'The Mountain: mountain peak'), caption: 'The Mountain' },
              { ...m('lucien/archetype-spider', 'The Spider: spider in a circle'), caption: 'The Spider' },
            ],
          },
        ],
      },
      {
        id: 'screens',
        title: 'Product Screens',
        panels: [
          // Paired where two screens read as one moment (2026-12-06, round 4): 10 slides became 6,
          // each pair centred side by side under the heading
          {
            layout: 'row',
            mobileCols: 1,
            note: 'Home: monitoring · Anomaly close up',
            media: [
              m('lucien/screen-home-full', 'Home page: dream anomalies list over a field of golden sand, stability gauge and main toggle'),
              m('lucien/screen-home', 'Home page: anomaly close up on an amber dream crystal'),
            ],
          },
          {
            layout: 'row',
            mobileCols: 1,
            note: 'Home to archive transition',
            media: [
              m('lucien/screen-transition-1', 'Home to archive transition: the sand field begins to open'),
              m('lucien/screen-transition-3', 'Home to archive transition: a portal opens in the sand'),
            ],
          },
          {
            layout: 'row',
            mobileCols: 1,
            note: 'The Archive · Dreamer archive',
            media: [
              m('lucien/screen-archive', 'The Archive: dream state analytics, recently viewed dreams and the dominant archetype'),
              m('lucien/screen-dreamer', 'Dreamer archive: Daniel Koren: dream behaviour, dominant archetype and timeline'),
            ],
          },
          {
            layout: 'row',
            mobileCols: 1,
            note: 'Dreamer info · Archetype library',
            media: [
              m('lucien/screen-dreamer-info', '“The Wrong Role”: dreamer info for Daniel Koren with a radar chart'),
              m('lucien/screen-archetype-full', 'Archetype library: The Shadow'),
            ],
          },
          { layout: 'single', note: 'Anomaly diagnosis', media: [m('lucien/screen-diagnosis', '“The Wrong Role”: anomaly diagnosis with the Serpent archetype')] },
          {
            layout: 'row',
            mobileCols: 1,
            note: 'Narrative editing · After editing',
            media: [
              m('lucien/screen-narrative', '“The Wrong Role”: narrative editing screen'),
              m('lucien/screen-after', '“The Wrong Role”: the dream after editing'),
            ],
          },
        ],
      },
      {
        id: 'applications',
        title: 'Applications',
        panels: [
          {
            layout: 'row',
            mobileCols: 1,
            media: [
              m('lucien/mockup-monitor', 'Archetype library, The Serpent, on a desktop monitor'),
              m('lucien/mockup-billboard', 'LUCIEN billboard at night: “Explore. Understand. Remember.”'),
            ],
          },
          {
            layout: 'row',
            mobileCols: 1,
            media: [
              m('lucien/mockup-keychains', 'Lucien crystal keychains: one per archetype'),
              m('lucien/mockup-mask', 'Lucien sleep mask resting on its box'),
            ],
          },
        ],
      },
      // The closing film: the full prototype walkthrough (Lucien Prototype Video), the last thing in the case study
      {
        id: 'prototype',
        title: 'Prototype',
        kind: 'closing',
        panels: [
          {
            layout: 'single',
            cls: 'panel--film',
            media: [clip('/build/assets/works/lucien/prototype.mp4', 'Lucien prototype walkthrough: the opening, the monitoring home screen, editing a dream, the archive and the archetype library', 1920, 1242, { controls: true, poster: { src: '/build/assets/works/lucien/prototype-poster.jpg' } })],
          },
        ],
      },
    ],
  },

  /* ------------------------------------------------------------------ */
  {
    number: '04',
    slug: 'the-alchemist',
    title: 'The Alchemist',
    status: 'live',
    meta: { year: '2026', field: 'Motion Design', client: 'Student Project' },
    category: 'Motion Design',
    description: 'A title sequence for The Alchemist created with AI, told through sand, stone and gold.',
    cover: m('the-alchemist/frame-he-52', 'The Alchemist: pyramids and golden footprints at sunset'),
    hover: { media: [m('the-alchemist/frame-he-56', '')], position: 'center 55%' },
    banner: [m('the-alchemist/frame-he-52', '')],
    sections: [
      {
        id: 'intro',
        title: 'The Alchemist',
        kind: 'intro',
        lead: 'The Brief',
        text: [
          'Create an opening sequence for The Alchemist that captures the spirit of the book and translates its central ideas into a compelling visual experience.',
        ],
        // The opening, concept and texture panels use the texture images (האלכימאי תמונות, supplied on
        // 2026-12-06), not frames of the film. The film and its final frames close the case study.
        panels: [
          { layout: 'single', media: [m('the-alchemist/tex-12', 'Footprints leading across a desert of fine, rippled sand')] },
        ],
      },
      {
        id: 'concept',
        title: 'The Concept',
        text: [
          'An atmospheric title sequence created with AI, translating the book’s journey into a tactile, sensory experience. Macro views of sand, stone, and gold act as visual metaphors for transformation.',
          'I chose The Alchemist for its message about following intuition and pursuing an inner path. Its exploration of alchemy inspired me to imagine transformation through material: flowing sand, layered stone, and molten gold. The sequence invites the viewer to experience inner change through texture, movement, and detail seen up close.',
        ],
        panels: [
          {
            layout: 'row',
            mobileCols: 1,
            media: [
              m('the-alchemist/tex-09', 'A bare foot stepping into sand, grains lifting in warm light'),
              m('the-alchemist/tex-24', 'Molten gold splashing across sand'),
            ],
          },
        ],
      },
      {
        id: 'textures',
        title: 'Organic Textures',
        text: [
          'The visual world is built from organic textures: rippling sand, layered agate, amber crystals, and flowing honey. These materials shape the sequence and connect its imagery to the idea of transformation.',
        ],
        // A small, chosen collection (2026-12-06): eight of the texture images placed freely, at different
        // sizes and depths, to explore one by one (caseStudy.js materialsBlock, js/modules/materials.js).
        // x, y: centre in % of the field; s: width as a share of it; d: depth (how much it drifts).
        panels: [
          {
            extra: {
              type: 'materials',
              label: 'Materials of the sequence',
              hint: 'Select a material to look closer.',
              items: [
                { ...m('the-alchemist/tex-08', 'Fine desert sand formed into small pyramids'), name: 'Sand', x: 15, y: 17, s: 0.23, d: 0.3 },
                { ...m('the-alchemist/tex-26', 'Close up of a dark brown stone'), name: 'Raw stone', x: 12, y: 64, s: 0.15, d: 0.35 },
                { ...m('the-alchemist/tex-13', 'Footprints in fine desert sand at sunset'), name: 'Footprints', x: 33, y: 87, s: 0.21, d: 0.5 },
                { ...m('the-alchemist/tex-02', 'Raw red and amber stones balanced in a stack on sand'), name: 'Stacked stones', x: 77, y: 18, s: 0.27, d: 0.6 },
                { ...m('the-alchemist/tex-07', 'A single amber quartz crystal, lit from within'), name: 'Amber', x: 87, y: 59, s: 0.19, d: 0.4 },
                { ...m('the-alchemist/tex-21', 'Golden honey spreading over sand'), name: 'Honey', x: 64, y: 82, s: 0.29, d: 0.7 },
                { ...m('the-alchemist/tex-17', 'A sliced agate geode, its bands in red, orange and cream'), name: 'Agate', x: 40, y: 40, s: 0.36, d: 0.9 },
                { ...m('the-alchemist/tex-25', 'Molten gold flowing between stones'), name: 'Molten gold', x: 67, y: 47, s: 0.17, d: 0.55 },
              ],
            },
          },
        ],
      },
      {
        id: 'sequence',
        title: 'Motion Sequence & Final Frames',
        kind: 'closing',
        panels: [
          {
            layout: 'grid',
            media: [
              m('the-alchemist/frame-en-00', 'Opening frame: footsteps in sand'),
              m('the-alchemist/frame-he-18', 'Agate layers on sand'),
              m('the-alchemist/frame-en-15', 'Amber crystals with bokeh light'),
              m('the-alchemist/frame-en-26', 'Honey flowing across sand'),
            ],
          },
          {
            layout: 'row',
            mobileCols: 1,
            media: [
              m('the-alchemist/frame-he-48', 'Golden footprints glowing in the sand'),
              m('the-alchemist/frame-he-52', 'Final frame: pyramids and golden footprints at sunset'),
            ],
          },
        ],
      },
      // The closing film: the final title sequence (האלכימאי.mp4) with its soundtrack, the last thing in the case study
      {
        id: 'film',
        title: 'הפתיח', // Hebrew, as asked (2026-12-07); set in Frank Ruhl Libre (css/case-themes.css)
        kind: 'closing',
        panels: [
          {
            layout: 'single',
            cls: 'panel--film',
            media: [
              clip('/build/assets/works/the-alchemist/film.mp4', 'The Alchemist, the full title sequence: sand, agate, amber, honey and molten gold, ending on the pyramids at sunset', 1920, 1080, { sound: true, poster: media['the-alchemist/frame-en-00'] }),
            ],
          },
        ],
      },
    ],
  },

  /* ------------------------------------------------------------------ */
  {
    number: '05',
    slug: 'mother-tracker',
    title: 'Mother Tracker',
    status: 'live',
    meta: { year: '2026', field: 'UX/UI App Design', client: 'Student Project' },
    category: 'UX/UI App Design',
    description: 'A music recognition app with a verdict on every track, inspired by Tarantino.',
    cover: m('mother-tracker/screen-03', 'Mother Tracker: “Pure Trash” verdict screen'),
    hover: { media: ['01', '03', '04', '06'].map((n) => m(`mother-tracker/screen-${n}`, '')), fit: 'contain', bg: '#161616' },
    banner: ['01', '03', '04'].map((n) => m(`mother-tracker/screen-${n}`, '')),
    sections: [
      {
        id: 'intro',
        title: 'Mother Tracker',
        kind: 'intro',
        lead: 'The Brief',
        text: [
          'Redesign an existing mobile app through the perspective of a chosen persona, translating that persona’s values, character, and identity into a distinct user experience and visual language informed by research.',
        ],
        panels: [
          {
            layout: 'row',
            mobileCols: 3,
            media: [
              m('mother-tracker/screen-01', 'Mother Tracker start screen: “Tap to find a GODDAMN song”'),
              m('mother-tracker/screen-06', 'The Trunk: curated playlists'),
              m('mother-tracker/screen-07', 'The Kill List: listening history'),
            ],
          },
        ],
      },
      {
        id: 'concept',
        title: 'The Concept',
        text: [
          'Mother Tracker is a music recognition app inspired by Quentin Tarantino’s bold voice and cinematic taste. Instead of simply identifying songs, it gives each track a decisive verdict, “Banger” or “Sucks,” alongside a cinematic rating.',
          'The experience is built around a strong point of view. Curated playlists, dramatic transitions, and details drawn from film turn music discovery into an experience driven by character.',
        ],
        panels: [
          {
            layout: 'row',
            mobileCols: 2,
            media: [
              m('mother-tracker/screen-03', 'Verdict screen: “Pure Trash.” with a D+ cinematic rate'),
              m('mother-tracker/screen-04', 'Verdict screen: “Damn Good”'),
            ],
          },
        ],
      },
      {
        id: 'user-flow',
        title: 'User Flow',
        text: [
          'A track is recognized, then revealed through an animated transition. The user receives a verdict and cinematic rating. Depending on the result, they can explore a playlist or discover better options. The flow also includes playlists and listening history.',
        ],
        panels: [
          {
            layout: 'none',
            extra: {
              type: 'flow',
              label: 'Mother Tracker user flow',
              steps: [
                { title: 'Recognize', note: 'A track is recognized' },
                { title: 'Reveal', note: 'Animated transition' },
                { title: 'Verdict', note: '“Banger” or “Sucks” + cinematic rating' },
                { title: 'Next', note: 'Explore a playlist, or discover better options', branch: true },
                { title: 'Library', note: 'Playlists & listening history' },
              ],
            },
          },
        ],
      },
      {
        id: 'screens',
        title: 'App Screens',
        panels: [
          {
            layout: 'row',
            mobileCols: 2,
            media: [
              m('mother-tracker/screen-01', 'Start screen: “Tap to find a GODDAMN song” with the film reel button'),
              m('mother-tracker/screen-02', 'Player screen'),
              m('mother-tracker/screen-03', 'Verdict: “Pure Trash.”'),
              m('mother-tracker/screen-04', 'Verdict: “Damn Good”'),
            ],
          },
          {
            layout: 'row',
            mobileCols: 2,
            media: [
              m('mother-tracker/screen-05', 'Cinematic rate screen'),
              m('mother-tracker/screen-06', 'The Trunk: curated playlists, master collection only'),
              m('mother-tracker/screen-07', 'The Kill List: listening history'),
            ],
          },
        ],
      },
      {
        id: 'visual-identity',
        title: 'Visual Identity',
        text: [
          'A cinematic interface inspired by film language, with bold verdict screens, dramatic motion, and details drawn from film.',
        ],
        panels: [
          {
            layout: 'row',
            mobileCols: 2,
            extra: {
              type: 'palette',
              label: 'Colour palette',
              colors: [
                { name: 'Yellow', hex: '#F3C11B' },
                { name: 'Red', hex: '#7B0B01' },
                { name: 'Black', hex: '#1A1A1A' },
                { name: 'Cream', hex: '#F0EBE0' },
              ],
            },
            media: [
              m('mother-tracker/screen-02', 'Player screen in the black, yellow and cream interface'),
              m('mother-tracker/screen-05', 'Cinematic rate screen with red and yellow details'),
            ],
          },
        ],
      },
      {
        id: 'typography',
        title: 'Typography',
        text: [
          'The identity combines three typefaces for distinct roles: Aachen for bold, expressive headlines; SF Pro for clear interface text; and Courier for labels and details drawn from film. Their contrast supports the project’s mix of cinematic drama and app usability.',
        ],
        panels: [
          {
            layout: 'row',
            mobileCols: 2,
            extra: {
              type: 'type',
              label: 'Typefaces',
              faces: [
                { name: 'Aachen', role: 'Headlines' },
                { name: 'SF Pro', role: 'Interface text' },
                { name: 'Courier', role: 'Labels & details' },
              ],
            },
            // Typography reference image: add its media key here once it is in assets/works.
            media: [m('mother-tracker/screen-03', 'Typefaces in use: Aachen headline, Courier button label, interface text')],
          },
        ],
      },
      {
        id: 'graphic-elements',
        title: 'Graphic Elements',
        text: [
          'The visual language draws on film and music culture: a film reel, VHS tape, clapperboard, play button, ticket, and bold “Banger” and “Sucks” verdict labels. Yellow, red, black, and cream carry through the icons, buttons, and interface details.',
        ],
        panels: [
          {
            layout: 'row',
            mobileCols: 2,
            media: [
              m('mother-tracker/film-reel', 'Yellow film reel illustration'),
              m('mother-tracker/ticket', 'Red “Admit One” cinema ticket illustration'),
            ],
          },
        ],
      },
      {
        id: 'logo',
        title: 'Logo',
        text: [
          'The Mother Tracker wordmark uses bold yellow lettering with a red offset shadow. A film reel replaces the “O” in “MOTHER,” tying the name directly to the project’s cinematic identity.',
        ],
        panels: [
          {
            layout: 'single',
            media: [
              video('mother-tracker/intro', 'Animated Mother Tracker wordmark: yellow lettering, red offset shadow, a film reel as the “O”'),
            ],
          },
        ],
      },
      {
        id: 'closing',
        title: 'In Motion',
        kind: 'closing',
        panels: [
          { layout: 'single', media: [video('mother-tracker/reel', 'Mother Tracker: reel to reel animation')] },
        ],
      },
      // The closing film: the advertising video (mother tracker.mp4, 40 s) with its soundtrack, the last thing in the case study
      {
        id: 'ad',
        title: 'The Ad',
        kind: 'closing',
        panels: [
          {
            layout: 'single',
            cls: 'panel--film',
            media: [
              clip('/build/assets/works/mother-tracker/ad.mp4', 'Mother Tracker advertising film: Tarantino scenes, the verdict screens, the app on a phone, and “Download if you dare”', 1920, 1080, { sound: true, poster: { src: '/build/assets/works/mother-tracker/ad-poster.jpg' } }),
            ],
          },
        ],
      },
    ],
  },
];

export const liveProjects = () => projects.filter((p) => p.status === 'live');

export function getProjectBySlug(slug) {
  return projects.find((p) => p.slug === slug);
}

export function getNextProject(slug) {
  const live = liveProjects();
  const i = live.findIndex((p) => p.slug === slug);
  return live[(i + 1) % live.length];
}

export const projectHref = (p) => `/work/${p.slug}/`;
