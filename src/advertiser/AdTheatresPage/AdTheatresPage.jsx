import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import AdvertiserSidebar from '../sidebar/AdvertiserSidebar';
import {
  createTheatreDeals,
  fetchAds,
  fetchDeals,
  fetchTheatres,
  formatBytes,
  formatCurrency,
  getUserPortalPath,
  readStoredUser
} from '../../api/zeadApi';
import './AdTheatresPage.css';

export default function AdTheatresPage() {
  const { adId } = useParams();
  const navigate = useNavigate();
  const dropdownRef = useRef(null);
  const currentUser = readStoredUser();
  const portalBasePath = getUserPortalPath(currentUser);

  const [ads, setAds] = useState([]);
  const [theatres, setTheatres] = useState([]);
  const [deals, setDeals] = useState([]);
  const [loading, setLoading] = useState(true);
  const [mobileOpen, setMobileOpen] = useState(false);

  // Theatre Dropdown state
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [theatreSearch, setTheatreSearch] = useState('');
  const [selectedTheatreId, setSelectedTheatreId] = useState('');

  // Active Theatre Config (screens + 4 standard shows + per-show amount)
  const [selectedScreens, setSelectedScreens] = useState([]);
  const [showBidsState, setShowBidsState] = useState({});
  const [note, setNote] = useState('');

  // Queued Theatre Bids (when adding multiple theatres)
  const [queuedRequests, setQueuedRequests] = useState([]);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let ignore = false;
    async function load() {
      setLoading(true);
      const [loadedAds, loadedTheatres, loadedDeals] = await Promise.all([
        fetchAds(),
        fetchTheatres(),
        fetchDeals()
      ]);
      if (!ignore) {
        setAds(loadedAds);
        setTheatres(loadedTheatres.filter((th) => th.hasGapHardware !== false));
        setDeals(loadedDeals);
        setLoading(false);
      }
    }
    load();
    return () => {
      ignore = true;
    };
  }, []);

  // Close dropdown on outside click
  useEffect(() => {
    function handleOutsideClick(e) {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setDropdownOpen(false);
      }
    }
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  const ad = useMemo(() => ads.find((item) => item.id === adId) || null, [ads, adId]);

  const counts = useMemo(() => {
    const approved = ads.filter((item) => item.status === 'Approved').length;
    const pending = ads.filter((item) => item.status !== 'Approved').length;
    return { total: ads.length, approved, pending, deals: deals.length };
  }, [ads, deals]);

  const selectedTheatre = useMemo(
    () => theatres.find((th) => th.id === selectedTheatreId) || null,
    [theatres, selectedTheatreId]
  );

  const filteredTheatres = useMemo(() => {
    const gapTheatres = theatres.filter((th) => th.hasGapHardware !== false);
    const q = theatreSearch.trim().toLowerCase();
    if (!q) return gapTheatres;
    return gapTheatres.filter((th) =>
      `${th.name} ${th.location} ${th.screens}`.toLowerCase().includes(q)
    );
  }, [theatres, theatreSearch]);

  const theatreScreensList = useMemo(() => {
    if (!selectedTheatre) return [];
    if (Array.isArray(selectedTheatre.screensList) && selectedTheatre.screensList.length > 0) {
      return selectedTheatre.screensList;
    }
    const count = Number(selectedTheatre.screens || 0);
    return count > 0 ? Array.from({ length: count }, (_, i) => `Screen ${i + 1}`) : [];
  }, [selectedTheatre]);

  const theatreShowsList = useMemo(() => {
    const allShows = Array.isArray(selectedTheatre?.shows) ? selectedTheatre.shows : [];
    const firstScreen = theatreScreensList[0] || '';
    return allShows.filter((s) => {
      if (!selectedScreens.length) return false;
      const ownerScreen = s.screenName || firstScreen;
      return !ownerScreen || selectedScreens.includes(ownerScreen);
    });
  }, [selectedTheatre, selectedScreens, theatreScreensList]);

  function handleSelectTheatreFromDropdown(theatre) {
    setSelectedTheatreId(theatre.id);
    setDropdownOpen(false);
    setTheatreSearch('');
    setError('');

    // If this theatre is already in queuedRequests, load its config for easy editing
    const existing = queuedRequests.find((item) => item.theatre.id === theatre.id);
    if (existing) {
      setSelectedScreens(existing.selectedScreens);
      const nextShows = {};
      for (const sb of existing.showBids) {
        nextShows[sb.id] = { selected: true, amount: String(sb.amount) };
      }
      setShowBidsState(nextShows);
      setNote(existing.note || '');
      return;
    }

    const firstScreen =
      Array.isArray(theatre.screensList) && theatre.screensList.length > 0
        ? theatre.screensList[0]
        : Number(theatre.screens || 0) > 0
          ? 'Screen 1'
          : '';
    setSelectedScreens(firstScreen ? [firstScreen] : []);
    setShowBidsState({});
    setNote('');
  }

  function toggleScreen(screenName) {
    setError('');
    setSelectedScreens((prev) =>
      prev.includes(screenName) ? prev.filter((s) => s !== screenName) : [...prev, screenName]
    );
  }

  function toggleAllScreens() {
    setError('');
    if (selectedScreens.length === theatreScreensList.length) {
      setSelectedScreens([]);
    } else {
      setSelectedScreens(theatreScreensList);
    }
  }

  function toggleShow(show) {
    setError('');
    setShowBidsState((prev) => {
      const curr = prev[show.id];
      return {
        ...prev,
        [show.id]: {
          selected: !curr?.selected,
          amount: curr?.amount ?? ''
        }
      };
    });
  }

  function updateShowAmount(showId, amount) {
    setError('');
    setShowBidsState((prev) => ({
      ...prev,
      [showId]: {
        selected: true,
        amount
      }
    }));
  }

  function toggleAllShows() {
    setError('');
    if (theatreShowsList.length === 0) return;
    const allSelected = theatreShowsList.every((s) => showBidsState[s.id]?.selected);
    const next = {};
    for (const s of theatreShowsList) {
      next[s.id] = {
        selected: !allSelected,
        amount: showBidsState[s.id]?.amount ?? ''
      };
    }
    setShowBidsState(next);
  }

  const activeShowBids = useMemo(
    () =>
      theatreShowsList
        .filter((s) => showBidsState[s.id]?.selected)
        .map((s) => ({
          id: s.id,
          label: s.label,
          time: s.time,
          amount: Number(showBidsState[s.id]?.amount || 0)
        })),
    [theatreShowsList, showBidsState]
  );

  const activeTheatreTotal = useMemo(
    () =>
      activeShowBids.reduce(
        (sum, sb) => sum + (Number.isFinite(sb.amount) ? sb.amount : 0),
        0
      ),
    [activeShowBids]
  );

  function buildActiveSelectionOrError() {
    if (!selectedTheatre) {
      return { error: 'Please select a theatre from the dropdown.' };
    }
    if (selectedScreens.length === 0) {
      return { error: `Please select at least 1 screen in ${selectedTheatre.name}.` };
    }
    if (activeShowBids.length === 0) {
      return { error: `Please select at least 1 show in ${selectedTheatre.name}.` };
    }
    const badShow = activeShowBids.find((sb) => !Number.isFinite(sb.amount) || sb.amount <= 0);
    if (badShow) {
      return {
        error: `Please enter a valid positive bid amount for ${badShow.label}.`
      };
    }
    return {
      item: {
        theatre: selectedTheatre,
        selectedScreens,
        showBids: activeShowBids,
        total: activeTheatreTotal,
        note: note.trim()
      }
    };
  }

  function handleAddTheatreToQueue() {
    setError('');
    const res = buildActiveSelectionOrError();
    if (res.error) {
      setError(res.error);
      return;
    }

    setQueuedRequests((prev) => {
      const filtered = prev.filter((item) => item.theatre.id !== res.item.theatre.id);
      return [...filtered, res.item];
    });

    // Reset dropdown so user can pick another theatre cleanly
    setSelectedTheatreId('');
    setSelectedScreens([]);
    setShowBidsState({});
    setNote('');
  }

  function removeQueuedTheatre(theatreId) {
    setQueuedRequests((prev) => prev.filter((item) => item.theatre.id !== theatreId));
  }

  async function handlePlaceBid(e) {
    e.preventDefault();
    setError('');
    if (!ad) return;

    let finalQueue = [...queuedRequests];

    if (selectedTheatre) {
      const res = buildActiveSelectionOrError();
      if (res.error) {
        // If user already queued other theatres and just opened an empty theatre, only error if queue is empty or partial
        if (finalQueue.length === 0 || selectedScreens.length > 0 || activeShowBids.length > 0) {
          setError(res.error);
          return;
        }
      } else {
        finalQueue = finalQueue.filter((item) => item.theatre.id !== res.item.theatre.id);
        finalQueue.push(res.item);
      }
    }

    if (finalQueue.length === 0) {
      setError('Please select a theatre from the dropdown, pick screens & shows, and enter a bid amount.');
      return;
    }

    setSubmitting(true);
    try {
      const user = readStoredUser();
      const created = await createTheatreDeals({
        ad,
        theatreRequests: finalQueue.map((item) => ({
          theatreId: item.theatre.id,
          selectedScreens: item.selectedScreens,
          showBids: item.showBids,
          note: item.note
        })),
        advertiserEmail: user?.email || 'advertiser@zead.io'
      });

      const grandTotal = finalQueue.reduce((sum, item) => sum + item.total, 0);
      navigate(portalBasePath, {
        state: {
          tab: 'deals',
          feedback: `Placed bid for "${ad.title}" across ${created.length} ${
            created.length === 1 ? 'theatre' : 'theatres'
          } (Total Bid: ${formatCurrency(grandTotal)}).`
        }
      });
    } catch (err) {
      setError(err.message || 'Unable to place bid');
      setSubmitting(false);
    }
  }

  function handleSelectTab(tab) {
    navigate(portalBasePath, { state: { tab } });
  }

  const existingDealsForAd = useMemo(
    () => deals.filter((d) => d.adId === adId),
    [deals, adId]
  );

  const combinedTotal = useMemo(() => {
    const queueMap = new Map(queuedRequests.map((item) => [item.theatre.id, item.total]));
    if (selectedTheatre && activeShowBids.length > 0) {
      queueMap.set(selectedTheatre.id, activeTheatreTotal);
    }
    let sum = 0;
    for (const val of queueMap.values()) sum += val;
    return { count: queueMap.size, sum };
  }, [queuedRequests, selectedTheatre, activeShowBids, activeTheatreTotal]);

  return (
    <div className="flex min-h-screen bg-zead-bg text-zead-text">
      <AdvertiserSidebar
        activeTab="list"
        onSelectTab={handleSelectTab}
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
                Select Theatre, Screens & Shows
              </h1>
              <p className="hidden text-xs text-zead-muted sm:block">
                Pick a theatre from the dropdown to choose its screens, select show timings, add your bid amount, and place your bid.
              </p>
            </div>
          </div>

          <Link
            to={portalBasePath}
            className="rounded-xl border border-zead-gold/40 bg-zead-surface px-4 py-2 text-xs font-semibold text-zead-gold transition hover:bg-zead-elevated"
          >
            Back to List Ads
          </Link>
        </header>

        <main className="w-full flex-1 space-y-6 p-5 lg:px-8 lg:py-6">
          {loading ? (
            <div className="zead-adtheatres-card rounded-2xl p-10 text-center text-sm text-zead-muted">
              Loading ad & theatre directory...
            </div>
          ) : !ad ? (
            <div className="zead-adtheatres-card rounded-2xl p-10 text-center">
              <p className="text-sm text-zead-muted">Selected advertisement was not found.</p>
              <Link
                to={portalBasePath}
                className="zead-upload-submit mt-4 inline-block rounded-xl px-5 py-2.5 text-xs font-semibold text-white"
              >
                Return to List Ads
              </Link>
            </div>
          ) : (
            <form onSubmit={handlePlaceBid} className="grid w-full items-start gap-6 xl:grid-cols-12">
              {/* Left Column: Ad Banner + Theatre Dropdown + Screens + Shows */}
              <div className="space-y-6 xl:col-span-8">
                {/* Selected Ad Banner */}
                <section className="zead-adtheatres-card flex items-center gap-4 rounded-2xl p-5">
                <div className="flex h-14 w-20 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-zead-ring bg-zead-bg">
                  {ad.adFile?.url ? (
                    <video src={ad.adFile.url} muted className="h-full w-full object-cover" />
                  ) : (
                    <img src="/zead-icon.svg" alt="ZEAD" className="h-8 w-8 opacity-85" />
                  )}
                </div>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-base font-bold text-zead-text sm:text-lg">{ad.title}</h2>
                    <span className="rounded-md border border-zead-gold/45 bg-zead-bg px-2 py-0.5 text-[11px] font-semibold text-zead-gold">
                      {ad.duration}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-zead-muted">{ad.description}</p>
                  <p className="mt-1 text-[11px] text-zead-muted/80">
                    MP4: {ad.adFile?.originalName} ({formatBytes(ad.adFile?.size)})
                  </p>
                </div>
              </section>

              {error && (
                <div className="rounded-xl border border-red-500/40 bg-red-500/15 px-4 py-3 text-xs font-medium text-red-700">
                  {error}
                </div>
              )}

              {/* Step 1: Theatre Dropdown */}
              <section className="zead-adtheatres-card rounded-2xl p-5 sm:p-6">
                <label className="mb-2 block text-xs font-semibold uppercase tracking-wider text-zead-gold">
                  1. Select Theatre
                </label>

                <div ref={dropdownRef} className="relative">
                  <button
                    type="button"
                    onClick={() => setDropdownOpen((prev) => !prev)}
                    aria-expanded={dropdownOpen}
                    className={`zead-dropdown-trigger flex w-full cursor-pointer items-center justify-between gap-3 rounded-xl px-4 py-3.5 text-left ${
                      dropdownOpen ? 'zead-dropdown-trigger--open' : ''
                    }`}
                  >
                    {selectedTheatre ? (
                      <div className="flex flex-wrap items-center gap-2.5">
                        <span className="text-sm font-bold text-zead-text">
                          {selectedTheatre.name}
                        </span>
                        <span className="rounded-md border border-zead-blue/40 bg-zead-blue/15 px-2 py-0.5 text-[11px] font-semibold text-blue-700">
                          {selectedTheatre.screens}{' '}
                          {selectedTheatre.screens === 1 ? 'Screen' : 'Screens'}
                        </span>
                        <span className="text-xs text-zead-muted">
                          {selectedTheatre.location}
                        </span>
                      </div>
                    ) : (
                      <span className="text-sm text-zead-muted">
                        Choose a theatre from the list ({theatres.length} theatres available)...
                      </span>
                    )}

                    <svg
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2.2"
                      className={`h-4 w-4 shrink-0 text-zead-gold transition-transform duration-150 ${
                        dropdownOpen ? 'rotate-180' : ''
                      }`}
                    >
                      <polyline points="6 9 12 15 18 9" />
                    </svg>
                  </button>

                  {dropdownOpen && (
                    <div className="zead-dropdown-menu absolute left-0 right-0 z-30 mt-2 overflow-hidden rounded-xl">
                      <div className="border-b border-zead-ring/80 p-2.5">
                        <input
                          type="search"
                          placeholder="Search theatre name or location..."
                          value={theatreSearch}
                          onChange={(e) => setTheatreSearch(e.target.value)}
                          autoFocus
                          className="zead-ad-input w-full rounded-lg px-3 py-2 text-xs text-zead-text"
                        />
                      </div>

                      <div className="max-h-72 overflow-y-auto">
                        {filteredTheatres.length === 0 ? (
                          <div className="px-4 py-5 text-center text-xs text-zead-muted">
                            No theatres found.
                          </div>
                        ) : (
                          filteredTheatres.map((theatre, idx) => {
                            const isSelected = theatre.id === selectedTheatreId;
                            const isQueued = queuedRequests.some((q) => q.theatre.id === theatre.id);
                            return (
                              <button
                                key={theatre.id}
                                type="button"
                                onClick={() => handleSelectTheatreFromDropdown(theatre)}
                                className={`zead-dropdown-option flex w-full cursor-pointer items-center justify-between gap-3 px-4 py-3 text-left ${
                                  isSelected ? 'zead-dropdown-option--selected' : ''
                                }`}
                              >
                                <div className="flex items-center gap-3">
                                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-zead-bg text-[11px] font-bold text-zead-gold">
                                    {idx + 1}
                                  </span>
                                  <div>
                                    <div className="text-sm font-semibold text-zead-text">
                                      {theatre.name}
                                    </div>
                                    <div className="text-[11px] text-zead-muted">
                                      {theatre.location}
                                    </div>
                                  </div>
                                </div>

                                <div className="flex items-center gap-2">
                                  {isQueued && (
                                    <span className="rounded-full border border-emerald-500/40 bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
                                      Added
                                    </span>
                                  )}
                                  <span className="rounded-md border border-emerald-500/35 bg-emerald-500/10 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
                                    GAP Hardware
                                  </span>
                                  <span className="rounded-md border border-zead-blue/35 bg-zead-blue/15 px-2 py-0.5 text-[11px] font-semibold text-blue-700">
                                    {theatre.screens || 0}{' '}
                                    {theatre.screens === 1 ? 'Screen' : 'Screens'} •{' '}
                                    {(theatre.shows || []).length}{' '}
                                    {(theatre.shows || []).length === 1 ? 'Show' : 'Shows'}
                                  </span>
                                </div>
                              </button>
                            );
                          })
                        )}
                      </div>
                    </div>
                  )}
                </div>

                {/* Shown immediately once a theatre is picked from dropdown */}
                {selectedTheatre && (
                  <div className="mt-6 space-y-6 border-t border-zead-ring/80 pt-6">
                    {/* 2. Screens in Selected Theatre */}
                    <div>
                      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <div className="text-xs font-semibold uppercase tracking-wider text-zead-gold">
                            2. Select Screens in {selectedTheatre.name} ({theatreScreensList.length}{' '}
                            {theatreScreensList.length === 1 ? 'Screen' : 'Screens'})
                          </div>
                          <p className="mt-0.5 text-xs text-zead-muted">
                            Pick which auditorium screens should run your ad.
                          </p>
                        </div>

                        {theatreScreensList.length > 0 && (
                          <button
                            type="button"
                            onClick={toggleAllScreens}
                            className="cursor-pointer rounded-lg border border-zead-blue/40 bg-zead-blue/10 px-3 py-1.5 text-[11px] font-semibold text-blue-700 hover:bg-zead-blue/20"
                          >
                            {selectedScreens.length === theatreScreensList.length
                              ? 'Clear Screens'
                              : `Select All ${theatreScreensList.length} Screens`}
                          </button>
                        )}
                      </div>

                      {theatreScreensList.length === 0 ? (
                        <div className="rounded-xl border border-zead-ring bg-zead-bg/60 px-4 py-3 text-xs text-zead-muted">
                          {selectedTheatre.name} has not added any screens yet. Please pick another
                          theatre or ask the theatre admin to add screens.
                        </div>
                      ) : (
                        <div className="flex flex-wrap gap-2.5">
                          {theatreScreensList.map((screenName) => {
                            const active = selectedScreens.includes(screenName);
                            return (
                              <button
                                key={screenName}
                                type="button"
                                onClick={() => toggleScreen(screenName)}
                                className={`zead-screen-pill flex cursor-pointer items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold ${
                                  active ? 'zead-screen-pill--selected' : ''
                                }`}
                              >
                                <span
                                  className={`flex h-4 w-4 items-center justify-center rounded border text-[10px] ${
                                    active
                                      ? 'border-zead-blue bg-zead-blue text-white'
                                      : 'border-zead-muted/40 text-transparent'
                                  }`}
                                >
                                  ✓
                                </span>
                                <span>{screenName}</span>
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>

                    {/* 3. Configured Shows + Individual Amount Input */}
                    <div>
                      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <div className="text-xs font-semibold uppercase tracking-wider text-zead-gold">
                            3. Select Shows &amp; Enter Bid Amount ({theatreShowsList.length}{' '}
                            {theatreShowsList.length === 1 ? 'Show' : 'Shows'})
                          </div>
                          <p className="mt-0.5 text-xs text-zead-muted">
                            Select a single show or multiple shows and enter your bid amount (₹) per show.
                          </p>
                        </div>

                        {theatreShowsList.length > 0 && (
                          <button
                            type="button"
                            onClick={toggleAllShows}
                            className="cursor-pointer rounded-lg border border-zead-gold/40 px-3 py-1.5 text-[11px] font-semibold text-zead-gold hover:bg-zead-gold/15"
                          >
                            {theatreShowsList.every((s) => showBidsState[s.id]?.selected)
                              ? 'Clear Shows'
                              : `Select All ${theatreShowsList.length} Shows`}
                          </button>
                        )}
                      </div>

                      {theatreShowsList.length === 0 ? (
                        <div className="rounded-xl border border-zead-ring bg-zead-bg/60 px-4 py-3 text-xs text-zead-muted">
                          {selectedScreens.length === 0
                            ? 'Select at least 1 screen above to view its configured show timings.'
                            : `${selectedTheatre.name} has not added show timings for the selected screen(s) yet.`}
                        </div>
                      ) : (
                        <div className="grid gap-3 sm:grid-cols-2">
                          {theatreShowsList.map((show) => {
                          const showState = showBidsState[show.id];
                          const isShowSelected = Boolean(showState?.selected);
                          return (
                            <div
                              key={show.id}
                              className={`zead-show-row flex items-center justify-between gap-3 rounded-xl px-4 py-3 ${
                                isShowSelected ? 'zead-show-row--selected' : ''
                              }`}
                            >
                              <button
                                type="button"
                                onClick={() => toggleShow(show)}
                                className="flex flex-1 cursor-pointer items-center gap-3 text-left"
                              >
                                <span
                                  className={`flex h-5 w-5 shrink-0 items-center justify-center rounded border text-[11px] font-bold ${
                                    isShowSelected
                                      ? 'border-zead-blue bg-zead-blue text-white'
                                      : 'border-zead-muted/40 text-transparent'
                                  }`}
                                >
                                  ✓
                                </span>
                                <div>
                                  <div className="text-xs font-bold text-zead-text">
                                    {show.label}
                                  </div>
                                  <div className="text-[11px] font-medium text-zead-gold">
                                    {show.time}
                                    {show.screenName ? ` • ${show.screenName}` : ''}
                                  </div>
                                </div>
                              </button>

                              <div className="flex items-center gap-1.5">
                                <span className="text-xs font-semibold text-zead-muted">₹</span>
                                <input
                                  type="number"
                                  min="1"
                                  step="any"
                                  placeholder="Amount"
                                  value={showState?.amount ?? ''}
                                  onChange={(e) => updateShowAmount(show.id, e.target.value)}
                                  aria-label={`Bid amount for ${show.label}`}
                                  className="zead-ad-input w-28 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-zead-gold placeholder:text-zead-muted/45"
                                />
                              </div>
                            </div>
                          );
                        })}
                        </div>
                      )}
                    </div>

                    {/* Note + Add Another Theatre */}
                    <div className="flex flex-col gap-3 border-t border-zead-ring/70 pt-4 sm:flex-row sm:items-center sm:justify-between">
                      <input
                        type="text"
                        placeholder={`Note for ${selectedTheatre.name} admin (optional)`}
                        value={note}
                        onChange={(e) => setNote(e.target.value)}
                        className="zead-ad-input w-full max-w-md rounded-xl px-3.5 py-2 text-xs text-zead-text"
                      />

                      <div className="flex items-center gap-3">
                        <span className="text-xs text-zead-muted">
                          Subtotal:{' '}
                          <strong className="text-zead-gold">
                            {formatCurrency(activeTheatreTotal)}
                          </strong>
                        </span>
                        <button
                          type="button"
                          onClick={handleAddTheatreToQueue}
                          className="cursor-pointer rounded-xl border border-zead-gold/45 bg-zead-gold/10 px-4 py-2 text-xs font-semibold text-zead-gold transition hover:bg-zead-gold/20"
                        >
                          + Add & Select Another Theatre
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </section>

              {/* Queued Theatres Summary (when multiple theatres are added) */}
              {queuedRequests.length > 0 && (
                <section className="zead-adtheatres-card space-y-3 rounded-2xl p-5">
                  <div className="text-xs font-semibold uppercase tracking-wider text-zead-gold">
                    Queued Theatre Bids ({queuedRequests.length})
                  </div>

                  <div className="space-y-2.5">
                    {queuedRequests.map((item) => (
                      <div
                        key={item.theatre.id}
                        className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-zead-ring bg-zead-bg/70 px-4 py-3"
                      >
                        <div>
                          <div className="text-sm font-bold text-zead-text">
                            {item.theatre.name}{' '}
                            <span className="text-xs font-normal text-blue-700">
                              ({item.selectedScreens.join(', ')})
                            </span>
                          </div>
                          <div className="mt-1 flex flex-wrap gap-1.5">
                            {item.showBids.map((sb) => (
                              <span
                                key={sb.id}
                                className="rounded bg-zead-surface px-2 py-0.5 text-[10px] text-zead-muted"
                              >
                                {sb.label} ({sb.time}):{' '}
                                <strong className="text-zead-gold">
                                  {formatCurrency(sb.amount)}
                                </strong>
                              </span>
                            ))}
                          </div>
                        </div>

                        <div className="flex items-center gap-3">
                          <span className="text-sm font-bold text-zead-gold">
                            {formatCurrency(item.total)}
                          </span>
                          <button
                            type="button"
                            onClick={() => removeQueuedTheatre(item.theatre.id)}
                            className="cursor-pointer text-xs font-semibold text-red-700 hover:underline"
                          >
                            Remove
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </section>
              )}

              </div>

              {/* Right Column: Live Bid Summary & Existing Bids for This Ad */}
              <aside className="space-y-6 xl:sticky xl:top-24 xl:col-span-4">
                <section className="zead-ad-panel rounded-2xl p-5 sm:p-6">
                  <div className="mb-4 flex items-center justify-between">
                    <h3 className="text-sm font-bold uppercase tracking-wider text-zead-gold">
                      Bid Summary
                    </h3>
                    <span className="rounded-full border border-zead-blue/40 bg-zead-blue/15 px-2.5 py-0.5 text-[11px] font-semibold text-blue-700">
                      {combinedTotal.count}{' '}
                      {combinedTotal.count === 1 ? 'Theatre' : 'Theatres'}
                    </span>
                  </div>

                  {selectedTheatre ? (
                    <div className="space-y-3 rounded-xl border border-zead-ring bg-zead-bg/70 p-4">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-zead-text">
                          {selectedTheatre.name}
                        </span>
                        <span className="text-[11px] text-zead-gold">
                          {selectedScreens.length} / {selectedTheatre.screens} screens
                        </span>
                      </div>

                      {selectedScreens.length > 0 && (
                        <div className="text-[11px] text-blue-700">
                          {selectedScreens.join(', ')}
                        </div>
                      )}

                      {activeShowBids.length > 0 ? (
                        <div className="space-y-1.5 border-t border-zead-ring/70 pt-2.5">
                          {activeShowBids.map((sb) => (
                            <div
                              key={sb.id}
                              className="flex items-center justify-between text-xs"
                            >
                              <span className="text-zead-muted">
                                {sb.label} ({sb.time})
                              </span>
                              <span className="font-semibold text-zead-gold">
                                {formatCurrency(sb.amount)}
                              </span>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <div className="text-[11px] text-zead-muted">
                          Select 1 or more shows to enter bid amounts.
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="rounded-xl border border-dashed border-zead-ring bg-zead-bg/50 p-4 text-xs text-zead-muted">
                      Choose a theatre from the dropdown to configure screens, show timings, and bid amounts.
                    </div>
                  )}

                  <div className="mt-4 flex items-center justify-between border-t border-zead-ring/80 pt-4">
                    <span className="text-xs text-zead-muted">Total Bid Amount</span>
                    <span className="text-lg font-bold text-zead-gold">
                      {formatCurrency(combinedTotal.sum)}
                    </span>
                  </div>

                  <button
                    type="submit"
                    disabled={submitting || combinedTotal.count === 0}
                    className="zead-upload-submit mt-4 w-full cursor-pointer rounded-xl py-3 text-sm font-semibold text-white"
                  >
                    {submitting ? 'Placing Bid...' : 'Place Bid'}
                  </button>
                </section>

                {/* Existing Bids / Deals for This Ad */}
                <section className="zead-adtheatres-card rounded-2xl p-5">
                  <div className="mb-3 flex items-center justify-between">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-zead-text">
                      Existing Bids for This Ad
                    </h3>
                    <span className="text-[11px] font-semibold text-zead-gold">
                      {existingDealsForAd.length}
                    </span>
                  </div>

                  {existingDealsForAd.length === 0 ? (
                    <p className="text-xs text-zead-muted">
                      No theatre requests sent for this ad yet.
                    </p>
                  ) : (
                    <div className="space-y-2.5">
                      {existingDealsForAd.map((deal) => (
                        <div
                          key={deal.id}
                          className="rounded-xl border border-zead-ring bg-zead-bg/65 p-3"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-bold text-zead-text">
                              {deal.theatreName}
                            </span>
                            <span
                              className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                                deal.status === 'Accepted'
                                  ? 'border border-emerald-500/40 bg-emerald-500/15 text-emerald-700'
                                  : deal.status === 'Counter Offer'
                                    ? 'border border-zead-gold/50 bg-zead-gold/15 text-zead-gold'
                                    : 'border border-zead-blue/40 bg-zead-blue/15 text-blue-700'
                              }`}
                            >
                              {deal.status}
                            </span>
                          </div>
                          <div className="mt-1 flex items-center justify-between text-[11px] text-zead-muted">
                            <span>
                              {deal.selectedScreens?.length
                                ? deal.selectedScreens.join(', ')
                                : `${deal.theatreScreens} screens`}
                            </span>
                            <strong className="text-zead-gold">
                              {formatCurrency(deal.finalAmount || deal.counterAmount || deal.bidAmount)}
                            </strong>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </section>
              </aside>
            </form>
          )}
        </main>
      </div>
    </div>
  );
}
