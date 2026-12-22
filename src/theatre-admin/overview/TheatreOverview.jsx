import { useMemo, useState } from 'react';
import {
  BOOKING_CHANNELS,
  getSaleTicketCount,
  readPosSales
} from '../../api/ticketSalesStore';
import { formatCurrency, formatDate } from '../../api/zeadApi';

const CHART_PALETTE = [
  '#e11d48',
  '#f97316',
  '#2563eb',
  '#10b981',
  '#f59e0b',
  '#7c3aed',
  '#0891b2'
];

const CHANNEL_COLOR_MAP = {
  BookMyShow: '#e11d48',
  District: '#10b981',
  'Counter POS': '#f59e0b'
};

const SEAT_STATUS_META = [
  { key: 'BookMyShow', label: 'BookMyShow', swatchClass: 'bg-rose-500 border border-rose-600' },
  { key: 'District', label: 'District', swatchClass: 'bg-violet-500 border border-violet-600' },
  { key: 'Counter POS', label: 'Counter POS', swatchClass: 'bg-amber-500 border border-amber-600' },
  { key: 'Left', label: 'Left', swatchClass: 'bg-white border border-slate-400' },
  { key: 'Held', label: 'Held', swatchClass: 'bg-slate-200 border border-slate-400' }
];

const DEFAULT_FALLBACK_ROWS = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J'].map((label) => ({
  label,
  tierName: 'STANDARD',
  cells: [
    '01', '02', '03', '04',
    null,
    '05', '06', '07', '08', '09', '10', '11',
    null,
    '12', '13', '14', '15'
  ]
}));

function deterministicSeatState(screenIdx, rowIdx, colIdx) {
  const hash = (screenIdx * 97 + rowIdx * 31 + colIdx * 17 + rowIdx * colIdx * 7) % 100;
  if (hash < 6) return 'Held';
  if (hash < 27) return 'BookMyShow';
  if (hash < 38) return 'District';
  if (hash < 49) return 'Counter POS';
  return 'Left';
}

function getSeatVisual(status, isHovered) {
  const ring = isHovered ? 'ring-2 ring-zead-blue scale-110 z-10' : '';
  if (status === 'BookMyShow') {
    return { className: `bg-rose-500 border border-rose-600 text-white ${ring}` };
  }
  if (status === 'District') {
    return { className: `bg-violet-500 border border-violet-600 text-white ${ring}` };
  }
  if (status === 'Counter POS') {
    return { className: `bg-amber-500 border border-amber-600 text-white ${ring}` };
  }
  if (status === 'Held') {
    return { className: `bg-slate-200 border border-slate-400 text-slate-700 ${ring}` };
  }
  return { className: `bg-white border border-slate-300 text-slate-600 hover:border-slate-500 ${ring}` };
}

function formatCompactInr(amount) {
  const num = Number(amount || 0);
  if (num >= 100000) {
    return `₹${(num / 100000).toFixed(1)}L`;
  }
  return formatCurrency(num);
}

function DonutChart({
  segments,
  centerCaption,
  centerValue,
  hoveredIndex,
  onHoverIndex,
  formatHoveredValue
}) {
  const size = 168;
  const strokeWidth = 24;
  const radius = (size - strokeWidth - 14) / 2;
  const circumference = 2 * Math.PI * radius;
  const total = segments.reduce((sum, seg) => sum + Number(seg.value || 0), 0);

  let cumulativeOffset = 0;
  const computedArcs = segments.map((seg, idx) => {
    const frac = total > 0 ? Number(seg.value || 0) / total : 0;
    const dashLength = frac * circumference;
    const gap = segments.length > 1 ? 2.5 : 0;
    const visibleDash = Math.max(0, dashLength - gap);
    const dashOffset = -cumulativeOffset;
    cumulativeOffset += dashLength;
    return { seg, idx, frac, visibleDash, dashOffset };
  });

  // Render hovered slice last so its expanded stroke paints cleanly above neighbors
  const orderedArcs =
    hoveredIndex !== null && hoveredIndex !== undefined
      ? [
          ...computedArcs.filter((a) => a.idx !== hoveredIndex),
          ...computedArcs.filter((a) => a.idx === hoveredIndex)
        ]
      : computedArcs;

  const activeSegment =
    hoveredIndex !== null && hoveredIndex !== undefined ? segments[hoveredIndex] || null : null;

  return (
    <div
      className="relative flex h-[168px] w-[168px] shrink-0 items-center justify-center"
      onMouseLeave={() => onHoverIndex?.(null)}
    >
      <svg viewBox={`0 0 ${size} ${size}`} className="h-full w-full -rotate-90 overflow-visible">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="transparent"
          stroke="#e2e8f0"
          strokeWidth={strokeWidth}
        />
        {total > 0 &&
          orderedArcs.map(({ seg, idx, frac, visibleDash, dashOffset }) => {
            if (frac <= 0) return null;
            const isHovered = hoveredIndex === idx;
            const hasHover = hoveredIndex !== null && hoveredIndex !== undefined;

            return (
              <circle
                key={`${seg.label}-${idx}`}
                cx={size / 2}
                cy={size / 2}
                r={radius}
                fill="transparent"
                stroke={seg.color}
                strokeWidth={isHovered ? strokeWidth + 7 : strokeWidth}
                strokeDasharray={`${visibleDash} ${circumference}`}
                strokeDashoffset={dashOffset}
                onMouseEnter={() => onHoverIndex?.(idx)}
                style={{
                  cursor: 'pointer',
                  opacity: hasHover && !isHovered ? 0.28 : 1,
                  filter: isHovered ? `drop-shadow(0 0 8px ${seg.color}88)` : 'none',
                  transition: 'stroke-width 180ms ease, opacity 180ms ease, filter 180ms ease'
                }}
              />
            );
          })}
      </svg>
      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-6 text-center">
        <span
          className="max-w-full truncate text-[9px] font-bold uppercase tracking-[0.12em]"
          style={{ color: activeSegment ? activeSegment.color : '#1e293b' }}
        >
          {activeSegment ? activeSegment.label : centerCaption}
        </span>
        <span className="mt-0.5 text-base font-extrabold text-zead-text">
          {activeSegment && formatHoveredValue
            ? formatHoveredValue(activeSegment)
            : centerValue}
        </span>
        {activeSegment && (
          <span className="mt-0.5 rounded-full bg-zead-elevated px-1.5 py-0.5 text-[9px] font-bold text-zead-text">
            {activeSegment.share}%
          </span>
        )}
      </div>
    </div>
  );
}

export default function TheatreOverview({
  activeTheatre,
  currentUser,
  screens,
  shows,
  layouts = {},
  moviesSummary,
  onNavigateTab
}) {
  const posStorageKey = `zead_pos_sales_${currentUser?.id || activeTheatre.id}`;
  const [hoveredMovieIdx, setHoveredMovieIdx] = useState(null);
  const [hoveredChannelIdx, setHoveredChannelIdx] = useState(null);

  const screenTabs = useMemo(
    () =>
      screens.length > 0
        ? screens
        : [
            { name: 'Screen 1', format: '4K Atmos', seats: 150, shows: {} },
            { name: 'Screen 2', format: '2K Dolby', seats: 120, shows: {} }
          ],
    [screens]
  );

  const [selectedMapScreen, setSelectedMapScreen] = useState(() => screenTabs[0]?.name || 'Screen 1');
  const [selectedMapShowId, setSelectedMapShowId] = useState('');
  const [hoveredSeatInfo, setHoveredSeatInfo] = useState(null);

  const activeMapScreen = useMemo(
    () => screenTabs.find((s) => s.name === selectedMapScreen) || screenTabs[0],
    [screenTabs, selectedMapScreen]
  );
  const activeMapScreenIdx = Math.max(
    0,
    screenTabs.findIndex((s) => s.name === activeMapScreen?.name)
  );

  const activeMapScreenShows = useMemo(() => {
    if (!activeMapScreen) return [];
    const firstName = screenTabs[0]?.name || '';
    const matching = shows.filter((s) =>
      s.screenName ? s.screenName === activeMapScreen.name : activeMapScreen.name === firstName
    );
    return matching.length > 0
      ? matching
      : [{ id: 'sample-show', label: 'Evening Show', time: '6:15 PM' }];
  }, [activeMapScreen, shows, screenTabs]);

  const activeMapShow = useMemo(
    () =>
      activeMapScreenShows.find((s) => s.id === selectedMapShowId) || activeMapScreenShows[0],
    [activeMapScreenShows, selectedMapShowId]
  );

  const posSummary = useMemo(() => {
    const sales = readPosSales(posStorageKey, {
      theatreName: activeTheatre.name,
      screens,
      shows,
      moviesSummary
    });
    const totalTicketsSold = sales.reduce((sum, s) => sum + getSaleTicketCount(s), 0);
    const totalRevenue = sales.reduce((sum, s) => sum + Number(s.total || 0), 0);
    const ticketsOnlyRevenue = sales.reduce((sum, s) => sum + Number(s.ticketsTotal || 0), 0);

    // Revenue grouped by movie
    const revenueByMovieMap = new Map();
    for (const sale of sales) {
      const movieTitle = sale.movieTitle || 'Unassigned Movie';
      const prev = revenueByMovieMap.get(movieTitle) || { revenue: 0, tickets: 0 };
      revenueByMovieMap.set(movieTitle, {
        revenue: prev.revenue + Number(sale.total || 0),
        tickets: prev.tickets + getSaleTicketCount(sale)
      });
    }

    const movieRows = Array.from(revenueByMovieMap.entries())
      .map(([title, stats]) => ({
        label: title,
        value: stats.revenue,
        tickets: stats.tickets,
        share: totalRevenue > 0 ? Math.round((stats.revenue / totalRevenue) * 100) : 0
      }))
      .sort((a, b) => b.value - a.value)
      .map((item, idx) => ({
        ...item,
        color: CHART_PALETTE[idx % CHART_PALETTE.length]
      }));

    // Tickets grouped by booking channel (BookMyShow, District, Counter POS)
    const channelMap = new Map(BOOKING_CHANNELS.map((ch) => [ch, { tickets: 0, revenue: 0 }]));
    for (const sale of sales) {
      const ch = sale.bookingChannel || 'Counter POS';
      const prev = channelMap.get(ch) || { tickets: 0, revenue: 0 };
      channelMap.set(ch, {
        tickets: prev.tickets + getSaleTicketCount(sale),
        revenue: prev.revenue + Number(sale.total || 0)
      });
    }

    const channelRows = Array.from(channelMap.entries())
      .map(([channel, stats], idx) => ({
        label: channel,
        value: stats.tickets,
        revenue: stats.revenue,
        share: totalTicketsSold > 0 ? Math.round((stats.tickets / totalTicketsSold) * 100) : 0,
        color: CHANNEL_COLOR_MAP[channel] || CHART_PALETTE[idx % CHART_PALETTE.length]
      }))
      .sort((a, b) => b.value - a.value);

    const topChannel =
      channelRows[0] && channelRows[0].value > 0 ? channelRows[0] : null;

    return {
      sales,
      totalOrders: sales.length,
      totalTicketsSold,
      totalRevenue,
      ticketsOnlyRevenue,
      movieRows,
      channelRows,
      topChannel
    };
  }, [posStorageKey, activeTheatre.name, screens, shows, moviesSummary]);

  // Build seat map grid + booking app status per seat for the selected screen
  const seatMapData = useMemo(() => {
    const screenLayout = activeMapScreen ? layouts?.[activeMapScreen.name] : null;
    const rawSections = screenLayout?.tiers?.length
      ? screenLayout.tiers
          .map((tier) => ({
            name: tier.name || 'STANDARD',
            price: tier.price ?? 0,
            rows: (tier.rows || []).filter((r) => (r.cells || []).some(Boolean))
          }))
          .filter((sec) => sec.rows.length > 0)
      : [
          {
            name: 'BALCONY • LOUNGE',
            price: 350,
            rows: DEFAULT_FALLBACK_ROWS.slice(0, 3)
          },
          {
            name: 'MAIN AUDITORIUM',
            price: 220,
            rows: DEFAULT_FALLBACK_ROWS.slice(3)
          }
        ];

    const maxCols = Math.max(
      1,
      ...rawSections.flatMap((sec) => sec.rows.map((r) => (r.cells || []).length))
    );

    // Collect real Counter POS seat-level bookings for this screen & show
    const realSeatChannel = new Map();
    for (const sale of posSummary.sales) {
      if (sale.screenName !== activeMapScreen?.name) continue;
      if (activeMapShow?.id && sale.showId && sale.showId !== activeMapShow.id && !sale.isSample) {
        continue;
      }
      const channel = sale.bookingChannel || 'Counter POS';
      for (const seat of sale.seats || []) {
        if (seat.seatKey) realSeatChannel.set(seat.seatKey, channel);
        if (seat.label) realSeatChannel.set(seat.label, channel);
      }
    }

    const counts = {
      BookMyShow: 0,
      District: 0,
      'Counter POS': 0,
      Left: 0,
      Held: 0
    };

    let globalRowIdx = 0;
    const sections = rawSections.map((sec) => {
      const rows = sec.rows.map((row) => {
        const rIdx = globalRowIdx;
        globalRowIdx += 1;
        const paddedCells = Array.from({ length: maxCols }, (_, cIdx) => {
          const cell = row.cells?.[cIdx] ?? null;
          if (!cell) return null;
          const seatKey = `${sec.name}-${row.label}-${cell}`;
          const seatShort = `${row.label}${cell}`;
          const status =
            realSeatChannel.get(seatKey) ||
            realSeatChannel.get(seatShort) ||
            deterministicSeatState(activeMapScreenIdx, rIdx, cIdx);
          counts[status] = (counts[status] || 0) + 1;
          return {
            key: `${seatKey}-${cIdx}`,
            seatCode: seatShort,
            tierName: sec.name,
            status
          };
        });
        return { label: row.label, cells: paddedCells };
      });
      return { name: sec.name, price: sec.price, rows };
    });

    const configuredMovie =
      (activeMapShow && activeMapScreen?.shows?.[activeMapShow.id]) ||
      moviesSummary[activeMapScreenIdx % Math.max(1, moviesSummary.length)]?.title ||
      posSummary.movieRows[activeMapScreenIdx % Math.max(1, posSummary.movieRows.length)]?.label ||
      'Feature Show';

    return { sections, counts, movieTitle: configuredMovie };
  }, [activeMapScreen, activeMapScreenIdx, activeMapShow, layouts, posSummary, moviesSummary]);

  return (
    <div className="space-y-6">
      {/* Hero Summary Banner */}
      <section className="zead-theatre-card rounded-2xl p-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full border border-zead-gold/45 bg-zead-gold/10 px-3 py-0.5 text-[11px] font-semibold text-zead-gold">
                {activeTheatre.location || 'Theatre Venue'}
              </span>
              {currentUser?.id && (
                <span className="rounded-full border border-zead-ring bg-zead-bg px-2.5 py-0.5 font-mono text-[10px] text-zead-muted">
                  ID: {currentUser.id}
                </span>
              )}
              <span
                className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${
                  currentUser?.hasGapHardware
                    ? 'border border-emerald-500/40 bg-emerald-500/10 text-emerald-700'
                    : 'border border-zead-ring bg-zead-bg text-zead-muted'
                }`}
              >
                {currentUser?.hasGapHardware ? 'GAP Hardware Enabled' : 'No GAP Hardware'}
              </span>
            </div>
            <h2 className="mt-2.5 text-xl font-bold text-zead-text sm:text-2xl">
              {activeTheatre.name} Operations Overview
            </h2>
            <p className="mt-1 text-xs text-zead-muted">
              Live snapshot of your {screens.length} {screens.length === 1 ? 'screen' : 'screens'},{' '}
              {shows.length} {shows.length === 1 ? 'show' : 'shows'}, Counter POS ticket sales, and box-office revenue.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => onNavigateTab('screens-shows')}
              className="zead-approve-btn cursor-pointer rounded-xl px-4 py-2 text-xs font-semibold text-white"
            >
              Screens & Shows ({screens.length})
            </button>
            <button
              type="button"
              onClick={() => onNavigateTab('counter-pos')}
              className="cursor-pointer rounded-xl border border-zead-ring bg-zead-bg px-4 py-2 text-xs font-semibold text-zead-text transition hover:border-zead-blue"
            >
              Counter POS
            </button>
            <button
              type="button"
              onClick={() => onNavigateTab('layouts')}
              className="cursor-pointer rounded-xl border border-zead-gold/50 bg-zead-gold/10 px-4 py-2 text-xs font-semibold text-zead-gold transition hover:bg-zead-gold/20"
            >
              Layouts
            </button>
            <button
              type="button"
              onClick={() => onNavigateTab('movies')}
              className="cursor-pointer rounded-xl border border-zead-ring bg-zead-bg px-4 py-2 text-xs font-semibold text-zead-text transition hover:border-zead-blue"
            >
              Movies ({moviesSummary.length})
            </button>
          </div>
        </div>
      </section>

      {/* Top KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="zead-theatre-card rounded-2xl p-5">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-zead-muted">
            Screens
          </div>
          <div className="mt-2 text-2xl font-bold text-zead-text">{screens.length} Screens</div>
          <div className="mt-1 text-xs text-zead-muted">
            {moviesSummary.length} {moviesSummary.length === 1 ? 'movie' : 'movies'} in library
          </div>
        </div>

        <div className="zead-theatre-card rounded-2xl p-5">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-zead-muted">
            Total Tickets Sold
          </div>
          <div className="mt-2 text-2xl font-bold text-blue-700">
            {posSummary.totalTicketsSold}
          </div>
          <div className="mt-1 text-xs text-zead-muted">
            Across {posSummary.totalOrders} counter {posSummary.totalOrders === 1 ? 'order' : 'orders'}
          </div>
        </div>

        <div className="zead-theatre-card rounded-2xl p-5">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-zead-muted">
            Total Revenue
          </div>
          <div className="mt-2 text-2xl font-bold text-emerald-700">
            {formatCurrency(posSummary.totalRevenue)}
          </div>
          <div className="mt-1 text-xs text-zead-muted">
            Tickets: {formatCurrency(posSummary.ticketsOnlyRevenue)}
          </div>
        </div>

        <div className="zead-theatre-card rounded-2xl p-5">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-zead-muted">
            Total Shows
          </div>
          <div className="mt-2 text-2xl font-bold text-zead-gold">
            {shows.length} {shows.length === 1 ? 'Show' : 'Shows'}
          </div>
          <div className="mt-1 text-xs text-zead-muted">
            Configured across {screens.length} {screens.length === 1 ? 'screen' : 'screens'}
          </div>
        </div>
      </div>

      {/* Multi-App Ticket & Movie Revenue Trend Analysis (Donut Charts) */}
      <div className="grid gap-5 lg:grid-cols-12">
        {/* Left: Revenue by Movie */}
        <section className="zead-theatre-card rounded-2xl p-6 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-3">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-rose-500/25 bg-rose-500/10 text-rose-600">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" className="h-4 w-4">
                  <rect x="3" y="4" width="18" height="16" rx="2" />
                  <path d="M7 4v16M17 4v16M3 10h4M17 10h4M3 14h4M17 14h4" />
                </svg>
              </span>
              <div>
                <h3 className="text-sm font-bold text-zead-text">Revenue by Movie</h3>
                <p className="text-xs text-zead-muted">
                  Share of total revenue across Counter POS, BookMyShow &amp; District
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onNavigateTab('counter-pos')}
              className="cursor-pointer text-xs font-semibold text-blue-700 hover:underline"
            >
              Book Tickets →
            </button>
          </div>

          <div className="mt-6 flex flex-col items-center gap-6 sm:flex-row">
            <DonutChart
              segments={posSummary.movieRows}
              centerCaption="TOTAL"
              centerValue={formatCompactInr(posSummary.totalRevenue)}
              hoveredIndex={hoveredMovieIdx}
              onHoverIndex={setHoveredMovieIdx}
              formatHoveredValue={(seg) => formatCompactInr(seg.value)}
            />

            <div
              className="w-full flex-1 space-y-1.5"
              onMouseLeave={() => setHoveredMovieIdx(null)}
            >
              {posSummary.movieRows.length === 0 ? (
                <div className="rounded-xl border border-zead-ring bg-zead-bg/70 p-4 text-xs text-zead-muted">
                  No ticket revenue recorded yet. Book tickets via Counter POS, BookMyShow, or
                  District to view per-movie revenue trends.
                </div>
              ) : (
                posSummary.movieRows.map((item, idx) => {
                  const isHovered = hoveredMovieIdx === idx;
                  const hasHover = hoveredMovieIdx !== null;
                  return (
                    <div
                      key={item.label}
                      onMouseEnter={() => setHoveredMovieIdx(idx)}
                      className={`flex cursor-pointer items-center justify-between gap-3 rounded-xl px-2.5 py-1.5 text-xs transition-all duration-150 ${
                        isHovered
                          ? 'bg-zead-elevated ring-1 ring-zead-ring shadow-sm'
                          : hasHover
                            ? 'opacity-45'
                            : 'hover:bg-zead-bg'
                      }`}
                    >
                      <div className="flex min-w-0 flex-1 items-center gap-2.5">
                        <span
                          className={`h-2.5 w-2.5 shrink-0 rounded-full transition-transform duration-150 ${
                            isHovered ? 'scale-125' : ''
                          }`}
                          style={{ backgroundColor: item.color }}
                        />
                        <span className="truncate font-semibold text-zead-text">{item.label}</span>
                      </div>
                      <div className="flex shrink-0 items-center gap-4 tabular-nums">
                        <span className="w-9 text-right text-zead-muted">{item.share}%</span>
                        <span className="min-w-[68px] text-right font-bold text-zead-text">
                          {formatCompactInr(item.value)}
                        </span>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </section>

        {/* Right: Booking Channels (BookMyShow, District, Counter POS) */}
        <section className="zead-theatre-card rounded-2xl p-6 lg:col-span-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-3">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-blue-500/25 bg-blue-500/10 text-blue-700">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" className="h-4 w-4">
                  <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
                  <circle cx="9" cy="7" r="4" />
                  <path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" />
                </svg>
              </span>
              <div>
                <h3 className="text-sm font-bold text-zead-text">Booking Channels</h3>
                <p className="text-xs text-zead-muted">
                  Which booking app sold more tickets
                </p>
              </div>
            </div>

            {posSummary.topChannel && (
              <span className="rounded-full border border-emerald-500/35 bg-emerald-500/10 px-2.5 py-0.5 text-[10px] font-bold text-emerald-700">
                Top: {posSummary.topChannel.label}
              </span>
            )}
          </div>

          <div className="mt-6 flex flex-col items-center gap-6 sm:flex-row">
            <DonutChart
              segments={posSummary.channelRows}
              centerCaption="TICKETS"
              centerValue={String(posSummary.totalTicketsSold)}
              hoveredIndex={hoveredChannelIdx}
              onHoverIndex={setHoveredChannelIdx}
              formatHoveredValue={(seg) => `${seg.value} tix`}
            />

            <div
              className="w-full flex-1 space-y-1.5"
              onMouseLeave={() => setHoveredChannelIdx(null)}
            >
              {posSummary.channelRows.map((ch, idx) => {
                const isHovered = hoveredChannelIdx === idx;
                const hasHover = hoveredChannelIdx !== null;
                return (
                  <div
                    key={ch.label}
                    onMouseEnter={() => setHoveredChannelIdx(idx)}
                    className={`flex cursor-pointer items-center justify-between gap-2 rounded-xl px-2.5 py-1.5 text-xs transition-all duration-150 ${
                      isHovered
                        ? 'bg-zead-elevated ring-1 ring-zead-ring shadow-sm'
                        : hasHover
                          ? 'opacity-45'
                          : 'hover:bg-zead-bg'
                    }`}
                  >
                    <div className="flex min-w-0 flex-1 items-center gap-2.5">
                      <span
                        className={`h-2.5 w-2.5 shrink-0 rounded-full transition-transform duration-150 ${
                          isHovered ? 'scale-125' : ''
                        }`}
                        style={{ backgroundColor: ch.color }}
                      />
                      <span className="truncate font-semibold text-zead-text">{ch.label}</span>
                    </div>
                    <div className="flex shrink-0 items-center gap-3 tabular-nums">
                      <span className="text-[11px] text-zead-muted">{ch.value} tix</span>
                      <span className="w-9 text-right font-bold text-zead-text">{ch.share}%</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      </div>

      {/* Seat Booking Map by App (Screen 1, Screen 2 tabs on top) */}
      <section className="zead-theatre-card rounded-2xl p-6">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-zead-ring pb-4">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-rose-500/25 bg-rose-500/10 text-rose-600">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" className="h-5 w-5">
                <path d="M4 10V7a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v3" />
                <path d="M2 11a2 2 0 0 1 2 2v3h16v-3a2 2 0 0 1 4 0v5H2v-5a2 2 0 0 1 0-2Z" />
              </svg>
            </span>
            <div>
              <h3 className="text-base font-bold text-zead-text">
                {seatMapData.movieTitle} • {activeMapShow?.time || '6:15 PM'}
              </h3>
              <p className="text-xs text-zead-muted">
                {activeMapScreen?.name} • {activeMapScreen?.format || '4K Atmos'} • Seat bookings by app
              </p>
            </div>
          </div>

          {/* Screen 1, Screen 2 Tabs on Top */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-zead-ring bg-zead-bg p-1" role="tablist" aria-label="Select Screen Seat Map">
              {screenTabs.map((scr) => {
                const isSelected = scr.name === activeMapScreen?.name;
                return (
                  <button
                    key={scr.name}
                    type="button"
                    role="tab"
                    aria-selected={isSelected}
                    onClick={() => {
                      setSelectedMapScreen(scr.name);
                      setSelectedMapShowId('');
                      setHoveredSeatInfo(null);
                    }}
                    className={`cursor-pointer rounded-lg px-3.5 py-1.5 text-xs font-bold transition ${
                      isSelected
                        ? 'bg-zead-blue text-white shadow-sm'
                        : 'text-zead-muted hover:bg-white hover:text-zead-text'
                    }`}
                  >
                    {scr.name}
                  </button>
                );
              })}
            </div>

            {activeMapScreenShows.length > 1 && (
              <div className="flex flex-wrap items-center gap-1">
                {activeMapScreenShows.map((sh) => (
                  <button
                    key={sh.id}
                    type="button"
                    onClick={() => setSelectedMapShowId(sh.id)}
                    className={`cursor-pointer rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold transition ${
                      sh.id === activeMapShow?.id
                        ? 'border-zead-gold bg-zead-gold/15 text-zead-gold'
                        : 'border-zead-ring bg-white text-zead-muted hover:text-zead-text'
                    }`}
                  >
                    {sh.time}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Auditorium Seat Stage (Classic Cinema Orientation: Tiers Top -> Curved Screen Bottom) */}
        <div className="mt-5 rounded-2xl border border-zead-ring bg-zead-bg/70 p-5 sm:p-6">
          <div className="overflow-x-auto pb-2">
            <div className="mx-auto flex w-max flex-col items-stretch space-y-6">
              {seatMapData.sections.map((section) => (
                <div key={section.name} className="space-y-2.5">
                  <div className="flex items-center justify-between border-b border-zead-ring/80 pb-1.5">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-zead-gold">
                      {section.price > 0 ? `₹${section.price} ` : ''}
                      {section.name}
                    </span>
                    <span className="text-[10px] font-medium text-zead-muted">
                      {section.rows.reduce(
                        (sum, r) => sum + r.cells.filter(Boolean).length,
                        0
                      )}{' '}
                      seats
                    </span>
                  </div>

                  <div className="space-y-1.5">
                    {section.rows.map((row, rowIdx) => (
                      <div key={`${section.name}-${row.label}-${rowIdx}`} className="flex items-center gap-3">
                        <span className="w-5 shrink-0 text-right text-[11px] font-bold text-zead-muted">
                          {row.label}
                        </span>

                        <div className="flex items-center gap-1.5">
                          {row.cells.map((seat, cellIdx) => {
                            if (!seat) {
                              return <span key={`gap-${cellIdx}`} className="h-6 w-6 shrink-0" />;
                            }
                            const isHovered = hoveredSeatInfo?.key === seat.key;
                            const visual = getSeatVisual(seat.status, isHovered);
                            return (
                              <button
                                key={seat.key}
                                type="button"
                                onMouseEnter={() => setHoveredSeatInfo(seat)}
                                onMouseLeave={() => setHoveredSeatInfo(null)}
                                title={`${seat.seatCode} • ${seat.status}`}
                                style={visual.style}
                                className={`relative h-6 w-6 shrink-0 cursor-pointer rounded-t-[7px] rounded-b-[3px] transition-all duration-150 ${visual.className}`}
                              />
                            );
                          })}
                        </div>

                        <span className="w-5 shrink-0 text-left text-[11px] font-bold text-zead-muted">
                          {row.label}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Hover Seat Indicator + Legend Bar */}
          <div className="mt-6 flex flex-wrap items-center justify-between gap-4 border-t border-zead-ring pt-4">
            <div className="flex flex-wrap items-center gap-4 text-xs">
              {SEAT_STATUS_META.map((item) => (
                <div key={item.key} className="flex items-center gap-2">
                  <span
                    className={`inline-block h-4 w-4 rounded-t-[5px] rounded-b-[2px] ${item.swatchClass || ''}`}
                    style={item.swatchStyle}
                  />
                  <span className="font-semibold text-zead-text">{item.label}</span>
                  <span className="text-[11px] text-zead-muted tabular-nums">
                    ({seatMapData.counts[item.key] || 0})
                  </span>
                </div>
              ))}
            </div>

            <div className="text-xs font-semibold text-zead-text">
              {hoveredSeatInfo ? (
                <span>
                  Seat <span className="text-blue-700">{hoveredSeatInfo.seatCode}</span> •{' '}
                  <span className="text-zead-gold">{hoveredSeatInfo.status}</span>
                </span>
              ) : (
                <span className="text-[11px] font-normal text-zead-muted">
                  Hover any seat to inspect booking app
                </span>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Recent Counter POS Ticket Sales */}
      <section className="zead-theatre-card rounded-2xl p-5">
        <div className="mb-3 flex items-center justify-between">
          <h3 className="text-sm font-bold text-zead-text">Recent Ticket Sales</h3>
          <button
            type="button"
            onClick={() => onNavigateTab('counter-pos')}
            className="cursor-pointer text-xs font-semibold text-zead-gold hover:underline"
          >
            Open Counter POS →
          </button>
        </div>

        {posSummary.sales.length === 0 ? (
          <div className="rounded-xl border border-zead-ring bg-zead-bg/60 p-6 text-center text-xs text-zead-muted">
            No tickets issued in Counter POS for {activeTheatre.name} yet.
          </div>
        ) : (
          <div className="grid gap-3 md:grid-cols-2">
            {posSummary.sales.slice(0, 4).map((sale) => (
              <div
                key={sale.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-zead-ring bg-zead-bg/65 px-3.5 py-2.5 text-xs"
              >
                <div className="min-w-0 flex-1">
                  <div className="truncate font-semibold text-zead-text">
                    {sale.movieTitle} • {getSaleTicketCount(sale)}{' '}
                    {getSaleTicketCount(sale) === 1 ? 'ticket' : 'tickets'}
                  </div>
                  <div className="truncate text-[11px] text-zead-muted">
                    {sale.bookingChannel || 'Counter POS'} • {sale.screenName} • {sale.showLabel} •{' '}
                    {formatDate(sale.issuedAt)}
                  </div>
                </div>
                <span className="font-bold text-emerald-700">
                  {formatCurrency(sale.total)}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
