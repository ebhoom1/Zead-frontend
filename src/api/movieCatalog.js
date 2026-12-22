export const MOVIE_CATALOG = [];

function storageKeyFor(userId) {
  return `zead_theatre_movies_${userId || 'default'}`;
}

export function readCustomMovies(userId = '') {
  try {
    const raw = localStorage.getItem(storageKeyFor(userId));
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export function readMovieCatalog(userId = '') {
  return readCustomMovies(userId);
}

export function addCustomMovie({ title, genre, duration, poster }, userId = '') {
  const cleanTitle = title.trim();
  const newMovie = {
    title: cleanTitle,
    genre: (genre || 'Feature Film').trim(),
    duration: (duration || '2h 15m').trim(),
    poster: poster || '/zead-icon.svg',
    isCustom: true
  };
  const existing = readCustomMovies(userId).filter(
    (m) => m.title.toLowerCase() !== cleanTitle.toLowerCase()
  );
  const nextCustom = [newMovie, ...existing];
  try {
    localStorage.setItem(storageKeyFor(userId), JSON.stringify(nextCustom));
  } catch {
    // ignore storage quota errors
  }
  return nextCustom;
}

export function removeCustomMovie(title, userId = '') {
  const nextCustom = readCustomMovies(userId).filter(
    (m) => m.title.toLowerCase() !== String(title || '').toLowerCase()
  );
  try {
    localStorage.setItem(storageKeyFor(userId), JSON.stringify(nextCustom));
  } catch {
    // ignore storage quota errors
  }
  return nextCustom;
}

export function getMovieInfo(title, catalog = []) {
  return (
    (catalog || []).find((m) => m.title === title) || {
      title,
      genre: 'Feature Film',
      duration: '—',
      poster: '/zead-icon.svg'
    }
  );
}
