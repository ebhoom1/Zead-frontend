import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import TheatreAdminSidebar from '../sidebar/TheatreAdminSidebar';
import BidChatThread from '../../common/BidChatThread/BidChatThread';
import {
  addGapDeviceConfig,
  deleteGapDeviceConfig,
  fetchDeals,
  fetchGapDevices,
  fetchTheatreConfig,
  formatBytes,
  formatCurrency,
  formatDate,
  readStoredUser,
  respondDeal,
  saveTheatreConfig,
  submitDealBid,
  updateGapDeviceConfig
} from '../../api/zeadApi';
import {
  addCustomMovie,
  getMovieInfo,
  readMovieCatalog,
  removeCustomMovie
} from '../../api/movieCatalog';
import ScreenLayoutViewer from '../ScreenLayoutViewer/ScreenLayoutViewer';
import TheatreOverview from '../overview/TheatreOverview';
import CounterPosPage from '../counter-pos/CounterPosPage';
import GapDevicesPage from '../gap-devices/GapDevicesPage';
import './TheatreAdminPage.css';

function computeLayoutSeats(layout) {
  if (!layout?.tiers?.length) return 0;
  let total = 0;
  for (const tier of layout.tiers) {
    for (const row of tier.rows || []) {
      total += (row.cells || []).filter(Boolean).length;
    }
  }
  return total;
}

function statusBadge(status) {
  if (status === 'Accepted') {
    return 'border border-emerald-500/40 bg-emerald-500/15 text-emerald-700';
  }
  if (status === 'Counter Offer') {
    return 'border border-zead-gold/50 bg-zead-gold/15 text-zead-gold';
  }
  if (status === 'Rejected') {
    return 'border border-red-500/40 bg-red-500/15 text-red-700';
  }
  return 'border border-zead-blue/40 bg-zead-blue/15 text-blue-700';
}

export default function TheatreAdminPage() {
  const currentUser = readStoredUser();
  const activeTheatre = useMemo(
    () => ({
      id: currentUser?.theatreId || currentUser?.id || '',
      name: currentUser?.theatreName || currentUser?.name || 'My Theatre',
      location: currentUser?.location || 'Location not set'
    }),
    [currentUser?.theatreId, currentUser?.id, currentUser?.theatreName, currentUser?.name, currentUser?.location]
  );

  const [deals, setDeals] = useState([]);
  const [gapConfig, setGapConfig] = useState(null);
  const [screens, setScreens] = useState([]);
  const [shows, setShows] = useState([]);
  const [layouts, setLayouts] = useState({});
  const [movieCatalog, setMovieCatalog] = useState(() => readMovieCatalog(currentUser?.id));
  const [selectedScreenName, setSelectedScreenName] = useState('');
  const [moviePickerSlot, setMoviePickerSlot] = useState(null);

  const [showAddScreenModal, setShowAddScreenModal] = useState(false);
  const [newScreenName, setNewScreenName] = useState('');
  const [newScreenFormat, setNewScreenFormat] = useState('');
  const [newScreenSeats, setNewScreenSeats] = useState('');
  const [newScreenError, setNewScreenError] = useState('');

  const [showAddShowModal, setShowAddShowModal] = useState(false);
  const [newShowScreenName, setNewShowScreenName] = useState('');
  const [newShowLabel, setNewShowLabel] = useState('');
  const [newShowTime, setNewShowTime] = useState('');
  const [newShowError, setNewShowError] = useState('');

  const [showAddMovieModal, setShowAddMovieModal] = useState(false);
  const [newMovieTitle, setNewMovieTitle] = useState('');
  const [newMovieGenre, setNewMovieGenre] = useState('');
  const [newMovieDuration, setNewMovieDuration] = useState('');
  const [newMoviePoster, setNewMoviePoster] = useState('');
  const [newMovieError, setNewMovieError] = useState('');
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('overview'); // 'overview' | 'screens-shows' | 'counter-pos' | 'gap-devices' | 'layouts' | 'ad-requests' | 'movies' | 'reports' | 'logs'
  const [requestFilter, setRequestFilter] = useState('All');
  const [mobileOpen, setMobileOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [feedback, setFeedback] = useState('');

  const [activeVideoModal, setActiveVideoModal] = useState(null);
  const [activeCertificateModal, setActiveCertificateModal] = useState(null);
  const isSavingConfigRef = useRef(false);

  const applyTheatreConfig = useCallback(
    (cfg) => {
      if (!cfg) return;
      const loadedScreens = Array.isArray(cfg.screens) ? cfg.screens : [];
      const loadedShows = Array.isArray(cfg.shows) ? cfg.shows : [];
      const loadedLayouts = cfg.layouts && typeof cfg.layouts === 'object' ? cfg.layouts : {};
      const loadedMovies = Array.isArray(cfg.movies) ? cfg.movies : [];

      setScreens(loadedScreens);
      setShows(loadedShows);
      setLayouts(loadedLayouts);
      setMovieCatalog(
        loadedMovies.length > 0 ? loadedMovies : readMovieCatalog(currentUser?.id)
      );
      setSelectedScreenName((prev) =>
        loadedScreens.some((s) => s.name === prev) ? prev : loadedScreens[0]?.name || ''
      );
    },
    [currentUser?.id]
  );

  const loadData = useCallback(async () => {
    const [loadedDeals, loadedGapConfig, loadedTheatreConfig] = await Promise.all([
      fetchDeals(),
      fetchGapDevices(),
      isSavingConfigRef.current ? Promise.resolve(null) : fetchTheatreConfig()
    ]);
    setDeals(loadedDeals);
    setGapConfig(loadedGapConfig);
    if (loadedTheatreConfig && !isSavingConfigRef.current) {
      applyTheatreConfig(loadedTheatreConfig);
    }
    setLoading(false);
  }, [applyTheatreConfig]);

  async function persistTheatreConfig(patch) {
    isSavingConfigRef.current = true;
    try {
      const saved = await saveTheatreConfig(patch);
      applyTheatreConfig(saved);
      return saved;
    } finally {
      isSavingConfigRef.current = false;
    }
  }

  async function handleAddGapDevice(payload) {
    const nextConfig = await addGapDeviceConfig(payload);
    setGapConfig(nextConfig);
    setFeedback(`Added GAP hardware ${payload.deviceId || ''} for ${payload.screenName}.`);
  }

  async function handleSaveGapDevice(deviceId, updates) {
    const nextConfig = await updateGapDeviceConfig(deviceId, updates);
    setGapConfig(nextConfig);
  }

  async function handleDeleteGapDevice(deviceId) {
    const nextConfig = await deleteGapDeviceConfig(deviceId);
    setGapConfig(nextConfig);
    setFeedback(`Removed GAP device ${deviceId}.`);
  }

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

  async function handleAddScreenSubmit(e) {
    e.preventDefault();
    setNewScreenError('');
    const name = newScreenName.trim();
    const format = newScreenFormat.trim() || '4K Digital';
    const seats = Number(newScreenSeats || 0);

    if (!name) {
      setNewScreenError('Please enter a screen name (e.g. Screen 1, IMAX Audi 1).');
      return;
    }
    if (screens.some((s) => s.name.toLowerCase() === name.toLowerCase())) {
      setNewScreenError(`"${name}" already exists in ${activeTheatre.name}.`);
      return;
    }
    if (!Number.isFinite(seats) || seats < 1) {
      setNewScreenError('Please enter a valid positive seating capacity.');
      return;
    }

    const nextScreens = [...screens, { name, format, seats: Math.round(seats), shows: {} }];
    try {
      await persistTheatreConfig({ screens: nextScreens });
      setSelectedScreenName(name);
      setNewScreenName('');
      setNewScreenFormat('');
      setNewScreenSeats('');
      setShowAddScreenModal(false);
      setFeedback(`Added "${name}" (${format}, ${Math.round(seats)} seats) to ${activeTheatre.name}.`);
    } catch (err) {
      setNewScreenError(err.message || 'Could not save screen.');
    }
  }

  async function handleDeleteScreen(screenName) {
    const nextScreens = screens.filter((s) => s.name !== screenName);
    const nextShows = shows.filter((s) => s.screenName !== screenName);
    const nextLayouts = { ...layouts };
    delete nextLayouts[screenName];
    try {
      await persistTheatreConfig({ screens: nextScreens, shows: nextShows, layouts: nextLayouts });
      setSelectedScreenName((prev) =>
        prev === screenName ? nextScreens[0]?.name || '' : prev
      );
      setFeedback(`Removed "${screenName}" from ${activeTheatre.name}.`);
    } catch (err) {
      setFeedback(err.message || 'Could not delete screen.');
    }
  }

  async function handleAddShowSubmit(e) {
    e.preventDefault();
    setNewShowError('');
    const targetScreen = (newShowScreenName || selectedScreenName || screens[0]?.name || '').trim();
    const label = newShowLabel.trim();
    const time = newShowTime.trim();

    if (!targetScreen) {
      setNewShowError('Please add and select a screen before adding a show timing.');
      return;
    }
    if (!label) {
      setNewShowError('Please enter a show name (e.g. Morning Show, Matinee).');
      return;
    }
    if (!time) {
      setNewShowError('Please enter the show timing (e.g. 11:30 AM).');
      return;
    }

    const screenSlug =
      targetScreen
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/(^-|-$)/g, '') || 'screen';
    const showSlug =
      label
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/(^-|-$)/g, '') || `show-${Date.now()}`;
    const id = `${screenSlug}__${showSlug}`;

    const duplicateInScreen = shows.some((s) => {
      const ownerScreen = s.screenName || screens[0]?.name || '';
      return (
        ownerScreen.toLowerCase() === targetScreen.toLowerCase() &&
        (s.id === id || s.label.toLowerCase() === label.toLowerCase())
      );
    });
    if (duplicateInScreen) {
      setNewShowError(`Show "${label}" already exists in ${targetScreen}.`);
      return;
    }

    const nextShows = [...shows, { id, screenName: targetScreen, label, time }];
    try {
      await persistTheatreConfig({ shows: nextShows });
      setSelectedScreenName(targetScreen);
      setNewShowLabel('');
      setNewShowTime('');
      setShowAddShowModal(false);
      setFeedback(`Added "${label} (${time})" to ${targetScreen}.`);
    } catch (err) {
      setNewShowError(err.message || 'Could not save show timing.');
    }
  }

  async function handleDeleteShow(showId) {
    const target = shows.find((s) => s.id === showId);
    const nextShows = shows.filter((s) => s.id !== showId);
    const nextScreens = screens.map((screen) => {
      const nextMap = { ...(screen.shows || {}) };
      delete nextMap[showId];
      return { ...screen, shows: nextMap };
    });
    try {
      await persistTheatreConfig({ shows: nextShows, screens: nextScreens });
      setFeedback(`Removed show "${target?.label || showId}".`);
    } catch (err) {
      setFeedback(err.message || 'Could not remove show timing.');
    }
  }

  async function handleChangeMovieForShow(screenName, showId, nextMovie) {
    const nextScreens = screens.map((screen) =>
      screen.name === screenName
        ? { ...screen, shows: { ...(screen.shows || {}), [showId]: nextMovie } }
        : screen
    );
    setScreens(nextScreens);
    try {
      await persistTheatreConfig({ screens: nextScreens });
      setFeedback(`Assigned "${nextMovie}" to ${screenName}.`);
    } catch (err) {
      setFeedback(err.message || 'Could not update movie schedule.');
    }
  }

  async function handleSaveLayout(screenName, layoutData) {
    const nextLayouts = { ...layouts, [screenName]: layoutData };
    const seatCount = computeLayoutSeats(layoutData);
    const nextScreens = screens.map((screen) =>
      screen.name === screenName && seatCount > 0 ? { ...screen, seats: seatCount } : screen
    );
    await persistTheatreConfig({ layouts: nextLayouts, screens: nextScreens });
    setFeedback(`Saved custom seat layout for ${screenName} (${seatCount} seats).`);
  }

  async function handleDeleteLayout(screenName) {
    const nextLayouts = { ...layouts };
    delete nextLayouts[screenName];
    await persistTheatreConfig({ layouts: nextLayouts });
    setFeedback(`Cleared seat layout for ${screenName}.`);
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

  const scopedDeals = useMemo(() => {
    if (currentUser?.role === 'superadmin') return deals;
    return deals.filter(
      (d) =>
        d.theatreId === activeTheatre.id ||
        (currentUser?.id && d.theatreAdminId === currentUser.id)
    );
  }, [deals, activeTheatre.id, currentUser?.id, currentUser?.role]);

  const moviesSummary = useMemo(() => {
    const slotsByTitle = new Map();
    const firstScreenName = screens[0]?.name || '';
    for (const screen of screens) {
      const screenShows = shows.filter((s) =>
        s.screenName ? s.screenName === screen.name : screen.name === firstScreenName
      );
      for (const show of screenShows) {
        const movieTitle = screen.shows?.[show.id];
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
  }, [screens, shows, movieCatalog]);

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

  async function handleAddMovieSubmit(e) {
    e.preventDefault();
    setNewMovieError('');
    const trimmed = newMovieTitle.trim();
    if (!trimmed) {
      setNewMovieError('Please enter a movie title.');
      return;
    }

    const updatedCatalog = addCustomMovie(
      {
        title: trimmed,
        genre: newMovieGenre,
        duration: newMovieDuration,
        poster: newMoviePoster
      },
      currentUser?.id
    );
    const mergedMovies = [
      updatedCatalog.find((m) => m.title.toLowerCase() === trimmed.toLowerCase()),
      ...movieCatalog.filter((m) => m.title.toLowerCase() !== trimmed.toLowerCase())
    ].filter(Boolean);

    setMovieCatalog(mergedMovies);

    let nextScreens = screens;
    if (moviePickerSlot) {
      nextScreens = screens.map((screen) =>
        screen.name === moviePickerSlot.screenName
          ? {
              ...screen,
              shows: { ...(screen.shows || {}), [moviePickerSlot.showId]: trimmed }
            }
          : screen
      );
      setScreens(nextScreens);
    }

    try {
      await persistTheatreConfig({
        movies: mergedMovies,
        ...(moviePickerSlot ? { screens: nextScreens } : {})
      });
      if (moviePickerSlot) {
        setFeedback(`Added "${trimmed}" and assigned to ${moviePickerSlot.screenName}.`);
        setMoviePickerSlot(null);
      } else {
        setFeedback(`Added "${trimmed}" to ${activeTheatre.name} movie library.`);
      }
    } catch (err) {
      setFeedback(err.message || 'Could not save movie to theatre config.');
    }

    setNewMovieTitle('');
    setNewMovieGenre('');
    setNewMovieDuration('');
    setNewMoviePoster('');
    setShowAddMovieModal(false);
  }

  async function handleDeleteMovie(title) {
    removeCustomMovie(title, currentUser?.id);
    const nextMovies = movieCatalog.filter(
      (m) => m.title.toLowerCase() !== String(title || '').toLowerCase()
    );
    const nextScreens = screens.map((screen) => {
      const cleanedShows = {};
      for (const [k, v] of Object.entries(screen.shows || {})) {
        if (String(v || '').toLowerCase() !== String(title || '').toLowerCase()) {
          cleanedShows[k] = v;
        }
      }
      return { ...screen, shows: cleanedShows };
    });
    setMovieCatalog(nextMovies);
    setScreens(nextScreens);
    await persistTheatreConfig({ movies: nextMovies, screens: nextScreens });
    setFeedback(`Removed "${title}" from ${activeTheatre.name}.`);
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
      gapDevices: gapConfig?.devices?.length || 0,
      shows: shows.length,
      movies: moviesSummary.length,
      logs: allLogs.length,
      totalRevenue,
      pendingPipeline
    };
  }, [scopedDeals, screens, shows, gapConfig, moviesSummary, allLogs]);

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

  // Accepted ads mapped per screen & show for this theatre's schedule display
  function getScheduledAdsForSlot(screenName, showLabel) {
    return scopedDeals.filter((deal) => {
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
    overview: {
      title: `${activeTheatre.name} — Overview`,
      subtitle: `${activeTheatre.location} • Live overview of screens, ad deals, Counter POS, and GAP hardware.`
    },
    'screens-shows': {
      title: `${activeTheatre.name} — Screens & Shows`,
      subtitle: `${activeTheatre.location} • Configure your theatre screens, daily show timings, and scheduled movies.`
    },
    'counter-pos': {
      title: `${activeTheatre.name} — Counter POS`,
      subtitle: 'Select screen & showtime, pick seats, add snacks, and issue box-office tickets.'
    },
    'gap-devices': {
      title: `${activeTheatre.name} — GAP Device Configuration`,
      subtitle: 'View downloaded ad contents on GAP hardware and set pre-show & interval ad playback timings.'
    },
    layouts: {
      title: `${activeTheatre.name} — Screen Layouts`,
      subtitle: `Auditorium formats and seating capacities across ${activeTheatre.name}'s ${screens.length} screens.`
    },
    'ad-requests': {
      title: `${activeTheatre.name} — Ad Requests & Bids`,
      subtitle: `Review advertiser bids for ${activeTheatre.name}, counter-bid per show, or accept deals.`
    },
    movies: {
      title: `${activeTheatre.name} — Now Showing`,
      subtitle: `Movies currently scheduled across ${activeTheatre.name}'s ${screens.length} screens.`
    },
    reports: {
      title: `${activeTheatre.name} — Reports`,
      subtitle: 'Accepted ad revenue, active bid pipeline, and screen-wise ad performance.'
    },
    logs: {
      title: `${activeTheatre.name} — Logs`,
      subtitle: 'Chronological audit trail of every advertiser bid, counter-offer, and deal decision.'
    }
  };

  const activeHeader = SECTION_HEADERS[activeTab] || SECTION_HEADERS['ad-requests'];

  return (
    <div className="flex min-h-screen flex-col bg-zead-bg text-zead-text">
      <TheatreAdminSidebar
        activeTab={activeTab}
        onSelectTab={(tab) => {
          setActiveTab(tab);
          setFeedback('');
        }}
        counts={counts}
      />

      <main className="mx-auto w-full max-w-[1600px] flex-1 space-y-6 p-5 lg:px-8 lg:py-6">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-zead-ring/80 pb-4">
          <div>
            <h1 className="text-lg font-bold tracking-tight text-zead-text sm:text-xl">
              {activeHeader.title}
            </h1>
            <p className="text-xs text-zead-muted">
              {activeHeader.subtitle}
            </p>
          </div>

          <button
            type="button"
            onClick={loadData}
            className="cursor-pointer rounded-xl border border-zead-ring bg-zead-surface px-3.5 py-2 text-xs font-semibold text-zead-muted transition hover:border-zead-gold/45 hover:text-zead-text"
          >
            Refresh
          </button>
        </div>
          {feedback && (
            <div className="rounded-xl border border-zead-gold/45 bg-zead-gold/10 px-4 py-3 text-sm font-medium text-zead-gold">
              {feedback}
            </div>
          )}

          {/* 0. OVERVIEW */}
          {activeTab === 'overview' && (
            <TheatreOverview
              activeTheatre={activeTheatre}
              currentUser={currentUser}
              screens={screens}
              shows={shows}
              layouts={layouts}
              deals={scopedDeals}
              gapConfig={gapConfig}
              moviesSummary={moviesSummary}
              onNavigateTab={(tab) => {
                setActiveTab(tab);
                setFeedback('');
              }}
              onPlayVideo={setActiveVideoModal}
            />
          )}

          {/* 0B. COUNTER POS */}
          {activeTab === 'counter-pos' && (
            <CounterPosPage
              activeTheatre={activeTheatre}
              screens={screens}
              shows={shows}
              layouts={layouts}
              movieCatalog={movieCatalog}
              currentUserId={currentUser?.id}
              cashierEmail={currentUser?.email || 'counter@zead.io'}
              onNavigateTab={(tab) => {
                setActiveTab(tab);
                setFeedback('');
              }}
            />
          )}

          {/* 0C. GAP HARDWARE DEVICES & TIMING CONFIG */}
          {activeTab === 'gap-devices' && (
            <GapDevicesPage
              activeTheatre={activeTheatre}
              screens={screens}
              shows={shows}
              deals={scopedDeals}
              gapConfig={gapConfig}
              onAddDevice={handleAddGapDevice}
              onSaveDevice={handleSaveGapDevice}
              onDeleteDevice={handleDeleteGapDevice}
              onPlayVideo={setActiveVideoModal}
              onNavigateTab={(tab) => {
                setActiveTab(tab);
                setFeedback('');
              }}
            />
          )}

          {/* 1. SCREENS & SHOWS (Custom Screens, Custom Show Timings & Movie Scheduling) */}
          {activeTab === 'screens-shows' && (
            <div className="space-y-6">
              {/* Screen Tabs & Add Screen / Add Show Actions */}
              <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-zead-ring bg-zead-surface/90 p-3.5">
                <div className="flex flex-wrap items-center gap-2" role="tablist" aria-label="Theatre Screens">
                  {screens.map((screen) => {
                    const isSelected = activeScreen && screen.name === activeScreen.name;
                    return (
                      <button
                        key={screen.name}
                        type="button"
                        role="tab"
                        aria-selected={Boolean(isSelected)}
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
                  <button
                    type="button"
                    onClick={() => {
                      setNewScreenError('');
                      setShowAddScreenModal(true);
                    }}
                    className="zead-counter-btn cursor-pointer rounded-xl px-3.5 py-2 text-xs font-semibold text-white"
                  >
                    + Add Screen
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    disabled={screens.length === 0}
                    onClick={() => {
                      setNewShowError('');
                      setNewShowScreenName(activeScreen?.name || screens[0]?.name || '');
                      setShowAddShowModal(true);
                    }}
                    className="cursor-pointer rounded-xl border border-zead-gold/45 bg-zead-gold/10 px-3.5 py-2 text-xs font-semibold text-zead-gold transition hover:bg-zead-gold/20 disabled:cursor-not-allowed disabled:opacity-45"
                  >
                    + Add Show Timing
                  </button>
                  {activeScreen && (
                    <>
                      <span className="px-1 text-xs text-zead-muted">
                        <strong className="text-zead-gold">{activeScreen.name}</strong> •{' '}
                        {activeScreen.format} • {activeScreen.seats} seats
                      </span>
                      <button
                        type="button"
                        onClick={() => handleDeleteScreen(activeScreen.name)}
                        className="cursor-pointer rounded-xl border border-red-500/35 bg-red-500/10 px-3 py-1.5 text-[11px] font-semibold text-red-700 transition hover:bg-red-500/20"
                      >
                        Remove Screen
                      </button>
                    </>
                  )}
                </div>
              </div>

              {(() => {
                const firstScreenName = screens[0]?.name || '';
                const activeScreenShows = activeScreen
                  ? shows.filter((s) =>
                      s.screenName
                        ? s.screenName === activeScreen.name
                        : activeScreen.name === firstScreenName
                    )
                  : [];

                if (screens.length === 0) {
                  return (
                    <div className="zead-theatre-card rounded-2xl p-10 text-center">
                      <h3 className="text-base font-bold text-zead-text">No Screens Added Yet</h3>
                      <p className="mx-auto mt-1.5 max-w-md text-xs text-zead-muted">
                        Add your first auditorium screen for {activeTheatre.name} (screen name,
                        projection format, and seating capacity) to start scheduling shows and
                        receiving advertiser bids.
                      </p>
                      <button
                        type="button"
                        onClick={() => {
                          setNewScreenError('');
                          setShowAddScreenModal(true);
                        }}
                        className="zead-counter-btn mt-5 cursor-pointer rounded-xl px-5 py-2.5 text-xs font-semibold text-white"
                      >
                        + Add Your First Screen
                      </button>
                    </div>
                  );
                }

                if (activeScreenShows.length === 0) {
                  return (
                    <div className="zead-theatre-card rounded-2xl p-10 text-center">
                      <h3 className="text-base font-bold text-zead-text">
                        No Show Timings Added for {activeScreen.name} Yet
                      </h3>
                      <p className="mx-auto mt-1.5 max-w-md text-xs text-zead-muted">
                        Add daily show timings specifically for{' '}
                        <strong className="text-zead-gold">{activeScreen.name}</strong> so you can
                        assign movies per show and advertisers can bid on {activeScreen.name} slots.
                      </p>
                      <button
                        type="button"
                        onClick={() => {
                          setNewShowError('');
                          setNewShowScreenName(activeScreen.name);
                          setShowAddShowModal(true);
                        }}
                        className="zead-counter-btn mt-5 cursor-pointer rounded-xl px-5 py-2.5 text-xs font-semibold text-white"
                      >
                        + Add Show for {activeScreen.name}
                      </button>
                    </div>
                  );
                }

                return (
                  <>
                    {/* Configured Show Timings Bar for Selected Screen */}
                    <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-zead-ring/80 bg-zead-bg/60 px-4 py-3">
                      <span className="mr-1 text-[11px] font-bold uppercase tracking-wider text-zead-muted">
                        {activeScreen.name} Shows ({activeScreenShows.length}):
                      </span>
                      {activeScreenShows.map((s) => (
                        <span
                          key={s.id}
                          className="inline-flex items-center gap-2 rounded-lg border border-zead-ring bg-zead-surface px-2.5 py-1 text-xs"
                        >
                          <span className="font-semibold text-zead-text">{s.label}</span>
                          <span className="text-zead-gold">{s.time}</span>
                          <button
                            type="button"
                            onClick={() => handleDeleteShow(s.id)}
                            title={`Remove ${s.label}`}
                            className="cursor-pointer text-zead-muted hover:text-red-700"
                          >
                            ×
                          </button>
                        </span>
                      ))}
                    </div>

                    <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
                      {activeScreenShows.map((show) => {
                        const currentMovieTitle = activeScreen.shows?.[show.id] || '';
                        const movieInfo = currentMovieTitle
                          ? getMovieInfo(currentMovieTitle, movieCatalog)
                          : null;
                        const scheduledAds = getScheduledAdsForSlot(activeScreen.name, show.label);

                    return (
                      <article
                        key={show.id}
                        className="zead-theatre-card flex flex-col overflow-hidden rounded-2xl"
                      >
                        {/* Movie Poster or Empty Slot */}
                        <div className="relative h-64 w-full overflow-hidden bg-zead-bg">
                          {movieInfo ? (
                            <img
                              src={movieInfo.poster}
                              alt={movieInfo.title}
                              className="h-full w-full object-cover"
                            />
                          ) : (
                            <div className="flex h-full flex-col items-center justify-center px-4 text-center">
                              <img
                                src="/zead-icon.svg"
                                alt="ZEAD"
                                className="mb-2 h-10 w-10 opacity-45"
                              />
                              <span className="text-xs font-semibold text-zead-muted">
                                No movie assigned
                              </span>
                            </div>
                          )}
                          <div className="absolute inset-0 bg-gradient-to-t from-slate-900/35 via-transparent to-slate-900/10" />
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
                              {movieInfo ? movieInfo.title : 'Unassigned Slot'}
                            </h3>
                            <p className="mt-0.5 text-[11px] text-zead-muted">
                              {movieInfo
                                ? `${movieInfo.genre} • ${movieInfo.duration}`
                                : 'Assign a movie to this showtime'}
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
                              {movieInfo ? 'Change Movie' : '+ Assign Movie'}
                            </button>

                            <div className="border-t border-zead-ring/60 pt-2.5">
                              {scheduledAds.length > 0 ? (
                                <div className="space-y-1">
                                  {scheduledAds.map((adDeal) => (
                                    <div
                                      key={adDeal.id}
                                      className="truncate rounded-md border border-emerald-500/35 bg-emerald-500/15 px-2 py-1 text-[10px] font-semibold text-emerald-700"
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
                  </>
                );
              })()}
            </div>
          )}

          {/* 2. LAYOUTS (Custom Seat Map Builder per Screen) */}
          {activeTab === 'layouts' && (
            <div className="space-y-6">
              {screens.length === 0 ? (
                <div className="zead-theatre-card rounded-2xl p-10 text-center">
                  <h3 className="text-base font-bold text-zead-text">No Screens Configured</h3>
                  <p className="mx-auto mt-1.5 max-w-md text-xs text-zead-muted">
                    Add your screens first in Screens &amp; Shows before designing custom seating
                    layouts.
                  </p>
                  <button
                    type="button"
                    onClick={() => setActiveTab('screens-shows')}
                    className="zead-counter-btn mt-5 cursor-pointer rounded-xl px-5 py-2.5 text-xs font-semibold text-white"
                  >
                    Go to Screens &amp; Shows
                  </button>
                </div>
              ) : (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-zead-ring bg-zead-surface/90 p-3">
                    <div
                      className="flex flex-wrap items-center gap-2"
                      role="tablist"
                      aria-label="Theatre Screen Layouts"
                    >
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
                      Interactive seat map for{' '}
                      <strong className="text-zead-gold">{selectedScreenName}</strong>
                    </div>
                  </div>

                  <ScreenLayoutViewer
                    screenName={selectedScreenName}
                    screenFormat={activeScreen?.format}
                    layout={layouts[selectedScreenName] || null}
                    onSaveLayout={handleSaveLayout}
                    onDeleteLayout={handleDeleteLayout}
                  />
                </>
              )}
            </div>
          )}

          {/* 3. AD REQUESTS (INCOMING BIDS) */}
          {activeTab === 'ad-requests' && (
            <section className="space-y-5">
              <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
                <div className="flex flex-wrap items-center gap-3">
                  <input
                    type="search"
                    placeholder="Search bids by ad title, advertiser email, or status..."
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    className="zead-admin-input w-full max-w-xs rounded-xl px-4 py-2.5 text-xs text-zead-text placeholder:text-zead-muted/60"
                  />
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
                                  <span className="text-blue-700">
                                    ({deal.selectedScreens.join(', ')})
                                  </span>
                                ) : deal.theatreScreens ? (
                                  <span className="text-blue-700">({deal.theatreScreens} screens)</span>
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
                                  <strong className="text-blue-700">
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
                              className="cursor-pointer rounded-lg border border-zead-blue/45 bg-zead-blue/15 px-3 py-1.5 text-[11px] font-semibold text-blue-700 transition hover:bg-zead-blue/25"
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

          {/* 4. MOVIES (Custom Theatre Movie Library) */}
          {activeTab === 'movies' && (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-xs text-zead-muted">
                  Manage all movies in {activeTheatre.name} ({moviesSummary.length} titles). Add
                  movies with posters to assign them to any screen &amp; showtime.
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

              {moviesSummary.length === 0 ? (
                <div className="zead-theatre-card rounded-2xl p-10 text-center">
                  <h3 className="text-base font-bold text-zead-text">No Movies Added Yet</h3>
                  <p className="mx-auto mt-1.5 max-w-md text-xs text-zead-muted">
                    Add your theatre&apos;s movies with posters, genres, and durations so you can
                    schedule them across your screens and show timings.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setNewMovieError('');
                      setShowAddMovieModal(true);
                    }}
                    className="zead-counter-btn mt-5 cursor-pointer rounded-xl px-5 py-2.5 text-xs font-semibold text-white"
                  >
                    + Add Your First Movie
                  </button>
                </div>
              ) : (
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
                          <button
                            type="button"
                            onClick={() => handleDeleteMovie(movie.title)}
                            className="mt-3 cursor-pointer rounded-lg border border-red-500/35 bg-red-500/10 px-2.5 py-1 text-[11px] font-semibold text-red-700 transition hover:bg-red-500/20"
                          >
                            Remove Movie
                          </button>
                        </div>
                      </div>

                      <div className="space-y-1.5 border-t border-zead-ring/70 bg-zead-bg/50 px-5 py-4">
                        {movie.slots.length === 0 ? (
                          <div className="text-xs text-zead-muted/80">
                            Not assigned to a screen yet — assign in Screens &amp; Shows.
                          </div>
                        ) : (
                          movie.slots.map((slot, idx) => (
                            <div
                              key={idx}
                              className="flex items-center justify-between rounded-lg border border-zead-ring bg-zead-bg/80 px-3 py-1.5 text-xs"
                            >
                              <span className="font-semibold text-blue-700">{slot.screen}</span>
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
              )}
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
                  <div className="mt-1 text-2xl font-bold text-emerald-700">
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
                  {activeTheatre.name} Screen-Wise Activity
                </div>
                <div className="divide-y divide-zead-ring/60">
                  {screens.map((screen) => {
                    const screenDeals = scopedDeals.filter(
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
                          <span className="font-semibold text-emerald-700">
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
                            log.by === 'Theatre Admin' ? 'text-zead-gold' : 'text-blue-700'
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

      {/* Video Modal */}
      {activeVideoModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-sm"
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
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-sm"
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
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-sm"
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
                  {activeTheatre.name} • {moviePickerSlot.time}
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

            {movieCatalog.length === 0 ? (
              <div className="rounded-xl border border-zead-ring bg-zead-bg/70 p-8 text-center">
                <p className="text-sm font-semibold text-zead-text">No movies in your library yet</p>
                <p className="mt-1 text-xs text-zead-muted">
                  Click &ldquo;+ Add Movie&rdquo; above to create a movie and assign it to{' '}
                  {moviePickerSlot.screenName} — {moviePickerSlot.showLabel}.
                </p>
              </div>
            ) : (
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
            )}
          </div>
        </div>
      )}

      {/* Add Screen Modal */}
      {showAddScreenModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-sm"
          onClick={() => setShowAddScreenModal(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-zead-gold/35 bg-zead-surface p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-center justify-between border-b border-zead-ring/80 pb-3">
              <div>
                <h3 className="text-base font-bold text-zead-text">Add Auditorium Screen</h3>
                <p className="text-xs text-zead-muted">
                  Add a screen for {activeTheatre.name}.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowAddScreenModal(false)}
                className="cursor-pointer rounded-lg border border-zead-ring px-3 py-1.5 text-xs font-semibold text-zead-muted hover:text-zead-text"
              >
                Close
              </button>
            </div>

            {newScreenError && (
              <div className="mb-4 rounded-xl border border-red-500/40 bg-red-500/15 px-3.5 py-2.5 text-xs text-red-700">
                {newScreenError}
              </div>
            )}

            <form onSubmit={handleAddScreenSubmit} className="space-y-4">
              <div>
                <label htmlFor="new-screen-name" className="mb-1.5 block text-xs font-semibold text-zead-muted">
                  Screen Name *
                </label>
                <input
                  id="new-screen-name"
                  type="text"
                  placeholder="e.g. Screen 1 or Audi 1"
                  value={newScreenName}
                  onChange={(e) => setNewScreenName(e.target.value)}
                  className="zead-admin-input w-full rounded-xl px-4 py-2.5 text-sm text-zead-text"
                  required
                />
              </div>

              <div>
                <label htmlFor="new-screen-format" className="mb-1.5 block text-xs font-semibold text-zead-muted">
                  Projection &amp; Sound Format
                </label>
                <input
                  id="new-screen-format"
                  type="text"
                  placeholder="e.g. 4K Laser • Dolby Atmos"
                  value={newScreenFormat}
                  onChange={(e) => setNewScreenFormat(e.target.value)}
                  className="zead-admin-input w-full rounded-xl px-4 py-2.5 text-sm text-zead-text"
                />
              </div>

              <div>
                <label htmlFor="new-screen-seats" className="mb-1.5 block text-xs font-semibold text-zead-muted">
                  Seating Capacity *
                </label>
                <input
                  id="new-screen-seats"
                  type="number"
                  min={1}
                  placeholder="e.g. 240"
                  value={newScreenSeats}
                  onChange={(e) => setNewScreenSeats(e.target.value)}
                  className="zead-admin-input w-full rounded-xl px-4 py-2.5 text-sm text-zead-text"
                  required
                />
              </div>

              <div className="flex justify-end gap-3 border-t border-zead-ring/80 pt-4">
                <button
                  type="button"
                  onClick={() => setShowAddScreenModal(false)}
                  className="cursor-pointer rounded-xl border border-zead-ring px-4 py-2 text-xs font-semibold text-zead-muted"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="zead-counter-btn cursor-pointer rounded-xl px-5 py-2 text-xs font-semibold text-white"
                >
                  Add Screen
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add Show Timing Modal */}
      {showAddShowModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-sm"
          onClick={() => setShowAddShowModal(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-zead-gold/35 bg-zead-surface p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-center justify-between border-b border-zead-ring/80 pb-3">
              <div>
                <h3 className="text-base font-bold text-zead-text">Add Show Timing</h3>
                <p className="text-xs text-zead-muted">
                  Create a daily show slot for {activeTheatre.name}.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowAddShowModal(false)}
                className="cursor-pointer rounded-lg border border-zead-ring px-3 py-1.5 text-xs font-semibold text-zead-muted hover:text-zead-text"
              >
                Close
              </button>
            </div>

            {newShowError && (
              <div className="mb-4 rounded-xl border border-red-500/40 bg-red-500/15 px-3.5 py-2.5 text-xs text-red-700">
                {newShowError}
              </div>
            )}

            <form onSubmit={handleAddShowSubmit} className="space-y-4">
              <div>
                <label htmlFor="new-show-screen" className="mb-1.5 block text-xs font-semibold text-zead-muted">
                  Screen *
                </label>
                <select
                  id="new-show-screen"
                  value={newShowScreenName || activeScreen?.name || ''}
                  onChange={(e) => setNewShowScreenName(e.target.value)}
                  className="zead-admin-input w-full rounded-xl px-4 py-2.5 text-sm text-zead-text"
                  required
                >
                  {screens.map((scr) => (
                    <option key={scr.name} value={scr.name}>
                      {scr.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="new-show-label" className="mb-1.5 block text-xs font-semibold text-zead-muted">
                  Show Name *
                </label>
                <input
                  id="new-show-label"
                  type="text"
                  placeholder="e.g. Morning Show"
                  value={newShowLabel}
                  onChange={(e) => setNewShowLabel(e.target.value)}
                  className="zead-admin-input w-full rounded-xl px-4 py-2.5 text-sm text-zead-text"
                  required
                />
              </div>

              <div>
                <label htmlFor="new-show-time" className="mb-1.5 block text-xs font-semibold text-zead-muted">
                  Show Time *
                </label>
                <input
                  id="new-show-time"
                  type="text"
                  placeholder="e.g. 11:30 AM"
                  value={newShowTime}
                  onChange={(e) => setNewShowTime(e.target.value)}
                  className="zead-admin-input w-full rounded-xl px-4 py-2.5 text-sm text-zead-text"
                  required
                />
              </div>

              <div className="flex justify-end gap-3 border-t border-zead-ring/80 pt-4">
                <button
                  type="button"
                  onClick={() => setShowAddShowModal(false)}
                  className="cursor-pointer rounded-xl border border-zead-ring px-4 py-2 text-xs font-semibold text-zead-muted"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="zead-counter-btn cursor-pointer rounded-xl px-5 py-2 text-xs font-semibold text-white"
                >
                  Add Show Timing
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {/* Add New Movie Modal */}
      {showAddMovieModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-sm"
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
                  Add a movie with its poster to schedule across {activeTheatre.name}.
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
              <div className="mb-4 rounded-xl border border-red-500/40 bg-red-500/15 px-3.5 py-2.5 text-xs text-red-700">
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
