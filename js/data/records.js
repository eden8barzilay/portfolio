/*
  The listening room's record collection (homepage hero, js/modules/listeningRoom*.js).

  disc    the burgundy disc artwork, cropped to its circle by tools/build-listening-room.ps1
          (source: phonograph/vinyls/*.png)
  cover   the album cover, exactly as supplied (phonograph/vinyls/*.jpg, copied unchanged)
  deezer  the track it plays: its official 30-second Deezer preview (js/data/albums.js), fetched
          fresh when the record is played (js/modules/turntableAudio.js)
*/
import { albums } from './albums.js';

const D = '/build/assets/room/discs/';
const C = '/build/assets/room/covers/';

export const records = [
  { slug: 'sade-love-deluxe', artist: 'Sade', title: 'Love Deluxe' },
  { slug: 'radiohead-ok-computer', artist: 'Radiohead', title: 'OK Computer' },
  { slug: 'tame-impala-currents', artist: 'Tame Impala', title: 'Currents' },
  // the cover supplied is "Cry"; the disc label lists tracks from the self-titled album
  { slug: 'cigarettes-after-sex', artist: 'Cigarettes After Sex', title: 'Cry' },
  { slug: 'kendrick-lamar-damn', artist: 'Kendrick Lamar', title: 'DAMN.' },
  { slug: 'the-neighbourhood-wiped-out', artist: 'The Neighbourhood', title: 'Wiped Out!' },
  // the cover supplied is "Emergency On Planet Earth"; the disc label reads "Travelling Without Moving"
  { slug: 'jamiroquai-travelling-without-moving', artist: 'Jamiroquai', title: 'Travelling Without Moving' },
  { slug: 'lenny-kravitz-5', artist: 'Lenny Kravitz', title: '5' },
  { slug: 'rammstein-mutter', artist: 'Rammstein', title: 'Mutter' },
  { slug: 'system-of-a-down-toxicity', artist: 'System Of A Down', title: 'Toxicity' },
  // added 2026-12-07 (assets: tools/build-room-record.ps1)
  { slug: 'daft-punk-discovery', artist: 'Daft Punk', title: 'Discovery' },
].map((r) => ({ ...r, disc: `${D}${r.slug}.jpg`, cover: `${C}${r.slug}.jpg`, deezer: albums[r.slug] || null }));

/*
  The end of the camera path: the top-down photograph the 3D layer is laid over (build/assets/room).
  The move into the room itself is a frame sequence (js/data/roomFrames.js); its last frame is this
  photograph, so the hand-over is invisible. Record centre (fx, fy) and diameter fd in source pixels.
*/
const R = '/build/assets/room/';
export const topShot = { key: 'top', src: `${R}top.jpg`, clean: `${R}top-clean.jpg?v=2`, w: 1670, h: 941, fx: 799, fy: 433, fd: 454 };

/*
  The top-down photograph, measured for the 3D layer laid over it (source pixels). The record is
  an ellipse 454 x 429 → squash 0.945. The tonearm (tube + headshell) is cut out of this very
  photograph (arm.png, bounding box below) and turned about its pivot — the turntable never
  changes, only its own arm moves.
*/
export const deckPhoto = {
  cx: 799, // record centre
  cy: 433,
  r: 227, // record radius (horizontal)
  squash: 0.945, // vertical / horizontal
  pivot: [1066, 298], // tonearm bearing
  stylus: [893, 590], // stylus tip, as photographed (resting on the record)
  arm: { src: `${R}arm.png?v=2`, x: 887, y: 289, w: 184, h: 314 },
};
