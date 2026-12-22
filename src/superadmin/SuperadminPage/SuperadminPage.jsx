import { useCallback, useEffect, useMemo, useState } from 'react';
import SuperadminSidebar from '../sidebar/SuperadminSidebar';
import BidChatThread from '../../common/BidChatThread/BidChatThread';
import {
  fetchAds,
  fetchDeals,
  fetchTheatres,
  formatBytes,
  formatCurrency,
  formatDate,
  respondDeal,
  submitDealBid
} from '../../api/zeadApi';
import './SuperadminPage.css';

function dealStatusBadge(status) {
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

function activityTypeBadge(kind) {
  if (kind === 'Ad Upload') {
    return 'border border-purple-400/40 bg-purple-500/15 text-purple-700';
  }
  if (kind === 'Chat Message') {
    return 'border border-zead-blue/45 bg-zead-blue/15 text-blue-700';
  }
  if (kind === 'Deal Accepted') {
    return 'border border-emerald-500/40 bg-emerald-500/15 text-emerald-700';
  }
  if (kind === 'Deal Rejected') {
    return 'border border-red-500/40 bg-red-500/15 text-red-700';
  }
  return 'border border-zead-gold/45 bg-zead-gold/15 text-zead-gold';
}

export default function SuperadminPage() {
  const [theatres, setTheatres] = useState([]);
  const [ads, setAds] = useState([]);
  const [deals, setDeals] = useState([]);
  const [loading, setLoading] = useState(true);

  const [activeTab, setActiveTab] = useState('overview'); // 'overview' | 'theatres' | 'deals' | 'activities'
  const [mobileOpen, setMobileOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [theatreFilter, setTheatreFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('All');
  const [activityFilter, setActivityFilter] = useState('All');
  const [feedback, setFeedback] = useState('');

  const [activeVideoModal, setActiveVideoModal] = useState(null);
  const [activeCertificateModal, setActiveCertificateModal] = useState(null);

  const loadAll = useCallback(async () => {
    const [loadedTheatres, loadedAds, loadedDeals] = await Promise.all([
      fetchTheatres(),
      fetchAds(),
      fetchDeals()
    ]);
    setTheatres(loadedTheatres);
    setAds(loadedAds);
    setDeals(loadedDeals);
    setLoading(false);
  }, []);

  useEffect(() => {
    loadAll();
    const onFocus = () => loadAll();
    const onStorage = () => loadAll();
    window.addEventListener('focus', onFocus);
    window.addEventListener('storage', onStorage);
    const interval = setInterval(loadAll, 4000);
    return () => {
      window.removeEventListener('focus', onFocus);
      window.removeEventListener('storage', onStorage);
      clearInterval(interval);
    };
  }, [loadAll]);

  async function handleSuperadminBidOrMessage(deal, { amount, showBids, note = '' } = {}) {
    const updated = await submitDealBid(deal.id, {
      by: 'Theatre Admin',
      amount,
      showBids,
      note
    });
    if (updated) {
      setDeals((prev) => prev.map((d) => (d.id === updated.id ? updated : d)));
      if (amount || showBids?.length) {
        setFeedback(`Updated counter-bid for "${deal.adTitle}" at ${deal.theatreName}.`);
      }
    }
  }

  async function handleSuperadminRespond(deal, decision) {
    const updated = await respondDeal(deal.id, { decision });
    if (updated) {
      setDeals((prev) => prev.map((d) => (d.id === updated.id ? updated : d)));
      setFeedback(
        decision === 'accept'
          ? `Approved deal "${deal.adTitle}" at ${deal.theatreName} (${formatCurrency(
              updated.finalAmount
            )}).`
          : `Declined deal "${deal.adTitle}" at ${deal.theatreName}.`
      );
    }
  }

  // Unified platform activities across Ads + Deals + Bid Chats
  const allActivities = useMemo(() => {
    const items = [];

    for (const ad of ads) {
      items.push({
        id: `act-ad-${ad.id}`,
        kind: 'Ad Upload',
        category: 'Ad Uploads',
        actor: 'Advertiser',
        title: ad.title,
        subtitle: `${ad.adFile?.originalName || 'video.mp4'} • Duration ${ad.duration}`,
        detail: ad.description || 'Uploaded new advertisement creative',
        amount: null,
        at: ad.createdAt
      });
    }

    for (const deal of deals) {
      const history = deal.bidHistory || [];
      for (let i = 0; i < history.length; i += 1) {
        const entry = history[i];
        const isMsg = entry.type === 'message' || !entry.amount;
        let kind = isMsg
          ? 'Chat Message'
          : entry.by === 'Theatre Admin'
            ? 'Counter Bid'
            : 'Bid Placed';
        if (entry.note?.toLowerCase().includes('accepted')) {
          kind = 'Deal Accepted';
        } else if (entry.note?.toLowerCase().includes('declined')) {
          kind = 'Deal Rejected';
        }

        items.push({
          id: `act-deal-${deal.id}-${i}-${entry.at}`,
          kind,
          category: isMsg ? 'Chat Messages' : 'Bids & Deals',
          actor: entry.by,
          title: `${deal.adTitle} → ${deal.theatreName}`,
          subtitle: `${deal.selectedScreens?.join(', ') || `${deal.theatreScreens || 1} screens`} • ${deal.advertiserEmail}`,
          detail: entry.note || `${entry.by} activity`,
          amount: entry.amount,
          at: entry.at
        });
      }
    }

    return items.sort((a, b) => new Date(b.at) - new Date(a.at));
  }, [ads, deals]);

  const metrics = useMemo(() => {
    const totalScreens = theatres.reduce((sum, th) => sum + Number(th.screens || 0), 0);
    const acceptedDeals = deals.filter((d) => d.status === 'Accepted');
    const openDeals = deals.filter(
      (d) => d.status === 'Pending Admin' || d.status === 'Counter Offer'
    );
    const acceptedRevenue = acceptedDeals.reduce(
      (sum, d) => sum + Number(d.finalAmount || 0),
      0
    );
    const pendingPipeline = openDeals.reduce(
      (sum, d) => sum + Number(d.counterAmount || d.bidAmount || 0),
      0
    );

    return {
      totalTheatres: theatres.length,
      totalScreens,
      totalAds: ads.length,
      totalDeals: deals.length,
      acceptedCount: acceptedDeals.length,
      openCount: openDeals.length,
      acceptedRevenue,
      pendingPipeline
    };
  }, [theatres, ads, deals]);

  const sidebarCounts = useMemo(
    () => ({
      theatres: theatres.length,
      deals: deals.length,
      activities: allActivities.length
    }),
    [theatres.length, deals.length, allActivities.length]
  );

  const filteredTheatres = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return theatres;
    return theatres.filter((th) =>
      `${th.name} ${th.location} ${th.screens}`.toLowerCase().includes(q)
    );
  }, [theatres, search]);

  const filteredDeals = useMemo(() => {
    const q = search.trim().toLowerCase();
    return deals.filter((deal) => {
      if (theatreFilter !== 'all' && deal.theatreId !== theatreFilter) return false;
      if (statusFilter !== 'All' && deal.status !== statusFilter) return false;
      if (q) {
        const hay = `${deal.adTitle} ${deal.theatreName} ${deal.advertiserEmail} ${deal.status}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [deals, theatreFilter, statusFilter, search]);

  const filteredActivities = useMemo(() => {
    const q = search.trim().toLowerCase();
    return allActivities.filter((act) => {
      if (activityFilter !== 'All' && act.category !== activityFilter) return false;
      if (q) {
        const hay = `${act.title} ${act.subtitle} ${act.detail} ${act.actor} ${act.kind}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [allActivities, activityFilter, search]);

  const HEADERS = {
    overview: {
      title: 'Superadmin Overview',
      subtitle: 'Network-wide visibility across all 11 partner theatres, uploaded ads, bids, and live activities.'
    },
    theatres: {
      title: 'All Partner Theatres',
      subtitle: 'Inspect every theatre, its auditorium screens, incoming requests, and accepted revenue.'
    },
    deals: {
      title: 'All Ads & Theatre Bids',
      subtitle: 'Monitor and manage all advertiser campaigns, bids, and negotiation chats across every theatre.'
    },
    activities: {
      title: 'All Platform Activities',
      subtitle: 'Chronological stream of every ad upload, theatre bid, counter-offer, chat message, and approval.'
    }
  };

  const activeHeader = HEADERS[activeTab] || HEADERS.overview;

  return (
    <div className="flex min-h-screen bg-zead-bg text-zead-text">
      <SuperadminSidebar
        activeTab={activeTab}
        onSelectTab={(tab) => {
          setActiveTab(tab);
          setFeedback('');
        }}
        counts={sidebarCounts}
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
              onClick={loadAll}
              className="cursor-pointer rounded-xl border border-zead-ring bg-zead-surface px-3.5 py-2 text-xs font-semibold text-zead-muted transition hover:border-zead-gold/45 hover:text-zead-text"
            >
              Refresh
            </button>
            <div className="hidden rounded-xl border border-zead-gold/35 bg-zead-surface px-4 py-1.5 text-right sm:block">
              <div className="text-[10px] uppercase tracking-wider text-zead-muted">
                Network Accepted Value
              </div>
              <div className="text-sm font-bold text-zead-gold">
                {formatCurrency(metrics.acceptedRevenue)}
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

          {/* 1. OVERVIEW */}
          {activeTab === 'overview' && (
            <div className="space-y-6">
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <div className="zead-super-card rounded-2xl p-5">
                  <div className="text-xs text-zead-muted">Partner Theatres & Screens</div>
                  <div className="mt-1 text-2xl font-bold text-zead-text">
                    {metrics.totalTheatres}{' '}
                    <span className="text-sm font-semibold text-blue-700">
                      ({metrics.totalScreens} screens)
                    </span>
                  </div>
                </div>
                <div className="zead-super-card rounded-2xl p-5">
                  <div className="text-xs text-zead-muted">Uploaded Ads & Deals</div>
                  <div className="mt-1 text-2xl font-bold text-zead-blue">
                    {metrics.totalAds}{' '}
                    <span className="text-sm font-semibold text-zead-muted">
                      ads • {metrics.totalDeals} deals
                    </span>
                  </div>
                </div>
                <div className="zead-super-card rounded-2xl p-5">
                  <div className="text-xs text-zead-muted">Accepted Deal Revenue</div>
                  <div className="mt-1 text-2xl font-bold text-zead-gold">
                    {formatCurrency(metrics.acceptedRevenue)}
                  </div>
                </div>
                <div className="zead-super-card rounded-2xl p-5">
                  <div className="text-xs text-zead-muted">Active Bid Pipeline</div>
                  <div className="mt-1 text-2xl font-bold text-emerald-700">
                    {formatCurrency(metrics.pendingPipeline)}
                  </div>
                </div>
              </div>

              <div className="grid gap-6 xl:grid-cols-12">
                {/* Theatres Snapshot */}
                <section className="zead-super-card overflow-hidden rounded-2xl xl:col-span-7">
                  <div className="flex items-center justify-between border-b border-zead-ring/80 px-5 py-3.5">
                    <h2 className="text-xs font-bold uppercase tracking-wider text-zead-gold">
                      All Theatres Summary ({theatres.length})
                    </h2>
                    <button
                      type="button"
                      onClick={() => setActiveTab('theatres')}
                      className="cursor-pointer text-xs font-semibold text-blue-700 hover:underline"
                    >
                      View All Theatres
                    </button>
                  </div>
                  <div className="divide-y divide-zead-ring/60">
                    {theatres.map((th, idx) => {
                      const tDeals = deals.filter((d) => d.theatreId === th.id);
                      const accepted = tDeals.filter((d) => d.status === 'Accepted');
                      const revenue = accepted.reduce(
                        (sum, d) => sum + Number(d.finalAmount || 0),
                        0
                      );
                      return (
                        <div
                          key={th.id}
                          className="flex flex-wrap items-center justify-between gap-3 px-5 py-3 text-xs"
                        >
                          <div>
                            <span className="font-bold text-zead-text">
                              {idx + 1}. {th.name}
                            </span>{' '}
                            <span className="text-blue-700">({th.screens} screens)</span>
                            <div className="text-[11px] text-zead-muted">{th.location}</div>
                          </div>
                          <div className="flex items-center gap-4">
                            <span className="text-zead-muted">
                              Bids: <strong className="text-zead-text">{tDeals.length}</strong>
                            </span>
                            <span className="text-emerald-700">
                              Accepted: <strong>{accepted.length}</strong>
                            </span>
                            <span className="font-bold text-zead-gold">
                              {formatCurrency(revenue)}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </section>

                {/* Recent Platform Activities */}
                <section className="zead-super-card overflow-hidden rounded-2xl xl:col-span-5">
                  <div className="flex items-center justify-between border-b border-zead-ring/80 px-5 py-3.5">
                    <h2 className="text-xs font-bold uppercase tracking-wider text-zead-gold">
                      Recent Activity Feed
                    </h2>
                    <button
                      type="button"
                      onClick={() => setActiveTab('activities')}
                      className="cursor-pointer text-xs font-semibold text-blue-700 hover:underline"
                    >
                      View All Logs
                    </button>
                  </div>
                  <div className="divide-y divide-zead-ring/60">
                    {allActivities.slice(0, 8).map((act) => (
                      <div key={act.id} className="space-y-1 px-5 py-3 text-xs">
                        <div className="flex items-center justify-between gap-2">
                          <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${activityTypeBadge(act.kind)}`}>
                            {act.kind}
                          </span>
                          <span className="text-[10px] text-zead-muted">
                            {formatDate(act.at)}
                          </span>
                        </div>
                        <div className="font-semibold text-zead-text">{act.title}</div>
                        <div className="flex items-center justify-between gap-2 text-[11px] text-zead-muted">
                          <span className="truncate">{act.detail}</span>
                          {act.amount ? (
                            <strong className="shrink-0 text-zead-gold">
                              {formatCurrency(act.amount)}
                            </strong>
                          ) : null}
                        </div>
                      </div>
                    ))}
                  </div>
                </section>
              </div>
            </div>
          )}

          {/* 2. ALL THEATRES */}
          {activeTab === 'theatres' && (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <input
                  type="search"
                  placeholder="Search theatres by name, city, or screen count..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="zead-super-input w-full max-w-md rounded-xl px-4 py-2.5 text-xs text-zead-text"
                />
                <span className="text-xs text-zead-muted">
                  Showing <strong className="text-zead-text">{filteredTheatres.length}</strong> of{' '}
                  {theatres.length} theatres
                </span>
              </div>

              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {filteredTheatres.map((theatre, idx) => {
                  const tDeals = deals.filter((d) => d.theatreId === theatre.id);
                  const openDeals = tDeals.filter(
                    (d) => d.status === 'Pending Admin' || d.status === 'Counter Offer'
                  );
                  const accepted = tDeals.filter((d) => d.status === 'Accepted');
                  const revenue = accepted.reduce(
                    (sum, d) => sum + Number(d.finalAmount || 0),
                    0
                  );

                  return (
                    <div key={theatre.id} className="zead-super-card flex flex-col justify-between rounded-2xl p-5">
                      <div>
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <h3 className="text-base font-bold text-zead-text">
                              {idx + 1}. {theatre.name}
                            </h3>
                            <p className="text-xs text-zead-muted">{theatre.location}</p>
                          </div>
                          <span className="rounded-md border border-zead-blue/40 bg-zead-blue/15 px-2.5 py-1 text-xs font-semibold text-blue-700">
                            {theatre.screens} {theatre.screens === 1 ? 'Screen' : 'Screens'}
                          </span>
                        </div>

                        <div className="mt-3 flex flex-wrap gap-1.5">
                          {Array.from({ length: theatre.screens }, (_, i) => (
                            <span
                              key={i}
                              className="rounded border border-zead-ring bg-zead-bg px-2 py-0.5 text-[10px] text-zead-muted"
                            >
                              Screen {i + 1}
                            </span>
                          ))}
                        </div>

                        <div className="mt-4 grid grid-cols-3 gap-2 rounded-xl border border-zead-ring bg-zead-bg/75 p-3 text-center">
                          <div>
                            <div className="text-sm font-bold text-zead-blue">{openDeals.length}</div>
                            <div className="text-[10px] text-zead-muted">Open Bids</div>
                          </div>
                          <div>
                            <div className="text-sm font-bold text-emerald-700">{accepted.length}</div>
                            <div className="text-[10px] text-zead-muted">Accepted</div>
                          </div>
                          <div>
                            <div className="text-sm font-bold text-zead-gold">
                              {formatCurrency(revenue)}
                            </div>
                            <div className="text-[10px] text-zead-muted">Revenue</div>
                          </div>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          setTheatreFilter(theatre.id);
                          setActiveTab('deals');
                        }}
                        className="mt-4 w-full cursor-pointer rounded-xl border border-zead-gold/40 bg-zead-gold/10 py-2 text-xs font-semibold text-zead-gold transition hover:bg-zead-gold/20"
                      >
                        Inspect Theatre Bids ({tDeals.length})
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* 3. ALL ADS & BIDS */}
          {activeTab === 'deals' && (
            <section className="space-y-5">
              <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
                <div className="flex flex-wrap items-center gap-3">
                  <input
                    type="search"
                    placeholder="Search ads, theatres, or advertisers..."
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    className="zead-super-input w-full max-w-xs rounded-xl px-4 py-2.5 text-xs text-zead-text"
                  />

                  <select
                    value={theatreFilter}
                    onChange={(e) => setTheatreFilter(e.target.value)}
                    aria-label="Filter by theatre"
                    className="zead-super-input rounded-xl px-3.5 py-2.5 text-xs font-semibold text-zead-gold"
                  >
                    <option value="all">All Theatres ({theatres.length})</option>
                    {theatres.map((th) => (
                      <option key={th.id} value={th.id}>
                        {th.name} ({th.screens} screens)
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {['All', 'Pending Admin', 'Counter Offer', 'Accepted', 'Rejected'].map((status) => (
                    <button
                      key={status}
                      type="button"
                      onClick={() => setStatusFilter(status)}
                      className={`cursor-pointer rounded-xl px-3 py-2 text-xs font-semibold transition ${
                        statusFilter === status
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
                <div className="zead-super-card rounded-2xl p-10 text-center text-sm text-zead-muted">
                  Loading all network ads and bids...
                </div>
              ) : filteredDeals.length === 0 ? (
                <div className="zead-super-card rounded-2xl p-10 text-center text-sm text-zead-muted">
                  No deals match your current filters.
                </div>
              ) : (
                <div className="grid gap-5 xl:grid-cols-2">
                  {filteredDeals.map((deal) => (
                    <article key={deal.id} className="zead-super-card flex flex-col justify-between rounded-2xl p-5">
                      <div>
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${dealStatusBadge(deal.status)}`}>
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
                              ) : null}{' '}
                              <span className="text-zead-muted">• {deal.theatreLocation}</span>
                            </p>
                            <p className="mt-1 text-[11px] text-zead-muted">
                              Advertiser: <span className="text-zead-text">{deal.advertiserEmail}</span>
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
                                <strong className="text-blue-700">{formatCurrency(sb.amount)}</strong>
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
                          ) : null}
                        </div>
                      </div>

                      <BidChatThread
                        deal={deal}
                        viewerRole="Theatre Admin"
                        onSendMessageOrBid={(d, payload) => handleSuperadminBidOrMessage(d, payload)}
                        onAdminRespond={handleSuperadminRespond}
                      />
                    </article>
                  ))}
                </div>
              )}
            </section>
          )}

          {/* 4. ALL ACTIVITIES */}
          {activeTab === 'activities' && (
            <section className="space-y-5">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <input
                  type="search"
                  placeholder="Search all activities across ads, theatres, and users..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="zead-super-input w-full max-w-md rounded-xl px-4 py-2.5 text-xs text-zead-text"
                />

                <div className="flex flex-wrap items-center gap-2">
                  {['All', 'Bids & Deals', 'Chat Messages', 'Ad Uploads'].map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setActivityFilter(cat)}
                      className={`cursor-pointer rounded-xl px-3 py-2 text-xs font-semibold transition ${
                        activityFilter === cat
                          ? 'border border-zead-gold/60 bg-zead-elevated text-zead-gold'
                          : 'border border-zead-ring bg-zead-surface text-zead-muted hover:text-zead-text'
                      }`}
                    >
                      {cat}
                    </button>
                  ))}
                </div>
              </div>

              <div className="zead-super-card overflow-hidden rounded-2xl">
                <div className="border-b border-zead-ring/80 px-5 py-3.5 text-xs font-bold uppercase tracking-wider text-zead-gold">
                  All Network Activities ({filteredActivities.length})
                </div>

                {filteredActivities.length === 0 ? (
                  <div className="p-8 text-center text-xs text-zead-muted">
                    No matching activities found.
                  </div>
                ) : (
                  <div className="divide-y divide-zead-ring/60">
                    {filteredActivities.map((act) => (
                      <div
                        key={act.id}
                        className="flex flex-col justify-between gap-2 px-5 py-4 text-xs sm:flex-row sm:items-center"
                      >
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${activityTypeBadge(act.kind)}`}>
                              {act.kind}
                            </span>
                            <span className="font-bold text-zead-text">{act.title}</span>
                            <span className="text-[11px] text-zead-muted">by {act.actor}</span>
                          </div>
                          <div className="text-[11px] text-zead-muted">{act.detail}</div>
                          <div className="text-[10px] text-zead-muted/80">{act.subtitle}</div>
                        </div>

                        <div className="flex shrink-0 items-center gap-4">
                          {act.amount ? (
                            <span className="text-sm font-bold text-zead-gold">
                              {formatCurrency(act.amount)}
                            </span>
                          ) : null}
                          <span className="text-[11px] text-zead-muted">
                            {formatDate(act.at)}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </section>
          )}
        </main>
      </div>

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
    </div>
  );
}
