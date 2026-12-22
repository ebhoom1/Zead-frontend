import { useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import AdvertiserSidebar from '../sidebar/AdvertiserSidebar';
import BidChatThread from '../../common/BidChatThread/BidChatThread';
import {
  fetchAds,
  fetchDeals,
  formatBytes,
  formatCurrency,
  formatDate,
  getUserPortalPath,
  readStoredUser,
  removeAd,
  submitDealBid,
  uploadAd
} from '../../api/zeadApi';
import './AdvertiserPage.css';

function formatDurationSeconds(totalSeconds) {
  const sec = Math.max(1, Math.round(totalSeconds));
  const mins = Math.floor(sec / 60);
  const rem = sec % 60;
  return `${mins}:${String(rem).padStart(2, '0')}`;
}

function formatDateTime(iso) {
  if (!iso) return '—';
  try {
    return new Date(iso).toLocaleString(undefined, {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  } catch {
    return '—';
  }
}

function getDealAcceptedDate(deal) {
  if (!deal || deal.status !== 'Accepted') return null;
  if (deal.acceptedAt) return deal.acceptedAt;
  const acceptedEntry = [...(deal.bidHistory || [])]
    .reverse()
    .find((entry) => /accept|agreed/i.test(entry?.note || ''));
  return acceptedEntry?.at || deal.updatedAt || null;
}

function getDealDecisionMeta(deal) {
  if (!deal) return { label: 'Decision Date', value: '—' };
  if (deal.status === 'Accepted') {
    return { label: 'Accepted Date', value: formatDateTime(getDealAcceptedDate(deal)) };
  }
  if (deal.status === 'Rejected') {
    return { label: 'Declined Date', value: formatDateTime(deal.updatedAt) };
  }
  return { label: 'Acceptance', value: 'Pending approval' };
}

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

export default function AdvertiserPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const currentUser = readStoredUser();
  const portalBasePath = getUserPortalPath(currentUser);

  const [ads, setAds] = useState([]);
  const [deals, setDeals] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState(() => location.state?.tab || 'list');
  const [viewMode, setViewMode] = useState(() => {
    try {
      return localStorage.getItem('zead_ad_view_mode') || 'list';
    } catch {
      return 'list';
    }
  });
  const [mobileOpen, setMobileOpen] = useState(false);
  const [search, setSearch] = useState('');

  // Add New Ad Form states
  const [title, setTitle] = useState('');
  const [duration, setDuration] = useState('');
  const [description, setDescription] = useState('');
  const [adFile, setAdFile] = useState(null);
  const [adPreviewUrl, setAdPreviewUrl] = useState('');
  const [certificateFile, setCertificateFile] = useState(null);
  const [certPreviewUrl, setCertPreviewUrl] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');
  const [feedback, setFeedback] = useState(() => location.state?.feedback || '');
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);
  const [activeDealId, setActiveDealId] = useState(null);
  const [activeCertificateModal, setActiveCertificateModal] = useState(null);
  const [activeVideoModal, setActiveVideoModal] = useState(null);

  const adInputRef = useRef(null);
  const certInputRef = useRef(null);

  useEffect(() => {
    if (location.state?.tab) {
      setActiveTab(location.state.tab);
    }
    if (location.state?.feedback) {
      setFeedback(location.state.feedback);
    }
  }, [location.state]);

  useEffect(() => {
    let ignore = false;
    async function loadAll() {
      setLoading(true);
      const [loadedAds, loadedDeals] = await Promise.all([fetchAds(), fetchDeals()]);
      if (!ignore) {
        setAds(loadedAds);
        setDeals(loadedDeals);
        setLoading(false);
      }
    }
    loadAll();

    const syncDeals = async () => {
      const [loadedAds, loadedDeals] = await Promise.all([fetchAds(), fetchDeals()]);
      if (!ignore) {
        setAds(loadedAds);
        setDeals(loadedDeals);
      }
    };
    const onFocus = () => syncDeals();
    const onStorage = () => syncDeals();
    window.addEventListener('focus', onFocus);
    window.addEventListener('storage', onStorage);
    const interval = setInterval(syncDeals, 4000);

    return () => {
      ignore = true;
      window.removeEventListener('focus', onFocus);
      window.removeEventListener('storage', onStorage);
      clearInterval(interval);
    };
  }, []);

  function changeViewMode(mode) {
    setViewMode(mode);
    try {
      localStorage.setItem('zead_ad_view_mode', mode);
    } catch {
      // ignore
    }
  }

  function handleAdFileChange(e) {
    const file = e.target.files?.[0];
    setFormError('');
    if (!file) return;

    const isMp4 =
      file.type === 'video/mp4' || file.name.toLowerCase().endsWith('.mp4');
    if (!isMp4) {
      setFormError('Please select a valid .mp4 video file for the ad.');
      e.target.value = '';
      return;
    }

    if (adPreviewUrl) URL.revokeObjectURL(adPreviewUrl);
    const objectUrl = URL.createObjectURL(file);
    setAdFile(file);
    setAdPreviewUrl(objectUrl);

    const probeVideo = document.createElement('video');
    probeVideo.preload = 'metadata';
    probeVideo.src = objectUrl;
    probeVideo.onloadedmetadata = () => {
      if (Number.isFinite(probeVideo.duration) && probeVideo.duration > 0) {
        setDuration((prev) => prev.trim() || formatDurationSeconds(probeVideo.duration));
      }
    };
  }

  function handleCertificateChange(e) {
    const file = e.target.files?.[0];
    setFormError('');
    if (!file) return;

    if (certPreviewUrl) URL.revokeObjectURL(certPreviewUrl);
    setCertificateFile(file);

    if (file.type.startsWith('image/')) {
      setCertPreviewUrl(URL.createObjectURL(file));
    } else {
      setCertPreviewUrl('');
    }
  }

  function resetForm() {
    setTitle('');
    setDuration('');
    setDescription('');
    setAdFile(null);
    setCertificateFile(null);
    if (adPreviewUrl) URL.revokeObjectURL(adPreviewUrl);
    if (certPreviewUrl) URL.revokeObjectURL(certPreviewUrl);
    setAdPreviewUrl('');
    setCertPreviewUrl('');
    if (adInputRef.current) adInputRef.current.value = '';
    if (certInputRef.current) certInputRef.current.value = '';
    setFormError('');
  }

  async function handleAddAdSubmit(e) {
    e.preventDefault();
    setFormError('');
    setFeedback('');

    if (!title.trim()) {
      setFormError('Please enter a title for the ad.');
      return;
    }
    if (!duration.trim()) {
      setFormError('Please enter the ad duration (e.g. 0:30 or 30s).');
      return;
    }
    if (!adFile) {
      setFormError('Please upload an MP4 video file for the ad.');
      return;
    }
    if (!certificateFile) {
      setFormError('Please upload an ad certificate (photo or file).');
      return;
    }

    setSubmitting(true);
    try {
      const { ad } = await uploadAd({
        title: title.trim(),
        duration: duration.trim(),
        description: description.trim(),
        adFile,
        certificateFile
      });

      setAds((prev) => [ad, ...prev]);
      resetForm();
      navigate(`${portalBasePath}/ads/${ad.id}/theatres`);
    } catch (err) {
      setFormError(err.message || 'Unable to upload ad');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleAdvertiserBid(
    deal,
    { amount, showBids, note = '', acceptCounter = false } = {}
  ) {
    const updated = await submitDealBid(deal.id, {
      by: 'Advertiser',
      amount: acceptCounter ? deal.counterAmount : amount,
      showBids,
      note,
      acceptCounter
    });
    if (updated) {
      setDeals((prev) => prev.map((d) => (d.id === updated.id ? updated : d)));
      if (updated.status === 'Accepted') {
        setAds((prev) =>
          prev.map((a) => (a.id === updated.adId ? { ...a, status: 'Approved' } : a))
        );
        setFeedback(
          `Deal finalized with ${updated.theatreName} at ${formatCurrency(updated.finalAmount)}!`
        );
      } else if (amount || showBids?.length) {
        setFeedback(
          `Updated your ${showBids?.length ? 'per-show ' : ''}bid to ${formatCurrency(
            updated.bidAmount
          )} for ${updated.theatreName}.`
        );
      }
    }
  }

  async function handleDeleteAd(id) {
    setConfirmDeleteId(null);
    try {
      await removeAd(id);
      setAds((prev) => prev.filter((item) => item.id !== id));
      setDeals((prev) => prev.filter((d) => d.adId !== id));
    } catch (err) {
      setFeedback(err.message || 'Unable to delete ad');
    }
  }

  const counts = useMemo(() => {
    const approved = ads.filter((ad) => ad.status === 'Approved').length;
    const pending = ads.filter((ad) => ad.status !== 'Approved').length;
    return { total: ads.length, approved, pending, deals: deals.length };
  }, [ads, deals]);

  const dealCountByAd = useMemo(() => {
    const map = {};
    for (const deal of deals) {
      map[deal.adId] = (map[deal.adId] || 0) + 1;
    }
    return map;
  }, [deals]);

  const visibleAds = useMemo(() => {
    const q = search.trim().toLowerCase();
    return ads.filter((ad) => {
      if (activeTab === 'approved' && ad.status !== 'Approved') return false;
      if (activeTab === 'pending' && ad.status === 'Approved') return false;
      if (q) {
        const hay = `${ad.title} ${ad.description} ${ad.adFile?.originalName || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [ads, activeTab, search]);

  const visibleDeals = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return deals;
    return deals.filter((deal) =>
      `${deal.adTitle} ${deal.theatreName} ${deal.theatreLocation} ${deal.status}`
        .toLowerCase()
        .includes(q)
    );
  }, [deals, search]);

  const activeDeal = useMemo(
    () => deals.find((d) => d.id === activeDealId) || null,
    [deals, activeDealId]
  );

  const pageHeading =
    activeTab === 'add'
      ? 'Add New Advertisement'
      : activeTab === 'deals'
        ? 'Theatre Deals & Money Bidding'
        : activeTab === 'approved'
          ? 'Approved Ads'
          : activeTab === 'pending'
            ? 'Pending Review Ads'
            : 'List Ads';

  const pageSubtitle =
    activeTab === 'add'
      ? 'Upload your MP4 ad and compliance certificate, then choose theatres, shows, and place your bid.'
      : activeTab === 'deals'
        ? 'Track theatre admin responses, counter-offers, and finalize ad deal pricing.'
        : 'Click any ad to select theatres, choose shows, and place a bid.';

  return (
    <div className="flex min-h-screen bg-zead-bg text-zead-text">
      <AdvertiserSidebar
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
                {pageHeading}
              </h1>
              <p className="hidden text-xs text-zead-muted sm:block">{pageSubtitle}</p>
            </div>
          </div>

          {activeTab !== 'add' ? (
            <button
              type="button"
              onClick={() => {
                setActiveTab('add');
                setFeedback('');
              }}
              className="zead-upload-submit cursor-pointer rounded-xl px-4 py-2 text-xs font-semibold text-white sm:text-sm"
            >
              + Add New Ad
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setActiveTab('list')}
              className="cursor-pointer rounded-xl border border-zead-gold/40 bg-zead-surface px-4 py-2 text-xs font-semibold text-zead-gold transition hover:bg-zead-elevated"
            >
              Back to List Ads
            </button>
          )}
        </header>

        <main className="w-full flex-1 space-y-6 p-5 lg:px-8 lg:py-6">
          {feedback && (
            <div className="rounded-xl border border-zead-gold/45 bg-zead-gold/10 px-4 py-3 text-sm font-medium text-zead-gold">
              {feedback}
            </div>
          )}

          {activeTab === 'add' ? (
            <section className="zead-ad-panel max-w-4xl rounded-2xl p-6 sm:p-8">
              {formError && (
                <div className="mb-5 rounded-xl border border-red-500/40 bg-red-500/15 px-4 py-3 text-xs font-medium text-red-700">
                  {formError}
                </div>
              )}

              <form onSubmit={handleAddAdSubmit} className="space-y-5">
                <div className="grid gap-4 sm:grid-cols-3">
                  <div className="sm:col-span-2">
                    <label htmlFor="ad-title" className="mb-1.5 block text-xs font-semibold text-zead-muted">
                      Ad Title *
                    </label>
                    <input
                      id="ad-title"
                      type="text"
                      placeholder="e.g. Summer Blockbuster Trailer Promo"
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      className="zead-ad-input w-full rounded-xl px-4 py-2.5 text-sm text-zead-text placeholder:text-zead-muted/50"
                      required
                    />
                  </div>

                  <div>
                    <label htmlFor="ad-duration" className="mb-1.5 block text-xs font-semibold text-zead-muted">
                      Duration *
                    </label>
                    <input
                      id="ad-duration"
                      type="text"
                      placeholder="e.g. 0:30 or 30s"
                      value={duration}
                      onChange={(e) => setDuration(e.target.value)}
                      className="zead-ad-input w-full rounded-xl px-4 py-2.5 text-sm text-zead-text placeholder:text-zead-muted/50"
                      required
                    />
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label htmlFor="ad-video" className="mb-1.5 block text-xs font-semibold text-zead-muted">
                      Ad Video File (.mp4) *
                    </label>
                    <label
                      htmlFor="ad-video"
                      className="zead-dropzone flex cursor-pointer flex-col items-center justify-center rounded-xl p-5 text-center"
                    >
                      <input
                        ref={adInputRef}
                        id="ad-video"
                        type="file"
                        accept="video/mp4,.mp4"
                        onChange={handleAdFileChange}
                        className="hidden"
                      />
                      <span className="text-xs font-semibold text-zead-blue">
                        {adFile ? adFile.name : 'Choose MP4 Video File'}
                      </span>
                      <span className="mt-1 text-[11px] text-zead-muted">
                        {adFile ? formatBytes(adFile.size) : 'MP4 format only • Auto-detects duration'}
                      </span>
                    </label>

                    {adPreviewUrl && (
                      <video
                        src={adPreviewUrl}
                        controls
                        className="mt-3 max-h-48 w-full rounded-xl border border-zead-ring bg-black object-contain"
                      />
                    )}
                  </div>

                  <div>
                    <label htmlFor="ad-cert" className="mb-1.5 block text-xs font-semibold text-zead-muted">
                      Ad Certificate (Photo or File) *
                    </label>
                    <label
                      htmlFor="ad-cert"
                      className="zead-dropzone flex cursor-pointer flex-col items-center justify-center rounded-xl p-5 text-center"
                    >
                      <input
                        ref={certInputRef}
                        id="ad-cert"
                        type="file"
                        accept="image/*,.pdf,.doc,.docx"
                        onChange={handleCertificateChange}
                        className="hidden"
                      />
                      <span className="text-xs font-semibold text-zead-gold">
                        {certificateFile ? certificateFile.name : 'Upload Certificate Photo or File'}
                      </span>
                      <span className="mt-1 text-[11px] text-zead-muted">
                        {certificateFile
                          ? `${formatBytes(certificateFile.size)} • ${certificateFile.type.startsWith('image/') ? 'Photo' : 'Document'}`
                          : 'Supports JPG, PNG, WEBP, PDF, DOC'}
                      </span>
                    </label>

                    {certPreviewUrl && (
                      <div className="mt-3 overflow-hidden rounded-xl border border-zead-gold/35 bg-zead-bg p-1.5">
                        <img
                          src={certPreviewUrl}
                          alt="Certificate preview"
                          className="max-h-44 w-full rounded-lg object-contain"
                        />
                      </div>
                    )}
                  </div>
                </div>

                <div>
                  <label htmlFor="ad-description" className="mb-1.5 block text-xs font-semibold text-zead-muted">
                    Description *
                  </label>
                  <textarea
                    id="ad-description"
                    rows={3}
                    placeholder="Describe the advertisement, target audience, or screening instructions..."
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    className="zead-ad-input w-full rounded-xl px-4 py-2.5 text-sm text-zead-text placeholder:text-zead-muted/50"
                    required
                  />
                </div>

                <div className="flex flex-wrap items-center justify-end gap-3 border-t border-zead-ring/80 pt-4">
                  <button
                    type="button"
                    onClick={() => {
                      resetForm();
                      setActiveTab('list');
                    }}
                    className="cursor-pointer rounded-xl border border-zead-ring px-4 py-2.5 text-xs font-semibold text-zead-muted transition hover:text-zead-text"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="zead-upload-submit cursor-pointer rounded-xl px-6 py-2.5 text-sm font-semibold text-white"
                  >
                    {submitting ? 'Uploading Ad...' : 'Upload Ad & Select Theatres'}
                  </button>
                </div>
              </form>
            </section>
          ) : activeTab === 'deals' ? (
            <section className="space-y-5">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <input
                  type="search"
                  placeholder="Search deals by ad title, theatre, or status..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="zead-ad-input w-full max-w-md rounded-xl px-4 py-2.5 text-xs text-zead-text placeholder:text-zead-muted/60"
                />
                <div className="text-xs text-zead-muted">
                  Showing <span className="font-semibold text-zead-text">{visibleDeals.length}</span>{' '}
                  {visibleDeals.length === 1 ? 'deal' : 'deals'}
                </div>
              </div>

              {visibleDeals.length === 0 ? (
                <div className="zead-ad-card rounded-2xl p-10 text-center">
                  <p className="text-sm text-zead-muted">
                    No theatre deal requests yet. Click an ad in List Ads to select theatres and place a bid.
                  </p>
                  <button
                    type="button"
                    onClick={() => setActiveTab('list')}
                    className="zead-upload-submit mt-4 cursor-pointer rounded-xl px-5 py-2.5 text-xs font-semibold text-white"
                  >
                    Go to List Ads
                  </button>
                </div>
              ) : (
                <div className="grid gap-5 lg:grid-cols-2">
                  {visibleDeals.map((deal) => {
                    const acceptedAt = getDealAcceptedDate(deal);
                    const lastHistory = deal.bidHistory?.[deal.bidHistory.length - 1];

                    return (
                      <article
                        key={deal.id}
                        role="button"
                        tabIndex={0}
                        onClick={() => setActiveDealId(deal.id)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            setActiveDealId(deal.id);
                          }
                        }}
                        className="zead-ad-card flex cursor-pointer flex-col justify-between rounded-2xl p-5 text-left transition hover:border-zead-gold/55"
                      >
                        <div>
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span
                              className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${dealStatusBadge(
                                deal.status
                              )}`}
                            >
                              {deal.status}
                            </span>
                            <div className="flex flex-wrap items-center gap-2 text-[11px] text-zead-muted">
                              <span>Bid: {formatDate(deal.createdAt)}</span>
                              {acceptedAt && (
                                <span className="rounded-md border border-emerald-500/35 bg-emerald-500/10 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
                                  Accepted: {formatDate(acceptedAt)}
                                </span>
                              )}
                            </div>
                          </div>

                          <h3 className="mt-3 text-base font-bold text-zead-text">
                            {deal.adTitle}
                          </h3>
                          <p className="mt-0.5 text-xs text-zead-gold">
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

                          <div className="mt-4 grid grid-cols-3 gap-2 rounded-xl border border-zead-ring bg-zead-bg/70 p-3 text-center">
                            <div>
                              <div className="text-[10px] uppercase tracking-wider text-zead-muted">
                                Asking
                              </div>
                              <div className="mt-0.5 text-xs font-semibold text-zead-text">
                                {formatCurrency(deal.basePrice)}
                              </div>
                            </div>
                            <div>
                              <div className="text-[10px] uppercase tracking-wider text-zead-muted">
                                Your Bid
                              </div>
                              <div className="mt-0.5 text-xs font-bold text-zead-blue">
                                {formatCurrency(deal.bidAmount)}
                              </div>
                            </div>
                            <div>
                              <div className="text-[10px] uppercase tracking-wider text-zead-muted">
                                {deal.status === 'Accepted' ? 'Final Deal' : 'Counter Bid'}
                              </div>
                              <div className="mt-0.5 text-xs font-bold text-zead-gold">
                                {deal.status === 'Accepted'
                                  ? formatCurrency(deal.finalAmount)
                                  : deal.counterAmount
                                    ? formatCurrency(deal.counterAmount)
                                    : '—'}
                              </div>
                            </div>
                          </div>
                        </div>

                        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-zead-ring/70 pt-3">
                          <span className="truncate text-[11px] text-zead-muted">
                            {lastHistory?.note
                              ? `${lastHistory.by}: ${lastHistory.note}`
                              : deal.scheduleNote || 'Click to inspect full timeline'}
                          </span>
                          <span className="shrink-0 text-xs font-semibold text-zead-gold">
                            View All Details →
                          </span>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </section>
          ) : (
            <section className="space-y-5">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <input
                  type="search"
                  placeholder="Search ads by title, description, or MP4 filename..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="zead-ad-input w-full max-w-md rounded-xl px-4 py-2.5 text-xs text-zead-text placeholder:text-zead-muted/60"
                />
                <div className="flex items-center justify-between gap-4 sm:justify-end">
                  <div className="text-xs text-zead-muted">
                    Showing <span className="font-semibold text-zead-text">{visibleAds.length}</span>{' '}
                    {visibleAds.length === 1 ? 'ad' : 'ads'}
                  </div>

                  <div className="zead-view-segmented" role="group" aria-label="View mode">
                    <button
                      type="button"
                      onClick={() => changeViewMode('list')}
                      aria-pressed={viewMode === 'list'}
                      title="List View"
                      className={`zead-view-btn cursor-pointer ${
                        viewMode === 'list' ? 'zead-view-btn--active' : ''
                      }`}
                    >
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-3.5 w-3.5">
                        <line x1="8" y1="6" x2="21" y2="6" />
                        <line x1="8" y1="12" x2="21" y2="12" />
                        <line x1="8" y1="18" x2="21" y2="18" />
                        <circle cx="4" cy="6" r="1" fill="currentColor" />
                        <circle cx="4" cy="12" r="1" fill="currentColor" />
                        <circle cx="4" cy="18" r="1" fill="currentColor" />
                      </svg>
                      <span>List</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => changeViewMode('banner')}
                      aria-pressed={viewMode === 'banner'}
                      title="Banner View"
                      className={`zead-view-btn cursor-pointer ${
                        viewMode === 'banner' ? 'zead-view-btn--active' : ''
                      }`}
                    >
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-3.5 w-3.5">
                        <rect x="3" y="4" width="18" height="7" rx="1.5" />
                        <rect x="3" y="14" width="8" height="6" rx="1.5" />
                        <rect x="13" y="14" width="8" height="6" rx="1.5" />
                      </svg>
                      <span>Banner</span>
                    </button>
                  </div>
                </div>
              </div>

              {loading ? (
                <div className="zead-ad-card rounded-2xl p-10 text-center text-sm text-zead-muted">
                  Loading uploaded ads...
                </div>
              ) : visibleAds.length === 0 ? (
                <div className="zead-ad-card rounded-2xl p-10 text-center">
                  <p className="text-sm text-zead-muted">No ads found in this view.</p>
                  <button
                    type="button"
                    onClick={() => setActiveTab('add')}
                    className="zead-upload-submit mt-4 cursor-pointer rounded-xl px-5 py-2.5 text-xs font-semibold text-white"
                  >
                    + Add New Ad
                  </button>
                </div>
              ) : viewMode === 'list' ? (
                <div className="zead-list-shell overflow-hidden rounded-2xl">
                  <div className="zead-list-header hidden grid-cols-12 gap-4 px-5 py-3 text-[11px] font-semibold uppercase tracking-wider text-zead-muted md:grid">
                    <div className="col-span-4">Advertisement</div>
                    <div className="col-span-2">Duration</div>
                    <div className="col-span-2">Certificate</div>
                    <div className="col-span-1">Status</div>
                    <div className="col-span-3 text-right">Actions</div>
                  </div>

                  <div>
                    {visibleAds.map((ad) => (
                      <div
                        key={ad.id}
                        onClick={() => navigate(`${portalBasePath}/ads/${ad.id}/theatres`)}
                        className="zead-list-row grid cursor-pointer grid-cols-1 items-center gap-4 px-5 py-4 md:grid-cols-12"
                      >
                        <div className="flex min-w-0 items-center gap-3.5 md:col-span-4">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setActiveVideoModal(ad);
                            }}
                            className="flex h-12 w-16 shrink-0 cursor-pointer items-center justify-center overflow-hidden rounded-lg border border-zead-ring bg-zead-bg transition hover:border-zead-blue"
                            title="Preview MP4 Ad"
                          >
                            {ad.adFile?.url ? (
                              <video
                                src={ad.adFile.url}
                                muted
                                className="h-full w-full object-cover"
                              />
                            ) : (
                              <img src="/zead-icon.svg" alt="ZEAD" className="h-7 w-7 opacity-85" />
                            )}
                          </button>
                          <div className="min-w-0">
                            <div className="truncate text-sm font-bold text-zead-text hover:text-zead-blue">
                              {ad.title}
                            </div>
                            <div className="truncate text-xs text-zead-muted">{ad.description}</div>
                            <div className="mt-0.5 truncate text-[11px] text-zead-muted/80">
                              {ad.adFile?.originalName} • {formatBytes(ad.adFile?.size)}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 md:col-span-2 md:flex-col md:items-start md:gap-1">
                          <span className="rounded-md border border-zead-gold/40 bg-zead-bg px-2 py-0.5 text-xs font-semibold text-zead-gold">
                            {ad.duration}
                          </span>
                          <span className="text-[11px] text-zead-muted">
                            {formatDate(ad.createdAt)}
                          </span>
                        </div>

                        <div
                          className="flex min-w-0 items-center gap-2 md:col-span-2"
                          onClick={(e) => e.stopPropagation()}
                        >
                          {ad.certificateFile?.isImage && ad.certificateFile?.url ? (
                            <img
                              src={ad.certificateFile.url}
                              alt="Certificate"
                              className="h-8 w-8 shrink-0 rounded border border-zead-gold/35 object-cover"
                            />
                          ) : (
                            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded border border-zead-gold/35 bg-zead-bg text-[9px] font-bold text-zead-gold">
                              CERT
                            </span>
                          )}
                          <div className="min-w-0 flex-1">
                            <div className="truncate text-xs font-medium text-zead-text">
                              {ad.certificateFile?.originalName || 'Certificate'}
                            </div>
                            {ad.certificateFile?.url && (
                              <button
                                type="button"
                                onClick={() => setActiveCertificateModal(ad)}
                                className="cursor-pointer text-[11px] font-semibold text-zead-gold hover:underline"
                              >
                                View
                              </button>
                            )}
                          </div>
                        </div>

                        <div className="md:col-span-1">
                          <span
                            className={`inline-block whitespace-nowrap rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                              ad.status === 'Approved'
                                ? 'border border-emerald-500/35 bg-emerald-500/15 text-emerald-700'
                                : 'border border-zead-blue/40 bg-zead-blue/15 text-blue-700'
                            }`}
                          >
                            {ad.status === 'Approved' ? 'Approved' : 'Pending'}
                          </span>
                        </div>

                        <div
                          className="flex flex-wrap items-center justify-end gap-2 text-xs md:col-span-3"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <button
                            type="button"
                            onClick={() => navigate(`${portalBasePath}/ads/${ad.id}/theatres`)}
                            className="cursor-pointer rounded-lg border border-zead-gold/45 bg-zead-gold/10 px-2.5 py-1 text-[11px] font-semibold text-zead-gold transition hover:bg-zead-gold/20"
                          >
                            Select Theatres{dealCountByAd[ad.id] ? ` (${dealCountByAd[ad.id]})` : ''}
                          </button>

                          <button
                            type="button"
                            onClick={() => setActiveVideoModal(ad)}
                            className="cursor-pointer rounded-lg border border-zead-blue/45 bg-zead-blue/15 px-2.5 py-1 text-[11px] font-semibold text-blue-700 transition hover:bg-zead-blue/25"
                          >
                            Play
                          </button>

                          {confirmDeleteId === ad.id ? (
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => handleDeleteAd(ad.id)}
                                className="cursor-pointer font-semibold text-red-400 hover:underline"
                              >
                                Confirm
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(null)}
                                className="cursor-pointer text-zead-muted hover:text-zead-text"
                              >
                                Cancel
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(ad.id)}
                              className="cursor-pointer font-semibold text-red-600/85 hover:text-red-700"
                            >
                              Delete
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
                  {visibleAds.map((ad) => (
                    <article
                      key={ad.id}
                      onClick={() => navigate(`${portalBasePath}/ads/${ad.id}/theatres`)}
                      className="zead-ad-card flex cursor-pointer flex-col overflow-hidden rounded-2xl"
                    >
                      <div
                        className="zead-video-stage relative flex h-48 items-center justify-center"
                        onClick={(e) => e.stopPropagation()}
                      >
                        {ad.adFile?.url ? (
                          <video
                            src={ad.adFile.url}
                            controls
                            className="h-full w-full bg-black object-contain"
                          />
                        ) : (
                          <div className="flex flex-col items-center gap-2 px-4 text-center">
                            <img src="/zead-icon.svg" alt="ZEAD" className="h-11 w-11 opacity-85" />
                            <span className="text-xs font-semibold text-zead-text">
                              {ad.adFile?.originalName || 'campaign-video.mp4'}
                            </span>
                            <span className="text-[11px] text-zead-muted">
                              MP4 • {formatBytes(ad.adFile?.size)}
                            </span>
                          </div>
                        )}

                        <span className="absolute right-3 top-3 rounded-md border border-zead-gold/45 bg-zead-bg/85 px-2.5 py-0.5 text-[11px] font-semibold text-zead-gold">
                          {ad.duration}
                        </span>
                      </div>

                      <div className="flex flex-1 flex-col justify-between p-5">
                        <div>
                          <div className="mb-2 flex items-center justify-between gap-2">
                            <span
                              className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                                ad.status === 'Approved'
                                  ? 'border border-emerald-500/35 bg-emerald-500/15 text-emerald-700'
                                  : 'border border-zead-blue/40 bg-zead-blue/15 text-blue-700'
                              }`}
                            >
                              {ad.status}
                            </span>
                            <span className="text-[11px] text-zead-muted">
                              {formatDate(ad.createdAt)}
                            </span>
                          </div>

                          <h3 className="text-lg font-bold text-zead-text">{ad.title}</h3>
                          <p className="mt-1.5 text-xs leading-relaxed text-zead-muted">
                            {ad.description}
                          </p>
                        </div>

                        <div
                          className="mt-4 space-y-3 border-t border-zead-ring/80 pt-3.5"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <div className="flex items-center justify-between gap-3 rounded-xl border border-zead-ring bg-zead-bg/65 px-3 py-2.5">
                            <div className="flex min-w-0 items-center gap-2.5">
                              {ad.certificateFile?.isImage && ad.certificateFile?.url ? (
                                <img
                                  src={ad.certificateFile.url}
                                  alt="Certificate thumbnail"
                                  className="h-9 w-9 shrink-0 rounded-md border border-zead-gold/40 object-cover"
                                />
                              ) : (
                                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-zead-gold/35 bg-zead-elevated text-[10px] font-bold text-zead-gold">
                                  CERT
                                </span>
                              )}
                              <div className="min-w-0">
                                <div className="truncate text-xs font-semibold text-zead-text">
                                  {ad.certificateFile?.originalName || 'Certificate'}
                                </div>
                                <div className="text-[11px] text-zead-muted">
                                  {ad.certificateFile?.isImage ? 'Certificate Photo' : 'Certificate File'} •{' '}
                                  {formatBytes(ad.certificateFile?.size)}
                                </div>
                              </div>
                            </div>

                            {ad.certificateFile?.url && (
                              <button
                                type="button"
                                onClick={() => setActiveCertificateModal(ad)}
                                className="shrink-0 cursor-pointer rounded-lg border border-zead-gold/40 px-2.5 py-1.5 text-[11px] font-semibold text-zead-gold transition hover:bg-zead-gold/15"
                              >
                                View
                              </button>
                            )}
                          </div>

                          <button
                            type="button"
                            onClick={() => navigate(`${portalBasePath}/ads/${ad.id}/theatres`)}
                            className="w-full cursor-pointer rounded-xl border border-zead-gold/45 bg-zead-gold/10 py-2 text-xs font-semibold text-zead-gold transition hover:bg-zead-gold/20"
                          >
                            Select Theatres & Place Bid
                            {dealCountByAd[ad.id] ? ` (${dealCountByAd[ad.id]} active)` : ''}
                          </button>

                          <div className="flex items-center justify-between text-[11px] text-zead-muted">
                            <span className="truncate">
                              Video: <span className="text-zead-text">{ad.adFile?.originalName}</span>
                            </span>

                            {confirmDeleteId === ad.id ? (
                              <div className="flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => handleDeleteAd(ad.id)}
                                  className="cursor-pointer font-semibold text-red-400 hover:underline"
                                >
                                  Confirm Delete
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteId(null)}
                                  className="cursor-pointer text-zead-muted hover:text-zead-text"
                                >
                                  Cancel
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(ad.id)}
                                className="cursor-pointer font-semibold text-red-600/85 hover:text-red-700"
                              >
                                Delete
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </section>
          )}
        </main>
      </div>

      {/* Deal & Bid Full Details Modal */}
      {activeDeal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-sm"
          onClick={() => setActiveDealId(null)}
        >
          <div
            className="zead-ad-panel flex max-h-[90vh] w-full max-w-3xl flex-col rounded-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex shrink-0 flex-wrap items-start justify-between gap-4 border-b border-zead-ring px-6 pb-4 pt-6">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${dealStatusBadge(
                      activeDeal.status
                    )}`}
                  >
                    {activeDeal.status}
                  </span>
                  <span className="font-mono text-[11px] text-zead-muted">
                    Deal ID: {activeDeal.id}
                  </span>
                </div>
                <h3 className="mt-2 text-lg font-bold text-zead-text">{activeDeal.adTitle}</h3>
                <p className="text-xs text-zead-gold">
                  {activeDeal.theatreName} •{' '}
                  <span className="text-zead-muted">{activeDeal.theatreLocation}</span>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveDealId(null)}
                className="cursor-pointer rounded-lg border border-zead-ring px-3 py-1.5 text-xs font-semibold text-zead-muted hover:text-zead-text"
              >
                Close
              </button>
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto px-6 pb-6">
            {/* Dates & Key Metadata */}
            {(() => {
              const decisionMeta = getDealDecisionMeta(activeDeal);
              return (
                <div className="mt-4 grid gap-3 sm:grid-cols-3">
                  <div className="rounded-xl border border-zead-ring bg-zead-bg/70 p-3">
                    <div className="text-[10px] font-semibold uppercase tracking-wider text-zead-muted">
                      Date of Bid
                    </div>
                    <div className="mt-1 text-xs font-semibold text-zead-text">
                      {formatDateTime(activeDeal.createdAt)}
                    </div>
                  </div>
                  <div className="rounded-xl border border-zead-ring bg-zead-bg/70 p-3">
                    <div className="text-[10px] font-semibold uppercase tracking-wider text-zead-muted">
                      {decisionMeta.label}
                    </div>
                    <div
                      className={`mt-1 text-xs font-semibold ${
                        activeDeal.status === 'Accepted'
                          ? 'text-emerald-700'
                          : activeDeal.status === 'Rejected'
                            ? 'text-red-700'
                            : 'text-zead-gold'
                      }`}
                    >
                      {decisionMeta.value}
                    </div>
                  </div>
                  <div className="rounded-xl border border-zead-ring bg-zead-bg/70 p-3">
                    <div className="text-[10px] font-semibold uppercase tracking-wider text-zead-muted">
                      Last Updated
                    </div>
                    <div className="mt-1 text-xs font-semibold text-zead-text">
                      {formatDateTime(activeDeal.updatedAt || activeDeal.createdAt)}
                    </div>
                  </div>
                </div>
              );
            })()}

            {/* Campaign & Theatre Details */}
            <div className="mt-4 rounded-xl border border-zead-ring bg-zead-bg/55 p-4 text-xs">
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <span className="text-zead-muted">Selected Screens: </span>
                  <span className="font-semibold text-zead-text">
                    {activeDeal.selectedScreens?.length
                      ? activeDeal.selectedScreens.join(', ')
                      : `${activeDeal.theatreScreens} screens`}
                  </span>
                </div>
                <div>
                  <span className="text-zead-muted">Ad Duration: </span>
                  <span className="font-semibold text-zead-gold">{activeDeal.adDuration || '—'}</span>
                </div>
                <div>
                  <span className="text-zead-muted">Advertiser: </span>
                  <span className="font-semibold text-zead-text">
                    {activeDeal.advertiserEmail || '—'}
                  </span>
                </div>
                <div>
                  <span className="text-zead-muted">Schedule Note: </span>
                  <span className="font-semibold text-zead-text">
                    {activeDeal.scheduleNote || '—'}
                  </span>
                </div>
              </div>

              {activeDeal.adDescription && (
                <p className="mt-3 border-t border-zead-ring/60 pt-2.5 leading-relaxed text-zead-muted">
                  {activeDeal.adDescription}
                </p>
              )}

              <div className="mt-3 flex flex-wrap gap-2">
                {activeDeal.adFile?.originalName && (
                  <button
                    type="button"
                    onClick={() =>
                      setActiveVideoModal({
                        title: activeDeal.adTitle,
                        duration: activeDeal.adDuration,
                        description: activeDeal.adDescription,
                        adFile: activeDeal.adFile
                      })
                    }
                    className="cursor-pointer rounded-lg border border-zead-blue/45 bg-zead-blue/15 px-3 py-1.5 text-[11px] font-semibold text-blue-700 transition hover:bg-zead-blue/25"
                  >
                    Play Ad MP4 ({activeDeal.adFile.originalName})
                  </button>
                )}
                {activeDeal.certificateFile?.url ? (
                  <button
                    type="button"
                    onClick={() =>
                      setActiveCertificateModal({
                        title: activeDeal.adTitle,
                        certificateFile: activeDeal.certificateFile
                      })
                    }
                    className="cursor-pointer rounded-lg border border-zead-gold/45 bg-zead-gold/10 px-3 py-1.5 text-[11px] font-semibold text-zead-gold transition hover:bg-zead-gold/20"
                  >
                    View Certificate ({activeDeal.certificateFile.originalName})
                  </button>
                ) : activeDeal.certificateFile?.originalName ? (
                  <span className="rounded-lg border border-zead-ring bg-zead-bg px-3 py-1.5 text-[11px] text-zead-muted">
                    Cert: {activeDeal.certificateFile.originalName}
                  </span>
                ) : null}
              </div>
            </div>

            {/* Pricing Summary + Per-Show Breakdown Table */}
            <div className="mt-4 grid grid-cols-2 gap-2.5 rounded-xl border border-zead-ring bg-zead-bg/70 p-3.5 text-center sm:grid-cols-4">
              <div>
                <div className="text-[10px] uppercase tracking-wider text-zead-muted">Asking</div>
                <div className="mt-0.5 text-sm font-semibold text-zead-text">
                  {formatCurrency(activeDeal.basePrice)}
                </div>
              </div>
              <div>
                <div className="text-[10px] uppercase tracking-wider text-zead-muted">Your Bid</div>
                <div className="mt-0.5 text-sm font-bold text-zead-blue">
                  {formatCurrency(activeDeal.bidAmount)}
                </div>
              </div>
              <div>
                <div className="text-[10px] uppercase tracking-wider text-zead-muted">
                  Counter Bid
                </div>
                <div className="mt-0.5 text-sm font-bold text-zead-gold">
                  {activeDeal.counterAmount ? formatCurrency(activeDeal.counterAmount) : '—'}
                </div>
              </div>
              <div>
                <div className="text-[10px] uppercase tracking-wider text-zead-muted">
                  Final Agreed
                </div>
                <div className="mt-0.5 text-sm font-bold text-emerald-700">
                  {activeDeal.finalAmount ? formatCurrency(activeDeal.finalAmount) : '—'}
                </div>
              </div>
            </div>

            {Array.isArray(activeDeal.showBids) && activeDeal.showBids.length > 0 && (
              <div className="mt-4 overflow-hidden rounded-xl border border-zead-ring bg-zead-bg/60">
                <div className="border-b border-zead-ring/80 px-3.5 py-2 text-[11px] font-bold uppercase tracking-wider text-zead-muted">
                  Per-Show Pricing Breakdown
                </div>
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-zead-ring/60 bg-zead-surface/60 text-[10px] uppercase tracking-wider text-zead-muted">
                    <tr>
                      <th className="px-3.5 py-2">Show</th>
                      <th className="px-3.5 py-2">Your Bid</th>
                      <th className="px-3.5 py-2">Theatre Counter</th>
                      <th className="px-3.5 py-2 text-right">Agreed / Latest</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zead-ring/50">
                    {activeDeal.showBids.map((sb) => {
                      const latestRate =
                        activeDeal.status === 'Accepted'
                          ? sb.counterAmount ?? sb.amount
                          : sb.counterAmount ?? sb.amount;
                      return (
                        <tr key={sb.id || sb.label}>
                          <td className="px-3.5 py-2 font-medium text-zead-text">
                            {sb.label}{' '}
                            {sb.time && (
                              <span className="text-[11px] text-zead-muted">({sb.time})</span>
                            )}
                          </td>
                          <td className="px-3.5 py-2 font-semibold text-blue-700">
                            {formatCurrency(sb.amount)}
                          </td>
                          <td className="px-3.5 py-2 font-semibold text-zead-gold">
                            {sb.counterAmount != null ? formatCurrency(sb.counterAmount) : '—'}
                          </td>
                          <td className="px-3.5 py-2 text-right font-bold text-emerald-700">
                            {formatCurrency(latestRate)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}

            {/* Full Bid Activity & Interactive Negotiation Chat */}
            <BidChatThread
              deal={activeDeal}
              viewerRole="Advertiser"
              onSendMessageOrBid={(d, payload) => handleAdvertiserBid(d, payload)}
              onAcceptCounter={(d) => handleAdvertiserBid(d, { acceptCounter: true })}
            />
            </div>
          </div>
        </div>
      )}

      {/* Video Preview Modal */}
      {activeVideoModal && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-sm"
          onClick={() => setActiveVideoModal(null)}
        >
          <div
            className="zead-ad-panel w-full max-w-2xl rounded-2xl p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-center justify-between gap-4">
              <div>
                <h3 className="text-base font-bold text-zead-text">
                  {activeVideoModal.title}
                </h3>
                <p className="text-xs text-zead-muted">
                  {activeVideoModal.adFile?.originalName} • Duration {activeVideoModal.duration}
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
              <div className="flex h-56 flex-col items-center justify-center rounded-xl border border-zead-ring bg-zead-bg text-center">
                <img src="/zead-icon.svg" alt="ZEAD" className="mb-2 h-12 w-12 opacity-85" />
                <div className="text-sm font-semibold text-zead-text">
                  {activeVideoModal.adFile?.originalName}
                </div>
                <div className="mt-1 text-xs text-zead-muted">
                  Sample seeded ad metadata ({formatBytes(activeVideoModal.adFile?.size)}) — upload a new MP4 file to play video directly.
                </div>
              </div>
            )}

            {activeVideoModal.description && (
              <p className="mt-4 text-xs leading-relaxed text-zead-muted">
                {activeVideoModal.description}
              </p>
            )}
          </div>
        </div>
      )}

      {/* Certificate Viewer Modal */}
      {activeCertificateModal && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-sm"
          onClick={() => setActiveCertificateModal(null)}
        >
          <div
            className="zead-ad-panel w-full max-w-lg rounded-2xl p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-zead-text">
                  {activeCertificateModal.title} — Certificate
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
                  Document file attached:{' '}
                  <span className="font-semibold text-zead-text">
                    {activeCertificateModal.certificateFile?.originalName}
                  </span>
                </p>
                <a
                  href={activeCertificateModal.certificateFile?.url}
                  target="_blank"
                  rel="noreferrer"
                  className="zead-upload-submit mt-4 inline-block rounded-xl px-5 py-2.5 text-xs font-semibold text-white"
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
