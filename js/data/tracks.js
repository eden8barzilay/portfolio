/*
  Side A — What I do: the television stack (js/modules/tvStack.js, css/tv.css), 2026-12-07.
  One entry per screen, top to bottom, as they are labelled in the artwork. The descriptions of
  Concept development, Art direction and Visual storytelling are the ones the tracklist used;
  Motion design is new. line: the short version shown beside the stack on hover (2026-12-07,
  round 6: one line where it fits, two at most); text stays for screen readers.

  screen   the screen's glass in the artwork (build/assets/tv/tv-stack.png, 1024 x 1536 px),
           in % of the picture: left, top, width, height (measured by tools/build-tv-stack.ps1)
*/
export const tracklist = {
  title: 'From first thought to final feeling.',
  emphasis: 'final feeling', // set in italic in the headline
  ask: 'So… what do I actually do?',
  // the stack as shown: its screens blank (tools/build-tv-blank.ps1); a screen shows its title, from
  // the original artwork (titled), only while it is tuned in
  image: {
    src: '/build/assets/tv/tv-stack-blank.webp',
    small: '/build/assets/tv/tv-stack-blank-640.webp',
    fallback: '/build/assets/tv/tv-stack-blank.png',
    titled: { src: '/build/assets/tv/tv-stack.webp', small: '/build/assets/tv/tv-stack-640.webp', fallback: '/build/assets/tv/tv-stack.png' },
    w: 1024,
    h: 1536,
    alt: 'Four red vintage televisions stacked one on another; each screen shows its title when tuned in',
  },
  tracks: [
    {
      name: 'Motion design',
      line: 'Rhythm, timing and movement.',
      text: 'Giving ideas rhythm and life through movement, timing and transition.',
      screen: [31.3, 6.8, 37.1, 19.5],
    },
    {
      name: 'Concept development',
      line: 'The idea at the heart of every project.',
      text: 'Finding the idea at the heart of a project and turning it into a clear, compelling creative direction.',
      screen: [20.0, 33.5, 43.5, 17.9],
    },
    {
      name: 'Art direction',
      line: 'A distinctive visual world.',
      text: 'Building a distinctive visual world through imagery, composition, color, typography and atmosphere.',
      screen: [26.6, 57.6, 41.3, 17.3],
    },
    {
      name: 'Visual storytelling',
      line: 'Visuals that speak beyond words.',
      text: 'Bringing ideas to life through visuals that communicate beyond words.',
      screen: [34.4, 80.1, 35.2, 15.6],
    },
  ],
};
