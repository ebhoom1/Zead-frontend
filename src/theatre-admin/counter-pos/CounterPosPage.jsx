import { useEffect, useMemo, useState } from 'react';
import { getMovieInfo } from '../../api/movieCatalog';
import {
  BOOKING_CHANNELS,
  getSaleTicketCount,
  readPosSales
} from '../../api/ticketSalesStore';
import { formatCurrency } from '../../api/zeadApi';

const CONCESSION_ITEMS = [
  { id: 'popcorn', name: 'Artisan Caramel Popcorn', price: 220 },
  { id: 'beverage', name: 'Craft Cold Beverage', price: 140 },
  { id: 'nachos', name: 'Cheese Nachos', price: 240 },
  { id: 'combo', name: 'Gold Lounge Couple Combo', price: 380 }
];

export default function CounterPosPage({
  activeTheatre,
  screens,
  shows,
  layouts,
  movieCatalog,
  currentUserId,
  cashierEmail,
  onNavigateTab
}) {
  const posStorageKey = `zead_pos_sales_${currentUserId || activeTheatre.id}`;

  const [selectedScreenName, setSelectedScreenName] = useState(screens[0]?.name || '');
  const [selectedShowId, setSelectedShowId] = useState(shows[0]?.id || '');
  const [selectedSeats, setSelectedSeats] = useState([]);
  const [concessions, setConcessions] = useState({});
  const [paymentMethod, setPaymentMethod] = useState('Cash');
  const [bookingChannel, setBookingChannel] = useState('Counter POS');
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [salesHistory, setSalesHistory] = useState(() =>
    readPosSales(posStorageKey, { theatreName: activeTheatre.name, screens, shows })
  );
  const [lastReceipt, setLastReceipt] = useState(null);
  const [posNotice, setPosNotice] = useState('');

  const activeScreen = useMemo(
    () => screens.find((s) => s.name === selectedScreenName) || screens[0] || null,
    [screens, selectedScreenName]
  );

  const screenShows = useMemo(() => {
    if (!activeScreen) return [];
    const firstScreenName = screens[0]?.name || '';
    return shows.filter((s) =>
      s.screenName ? s.screenName === activeScreen.name : activeScreen.name === firstScreenName
    );
  }, [shows, activeScreen, screens]);

  useEffect(() => {
    if (screens.length > 0 && !screens.some((s) => s.name === selectedScreenName)) {
      setSelectedScreenName(screens[0].name);
    }
  }, [screens, selectedScreenName]);

  useEffect(() => {
    if (screenShows.length > 0 && !screenShows.some((s) => s.id === selectedShowId)) {
      setSelectedShowId(screenShows[0].id);
    } else if (screenShows.length === 0) {
      setSelectedShowId('');
    }
  }, [screenShows, selectedShowId]);

  const activeShow = useMemo(
    () => screenShows.find((s) => s.id === selectedShowId) || screenShows[0] || null,
    [screenShows, selectedShowId]
  );

  const currentMovieTitle =
    (activeShow && activeScreen?.shows?.[activeShow.id]) || 'No Movie Assigned';
  const movieInfo = useMemo(
    () => getMovieInfo(currentMovieTitle, movieCatalog),
    [currentMovieTitle, movieCatalog]
  );

  const seatLayout = useMemo(
    () => (activeScreen ? layouts?.[activeScreen.name] || null : null),
    [layouts, activeScreen]
  );

  const soldSeatSet = useMemo(() => {
    const set = new Set(seatLayout?.defaultSold || []);
    if (!activeScreen || !activeShow) return set;
    for (const sale of salesHistory) {
      if (sale.screenName === activeScreen.name && sale.showId === activeShow.id) {
        for (const s of sale.seats || []) {
          set.add(s.seatKey);
        }
      }
    }
    return set;
  }, [seatLayout, salesHistory, activeScreen, activeShow]);

  const selectedSeatMap = useMemo(() => {
    const map = new Map();
    for (const seat of selectedSeats) {
      map.set(seat.seatKey, seat);
    }
    return map;
  }, [selectedSeats]);

  function handleSelectScreen(screenName) {
    setSelectedScreenName(screenName);
    setSelectedSeats([]);
    setPosNotice('');
  }

  function handleSelectShow(showId) {
    setSelectedShowId(showId);
    setSelectedSeats([]);
    setPosNotice('');
  }

  function toggleSeat(tier, rowLabel, seatNum) {
    const seatKey = `${tier.name}-${rowLabel}-${seatNum}`;
    if (soldSeatSet.has(seatKey)) return;

    setPosNotice('');
    setSelectedSeats((prev) => {
      if (prev.some((s) => s.seatKey === seatKey)) {
        return prev.filter((s) => s.seatKey !== seatKey);
      }
      return [
        ...prev,
        {
          seatKey,
          tierName: tier.name,
          rowLabel,
          seatNum,
          label: `${rowLabel}${seatNum}`,
          price: Number(tier.price || 0)
        }
      ];
    });
  }

  function adjustConcession(itemId, delta) {
    setPosNotice('');
    setConcessions((prev) => {
      const nextQty = Math.max(0, (prev[itemId] || 0) + delta);
      return { ...prev, [itemId]: nextQty };
    });
  }

  const ticketsTotal = useMemo(
    () => selectedSeats.reduce((sum, s) => sum + Number(s.price || 0), 0),
    [selectedSeats]
  );

  const selectedConcessionRows = useMemo(
    () =>
      CONCESSION_ITEMS.filter((item) => (concessions[item.id] || 0) > 0).map((item) => ({
        ...item,
        qty: concessions[item.id],
        subtotal: item.price * concessions[item.id]
      })),
    [concessions]
  );

  const concessionsTotal = useMemo(
    () => selectedConcessionRows.reduce((sum, item) => sum + item.subtotal, 0),
    [selectedConcessionRows]
  );

  const grandTotal = ticketsTotal + concessionsTotal;

  const todayStats = useMemo(() => {
    const totalSales = salesHistory.reduce((sum, s) => sum + Number(s.total || 0), 0);
    const totalTickets = salesHistory.reduce((sum, s) => sum + getSaleTicketCount(s), 0);
    const channelTotals = BOOKING_CHANNELS.map((ch) => ({
      channel: ch,
      tickets: salesHistory
        .filter((s) => (s.bookingChannel || 'Counter POS') === ch)
        .reduce((sum, s) => sum + getSaleTicketCount(s), 0)
    }));
    return { totalSales, totalTickets, count: salesHistory.length, channelTotals };
  }, [salesHistory]);

  function handleIssueTicket(e) {
    e.preventDefault();
    setPosNotice('');

    if (selectedSeats.length === 0 && selectedConcessionRows.length === 0) {
      setPosNotice('Select at least one seat or concession item to complete the counter sale.');
      return;
    }

    const receipt = {
      id: `POS-${Date.now().toString().slice(-6)}`,
      theatreName: activeTheatre.name,
      screenName: activeScreen?.name || 'Counter',
      showId: activeShow?.id || 'concessions',
      showLabel: activeShow ? `${activeShow.label} (${activeShow.time})` : 'Counter Order',
      movieTitle: currentMovieTitle,
      seats: selectedSeats,
      concessions: selectedConcessionRows,
      ticketsTotal,
      concessionsTotal,
      total: grandTotal,
      bookingChannel,
      paymentMethod,
      customerName: customerName.trim() || 'Walk-in Guest',
      customerPhone: customerPhone.trim(),
      cashierEmail,
      issuedAt: new Date().toISOString()
    };

    const nextHistory = [receipt, ...salesHistory];
    setSalesHistory(nextHistory);
    try {
      localStorage.setItem(posStorageKey, JSON.stringify(nextHistory));
    } catch {
      // ignore storage errors
    }

    setLastReceipt(receipt);
    setSelectedSeats([]);
    setConcessions({});
    setCustomerName('');
    setCustomerPhone('');
    setPosNotice(`Issued ${receipt.id} via ${bookingChannel} for ${formatCurrency(receipt.total)} (${paymentMethod}).`);
  }

  if (screens.length === 0 || shows.length === 0) {
    return (
      <div className="zead-theatre-card rounded-2xl p-10 text-center">
        <h3 className="text-base font-bold text-zead-text">
          Set Up Screens & Show Timings for Counter POS
        </h3>
        <p className="mx-auto mt-2 max-w-md text-xs text-zead-muted">
          Add at least one screen, show timing, and screen seat layout before issuing box-office counter tickets for {activeTheatre.name}.
        </p>
        <div className="mt-5 flex flex-wrap justify-center gap-3">
          <button
            type="button"
            onClick={() => onNavigateTab?.('screens-shows')}
            className="zead-approve-btn cursor-pointer rounded-xl px-5 py-2.5 text-xs font-semibold text-white"
          >
            + Add Screens & Shows
          </button>
          <button
            type="button"
            onClick={() => onNavigateTab?.('layouts')}
            className="cursor-pointer rounded-xl border border-zead-gold/45 bg-zead-gold/10 px-5 py-2.5 text-xs font-semibold text-zead-gold hover:bg-zead-gold/20"
          >
            Create Seat Layouts
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Top Counter POS Bar */}
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="zead-theatre-card rounded-2xl p-4">
          <div className="text-[10px] font-semibold uppercase tracking-wider text-zead-muted">
            Counter Collection Today
          </div>
          <div className="mt-1 text-2xl font-bold text-emerald-700">
            {formatCurrency(todayStats.totalSales)}
          </div>
          <div className="mt-0.5 text-[11px] text-zead-muted">
            {todayStats.count} counter {todayStats.count === 1 ? 'order' : 'orders'}
          </div>
        </div>

        <div className="zead-theatre-card rounded-2xl p-4">
          <div className="text-[10px] font-semibold uppercase tracking-wider text-zead-muted">
            Tickets Issued at Counter
          </div>
          <div className="mt-1 text-2xl font-bold text-zead-text">{todayStats.totalTickets}</div>
          <div className="mt-0.5 text-[11px] text-zead-muted">
            Cashier: <span className="text-zead-gold">{cashierEmail}</span>
          </div>
        </div>

        <div className="zead-theatre-card flex items-center gap-3.5 rounded-2xl p-4">
          <img
            src={movieInfo.poster}
            alt={currentMovieTitle}
            className="h-14 w-11 shrink-0 rounded-lg border border-zead-ring object-cover"
          />
          <div className="min-w-0">
            <div className="text-[10px] font-semibold uppercase tracking-wider text-zead-gold">
              Active POS Show
            </div>
            <div className="truncate text-sm font-bold text-zead-text">{currentMovieTitle}</div>
            <div className="text-[11px] text-zead-muted">
              {activeScreen?.name} • {activeShow?.time}
            </div>
          </div>
        </div>
      </div>

      {posNotice && (
        <div className="rounded-xl border border-zead-gold/45 bg-zead-gold/10 px-4 py-3 text-xs font-medium text-zead-gold">
          {posNotice}
        </div>
      )}

      {/* Main Split: Screen/Show & Seat Picker (left) + Billing Cart (right) */}
      <div className="grid items-start gap-6 xl:grid-cols-12">
        <div className="space-y-5 xl:col-span-8">
          {/* Screen & Show Selector */}
          <div className="zead-theatre-card rounded-2xl p-5">
            <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
              <div>
                <div className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-zead-muted">
                  1. Select Screen
                </div>
                <div className="flex flex-wrap gap-2">
                  {screens.map((screen) => {
                    const active = screen.name === activeScreen?.name;
                    return (
                      <button
                        key={screen.name}
                        type="button"
                        onClick={() => handleSelectScreen(screen.name)}
                        className={`cursor-pointer rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                          active
                            ? 'bg-zead-blue text-white shadow-md'
                            : 'border border-zead-ring bg-zead-bg text-zead-muted hover:text-zead-text'
                        }`}
                      >
                        {screen.name}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <div className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-zead-muted">
                  2. Select Showtime
                </div>
                <div className="flex flex-wrap gap-2">
                  {screenShows.length === 0 ? (
                    <span className="text-xs text-zead-muted">
                      No shows added for {activeScreen?.name} yet.
                    </span>
                  ) : (
                    screenShows.map((show) => {
                      const active = show.id === activeShow?.id;
                      return (
                        <button
                          key={show.id}
                          type="button"
                          onClick={() => handleSelectShow(show.id)}
                          className={`cursor-pointer rounded-xl px-3 py-2 text-xs font-semibold transition ${
                            active
                              ? 'border border-zead-gold bg-zead-gold/15 text-zead-gold'
                              : 'border border-zead-ring bg-zead-bg text-zead-muted hover:text-zead-text'
                          }`}
                        >
                          {show.label} ({show.time})
                        </button>
                      );
                    })
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Interactive Seat Grid */}
          <div className="zead-theatre-card rounded-2xl p-5">
            {!seatLayout ? (
              <div className="py-8 text-center">
                <p className="text-sm font-semibold text-zead-text">
                  No seat layout created for {activeScreen?.name} yet
                </p>
                <p className="mt-1 text-xs text-zead-muted">
                  Build a seating layout in the Layouts tab to sell seats at the counter.
                </p>
                <button
                  type="button"
                  onClick={() => onNavigateTab?.('layouts')}
                  className="zead-approve-btn mt-4 cursor-pointer rounded-xl px-4 py-2 text-xs font-semibold text-white"
                >
                  Create {activeScreen?.name} Layout
                </button>
              </div>
            ) : (
              <>
                <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="text-sm font-bold text-zead-text">
                      3. Select Counter Seats — {activeScreen?.name}
                    </h3>
                    <p className="text-[11px] text-zead-muted">
                      Click any green seat to add or remove from ticket cart.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-3 text-[11px] text-zead-muted">
                    <span className="flex items-center gap-1.5">
                      <span className="inline-block h-3 w-3 rounded border border-emerald-400/80" />
                      Available
                    </span>
                    <span className="flex items-center gap-1.5">
                      <span className="inline-block h-3 w-3 rounded bg-zead-blue" />
                      Selected
                    </span>
                    <span className="flex items-center gap-1.5">
                      <span className="inline-block h-3 w-3 rounded bg-slate-600/50" />
                      Sold
                    </span>
                  </div>
                </div>

                <div className="overflow-x-auto pb-2">
                  <div className="min-w-[560px] space-y-5">
                    {seatLayout.tiers.map((tier) => (
                      <div key={tier.name} className="space-y-2">
                        <div className="flex items-center justify-between border-b border-zead-ring/60 pb-1 text-xs">
                          <span className="font-bold text-zead-gold">{tier.name}</span>
                          <span className="font-semibold text-zead-text">
                            {formatCurrency(tier.price)} / seat
                          </span>
                        </div>

                        <div className="space-y-1.5">
                          {tier.rows.map((row) => (
                            <div key={`${tier.name}-${row.label}`} className="flex items-center gap-2">
                              <span className="w-5 shrink-0 text-center text-[10px] font-bold text-zead-muted">
                                {row.label}
                              </span>
                              <div className="flex flex-1 justify-center gap-1">
                                {row.cells.map((cell, idx) => {
                                  if (!cell) {
                                    return <span key={`gap-${idx}`} className="h-6 w-6 shrink-0" />;
                                  }
                                  const seatKey = `${tier.name}-${row.label}-${cell}`;
                                  const isSold = soldSeatSet.has(seatKey);
                                  const isSelected = selectedSeatMap.has(seatKey);
                                  return (
                                    <button
                                      key={seatKey}
                                      type="button"
                                      disabled={isSold}
                                      onClick={() => toggleSeat(tier, row.label, cell)}
                                      title={`${tier.name} ${row.label}${cell} (${formatCurrency(tier.price)})`}
                                      className={`h-6 w-6 shrink-0 rounded text-[9px] font-bold transition ${
                                        isSold
                                          ? 'cursor-not-allowed bg-slate-200 text-slate-400'
                                          : isSelected
                                            ? 'cursor-pointer bg-zead-blue text-white shadow-sm ring-1 ring-zead-gold'
                                            : 'cursor-pointer border border-emerald-600/55 bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                                      }`}
                                    >
                                      {cell}
                                    </button>
                                  );
                                })}
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    ))}

                    <div className="pt-3 text-center">
                      <div className="mx-auto h-2 w-3/4 rounded-full bg-gradient-to-r from-transparent via-zead-blue/70 to-transparent" />
                      <div className="mt-1 text-[10px] font-semibold uppercase tracking-[0.25em] text-zead-muted">
                        Screen This Way
                      </div>
                    </div>
                  </div>
                </div>
              </>
            )}
          </div>

          {/* Quick Concessions / Counter Add-ons */}
          <div className="zead-theatre-card rounded-2xl p-5">
            <h3 className="mb-3 text-sm font-bold text-zead-text">
              4. Counter Snacks & Combos (Optional)
            </h3>
            <div className="grid gap-3 sm:grid-cols-2">
              {CONCESSION_ITEMS.map((item) => {
                const qty = concessions[item.id] || 0;
                return (
                  <div
                    key={item.id}
                    className="flex items-center justify-between gap-3 rounded-xl border border-zead-ring bg-zead-bg/70 px-3.5 py-2.5"
                  >
                    <div>
                      <div className="text-xs font-semibold text-zead-text">{item.name}</div>
                      <div className="text-[11px] font-bold text-zead-gold">
                        {formatCurrency(item.price)}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => adjustConcession(item.id, -1)}
                        className="h-7 w-7 cursor-pointer rounded-lg border border-zead-ring bg-zead-surface text-xs font-bold text-zead-text hover:border-zead-gold"
                      >
                        -
                      </button>
                      <span className="w-5 text-center text-xs font-bold text-zead-text">
                        {qty}
                      </span>
                      <button
                        type="button"
                        onClick={() => adjustConcession(item.id, 1)}
                        className="h-7 w-7 cursor-pointer rounded-lg border border-zead-blue/45 bg-blue-50 text-xs font-bold text-blue-700 hover:bg-blue-100"
                      >
                        +
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Right Column: Billing Cart & Receipt */}
        <div className="space-y-5 xl:col-span-4">
          <form onSubmit={handleIssueTicket} className="zead-theatre-card rounded-2xl p-5">
            <h3 className="border-b border-zead-ring pb-3 text-sm font-bold text-zead-text">
              Counter Billing & Ticket Issue
            </h3>

            <div className="mt-4 space-y-3 text-xs">
              <div className="rounded-xl border border-zead-ring bg-zead-bg/65 p-3">
                <div className="mb-1.5 flex items-center justify-between">
                  <span className="font-semibold text-zead-muted">
                    Selected Seats ({selectedSeats.length})
                  </span>
                  {selectedSeats.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setSelectedSeats([])}
                      className="cursor-pointer text-[11px] text-red-700 hover:underline"
                    >
                      Clear
                    </button>
                  )}
                </div>
                {selectedSeats.length === 0 ? (
                  <p className="text-[11px] text-zead-muted/70">No seats picked yet.</p>
                ) : (
                  <div className="flex flex-wrap gap-1.5">
                    {selectedSeats.map((s) => (
                      <span
                        key={s.seatKey}
                        className="inline-flex items-center gap-1 rounded-md border border-zead-blue/45 bg-zead-blue/15 px-2 py-0.5 text-[11px] font-semibold text-blue-700"
                      >
                        {s.label} ({formatCurrency(s.price)})
                      </span>
                    ))}
                  </div>
                )}
              </div>

              {selectedConcessionRows.length > 0 && (
                <div className="rounded-xl border border-zead-ring bg-zead-bg/65 p-3">
                  <div className="mb-1.5 font-semibold text-zead-muted">Concessions</div>
                  <div className="space-y-1">
                    {selectedConcessionRows.map((item) => (
                      <div key={item.id} className="flex justify-between text-[11px]">
                        <span className="text-zead-text">
                          {item.name} × {item.qty}
                        </span>
                        <span className="font-semibold text-zead-gold">
                          {formatCurrency(item.subtotal)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="grid gap-2.5 sm:grid-cols-2 xl:grid-cols-1">
                <input
                  type="text"
                  placeholder="Guest name (optional)"
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  className="zead-admin-input w-full rounded-xl px-3.5 py-2.5 text-xs text-zead-text placeholder:text-zead-muted/55"
                />
                <input
                  type="tel"
                  placeholder="Guest phone (optional)"
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  className="zead-admin-input w-full rounded-xl px-3.5 py-2.5 text-xs text-zead-text placeholder:text-zead-muted/55"
                />
              </div>

              <div>
                <div className="mb-1.5 flex items-center justify-between text-[11px] font-semibold text-zead-muted">
                  <span>Booking Channel / App</span>
                  <span className="text-[10px] text-zead-gold">Multi-App Tracking</span>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {BOOKING_CHANNELS.map((channel) => {
                    const chStats = todayStats.channelTotals.find((c) => c.channel === channel);
                    return (
                      <button
                        key={channel}
                        type="button"
                        onClick={() => setBookingChannel(channel)}
                        className={`cursor-pointer rounded-xl px-2 py-2 text-center transition ${
                          bookingChannel === channel
                            ? 'border border-zead-blue bg-zead-blue/15 text-blue-700'
                            : 'border border-zead-ring bg-zead-bg text-zead-muted hover:text-zead-text'
                        }`}
                      >
                        <div className="text-xs font-semibold">{channel}</div>
                        <div className="mt-0.5 text-[10px] font-bold text-zead-gold">
                          {chStats?.tickets || 0} tix
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <div className="mb-1.5 text-[11px] font-semibold text-zead-muted">
                  Payment Method
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {['Cash', 'UPI / QR', 'Card'].map((method) => (
                    <button
                      key={method}
                      type="button"
                      onClick={() => setPaymentMethod(method)}
                      className={`cursor-pointer rounded-xl py-2 text-xs font-semibold transition ${
                        paymentMethod === method
                          ? 'border border-zead-gold bg-zead-gold/15 text-zead-gold'
                          : 'border border-zead-ring bg-zead-bg text-zead-muted hover:text-zead-text'
                      }`}
                    >
                      {method}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5 rounded-xl border border-zead-gold/35 bg-zead-bg/80 p-3.5">
                <div className="flex justify-between text-[11px] text-zead-muted">
                  <span>Tickets Subtotal</span>
                  <span className="text-zead-text">{formatCurrency(ticketsTotal)}</span>
                </div>
                <div className="flex justify-between text-[11px] text-zead-muted">
                  <span>Concessions</span>
                  <span className="text-zead-text">{formatCurrency(concessionsTotal)}</span>
                </div>
                <div className="flex justify-between border-t border-zead-ring pt-2 text-sm font-bold">
                  <span className="text-zead-text">Payable Total</span>
                  <span className="text-zead-gold">{formatCurrency(grandTotal)}</span>
                </div>
              </div>

              <button
                type="submit"
                className="zead-approve-btn w-full cursor-pointer rounded-xl py-3 text-xs font-bold text-white"
              >
                Issue Ticket & Complete Sale ({formatCurrency(grandTotal)})
              </button>
            </div>
          </form>

          {lastReceipt && (
            <div className="zead-theatre-card rounded-2xl border-emerald-500/40 p-5 text-xs">
              <div className="flex items-center justify-between">
                <span className="rounded-full border border-emerald-500/40 bg-emerald-500/15 px-2.5 py-0.5 text-[10px] font-bold text-emerald-700">
                  Last Ticket Issued
                </span>
                <span className="font-mono text-[11px] text-zead-muted">{lastReceipt.id}</span>
              </div>
              <div className="mt-2 text-sm font-bold text-zead-text">{lastReceipt.movieTitle}</div>
              <div className="text-[11px] text-zead-gold">
                {lastReceipt.screenName} • {lastReceipt.showLabel} •{' '}
                {lastReceipt.bookingChannel || 'Counter POS'}
              </div>
              <div className="mt-2 text-[11px] text-zead-muted">
                Seats:{' '}
                <strong className="text-zead-text">
                  {lastReceipt.seats.map((s) => s.label).join(', ') || 'Snacks Only'}
                </strong>
              </div>
              <div className="mt-1 flex justify-between text-[11px] text-zead-muted">
                <span>
                  {lastReceipt.customerName} ({lastReceipt.paymentMethod})
                </span>
                <strong className="text-emerald-700">{formatCurrency(lastReceipt.total)}</strong>
              </div>
            </div>
          )}

          {salesHistory.length > 0 && (
            <div className="zead-theatre-card rounded-2xl p-5">
              <h4 className="mb-3 text-xs font-bold uppercase tracking-wider text-zead-muted">
                Recent Counter Sales
              </h4>
              <div className="max-h-64 space-y-2 overflow-y-auto pr-1">
                {salesHistory.slice(0, 8).map((sale) => (
                  <div
                    key={sale.id}
                    className="flex items-center justify-between gap-2 rounded-xl border border-zead-ring bg-zead-bg/65 px-3 py-2 text-[11px]"
                  >
                    <div className="min-w-0">
                      <div className="truncate font-semibold text-zead-text">
                        {sale.id} • {sale.screenName} ({getSaleTicketCount(sale)} tickets)
                      </div>
                      <div className="truncate text-[10px] text-zead-muted">
                        {sale.bookingChannel || 'Counter POS'} • {sale.movieTitle} • {sale.paymentMethod}
                      </div>
                    </div>
                    <span className="shrink-0 font-bold text-emerald-700">
                      {formatCurrency(sale.total)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
