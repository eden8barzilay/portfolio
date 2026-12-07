/*
  The listening room's Deezer previews (js/modules/turntableAudio.js), keyed by record slug
  (js/data/records.js). Every track is the studio version from the album shown.

  Preview URLs are NOT stored here: Deezer signs them and they expire after a few hours, so a fresh
  one is asked for (api.deezer.com/track/{trackId}) each time a record is played. No audio files are
  ever kept in the project.

  trackId    Deezer track
  albumId    Deezer album
  albumUrl   the album's page on Deezer ("Listen on Deezer")
*/
const album = (albumId) => `https://www.deezer.com/album/${albumId}`;

export const albums = {
  'sade-love-deluxe': {
    trackId: 1030607562,
    albumId: 162461132,
    track: 'Like a Tattoo',
    artist: 'Sade',
    album: 'Love Deluxe',
    albumUrl: album(162461132),
  },
  'radiohead-ok-computer': {
    trackId: 138539979,
    albumId: 14879699,
    track: 'Let Down',
    artist: 'Radiohead',
    album: 'OK Computer',
    albumUrl: album(14879699),
  },
  'system-of-a-down-toxicity': {
    trackId: 15523799,
    albumId: 1434890,
    track: 'Aerials',
    artist: 'System of a Down',
    album: 'Toxicity',
    albumUrl: album(1434890),
  },
  'tame-impala-currents': {
    trackId: 103052660,
    albumId: 10709540,
    track: 'Gossip',
    artist: 'Tame Impala',
    album: 'Currents',
    albumUrl: album(10709540),
  },
  'lenny-kravitz-5': {
    // the 1998 edition (Deezer also lists the 1999 reissue, 303530)
    trackId: 3156963,
    albumId: 303524,
    track: 'I Belong to You',
    artist: 'Lenny Kravitz',
    album: '5',
    albumUrl: album(303524),
  },
  'cigarettes-after-sex': {
    trackId: 781948812,
    albumId: 115928592,
    track: 'Heavenly',
    artist: 'Cigarettes After Sex',
    album: 'Cry',
    albumUrl: album(115928592),
  },
  'kendrick-lamar-damn': {
    trackId: 350171251,
    albumId: 39949511,
    track: 'DNA.',
    artist: 'Kendrick Lamar',
    album: 'DAMN.',
    albumUrl: album(39949511),
  },
  'the-neighbourhood-wiped-out': {
    trackId: 110956528,
    albumId: 11539620,
    track: 'Cry Baby',
    artist: 'The Neighbourhood',
    album: 'Wiped Out!',
    albumUrl: album(11539620),
  },
  'jamiroquai-travelling-without-moving': {
    // Deezer only carries the remastered edition of the album
    trackId: 747399482,
    albumId: 110040602,
    track: 'Cosmic Girl',
    artist: 'Jamiroquai',
    album: 'Travelling Without Moving',
    albumUrl: album(110040602),
  },
  'rammstein-mutter': {
    trackId: 14381636,
    albumId: 1318764,
    track: 'Mein Herz brennt',
    artist: 'Rammstein',
    album: 'Mutter',
    albumUrl: album(1318764),
  },
  'daft-punk-discovery': {
    trackId: 3135565,
    albumId: 302127,
    track: 'Face to Face',
    artist: 'Daft Punk',
    album: 'Discovery',
    albumUrl: album(302127),
  },
};
