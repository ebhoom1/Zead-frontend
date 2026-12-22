import { useEffect, useMemo, useRef, useState } from 'react';
import { formatCurrency } from '../../api/zeadApi';
import './BidChatThread.css';

function formatTime(iso) {
  try {
    return new Date(iso).toLocaleString(undefined, {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  } catch {
    return '';
  }
}

function getShowKey(show, idx) {
  return show.id || `${show.label}-${idx}`;
}

function deriveShowRows(deal) {
  if (Array.isArray(deal.showBids) && deal.showBids.length > 0) {
    return deal.showBids.map((sb, idx) => ({
      key: getShowKey(sb, idx),
      id: sb.id || `show-${idx + 1}`,
      label: sb.label,
      time: sb.time || '',
      amount: Number(sb.amount || 0),
      counterAmount: sb.counterAmount != null ? Number(sb.counterAmount) : null
    }));
  }

  if (Array.isArray(deal.shows) && deal.shows.length > 0) {
    return deal.shows.map((rawShow, idx) => {
      const match = String(rawShow).match(/^(.+?)\s*\(([^)]+)\)$/);
      const label = match ? match[1].trim() : String(rawShow).trim();
      const time = match ? match[2].trim() : '';
      return {
        key: `${label}-${idx}`,
        id: `show-${idx + 1}`,
        label,
        time,
        amount: 0,
        counterAmount: null
      };
    });
  }

  return [];
}

function buildInitialShowInputs(showRows, viewerRole) {
  const initial = {};
  for (const row of showRows) {
    if (viewerRole === 'Theatre Admin') {
      const prefill = row.counterAmount ?? (row.amount > 0 ? row.amount : null);
      initial[row.key] = prefill ? String(prefill) : '';
    } else {
      initial[row.key] = row.amount > 0 ? String(row.amount) : '';
    }
  }
  return initial;
}

export default function BidChatThread({
  deal,
  viewerRole, // 'Advertiser' | 'Theatre Admin'
  onSendMessageOrBid,
  onAcceptCounter,
  onAdminRespond
}) {
  const dealSyncKey = `${deal.id}|${deal.updatedAt || ''}|${viewerRole}`;

  const showRows = useMemo(() => deriveShowRows(deal), [deal.id, deal.updatedAt, deal.showBids, deal.shows]);
  const hasPerShowMode = showRows.length > 0;

  const [perShowAmounts, setPerShowAmounts] = useState(() =>
    buildInitialShowInputs(showRows, viewerRole)
  );
  const [isBidFormOpen, setIsBidFormOpen] = useState(
    () => viewerRole === 'Theatre Admin' && deal.status === 'Pending Admin'
  );
  const [amountInput, setAmountInput] = useState('');
  const [messageInput, setMessageInput] = useState('');
  const [sending, setSending] = useState(false);
  const [localError, setLocalError] = useState('');
  const listRef = useRef(null);
  const lastSyncKeyRef = useRef(dealSyncKey);

  const history = deal.bidHistory || [];
  const isClosed = deal.status === 'Accepted' || deal.status === 'Rejected';

  // Only re-sync inputs when the deal itself updates on the server, never on background polling ticks
  useEffect(() => {
    if (lastSyncKeyRef.current !== dealSyncKey) {
      lastSyncKeyRef.current = dealSyncKey;
      setPerShowAmounts(buildInitialShowInputs(showRows, viewerRole));
      setIsBidFormOpen(viewerRole === 'Theatre Admin' && deal.status === 'Pending Admin');
    }
  }, [dealSyncKey, deal.status, showRows, viewerRole]);

  useEffect(() => {
    if (listRef.current) {
      listRef.current.scrollTop = listRef.current.scrollHeight;
    }
  }, [history.length]);

  const computedPerShowTotal = useMemo(() => {
    return showRows.reduce((sum, row) => {
      const val = Number(perShowAmounts[row.key]);
      return Number.isFinite(val) && val > 0 ? sum + val : sum;
    }, 0);
  }, [showRows, perShowAmounts]);

  async function handleSubmitBid(e) {
    e.preventDefault();
    setLocalError('');

    const trimmedMsg = messageInput.trim();

    if (hasPerShowMode) {
      const nextShowBids = [];
      for (const row of showRows) {
        const raw = String(perShowAmounts[row.key] ?? '').trim();
        if (!raw) continue;
        const parsed = Number(raw);
        if (!Number.isFinite(parsed) || parsed <= 0) {
          setLocalError(`Enter a valid positive amount for ${row.label}.`);
          return;
        }
        nextShowBids.push({
          id: row.id,
          label: row.label,
          time: row.time,
          amount: parsed
        });
      }

      if (nextShowBids.length === 0) {
        setLocalError('Enter a counter bid amount for at least one show.');
        return;
      }

      setSending(true);
      try {
        await onSendMessageOrBid(deal, {
          showBids: nextShowBids,
          note: trimmedMsg
        });
        setMessageInput('');
        setIsBidFormOpen(false);
      } catch (err) {
        setLocalError(err.message || 'Could not send per-show bid');
      } finally {
        setSending(false);
      }
      return;
    }

    const parsedAmount = Number(amountInput);
    if (!amountInput.trim() || !Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      setLocalError('Enter a valid positive bid amount.');
      return;
    }

    setSending(true);
    try {
      await onSendMessageOrBid(deal, {
        amount: parsedAmount,
        note: trimmedMsg
      });
      setAmountInput('');
      setMessageInput('');
      setIsBidFormOpen(false);
    } catch (err) {
      setLocalError(err.message || 'Could not send bid');
    } finally {
      setSending(false);
    }
  }

  async function handleSendNote(e) {
    e.preventDefault();
    setLocalError('');
    const trimmedMsg = messageInput.trim();
    if (!trimmedMsg) {
      setLocalError('Type a chat message or note to send.');
      return;
    }

    setSending(true);
    try {
      await onSendMessageOrBid(deal, { note: trimmedMsg });
      setMessageInput('');
    } catch (err) {
      setLocalError(err.message || 'Could not send message');
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="zead-chat-shell mt-4">
      {/* Chat Header */}
      <div className="zead-chat-header flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5">
        <div className="flex items-center gap-2">
          <span className="inline-block h-2 w-2 rounded-full bg-emerald-400" />
          <span className="text-[11px] font-bold uppercase tracking-wider text-zead-text">
            Bid Chat Thread
          </span>
        </div>
        <span className="text-[11px] text-zead-muted">
          Latest Offer:{' '}
          <strong className="text-zead-gold">
            {formatCurrency(deal.finalAmount || deal.counterAmount || deal.bidAmount)}
          </strong>
        </span>
      </div>

      {/* Chat Messages */}
      <div ref={listRef} className="zead-chat-messages space-y-2.5 p-3.5">
        {history.length === 0 ? (
          <div className="py-4 text-center text-xs text-zead-muted">
            No messages yet. Start negotiating below.
          </div>
        ) : (
          history.map((entry, idx) => {
            const isSelf = entry.by === viewerRole;
            const hasAmount = Number.isFinite(Number(entry.amount)) && Number(entry.amount) > 0;
            const displayShowBids =
              Array.isArray(entry.showBids) && entry.showBids.length > 0
                ? entry.showBids
                : idx === 0 &&
                    entry.by === 'Advertiser' &&
                    Array.isArray(deal.showBids) &&
                    deal.showBids.length > 0
                  ? deal.showBids
                  : [];
            const hasShowBreakdown = displayShowBids.length > 0;
            const label =
              entry.by === 'Theatre Admin'
                ? 'Counter / Admin Bid'
                : 'Advertiser Bid';

            return (
              <div
                key={`${entry.at}-${idx}`}
                className={`flex flex-col ${isSelf ? 'items-end' : 'items-start'}`}
              >
                <div
                  className={`max-w-[88%] rounded-2xl px-3.5 py-2.5 text-xs ${
                    isSelf ? 'zead-bubble-self' : 'zead-bubble-peer'
                  }`}
                >
                  <div className="mb-1 flex items-center justify-between gap-3 text-[10px]">
                    <span
                      className={`font-bold ${
                        entry.by === 'Theatre Admin' ? 'text-zead-gold' : 'text-blue-700'
                      }`}
                    >
                      {isSelf ? 'You' : entry.by}
                    </span>
                    <span className="text-zead-muted/80">{formatTime(entry.at)}</span>
                  </div>

                  {hasShowBreakdown ? (
                    <div className="mb-1.5 space-y-1 rounded-lg border border-zead-gold/35 bg-zead-bg/75 p-2 text-[11px]">
                      <div className="font-bold text-zead-gold">{label} (Per Show)</div>
                      {displayShowBids.map((sb, sbIdx) => (
                        <div
                          key={`${sb.id || sb.label}-${sbIdx}`}
                          className="flex items-center justify-between gap-4 text-[10px]"
                        >
                          <span className="text-zead-muted">
                            {sb.label} {sb.time ? `(${sb.time})` : ''}
                          </span>
                          <span className="font-semibold text-zead-text">
                            {formatCurrency(sb.amount)}
                          </span>
                        </div>
                      ))}
                      {hasAmount && (
                        <div className="flex items-center justify-between gap-4 border-t border-zead-ring/60 pt-1 text-[10px] font-bold text-zead-gold">
                          <span>Total</span>
                          <span>{formatCurrency(entry.amount)}</span>
                        </div>
                      )}
                    </div>
                  ) : (
                    hasAmount && (
                      <div className="mb-1 inline-flex items-center gap-1.5 rounded-md border border-zead-gold/40 bg-zead-bg/75 px-2 py-0.5 text-[11px] font-bold text-zead-gold">
                        <span>{label}:</span>
                        <span>{formatCurrency(entry.amount)}</span>
                      </div>
                    )
                  )}

                  {entry.note && (
                    <p className="leading-relaxed text-zead-text">{entry.note}</p>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Action Buttons + Chat Composer */}
      {!isClosed ? (
        <div className="zead-chat-composer space-y-2.5 p-3">
          {localError && (
            <div className="rounded-lg border border-red-500/40 bg-red-500/15 px-3 py-1.5 text-[11px] text-red-700">
              {localError}
            </div>
          )}

          {/* Quick Accept / Reject Actions */}
          {viewerRole === 'Advertiser' &&
            deal.status === 'Counter Offer' &&
            deal.counterAmount && (
              <button
                type="button"
                onClick={() => onAcceptCounter?.(deal)}
                className="w-full cursor-pointer rounded-xl border border-emerald-500/45 bg-emerald-500/15 py-2 text-xs font-semibold text-emerald-700 transition hover:bg-emerald-500/25"
              >
                Accept Counter Bid ({formatCurrency(deal.counterAmount)})
              </button>
            )}

          {viewerRole === 'Theatre Admin' && (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => onAdminRespond?.(deal, 'accept')}
                className="zead-chat-accept-btn flex-1 cursor-pointer rounded-xl py-2 text-xs font-semibold text-white"
              >
                Accept Deal ({formatCurrency(deal.counterAmount || deal.bidAmount)})
              </button>
              <button
                type="button"
                onClick={() => onAdminRespond?.(deal, 'reject')}
                className="cursor-pointer rounded-xl border border-red-500/40 bg-red-500/10 px-4 py-2 text-xs font-semibold text-red-700 transition hover:bg-red-500/20"
              >
                Reject
              </button>
            </div>
          )}

          {/* Per-Show Bid / Counter-Bid Form (hidden into chat once counter bid is placed) */}
          {isBidFormOpen && (
            <form onSubmit={handleSubmitBid} className="space-y-2">
              {hasPerShowMode ? (
                <div className="space-y-2 rounded-xl border border-zead-ring/90 bg-zead-bg/55 p-2.5">
                  <div className="flex items-center justify-between gap-2 text-[10px] font-semibold uppercase tracking-wider text-zead-muted">
                    <span>
                      {viewerRole === 'Theatre Admin'
                        ? 'Counter Bid Per Show'
                        : 'Update Bid Per Show'}
                    </span>
                    <div className="flex items-center gap-2.5">
                      <span className="text-zead-gold">
                        Sum: {formatCurrency(computedPerShowTotal)}
                      </span>
                      <button
                        type="button"
                        onClick={() => setIsBidFormOpen(false)}
                        className="cursor-pointer text-[10px] font-semibold text-zead-muted hover:text-zead-text"
                      >
                        Hide
                      </button>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    {showRows.map((row) => (
                      <div
                        key={row.key}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-zead-ring/70 bg-zead-surface/65 px-2.5 py-1.5"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="truncate text-[11px] font-semibold text-zead-text">
                            {row.label}
                            {row.time ? (
                              <span className="ml-1 font-normal text-zead-muted">({row.time})</span>
                            ) : null}
                          </div>
                          <div className="text-[10px] text-zead-muted">
                            {row.amount > 0 ? (
                              <>
                                Adv:{' '}
                                <span className="text-blue-700">{formatCurrency(row.amount)}</span>
                              </>
                            ) : (
                              'Show bid'
                            )}
                            {row.counterAmount != null && (
                              <>
                                {' '}
                                • Counter:{' '}
                                <span className="text-zead-gold">
                                  {formatCurrency(row.counterAmount)}
                                </span>
                              </>
                            )}
                          </div>
                        </div>

                        <div className="relative w-36 shrink-0 sm:w-40">
                          <span className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-[11px] font-bold text-zead-gold">
                            ₹
                          </span>
                          <input
                            type="number"
                            step="any"
                            inputMode="decimal"
                            value={perShowAmounts[row.key] ?? ''}
                            onWheel={(e) => e.currentTarget.blur()}
                            onChange={(e) =>
                              setPerShowAmounts((prev) => ({
                                ...prev,
                                [row.key]: e.target.value
                              }))
                            }
                            placeholder={row.amount > 0 ? String(row.amount) : 'Enter amount'}
                            aria-label={`${
                              viewerRole === 'Theatre Admin' ? 'Counter bid' : 'Bid'
                            } for ${row.label}`}
                            className="zead-chat-input w-full rounded-lg py-1.5 pl-6 pr-2.5 text-xs font-semibold text-zead-gold placeholder:text-zead-muted/55"
                          />
                        </div>
                      </div>
                    ))}
                  </div>

                  <button
                    type="submit"
                    disabled={sending || computedPerShowTotal <= 0}
                    className="w-full cursor-pointer rounded-lg border border-zead-gold/50 bg-zead-gold/15 py-2 text-xs font-semibold text-zead-gold transition hover:bg-zead-gold/25 disabled:cursor-not-allowed disabled:opacity-45"
                  >
                    {sending
                      ? 'Sending...'
                      : viewerRole === 'Theatre Admin'
                        ? `Send Per-Show Counter Bid (${formatCurrency(computedPerShowTotal)})`
                        : `Send Per-Show Bid (${formatCurrency(computedPerShowTotal)})`}
                  </button>
                </div>
              ) : (
                <div className="flex items-center gap-2">
                  <div className="relative flex-1">
                    <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-xs font-bold text-zead-gold">
                      ₹
                    </span>
                    <input
                      type="number"
                      step="any"
                      inputMode="decimal"
                      placeholder={
                        viewerRole === 'Theatre Admin'
                          ? 'Enter counter bid amount'
                          : 'Enter new bid amount'
                      }
                      value={amountInput}
                      onWheel={(e) => e.currentTarget.blur()}
                      onChange={(e) => setAmountInput(e.target.value)}
                      aria-label={viewerRole === 'Theatre Admin' ? 'Counter bid amount' : 'New bid amount'}
                      className="zead-chat-input w-full rounded-lg py-2 pl-7 pr-3 text-xs font-semibold text-zead-gold placeholder:text-zead-muted/55"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={sending || !amountInput.trim()}
                    className="cursor-pointer rounded-lg border border-zead-gold/50 bg-zead-gold/15 px-3.5 py-2 text-xs font-semibold text-zead-gold transition hover:bg-zead-gold/25 disabled:cursor-not-allowed disabled:opacity-45"
                  >
                    {viewerRole === 'Theatre Admin' ? 'Send Counter Bid' : 'Send Bid'}
                  </button>
                </div>
              )}
            </form>
          )}

          {/* Chat Message Form */}
          <form onSubmit={handleSendNote} className="flex items-center gap-2">
            {!isBidFormOpen && (
              <button
                type="button"
                onClick={() => {
                  setLocalError('');
                  setIsBidFormOpen(true);
                }}
                className="shrink-0 cursor-pointer rounded-lg border border-zead-gold/45 bg-zead-gold/10 px-3 py-2 text-xs font-semibold text-zead-gold transition hover:bg-zead-gold/20"
              >
                {viewerRole === 'Theatre Admin' ? 'Counter Bid' : 'Revise Bid'}
              </button>
            )}

            <input
              type="text"
              placeholder="Write a chat message or note..."
              value={messageInput}
              onChange={(e) => setMessageInput(e.target.value)}
              className="zead-chat-input min-w-0 flex-1 rounded-lg px-3 py-2 text-xs text-zead-text placeholder:text-zead-muted/55"
            />

            <button
              type="submit"
              disabled={sending}
              className="zead-chat-send-btn cursor-pointer rounded-lg px-4 py-2 text-xs font-semibold text-white disabled:cursor-not-allowed disabled:opacity-45"
            >
              {sending ? 'Sending...' : 'Send'}
            </button>
          </form>
        </div>
      ) : (
        <div className="zead-chat-composer px-3.5 py-2.5 text-center text-[11px] font-semibold text-zead-muted">
          {deal.status === 'Accepted'
            ? `Deal locked at ${formatCurrency(deal.finalAmount)}`
            : 'This deal request was declined'}
        </div>
      )}
    </div>
  );
}
