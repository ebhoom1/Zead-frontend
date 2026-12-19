import { useCallback, useEffect, useMemo, useState } from 'react';
import TheatreAdminSidebar from '../sidebar/TheatreAdminSidebar';
import BidChatThread from '../../common/BidChatThread/BidChatThread';
import {
  fetchDeals,
  formatBytes,
  formatCurrency,
  formatDate,
  respondDeal,
  STANDARD_SHOWS,
  submitDealBid
} from '../../api/zeadApi';
import {
  addCustomMovie,
  getMovieInfo,
  readMovieCatalog
} from '../../api/movieCatalog';
import ScreenLayoutViewer from '../ScreenLayoutViewer/ScreenLayoutViewer';
import './TheatreAdminPage.css';

const ACTIVE_THEATRE = {
  id: 'th-shenoys',
  name: 'Shenoys',
  location: 'Kochi • MG Road',
  screens: 5
};

const SHENOYS_SCHEDULE_STORAGE_KEY = 'zead_shenoys_screen_schedule_v2';

const DEFAULT_SHENOYS_SCREENS = [
  {
    name: 'Screen 1',
    format: 'IMAX Laser • Dolby Atmos',
    seats: 320,
    shows: {
      morning: 'Athimanoharam',
      matinee: 'Avengers: Doomsday',
      first: 'Avengers: Doomsday',
      second: 'Athimanoharam'
    }
  },
  {
    name: 'Screen 2',
    format: '4K Laser Projection',
    seats: 240,
    shows: {
      morning: 'Bouma',
      matinee: 'EEtha',
      first: 'Bouma',
      second: 'O.M'
    }
  },
  {
    name: 'Screen 3',
    format: '4K Digital • 7.1 Surround',
    seats: 190,
    shows: {
      morning: 'Scene',
      matinee: 'Ramayana Chap -1',
      first: 'Scene',
      second: 'Om Shanthi Om'
    }
  },
  {
    name: 'Screen 4',
    format: '2K Dolby Digital',
    seats: 160,
    shows: {
      morning: 'Dune',
      matinee: 'Om Shanthi Om',
      first: 'Dune',
      second: 'Ramayana Chap -1'
    }
  },
  {
    name: 'Screen 5',
    format: 'Boutique Gold Lounge',
    seats: 96,
    shows: {
      morning: 'EEtha',
      matinee: 'O.M',
      first: 'Avengers: Doomsday',
      second: 'Bouma'
    }
  }
];

function readShenoysScreens() {
  try {
    const raw = localStorage.getItem(SHENOYS_SCHEDULE_STORAGE_KEY);
    return raw ? JSON.parse(raw) : DEFAULT_SHENOYS_SCREENS;
  } catch {
    return DEFAULT_SHENOYS_SCREENS;
  }
}

function statusBadge(status) {
  if (status === 'Accepted') {
    return 'border border-emerald-500/40 bg-emerald-500/15 text-emerald-300';
  }
  if (status === 'Counter Offer') {
    return 'border border-zead-gold/50 bg-zead-gold/15 text-zead-gold';
  }
  if (status === 'Rejected') {
    return 'border border-red-500/40 bg-red-500/15 text-red-300';
  }
  return 'border border-zead-blue/40 bg-zead-blue/15 text-blue-200';
}

export default function TheatreAdminPage() {
  const [deals, setDeals] = useState([]);
  const [screens, setScreens] = useState(readShenoysScreens);
  const [movieCatalog, setMovieCatalog] = useState(readMovieCatalog);
  const [selectedScreenName, setSelectedScreenName] = useState('Screen 1');
  const [moviePickerSlot, setMoviePickerSlot] = useState(null);
  const [showAddMovieModal, setShowAddMovieModal] = useState(false);
  const [newMovieTitle, setNewMovieTitle] = useState('');
  const [newMovieGenre, setNewMovieGenre] = useState('');
  const [newMovieDuration, setNewMovieDuration] = useState('');
  const [newMoviePoster, setNewMoviePoster] = useState('');
  const [newMovieError, setNewMovieError] = useState('');
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('ad-requests'); // 'screens-shows' | 'layouts' | 'ad-requests' | 'movies' | 'reports' | 'logs'
  const [requestFilter, setRequestFilter] = useState('All');
  const [theatreScope, setTheatreScope] = useState('shenoys'); // 'shenoys' | 'all'
  const [mobileOpen, setMobileOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [feedback, setFeedback] = useState('');

  const [activeVideoModal, setActiveVideoModal] = useState(null);
  const [activeCertificateModal, setActiveCertificateModal] = useState(null);

  const loadData = useCallback(async () => {
    const loadedDeals = await fetchDeals();
    setDeals(loadedDeals);
    setLoading(false);
  }, []);

  useEffect(() => {
    loadData();
    const onFocus = () => loadData();
    const onStorage = () => loadData();
    window.addEventListener('focus', onFocus);
    window.addEventListener('storage', onStorage);
    const interval = setInterval(loadData, 4000);
    return () => {
      window.removeEventListener('focus', onFocus);
      window.removeEventListener('storage', onStorage);
      clearInterval(interval);
    };
  }, [loadData]);

  function handleChangeMovieForShow(screenName, showId, nextMovie) {
    setScreens((prev) => {
      const next = prev.map((screen) =>
        screen.name === screenName
          ? { ...screen, shows: { ...screen.shows, [showId]: nextMovie } }
          : screen
      );
      try {
        localStorage.setItem(SHENOYS_SCHEDULE_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
    setFeedback(`Updated ${ACTIVE_THEATRE.name} ${screenName} schedule to "${nextMovie}".`);
  }

  async function handleAcceptOrReject(deal, decision) {
    setFeedback('');
    try {
      const updated = await respondDeal(deal.id, { decision });
      if (updated) {
        setDeals((prev) => prev.map((d) => (d.id === updated.id ? updated : d)));
        setFeedback(
          decision === 'accept'
            ? `Accepted "${deal.adTitle}" for ${deal.theatreName} at ${formatCurrency(
                updated.finalAmount
              )}.`
            : `Declined "${deal.adTitle}" for ${deal.theatreName}.`
        );
      }
    } catch (err) {
      setFeedback(err.message || 'Unable to update deal');
    }
  }

  async function handleCounterBid(deal, { amount, showBids, note = '' } = {}) {
    setFeedback('');
    const updated = await submitDealBid(deal.id, {
      by: 'Theatre Admin',
      amount,
      showBids,
      note
    });
    if (updated) {
      setDeals((prev) => prev.map((d) => (d.id === updated.id ? updated : d)));
      if (amount || showBids?.length) {
        setFeedback(
          `Sent ${showBids?.length ? 'per-show ' : ''}counter-offer of ${formatCurrency(
            updated.counterAmount
          )} to ${deal.advertiserEmail} for "${deal.adTitle}".`
        );
      }
    }
  }

  const shenoysDeals = useMemo(
    () => deals.filter((d) => d.theatreId === ACTIVE_THEATRE.id),
    [deals]
  );

  const scopedDeals = useMemo(
    () => (theatreScope === 'shenoys' ? shenoysDeals : deals),
    [theatreScope, shenoysDeals, deals]
  );

  const moviesSummary = useMemo(() => {
    const slotsByTitle = new Map();
    for (const screen of screens) {
      for (const show of STANDARD_SHOWS) {
        const movieTitle = screen.shows[show.id];
        if (!movieTitle) continue;
        if (!slotsByTitle.has(movieTitle)) {
          slotsByTitle.set(movieTitle, []);
        }
        slotsByTitle.get(movieTitle).push({
          screen: screen.name,
          showLabel: show.label,
          time: show.time
        });
      }
    }

    const result = movieCatalog.map((movie) => ({
      ...movie,
      slots: slotsByTitle.get(movie.title) || []
    }));

    for (const [title, slots] of slotsByTitle.entries()) {
      if (!result.some((m) => m.title === title)) {
        result.push({ ...getMovieInfo(title, movieCatalog), slots });
      }
    }
    return result;
  }, [screens, movieCatalog]);

  function handleMoviePosterUpload(e) {
    const file = e.target.files?.[0];
    setNewMovieError('');
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setNewMovieError('Please upload a valid image file (JPG, PNG, WEBP) for the movie poster.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setNewMoviePoster(reader.result);
      }
    };
    reader.readAsDataURL(file);
  }

  function handleAddMovieSubmit(e) {
    e.preventDefault();
    setNewMovieError('');
    const trimmed = newMovieTitle.trim();
    if (!trimmed) {
      setNewMovieError('Please enter a movie title.');
      return;
    }

    const updatedCatalog = addCustomMovie({
      title: trimmed,
      genre: newMovieGenre,
      duration: newMovieDuration,
      poster: newMoviePoster
    });
    setMovieCatalog(updatedCatalog);

    if (moviePickerSlot) {
      handleChangeMovieForShow(
        moviePickerSlot.screenName,
        moviePickerSlot.showId,
        trimmed
      );
      setMoviePickerSlot(null);
    } else {
      setFeedback(`Added "${trimmed}" to ${ACTIVE_THEATRE.name} movie library.`);
    }

    setNewMovieTitle('');
    setNewMovieGenre('');
    setNewMovieDuration('');
    setNewMoviePoster('');
    setShowAddMovieModal(false);
  }

  const allLogs = useMemo(() => {
    const items = [];
    for (const deal of scopedDeals) {
      for (const entry of deal.bidHistory || []) {
        items.push({
          id: `${deal.id}-${entry.at}-${entry.by}-${entry.amount}`,
          at: entry.at,
          by: entry.by,
          amount: entry.amount,
          note: entry.note,
          adTitle: deal.adTitle,
          theatreName: deal.theatreName,
          status: deal.status
        });
      }
    }
    return items.sort((a, b) => new Date(b.at) - new Date(a.at));
  }, [scopedDeals]);

  const counts = useMemo(() => {
    const pendingRequests = scopedDeals.filter(
      (d) => d.status === 'Pending Admin' || d.status === 'Counter Offer'
    ).length;
    const accepted = scopedDeals.filter((d) => d.status === 'Accepted').length;
    const totalRevenue = scopedDeals
      .filter((d) => d.status === 'Accepted')
      .reduce((sum, d) => sum + Number(d.finalAmount || 0), 0);
    const pendingPipeline = scopedDeals
      .filter((d) => d.status === 'Pending Admin' || d.status === 'Counter Offer')
      .reduce((sum, d) => sum + Number(d.counterAmount || d.bidAmount || 0), 0);

    return {
      totalRequests: scopedDeals.length,
      pendingRequests,
      accepted,
      screens: screens.length,
      movies: moviesSummary.length,
      logs: allLogs.length,
      totalRevenue,
      pendingPipeline
    };
  }, [scopedDeals, screens, moviesSummary, allLogs]);

  const visibleDeals = useMemo(() => {
    const q = search.trim().toLowerCase();
    return scopedDeals.filter((deal) => {
      if (requestFilter !== 'All' && deal.status !== requestFilter) {
        return false;
      }
      if (q) {
        const hay = `${deal.adTitle} ${deal.theatreName} ${deal.advertiserEmail} ${deal.status}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [scopedDeals, requestFilter, search]);

  const activeScreen = useMemo(
    () => screens.find((s) => s.name === selectedScreenName) || screens[0],
    [screens, selectedScreenName]
  );

  // Accepted ads mapped per screen & show for Shenoys schedule display
  function getScheduledAdsForSlot(screenName, showLabel) {
    return shenoysDeals.filter((deal) => {
      if (deal.status !== 'Accepted') return false;
      const matchesScreen =
        !deal.selectedScreens?.length || deal.selectedScreens.includes(screenName);
      const matchesShow =
        !deal.shows?.length ||
        deal.shows.some((s) => s.toLowerCase().includes(showLabel.toLowerCase()));
      return matchesScreen && matchesShow;
    });
  }

  const SECTION_HEADERS = {
    'screens-shows': {
      title: `${ACTIVE_THEATRE.name} — Screens & Shows`,
      subtitle: `${ACTIVE_THEATRE.location} • View all ${screens.length} screens, 4 daily show timings, and movies playing in each slot.`
    },
    layouts: {
      title: `${ACTIVE_THEATRE.name} — Screen Layouts`,
      subtitle: `Auditorium formats and seating capacities across ${ACTIVE_THEATRE.name}'s ${screens.length} screens.`
    },
    'ad-requests': {
      title: 'Ad Requests & Bids',
      subtitle: `Review advertiser bids for ${ACTIVE_THEATRE.name} (or switch to all theatres), counter-bid, or accept deals.`
    },
    movies: {
      title: `${ACTIVE_THEATRE.name} — Now Showing`,
      subtitle: `Movies currently scheduled across ${ACTIVE_THEATRE.name}'s ${screens.length} screens.`
    },
    reports: {
      title: `${ACTIVE_THEATRE.name} — Reports`,
      subtitle: 'Accepted ad revenue, active bid pipeline, and screen-wise ad performance.'
    },
    logs: {
      title: `${ACTIVE_THEATRE.name} — Logs`,
      subtitle: 'Chronological audit trail of every advertiser bid, counter-offer, and deal decision.'
    }
  };

  const activeHeader = SECTION_HEADERS[activeTab] || SECTION_HEADERS['ad-requests'];

  return (
    <div className="flex min-h-screen bg-zead-bg text-zead-text">
      <TheatreAdminSidebar
        activeTab={activeTab}
        onSelectTab={(tab) => {
          setActiveTab(tab);
          setFeedback('');
        }}
        counts={counts}
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex items-center justify-between gap-4 border-b border-zead-ring/80 bg-zead-bg/85 px-5 py-4 backdrop-blur-md lg:px-8">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open sidebar"
              className="cursor-pointer rounded-lg border border-zead-ring bg-zead-surface p-2 text-zead-text lg:hidden"
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-5 w-5">
                <line x1="3" y1="6" x2="21" y2="6" />
                <line x1="3" y1="12" x2="21" y2="12" />
                <line x1="3" y1="18" x2="21" y2="18" />
              </svg>
            </button>
            <div>
              <h1 className="text-lg font-bold tracking-tight text-zead-text sm:text-xl">
                {activeHeader.title}
              </h1>
              <p className="hidden text-xs text-zead-muted sm:block">
                {activeHeader.subtitle}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={loadData}
              className="cursor-pointer rounded-xl border border-zead-ring bg-zead-surface px-3.5 py-2 text-xs font-semibold text-zead-muted transition hover:border-zead-gold/45 hover:text-zead-text"
            >
              Refresh
            </button>
            <div className="hidden rounded-xl border border-zead-gold/35 bg-zead-surface px-4 py-1.5 text-right sm:block">
              <div className="text-[10px] uppercase tracking-wider text-zead-muted">
                Accepted Deal Value
              </div>
              <div className="text-sm font-bold text-zead-gold">
                {formatCurrency(counts.totalRevenue)}
              </div>
            </div>
          </div>
        </header>

        <main className="w-full flex-1 space-y-6 p-5 lg:px-8 lg:py-6">
          {feedback && (
            <div className="rounded-xl border border-zead-gold/45 bg-zead-gold/10 px-4 py-3 text-sm font-medium text-zead-gold">
              {feedback}
            </div>
          )}

          {/* 1. SCREENS & SHOWS (Screen 1..5 Header Tabs + Show Timings + Movie Posters) */}
          {activeTab === 'screens-shows' && activeScreen && (
            <div className="space-y-6">
              {/* Screen 1, Screen 2, ... Header Tabs */}
              <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-zead-ring bg-zead-surface/90 p-3">
                <div className="flex flex-wrap items-center gap-2" role="tablist" aria-label="Shenoys Screens">
                  {screens.map((screen) => {
                    const isSelected = screen.name === activeScreen.name;
                    return (
                      <button
                        key={screen.name}
                        type="button"
                        role="tab"
                        aria-selected={isSelected}
                        onClick={() => setSelectedScreenName(screen.name)}
                        className={`cursor-pointer rounded-xl px-4 py-2 text-xs font-bold transition sm:text-sm ${
                          isSelected
                            ? 'bg-zead-blue text-white shadow-lg shadow-blue-900/35'
                            : 'border border-zead-ring bg-zead-bg/75 text-zead-muted hover:border-zead-gold/45 hover:text-zead-text'
                        }`}
                      >
                        {screen.name}
                      </button>
                    );
                  })}
                </div>

                <div className="px-2 text-xs text-zead-muted">
                  <strong className="text-zead-gold">{activeScreen.name}</strong> •{' '}
                  {activeScreen.format} • {activeScreen.seats} seats
                </div>
              </div>

              {/* 4 Standard Shows for Selected Screen with Movie Posters */}
              <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
                {STANDARD_SHOWS.map((show) => {
                  const currentMovieTitle = activeScreen.shows[show.id];
                  const movieInfo = getMovieInfo(currentMovieTitle, movieCatalog);
                  const scheduledAds = getScheduledAdsForSlot(activeScreen.name, show.label);

                  return (
                    <article
                      key={show.id}
                      className="zead-theatre-card flex flex-col overflow-hidden rounded-2xl"
                    >
                      {/* Movie Poster */}
                      <div className="relative h-64 w-full overflow-hidden bg-zead-bg">
                        <img
                          src={movieInfo.poster}
                          alt={movieInfo.title}
                          className="h-full w-full object-cover"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-[#0b0c12] via-transparent to-black/45" />
                        <span className="absolute left-3 top-3 rounded-md border border-zead-ring bg-zead-bg/85 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-zead-text">
                          {show.label}
                        </span>
                        <span className="absolute right-3 top-3 rounded-md border border-zead-gold/50 bg-zead-bg/90 px-2.5 py-1 text-[11px] font-bold text-zead-gold">
                          {show.time}
                        </span>
                      </div>

                      {/* Movie Info & Picker Trigger */}
                      <div className="flex flex-1 flex-col justify-between p-4">
                        <div>
                          <h3 className="text-base font-bold text-zead-text">
                            {movieInfo.title}
                          </h3>
                          <p className="mt-0.5 text-[11px] text-zead-muted">
                            {movieInfo.genre} • {movieInfo.duration}
                          </p>
                        </div>

                        <div className="mt-4 space-y-2.5">
                          <button
                            type="button"
                            onClick={() =>
                              setMoviePickerSlot({
                                screenName: activeScreen.name,
                                showId: show.id,
                                showLabel: show.label,
                                time: show.time,
                                currentTitle: currentMovieTitle
                              })
                            }
                            className="w-full cursor-pointer rounded-xl border border-zead-gold/45 bg-zead-gold/10 py-2 text-xs font-semibold text-zead-gold transition hover:bg-zead-gold/20"
                          >
                            Change Movie (Show Posters)
                          </button>

                          <div className="border-t border-zead-ring/60 pt-2.5">
                            {scheduledAds.length > 0 ? (
                              <div className="space-y-1">
                                {scheduledAds.map((adDeal) => (
                                  <div
                                    key={adDeal.id}
                                    className="truncate rounded-md border border-emerald-500/35 bg-emerald-500/15 px-2 py-1 text-[10px] font-semibold text-emerald-300"
                                  >
                                    Ad: {adDeal.adTitle}
                                  </div>
                                ))}
                              </div>
                            ) : (
                              <div className="text-[10px] text-zead-muted/70">
                                No accepted ad in this slot
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            </div>
          )}

          {/* 2. LAYOUTS (Screen 1..5 Header Tabs + Exact Shenoys Seat Map) */}
          {activeTab === 'layouts' && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-zead-ring bg-zead-surface/90 p-3">
                <div className="flex flex-wrap items-center gap-2" role="tablist" aria-label="Shenoys Screen Layouts">
                  {screens.map((screen) => {
                    const isSelected = screen.name === selectedScreenName;
                    return (
                      <button
                        key={screen.name}
                        type="button"
                        role="tab"
                        aria-selected={isSelected}
                        onClick={() => setSelectedScreenName(screen.name)}
                        className={`cursor-pointer rounded-xl px-4 py-2 text-xs font-bold transition sm:text-sm ${
                          isSelected
                            ? 'bg-zead-blue text-white shadow-lg shadow-blue-900/35'
                            : 'border border-zead-ring bg-zead-bg/75 text-zead-muted hover:border-zead-gold/45 hover:text-zead-text'
                        }`}
                      >
                        {screen.name}
                      </button>
                    );
                  })}
                </div>

                <div className="px-2 text-xs text-zead-muted">
                  Interactive seat map for <strong className="text-zead-gold">{selectedScreenName}</strong>
                </div>
              </div>

              <ScreenLayoutViewer screenName={selectedScreenName} />
            </div>
          )}

          {/* 3. AD REQUESTS (INCOMING BIDS) */}
          {activeTab === 'ad-requests' && (
            <section className="space-y-5">
              <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
                <div className="flex flex-wrap items-center gap-3">
                  <input
                    type="search"
                    placeholder="Search bids by ad title, theatre, or advertiser email..."
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    className="zead-admin-input w-full max-w-xs rounded-xl px-4 py-2.5 text-xs text-zead-text placeholder:text-zead-muted/60"
                  />

                  <div className="inline-flex rounded-xl border border-zead-ring bg-zead-surface p-1">
                    <button
                      type="button"
                      onClick={() => setTheatreScope('shenoys')}
                      className={`cursor-pointer rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                        theatreScope === 'shenoys'
                          ? 'bg-zead-blue text-white'
                          : 'text-zead-muted hover:text-zead-text'
                      }`}
                    >
                      {ACTIVE_THEATRE.name} ({shenoysDeals.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setTheatreScope('all')}
                      className={`cursor-pointer rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                        theatreScope === 'all'
                          ? 'bg-zead-blue text-white'
                          : 'text-zead-muted hover:text-zead-text'
                      }`}
                    >
                      All Theatres ({deals.length})
                    </button>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {['All', 'Pending Admin', 'Counter Offer', 'Accepted', 'Rejected'].map((status) => (
                    <button
                      key={status}
                      type="button"
                      onClick={() => setRequestFilter(status)}
                      className={`cursor-pointer rounded-xl px-3 py-2 text-xs font-semibold transition ${
                        requestFilter === status
                          ? 'border border-zead-gold/60 bg-zead-elevated text-zead-gold'
                          : 'border border-zead-ring bg-zead-surface text-zead-muted hover:text-zead-text'
                      }`}
                    >
                      {status}
                    </button>
                  ))}
                </div>
              </div>

              {loading ? (
                <div className="zead-theatre-card rounded-2xl p-10 text-center text-sm text-zead-muted">
                  Loading incoming advertiser bids...
                </div>
              ) : visibleDeals.length === 0 ? (
                <div className="zead-theatre-card rounded-2xl p-10 text-center text-sm text-zead-muted">
                  No ad bid requests match the current filter.
                </div>
              ) : (
                <div className="grid gap-5 xl:grid-cols-2">
                  {visibleDeals.map((deal) => (
                      <article key={deal.id} className="zead-theatre-card flex flex-col justify-between rounded-2xl p-5">
                        <div>
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${statusBadge(deal.status)}`}>
                              {deal.status}
                            </span>
                            <span className="text-[11px] text-zead-muted">
                              {formatDate(deal.updatedAt || deal.createdAt)}
                            </span>
                          </div>

                          <div className="mt-3 flex items-start justify-between gap-3">
                            <div>
                              <h3 className="text-lg font-bold text-zead-text">{deal.adTitle}</h3>
                              <p className="text-xs text-zead-gold">
                                {deal.theatreName}{' '}
                                {deal.selectedScreens?.length ? (
                                  <span className="text-blue-200">
                                    ({deal.selectedScreens.join(', ')})
                                  </span>
                                ) : deal.theatreScreens ? (
                                  <span className="text-blue-200">({deal.theatreScreens} screens)</span>
                                ) : null}{' '}
                                <span className="text-zead-muted">• {deal.theatreLocation}</span>
                              </p>
                              <p className="mt-1 text-[11px] text-zead-muted">
                                From <span className="text-zead-text">{deal.advertiserEmail}</span> •{' '}
                                {deal.scheduleNote}
                              </p>
                            </div>
                            <span className="shrink-0 rounded-md border border-zead-gold/40 bg-zead-bg px-2.5 py-1 text-xs font-semibold text-zead-gold">
                              {deal.adDuration}
                            </span>
                          </div>

                          {Array.isArray(deal.showBids) && deal.showBids.length > 0 ? (
                            <div className="mt-2.5 flex flex-wrap gap-1.5">
                              {deal.showBids.map((sb) => (
                                <span
                                  key={sb.id || sb.label}
                                  className="rounded-md border border-zead-gold/35 bg-zead-bg/85 px-2 py-0.5 text-[10px] font-medium text-zead-text"
                                >
                                  {sb.label} ({sb.time}){' '}
                                  <strong className="text-blue-200">
                                    {formatCurrency(sb.amount)}
                                  </strong>
                                  {sb.counterAmount != null && (
                                    <>
                                      {' '}
                                      → Counter{' '}
                                      <strong className="text-zead-gold">
                                        {formatCurrency(sb.counterAmount)}
                                      </strong>
                                    </>
                                  )}
                                </span>
                              ))}
                            </div>
                          ) : Array.isArray(deal.shows) && deal.shows.length > 0 ? (
                            <div className="mt-2.5 flex flex-wrap gap-1.5">
                              {deal.shows.map((show) => (
                                <span
                                  key={show}
                                  className="rounded-md border border-zead-ring bg-zead-bg/80 px-2 py-0.5 text-[10px] font-medium text-zead-muted"
                                >
                                  {show}
                                </span>
                              ))}
                            </div>
                          ) : null}

                          {deal.adDescription && (
                            <p className="mt-2.5 text-xs leading-relaxed text-zead-muted">
                              {deal.adDescription}
                            </p>
                          )}

                          <div className="mt-3 flex flex-wrap gap-2">
                            <button
                              type="button"
                              onClick={() => setActiveVideoModal(deal)}
                              className="cursor-pointer rounded-lg border border-zead-blue/45 bg-zead-blue/15 px-3 py-1.5 text-[11px] font-semibold text-blue-200 transition hover:bg-zead-blue/25"
                            >
                              Play Ad MP4 ({deal.adFile?.originalName || 'video.mp4'})
                            </button>
                            {deal.certificateFile?.url ? (
                              <button
                                type="button"
                                onClick={() => setActiveCertificateModal(deal)}
                                className="cursor-pointer rounded-lg border border-zead-gold/45 bg-zead-gold/10 px-3 py-1.5 text-[11px] font-semibold text-zead-gold transition hover:bg-zead-gold/20"
                              >
                                View Certificate
                              </button>
                            ) : (
                              <span className="rounded-lg border border-zead-ring bg-zead-bg px-3 py-1.5 text-[11px] text-zead-muted">
                                Cert: {deal.certificateFile?.originalName || 'Attached'}
                              </span>
                            )}
                          </div>

                          <div className="mt-4 grid grid-cols-2 gap-2 rounded-xl border border-zead-ring bg-zead-bg/75 p-3 text-center">
                            <div>
                              <div className="text-[10px] uppercase tracking-wider text-zead-muted">
                                Advertiser Bid
                              </div>
                              <div className="mt-0.5 text-sm font-bold text-zead-blue">
                                {formatCurrency(deal.bidAmount)}
                              </div>
                            </div>
                            <div>
                              <div className="text-[10px] uppercase tracking-wider text-zead-muted">
                                {deal.status === 'Accepted' ? 'Agreed Deal' : 'Your Counter'}
                              </div>
                              <div className="mt-0.5 text-sm font-bold text-zead-gold">
                                {deal.status === 'Accepted'
                                  ? formatCurrency(deal.finalAmount)
                                  : deal.counterAmount
                                    ? formatCurrency(deal.counterAmount)
                                    : '—'}
                              </div>
                            </div>
                          </div>
                        </div>

                        <BidChatThread
                          deal={deal}
                          viewerRole="Theatre Admin"
                          onSendMessageOrBid={(d, payload) => handleCounterBid(d, payload)}
                          onAdminRespond={handleAcceptOrReject}
                        />
                      </article>
                  ))}
                </div>
              )}
            </section>
          )}

          {/* 4. MOVIES (Now Playing & Add Movies Across Shenoys 5 Screens with Posters) */}
          {activeTab === 'movies' && (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-xs text-zead-muted">
                  Manage all movies in {ACTIVE_THEATRE.name} ({moviesSummary.length} titles). Add new movies with posters to assign them to any screen & showtime.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setNewMovieError('');
                    setShowAddMovieModal(true);
                  }}
                  className="zead-counter-btn cursor-pointer rounded-xl px-5 py-2.5 text-xs font-semibold text-white"
                >
                  + Add Movie
                </button>
              </div>

              <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
                {moviesSummary.map((movie) => (
                  <div key={movie.title} className="zead-theatre-card flex flex-col overflow-hidden rounded-2xl">
                    <div className="flex gap-4 p-5">
                      <img
                        src={movie.poster}
                        alt={movie.title}
                        className="h-28 w-20 shrink-0 rounded-xl border border-zead-gold/30 object-cover"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-start justify-between gap-2">
                          <h3 className="text-base font-bold text-zead-text">{movie.title}</h3>
                          <span className="shrink-0 rounded-md border border-zead-gold/40 bg-zead-bg px-2 py-0.5 text-[11px] font-semibold text-zead-gold">
                            {movie.slots.length} {movie.slots.length === 1 ? 'show' : 'shows'}
                          </span>
                        </div>
                        <p className="mt-1 text-xs text-zead-muted">
                          {movie.genre} • {movie.duration}
                        </p>
                      </div>
                    </div>

                    <div className="space-y-1.5 border-t border-zead-ring/70 bg-zead-bg/50 px-5 py-4">
                      {movie.slots.length === 0 ? (
                        <div className="text-xs text-zead-muted/80">
                          Not assigned to a screen yet — assign in Screens & Shows.
                        </div>
                      ) : (
                        movie.slots.map((slot, idx) => (
                          <div
                            key={idx}
                            className="flex items-center justify-between rounded-lg border border-zead-ring bg-zead-bg/80 px-3 py-1.5 text-xs"
                          >
                            <span className="font-semibold text-blue-200">{slot.screen}</span>
                            <span className="text-zead-muted">
                              {slot.showLabel} ({slot.time})
                            </span>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 5. REPORTS (Shenoys Screen-Wise Revenue & Pipeline) */}
          {activeTab === 'reports' && (
            <div className="space-y-6">
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <div className="zead-theatre-card rounded-2xl p-5">
                  <div className="text-xs text-zead-muted">Accepted Revenue</div>
                  <div className="mt-1 text-2xl font-bold text-zead-gold">
                    {formatCurrency(counts.totalRevenue)}
                  </div>
                </div>
                <div className="zead-theatre-card rounded-2xl p-5">
                  <div className="text-xs text-zead-muted">Pending Bid Pipeline</div>
                  <div className="mt-1 text-2xl font-bold text-zead-blue">
                    {formatCurrency(counts.pendingPipeline)}
                  </div>
                </div>
                <div className="zead-theatre-card rounded-2xl p-5">
                  <div className="text-xs text-zead-muted">Accepted Deals</div>
                  <div className="mt-1 text-2xl font-bold text-emerald-300">
                    {counts.accepted}
                  </div>
                </div>
                <div className="zead-theatre-card rounded-2xl p-5">
                  <div className="text-xs text-zead-muted">Open Requests</div>
                  <div className="mt-1 text-2xl font-bold text-zead-text">
                    {counts.pendingRequests}
                  </div>
                </div>
              </div>

              <div className="zead-theatre-card overflow-hidden rounded-2xl">
                <div className="border-b border-zead-ring/80 px-5 py-3.5 text-xs font-bold uppercase tracking-wider text-zead-gold">
                  {ACTIVE_THEATRE.name} Screen-Wise Activity
                </div>
                <div className="divide-y divide-zead-ring/60">
                  {screens.map((screen) => {
                    const screenDeals = shenoysDeals.filter(
                      (d) =>
                        !d.selectedScreens?.length || d.selectedScreens.includes(screen.name)
                    );
                    const acceptedCount = screenDeals.filter((d) => d.status === 'Accepted').length;
                    return (
                      <div
                        key={screen.name}
                        className="flex flex-wrap items-center justify-between gap-3 px-5 py-3 text-xs"
                      >
                        <div>
                          <span className="font-bold text-zead-text">{screen.name}</span>{' '}
                          <span className="text-zead-muted">({screen.format})</span>
                        </div>
                        <div className="flex items-center gap-6">
                          <span className="text-zead-muted">
                            Requests: <strong className="text-zead-text">{screenDeals.length}</strong>
                          </span>
                          <span className="font-semibold text-emerald-300">
                            {acceptedCount} Accepted
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* 6. LOGS */}
          {activeTab === 'logs' && (
            <section className="zead-theatre-card overflow-hidden rounded-2xl">
              <div className="border-b border-zead-ring/80 px-5 py-3.5 text-xs font-bold uppercase tracking-wider text-zead-gold">
                Bidding & Deal Audit Logs ({allLogs.length})
              </div>
              {allLogs.length === 0 ? (
                <div className="p-8 text-center text-xs text-zead-muted">
                  No deal activity logged yet.
                </div>
              ) : (
                <div className="divide-y divide-zead-ring/60">
                  {allLogs.map((log) => (
                    <div
                      key={log.id}
                      className="flex flex-col justify-between gap-2 px-5 py-3.5 text-xs sm:flex-row sm:items-center"
                    >
                      <div>
                        <span
                          className={`font-bold ${
                            log.by === 'Theatre Admin' ? 'text-zead-gold' : 'text-blue-300'
                          }`}
                        >
                          {log.by}
                        </span>{' '}
                        <span className="text-zead-text">• {log.adTitle}</span>{' '}
                        <span className="text-zead-muted">({log.theatreName})</span>
                        <div className="mt-0.5 text-[11px] text-zead-muted">{log.note}</div>
                      </div>
                      <div className="flex items-center gap-4">
                        <span className="font-bold text-zead-gold">
                          {formatCurrency(log.amount)}
                        </span>
                        <span className="text-[11px] text-zead-muted">{formatDate(log.at)}</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          )}
        </main>
      </div>

      {/* Video Modal */}
      {activeVideoModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
          onClick={() => setActiveVideoModal(null)}
        >
          <div
            className="w-full max-w-2xl rounded-2xl border border-zead-gold/30 bg-zead-surface p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-zead-text">{activeVideoModal.adTitle}</h3>
                <p className="text-xs text-zead-muted">
                  {activeVideoModal.adFile?.originalName} • {activeVideoModal.adDuration}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveVideoModal(null)}
                className="cursor-pointer rounded-lg border border-zead-ring px-3 py-1.5 text-xs font-semibold text-zead-muted hover:text-zead-text"
              >
                Close
              </button>
            </div>

            {activeVideoModal.adFile?.url ? (
              <video
                src={activeVideoModal.adFile.url}
                controls
                autoPlay
                className="max-h-[60vh] w-full rounded-xl border border-zead-ring bg-black object-contain"
              />
            ) : (
              <div className="flex h-52 flex-col items-center justify-center rounded-xl border border-zead-ring bg-zead-bg text-center">
                <img src="/zead-icon.svg" alt="ZEAD" className="mb-2 h-11 w-11 opacity-85" />
                <div className="text-sm font-semibold text-zead-text">
                  {activeVideoModal.adFile?.originalName}
                </div>
                <div className="mt-1 text-xs text-zead-muted">
                  MP4 • {formatBytes(activeVideoModal.adFile?.size)}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Certificate Modal */}
      {activeCertificateModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
          onClick={() => setActiveCertificateModal(null)}
        >
          <div
            className="w-full max-w-lg rounded-2xl border border-zead-gold/30 bg-zead-surface p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-zead-text">
                  {activeCertificateModal.adTitle} — Certificate
                </h3>
                <p className="text-xs text-zead-muted">
                  {activeCertificateModal.certificateFile?.originalName}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveCertificateModal(null)}
                className="cursor-pointer rounded-lg border border-zead-ring px-3 py-1.5 text-xs font-semibold text-zead-muted hover:text-zead-text"
              >
                Close
              </button>
            </div>

            {activeCertificateModal.certificateFile?.isImage ? (
              <img
                src={activeCertificateModal.certificateFile.url}
                alt="Ad Certificate"
                className="max-h-[65vh] w-full rounded-xl border border-zead-ring bg-zead-bg object-contain"
              />
            ) : (
              <div className="rounded-xl border border-zead-ring bg-zead-bg p-6 text-center">
                <p className="text-sm text-zead-muted">
                  Certificate file:{' '}
                  <span className="font-semibold text-zead-text">
                    {activeCertificateModal.certificateFile?.originalName}
                  </span>
                </p>
                <a
                  href={activeCertificateModal.certificateFile?.url}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-4 inline-block rounded-xl bg-zead-blue px-5 py-2.5 text-xs font-semibold text-white"
                >
                  Open / Download Certificate
                </a>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Visual Movie Poster Picker Modal */}
      {moviePickerSlot && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
          onClick={() => setMoviePickerSlot(null)}
        >
          <div
            className="max-h-[90vh] w-full max-w-4xl overflow-y-auto rounded-2xl border border-zead-gold/35 bg-zead-surface p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-5 flex items-center justify-between gap-4 border-b border-zead-ring/80 pb-4">
              <div>
                <h3 className="text-base font-bold text-zead-text sm:text-lg">
                  Select Movie for {moviePickerSlot.screenName} — {moviePickerSlot.showLabel}
                </h3>
                <p className="text-xs text-zead-gold">
                  {ACTIVE_THEATRE.name} • {moviePickerSlot.time}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setNewMovieError('');
                    setShowAddMovieModal(true);
                  }}
                  className="zead-counter-btn cursor-pointer rounded-lg px-3.5 py-1.5 text-xs font-semibold text-white"
                >
                  + Add Movie
                </button>
                <button
                  type="button"
                  onClick={() => setMoviePickerSlot(null)}
                  className="cursor-pointer rounded-lg border border-zead-ring px-3 py-1.5 text-xs font-semibold text-zead-muted hover:text-zead-text"
                >
                  Close
                </button>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-3 lg:grid-cols-4">
              {movieCatalog.map((movie) => {
                const isCurrent = movie.title === moviePickerSlot.currentTitle;
                return (
                  <button
                    key={movie.title}
                    type="button"
                    onClick={() => {
                      handleChangeMovieForShow(
                        moviePickerSlot.screenName,
                        moviePickerSlot.showId,
                        movie.title
                      );
                      setMoviePickerSlot(null);
                    }}
                    className={`flex cursor-pointer flex-col overflow-hidden rounded-xl border text-left transition ${
                      isCurrent
                        ? 'border-zead-gold bg-zead-blue/20 shadow-lg shadow-blue-900/30'
                        : 'border-zead-ring bg-zead-bg/80 hover:border-zead-blue/70'
                    }`}
                  >
                    <div className="relative h-48 w-full overflow-hidden bg-zead-bg">
                      <img
                        src={movie.poster}
                        alt={movie.title}
                        className="h-full w-full object-cover"
                      />
                      {isCurrent && (
                        <span className="absolute right-2 top-2 rounded-full bg-zead-gold px-2 py-0.5 text-[10px] font-bold text-zead-bg">
                          Playing
                        </span>
                      )}
                    </div>
                    <div className="p-3">
                      <div className="truncate text-xs font-bold text-zead-text">
                        {movie.title}
                      </div>
                      <div className="mt-0.5 truncate text-[10px] text-zead-muted">
                        {movie.genre} • {movie.duration}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
      {/* Add New Movie Modal */}
      {showAddMovieModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
          onClick={() => setShowAddMovieModal(false)}
        >
          <div
            className="w-full max-w-lg rounded-2xl border border-zead-gold/35 bg-zead-surface p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-center justify-between border-b border-zead-ring/80 pb-3">
              <div>
                <h3 className="text-base font-bold text-zead-text">Add New Movie</h3>
                <p className="text-xs text-zead-muted">
                  Add a movie with its poster to schedule across {ACTIVE_THEATRE.name}.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowAddMovieModal(false)}
                className="cursor-pointer rounded-lg border border-zead-ring px-3 py-1.5 text-xs font-semibold text-zead-muted hover:text-zead-text"
              >
                Close
              </button>
            </div>

            {newMovieError && (
              <div className="mb-4 rounded-xl border border-red-500/40 bg-red-500/15 px-3.5 py-2.5 text-xs text-red-200">
                {newMovieError}
              </div>
            )}

            <form onSubmit={handleAddMovieSubmit} className="space-y-4">
              <div>
                <label htmlFor="new-movie-title" className="mb-1.5 block text-xs font-semibold text-zead-muted">
                  Movie Title *
                </label>
                <input
                  id="new-movie-title"
                  type="text"
                  placeholder="e.g. Empuraan"
                  value={newMovieTitle}
                  onChange={(e) => setNewMovieTitle(e.target.value)}
                  className="zead-admin-input w-full rounded-xl px-4 py-2.5 text-sm text-zead-text"
                  required
                />
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor="new-movie-genre" className="mb-1.5 block text-xs font-semibold text-zead-muted">
                    Genre
                  </label>
                  <input
                    id="new-movie-genre"
                    type="text"
                    placeholder="e.g. Action • Thriller"
                    value={newMovieGenre}
                    onChange={(e) => setNewMovieGenre(e.target.value)}
                    className="zead-admin-input w-full rounded-xl px-4 py-2.5 text-sm text-zead-text"
                  />
                </div>
                <div>
                  <label htmlFor="new-movie-duration" className="mb-1.5 block text-xs font-semibold text-zead-muted">
                    Duration
                  </label>
                  <input
                    id="new-movie-duration"
                    type="text"
                    placeholder="e.g. 2h 30m"
                    value={newMovieDuration}
                    onChange={(e) => setNewMovieDuration(e.target.value)}
                    className="zead-admin-input w-full rounded-xl px-4 py-2.5 text-sm text-zead-text"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="new-movie-poster" className="mb-1.5 block text-xs font-semibold text-zead-muted">
                  Movie Poster Image (optional)
                </label>
                <input
                  id="new-movie-poster"
                  type="file"
                  accept="image/*"
                  onChange={handleMoviePosterUpload}
                  className="zead-admin-input w-full cursor-pointer rounded-xl px-3 py-2 text-xs text-zead-muted"
                />
                {newMoviePoster && (
                  <img
                    src={newMoviePoster}
                    alt="Movie poster preview"
                    className="mt-3 h-40 w-28 rounded-xl border border-zead-gold/35 object-cover"
                  />
                )}
              </div>

              <div className="flex justify-end gap-3 border-t border-zead-ring/80 pt-4">
                <button
                  type="button"
                  onClick={() => setShowAddMovieModal(false)}
                  className="cursor-pointer rounded-xl border border-zead-ring px-4 py-2 text-xs font-semibold text-zead-muted"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="zead-counter-btn cursor-pointer rounded-xl px-5 py-2 text-xs font-semibold text-white"
                >
                  {moviePickerSlot ? 'Save & Assign to Show' : 'Add Movie'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
