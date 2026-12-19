const assetModules = import.meta.glob('../assests/*.{jpg,jpeg,png,webp,avif,svg}', {
  eager: true,
  import: 'default'
});

const ASSET_ENTRIES = Object.entries(assetModules);

function findAsset(matchText, fallbackIndex = 0) {
  const found = ASSET_ENTRIES.find(([filePath]) =>
    filePath.toLowerCase().includes(matchText.toLowerCase())
  );
  if (found) return found[1];
  return ASSET_ENTRIES[fallbackIndex]?.[1] || '/zead-icon.svg';
}

const OTHER_ASSETS = ASSET_ENTRIES.filter(
  ([filePath]) => !filePath.toLowerCase().includes('avengers')
).map(([, url]) => url);

function pickPoster(index) {
  return OTHER_ASSETS[index % Math.max(1, OTHER_ASSETS.length)] || '/zead-icon.svg';
}

export const MOVIE_CATALOG = [
  {
    title: 'Avengers: Doomsday',
    genre: 'Action • Sci-Fi',
    duration: '2h 38m',
    poster: findAsset('avengers', 0)
  },
  {
    title: 'Athimanoharam',
    genre: 'Drama • Family',
    duration: '2h 14m',
    poster: pickPoster(0)
  },
  {
    title: 'Bouma',
    genre: 'Thriller • Drama',
    duration: '2h 06m',
    poster: pickPoster(1)
  },
  {
    title: 'EEtha',
    genre: 'Action • Drama',
    duration: '2h 18m',
    poster: pickPoster(2)
  },
  {
    title: 'Ramayana Chap -1',
    genre: 'Mythological Epic',
    duration: '2h 45m',
    poster: pickPoster(3)
  },
  {
    title: 'Scene',
    genre: 'Youth • Comedy Drama',
    duration: '2h 05m',
    poster: pickPoster(4)
  },
  {
    title: 'O.M',
    genre: 'Mystery • Thriller',
    duration: '1h 58m',
    poster: pickPoster(5)
  },
  {
    title: 'Om Shanthi Om',
    genre: 'Musical • Drama',
    duration: '2h 42m',
    poster: pickPoster(6)
  },
  {
    title: 'Dune',
    genre: 'Sci-Fi Epic',
    duration: '2h 35m',
    poster: pickPoster(7)
  }
];

const CUSTOM_MOVIES_KEY = 'zead_custom_movies_v1';

export function readCustomMovies() {
  try {
    const raw = localStorage.getItem(CUSTOM_MOVIES_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export function readMovieCatalog() {
  return [...readCustomMovies(), ...MOVIE_CATALOG];
}

export function addCustomMovie({ title, genre, duration, poster }) {
  const cleanTitle = title.trim();
  const newMovie = {
    title: cleanTitle,
    genre: (genre || 'Feature Film').trim(),
    duration: (duration || '2h 15m').trim(),
    poster: poster || pickPoster(0),
    isCustom: true
  };
  const existing = readCustomMovies().filter(
    (m) => m.title.toLowerCase() !== cleanTitle.toLowerCase()
  );
  const nextCustom = [newMovie, ...existing];
  try {
    localStorage.setItem(CUSTOM_MOVIES_KEY, JSON.stringify(nextCustom));
  } catch {
    // ignore storage quota errors
  }
  return [newMovie, ...existing, ...MOVIE_CATALOG];
}

export function getMovieInfo(title, catalog = readMovieCatalog()) {
  return (
    catalog.find((m) => m.title === title) || {
      title,
      genre: 'Feature Film',
      duration: '2h 10m',
      poster: pickPoster(0)
    }
  );
}
