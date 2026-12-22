import { useEffect, useMemo, useState } from 'react';
import { buildGeneratedLayout } from '../../api/screenLayouts';
import {
  applyNumberingDirection,
  extractSeatLayoutFromImageFile
} from '../../api/seatImageExtractor';
import './ScreenLayoutViewer.css';

function tiersToDrafts(layout) {
  if (!layout?.tiers?.length) {
    return [{ name: '', price: '', rowsCount: 4, seatsPerRow: 10, centerAisle: true }];
  }
  return layout.tiers.map((tier) => {
    const firstRow = tier.rows?.[0]?.cells || [];
    const seatCount = firstRow.filter(Boolean).length || 1;
    const hasAisle = firstRow.some((c) => c === null);
    return {
      name: tier.name || '',
      price: String(tier.price ?? ''),
      rowsCount: tier.rows?.length || 1,
      seatsPerRow: seatCount,
      centerAisle: hasAisle
    };
  });
}

function countTiersSeats(tiers = []) {
  let total = 0;
  for (const tier of tiers) {
    for (const row of tier.rows || []) {
      total += (row.cells || []).filter(Boolean).length;
    }
  }
  return total;
}

export default function ScreenLayoutViewer({
  screenName,
  screenFormat = '4K Digital',
  layout,
  onSaveLayout,
  onDeleteLayout
}) {
  const [zoom, setZoom] = useState(1);
  const [isEditing, setIsEditing] = useState(!layout);
  const [builderMode, setBuilderMode] = useState(() =>
    layout?.extractedFromPhoto ? 'photo' : 'manual'
  );
  const [tierDrafts, setTierDrafts] = useState(() => tiersToDrafts(layout));
  const [extractedTiers, setExtractedTiers] = useState(() =>
    layout?.extractedFromPhoto && layout?.tiers ? layout.tiers : []
  );
  const [photoPreviewUrl, setPhotoPreviewUrl] = useState(layout?.annotatedPreviewUrl || '');
  const [numberingDir, setNumberingDir] = useState('ltr');
  const [extracting, setExtracting] = useState(false);
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setIsEditing(!layout);
    setTierDrafts(tiersToDrafts(layout));
    if (layout?.extractedFromPhoto && layout?.tiers) {
      setBuilderMode('photo');
      setExtractedTiers(layout.tiers);
      setPhotoPreviewUrl(layout.annotatedPreviewUrl || '');
    } else {
      setExtractedTiers([]);
      setPhotoPreviewUrl('');
      setBuilderMode('manual');
    }
    setFormError('');
  }, [screenName, layout]);

  const totalSeats = useMemo(() => {
    if (!layout?.tiers) return 0;
    let total = 0;
    for (const tier of layout.tiers) {
      for (const row of tier.rows || []) {
        for (const cell of row.cells || []) {
          if (cell) total += 1;
        }
      }
    }
    return total;
  }, [layout]);

  const draftSeatTotal = useMemo(
    () =>
      tierDrafts.reduce(
        (sum, t) =>
          sum +
          Math.max(0, Number(t.rowsCount) || 0) * Math.max(0, Number(t.seatsPerRow) || 0),
        0
      ),
    [tierDrafts]
  );

  const extractedSeatTotal = useMemo(
    () => countTiersSeats(extractedTiers),
    [extractedTiers]
  );

  async function handlePhotoUpload(e) {
    const file = e.target.files?.[0];
    setFormError('');
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setFormError('Please select a valid image file (PNG, JPG, WEBP) of your seat layout.');
      return;
    }

    setExtracting(true);
    try {
      const result = await extractSeatLayoutFromImageFile(file);
      if (!result.tiers.length || result.totalSeats === 0) {
        setPhotoPreviewUrl(result.annotatedPreviewUrl);
        setExtractedTiers([]);
        setFormError(
          'Could not detect clear seat boxes in this photo. Try a sharper screenshot of the seat map grid, or switch to Manual Tiers.'
        );
        return;
      }

      const numbered = applyNumberingDirection(result.tiers, numberingDir);
      setExtractedTiers(numbered);
      setPhotoPreviewUrl(result.annotatedPreviewUrl);
      setBuilderMode('photo');
    } catch (err) {
      setFormError(err.message || 'Unable to analyze seat map image.');
    } finally {
      setExtracting(false);
    }
  }

  function handleChangeNumbering(dir) {
    setNumberingDir(dir);
    setExtractedTiers((prev) => applyNumberingDirection(prev, dir));
  }

  function updateExtractedTier(tIdx, patch) {
    setFormError('');
    setExtractedTiers((prev) =>
      prev.map((t, i) => (i === tIdx ? { ...t, ...patch } : t))
    );
  }

  function toggleExtractedCell(tIdx, rIdx, cIdx) {
    setFormError('');
    setExtractedTiers((prev) => {
      const next = prev.map((tier, ti) => {
        if (ti !== tIdx) return tier;
        const rows = tier.rows.map((row, ri) => {
          if (ri !== rIdx) return row;
          const cells = row.cells.map((cell, ci) =>
            ci === cIdx ? (cell ? null : '01') : cell
          );
          return { ...row, cells };
        });
        return { ...tier, rows };
      });
      return applyNumberingDirection(next, numberingDir);
    });
  }

  function removeExtractedRow(tIdx, rIdx) {
    setFormError('');
    setExtractedTiers((prev) =>
      prev
        .map((tier, ti) =>
          ti !== tIdx
            ? tier
            : { ...tier, rows: tier.rows.filter((_, ri) => ri !== rIdx) }
        )
        .filter((tier) => tier.rows.length > 0)
    );
  }

  function updateTier(idx, patch) {
    setFormError('');
    setTierDrafts((prev) => prev.map((t, i) => (i === idx ? { ...t, ...patch } : t)));
  }

  function addTier() {
    setFormError('');
    setTierDrafts((prev) => [
      ...prev,
      { name: '', price: '', rowsCount: 4, seatsPerRow: 10, centerAisle: true }
    ]);
  }

  function removeTier(idx) {
    setFormError('');
    setTierDrafts((prev) => prev.filter((_, i) => i !== idx));
  }

  async function handleSaveBuilder(e) {
    e.preventDefault();
    setFormError('');

    if (builderMode === 'photo') {
      if (extractedTiers.length === 0 || extractedSeatTotal === 0) {
        setFormError('Upload a seat layout photo to extract seats first, or switch to Manual Tiers.');
        return;
      }
      for (const t of extractedTiers) {
        if (!String(t.name || '').trim()) {
          setFormError('Enter a section name for every detected tier.');
          return;
        }
        if (t.price === '' || Number(t.price) < 0 || !Number.isFinite(Number(t.price))) {
          setFormError(`Enter a valid ticket price for "${t.name}".`);
          return;
        }
      }

      const payload = {
        screenName,
        format: screenFormat,
        totalSeats: extractedSeatTotal,
        extractedFromPhoto: true,
        tiers: extractedTiers.map((t) => ({
          ...t,
          name: String(t.name).trim().toUpperCase(),
          price: Number(t.price || 0)
        })),
        defaultSold: []
      };

      setSaving(true);
      try {
        await onSaveLayout?.(screenName, payload);
        setIsEditing(false);
      } catch (err) {
        setFormError(err.message || 'Failed to save screen layout.');
      } finally {
        setSaving(false);
      }
      return;
    }

    if (tierDrafts.length === 0) {
      setFormError('Add at least one seating section/tier.');
      return;
    }

    for (const t of tierDrafts) {
      if (!String(t.name || '').trim()) {
        setFormError('Enter a name for every seating section (e.g. Gold, Silver, VIP).');
        return;
      }
      if (Number(t.price) < 0 || String(t.price).trim() === '') {
        setFormError(`Enter a valid ticket price for "${t.name}".`);
        return;
      }
      if ((Number(t.rowsCount) || 0) < 1 || (Number(t.seatsPerRow) || 0) < 1) {
        setFormError(`Rows and seats per row must be at least 1 for "${t.name}".`);
        return;
      }
    }

    const generated = buildGeneratedLayout({
      screenName,
      format: screenFormat,
      tiers: tierDrafts
    });

    setSaving(true);
    try {
      await onSaveLayout?.(screenName, generated);
      setIsEditing(false);
    } catch (err) {
      setFormError(err.message || 'Failed to save screen layout.');
    } finally {
      setSaving(false);
    }
  }

  if (isEditing || !layout) {
    return (
      <form onSubmit={handleSaveBuilder} className="zead-layout-stage space-y-5 rounded-2xl p-5 sm:p-7">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zead-ring/80 pb-4">
          <div>
            <h3 className="text-base font-bold text-zead-text">
              {layout ? `Edit Seat Layout — ${screenName}` : `Create Seat Layout — ${screenName}`}
            </h3>
            <p className="text-xs text-zead-muted">
              Define your seating sections, ticket prices, row counts, and seats per row for {screenName} ({screenFormat}).
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-lg border border-zead-gold/40 bg-zead-bg px-3 py-1.5 text-xs font-semibold text-zead-gold">
              Total Seats: {builderMode === 'photo' ? extractedSeatTotal : draftSeatTotal}
            </span>
            <button
              type="submit"
              disabled={saving || (builderMode === 'photo' && extractedSeatTotal === 0)}
              className="zead-accept-btn cursor-pointer rounded-xl px-4 py-1.5 text-xs font-bold text-white disabled:cursor-not-allowed disabled:opacity-45"
            >
              {saving
                ? 'Saving...'
                : builderMode === 'photo'
                  ? `Save Layout (${extractedSeatTotal} seats)`
                  : 'Save Layout'}
            </button>
            {layout && (
              <button
                type="button"
                onClick={() => {
                  setTierDrafts(tiersToDrafts(layout));
                  setExtractedTiers(layout?.extractedFromPhoto && layout?.tiers ? layout.tiers : []);
                  setIsEditing(false);
                }}
                className="cursor-pointer rounded-lg border border-zead-ring bg-zead-surface px-3 py-1.5 text-xs font-semibold text-zead-muted hover:text-zead-text"
              >
                Cancel
              </button>
            )}
          </div>
        </div>

        {/* Mode Switcher: Photo Seat Extraction vs Manual Tier Builder */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setFormError('');
              setBuilderMode('photo');
            }}
            className={`cursor-pointer rounded-xl px-4 py-2 text-xs font-semibold transition ${
              builderMode === 'photo'
                ? 'bg-zead-blue text-white shadow-md'
                : 'border border-zead-ring bg-zead-surface text-zead-muted hover:text-zead-text'
            }`}
          >
            Extract from Photo
          </button>
          <button
            type="button"
            onClick={() => {
              setFormError('');
              setBuilderMode('manual');
            }}
            className={`cursor-pointer rounded-xl px-4 py-2 text-xs font-semibold transition ${
              builderMode === 'manual'
                ? 'bg-zead-blue text-white shadow-md'
                : 'border border-zead-ring bg-zead-surface text-zead-muted hover:text-zead-text'
            }`}
          >
            Manual Tier Builder
          </button>
        </div>

        {formError && (
          <div className="rounded-xl border border-red-500/40 bg-red-500/15 px-4 py-2.5 text-xs font-medium text-red-700">
            {formError}
          </div>
        )}

        {builderMode === 'photo' ? (
          <div className="space-y-5">
            <div className="rounded-xl border border-dashed border-zead-gold/45 bg-zead-surface/65 p-5">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h4 className="text-sm font-bold text-zead-text">
                    Upload Seat Map Photo (PNG / JPG)
                  </h4>
                  <p className="mt-1 text-xs text-zead-muted">
                    Detects seat boxes, rows, aisle gaps, and vertical tier splits offline in your
                    browser. Then enter section names &amp; ticket prices below.
                  </p>
                </div>
                <label className="zead-approve-btn cursor-pointer rounded-xl px-4 py-2 text-xs font-semibold text-white">
                  {extracting ? 'Scanning Photo...' : photoPreviewUrl ? 'Upload Another Photo' : 'Choose Seat Map Photo'}
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handlePhotoUpload}
                    className="hidden"
                  />
                </label>
              </div>
            </div>

            {(photoPreviewUrl || extractedTiers.length > 0) && (
              <div className="grid gap-4 lg:grid-cols-12">
                {photoPreviewUrl && (
                  <div className="rounded-xl border border-zead-ring bg-zead-bg/80 p-3 lg:col-span-5">
                    <div className="mb-2 flex items-center justify-between text-[11px] font-semibold text-zead-muted">
                      <span>Detected Seats Overlay</span>
                      <span className="text-emerald-700">{extractedSeatTotal} seats found</span>
                    </div>
                    <img
                      src={photoPreviewUrl}
                      alt="Detected seats preview"
                      className="max-h-96 w-full rounded-lg border border-zead-ring object-contain bg-white/5"
                    />
                  </div>
                )}

                <div
                  className={`space-y-4 rounded-xl border border-zead-ring bg-zead-surface/75 p-4 ${
                    photoPreviewUrl ? 'lg:col-span-7' : 'lg:col-span-12'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zead-ring/70 pb-3">
                    <div>
                      <div className="text-xs font-bold text-zead-text">
                        Edit Extracted Sections, Prices &amp; Seats
                      </div>
                      <div className="text-[11px] text-zead-muted">
                        Click any seat or dashed gap cell to toggle Seat ↔ Aisle.
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleChangeNumbering('ltr')}
                        className={`cursor-pointer rounded-lg px-2.5 py-1 text-[11px] font-semibold ${
                          numberingDir === 'ltr'
                            ? 'bg-zead-blue text-white'
                            : 'border border-zead-ring bg-zead-bg text-zead-muted'
                        }`}
                      >
                        01 → N
                      </button>
                      <button
                        type="button"
                        onClick={() => handleChangeNumbering('rtl')}
                        className={`cursor-pointer rounded-lg px-2.5 py-1 text-[11px] font-semibold ${
                          numberingDir === 'rtl'
                            ? 'bg-zead-blue text-white'
                            : 'border border-zead-ring bg-zead-bg text-zead-muted'
                        }`}
                      >
                        N → 01
                      </button>
                    </div>
                  </div>

                  {extractedTiers.length === 0 ? (
                    <div className="py-6 text-center text-xs text-zead-muted">
                      No seats detected from this image yet.
                    </div>
                  ) : (
                    <div className="max-h-[420px] space-y-4 overflow-y-auto pr-1">
                      {extractedTiers.map((tier, tIdx) => (
                        <div
                          key={tIdx}
                          className="space-y-3 rounded-xl border border-zead-ring bg-zead-bg/65 p-3.5"
                        >
                          <div className="grid gap-2.5 sm:grid-cols-2">
                            <div>
                              <label className="mb-1 block text-[10px] font-semibold uppercase text-zead-muted">
                                Section Name *
                              </label>
                              <input
                                type="text"
                                placeholder="e.g. Lounge Sofa / Diamond"
                                value={tier.name}
                                onChange={(e) => updateExtractedTier(tIdx, { name: e.target.value })}
                                className="zead-admin-input w-full rounded-lg px-3 py-1.5 text-xs text-zead-text"
                              />
                            </div>
                            <div>
                              <label className="mb-1 block text-[10px] font-semibold uppercase text-zead-muted">
                                Ticket Price (₹) *
                              </label>
                              <input
                                type="number"
                                min="0"
                                step="any"
                                placeholder="250"
                                value={tier.price}
                                onChange={(e) => updateExtractedTier(tIdx, { price: e.target.value })}
                                className="zead-admin-input w-full rounded-lg px-3 py-1.5 text-xs font-semibold text-zead-gold"
                              />
                            </div>
                          </div>

                          <div className="space-y-1.5 overflow-x-auto pb-1">
                            {tier.rows.map((row, rIdx) => (
                              <div key={`${tIdx}-${row.label}-${rIdx}`} className="flex items-center gap-2">
                                <span className="w-5 shrink-0 text-[10px] font-bold text-zead-gold">
                                  {row.label}
                                </span>
                                <div className="flex items-center gap-1">
                                  {row.cells.map((cell, cIdx) => (
                                    <button
                                      key={cIdx}
                                      type="button"
                                      onClick={() => toggleExtractedCell(tIdx, rIdx, cIdx)}
                                      title={cell ? 'Click to make aisle gap' : 'Click to add seat'}
                                      className={`flex h-6 w-6 shrink-0 cursor-pointer items-center justify-center rounded text-[9px] font-bold transition ${
                                        cell
                                          ? 'border border-emerald-400/70 bg-emerald-500/15 text-emerald-700 hover:bg-red-500/20'
                                          : 'border border-dashed border-zead-ring/70 bg-transparent text-transparent hover:border-zead-gold/50 hover:text-zead-gold'
                                      }`}
                                    >
                                      {cell || '+'}
                                    </button>
                                  ))}
                                </div>
                                <button
                                  type="button"
                                  onClick={() => removeExtractedRow(tIdx, rIdx)}
                                  title="Remove this row"
                                  className="ml-1 shrink-0 cursor-pointer rounded px-1.5 py-0.5 text-[10px] text-red-600/85 hover:bg-red-500/15 hover:text-red-700"
                                >
                                  ×
                                </button>
                              </div>
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            <div className="flex justify-end pt-2">
              <button
                type="submit"
                disabled={saving || extractedSeatTotal === 0}
                className="zead-accept-btn cursor-pointer rounded-xl px-6 py-2.5 text-xs font-bold text-white disabled:cursor-not-allowed disabled:opacity-45"
              >
                {saving
                  ? 'Saving Layout...'
                  : `Save Extracted ${screenName} Layout (${extractedSeatTotal} seats)`}
              </button>
            </div>
          </div>
        ) : (
          <>
            <div className="space-y-3">
          {tierDrafts.map((tier, idx) => (
            <div
              key={idx}
              className="grid gap-3 rounded-xl border border-zead-ring bg-zead-surface/75 p-4 sm:grid-cols-12 sm:items-end"
            >
              <div className="sm:col-span-3">
                <label className="mb-1 block text-[11px] font-medium text-zead-muted">
                  Section / Tier Name
                </label>
                <input
                  type="text"
                  placeholder="e.g. Lounge / Diamond"
                  value={tier.name}
                  onChange={(e) => updateTier(idx, { name: e.target.value })}
                  className="zead-admin-input w-full rounded-lg px-3 py-2 text-xs text-zead-text"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="mb-1 block text-[11px] font-medium text-zead-muted">
                  Ticket Price (₹)
                </label>
                <input
                  type="number"
                  min="0"
                  step="any"
                  placeholder="250"
                  value={tier.price}
                  onChange={(e) => updateTier(idx, { price: e.target.value })}
                  className="zead-admin-input w-full rounded-lg px-3 py-2 text-xs font-semibold text-zead-gold"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="mb-1 block text-[11px] font-medium text-zead-muted">
                  Rows
                </label>
                <input
                  type="number"
                  min="1"
                  max="26"
                  value={tier.rowsCount}
                  onChange={(e) => updateTier(idx, { rowsCount: e.target.value })}
                  className="zead-admin-input w-full rounded-lg px-3 py-2 text-xs text-zead-text"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="mb-1 block text-[11px] font-medium text-zead-muted">
                  Seats / Row
                </label>
                <input
                  type="number"
                  min="1"
                  max="40"
                  value={tier.seatsPerRow}
                  onChange={(e) => updateTier(idx, { seatsPerRow: e.target.value })}
                  className="zead-admin-input w-full rounded-lg px-3 py-2 text-xs text-zead-text"
                />
              </div>

              <div className="flex items-center justify-between gap-2 sm:col-span-3">
                <label className="flex cursor-pointer items-center gap-1.5 text-xs text-zead-muted">
                  <input
                    type="checkbox"
                    checked={Boolean(tier.centerAisle)}
                    onChange={(e) => updateTier(idx, { centerAisle: e.target.checked })}
                    className="h-3.5 w-3.5 accent-[#3b6cf5]"
                  />
                  <span>Center Aisle</span>
                </label>

                {tierDrafts.length > 1 && (
                  <button
                    type="button"
                    onClick={() => removeTier(idx)}
                    className="cursor-pointer rounded-lg border border-red-500/35 bg-red-500/10 px-2.5 py-1.5 text-[11px] font-semibold text-red-700 hover:bg-red-500/20"
                  >
                    Remove
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
          <button
            type="button"
            onClick={addTier}
            className="cursor-pointer rounded-xl border border-zead-gold/45 bg-zead-gold/10 px-4 py-2 text-xs font-semibold text-zead-gold hover:bg-zead-gold/20"
          >
            + Add Section / Tier
          </button>

          <button
            type="submit"
            disabled={saving}
            className="zead-approve-btn cursor-pointer rounded-xl px-6 py-2.5 text-xs font-bold text-white disabled:opacity-50"
          >
            {saving ? 'Saving Layout...' : `Save ${screenName} Layout`}
          </button>
        </div>
          </>
        )}
      </form>
    );
  }

  return (
    <div className="zead-layout-stage rounded-2xl p-5 sm:p-7">
      {/* Top Info & Zoom Toolbar */}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4 border-b border-zead-ring/80 pb-4">
        <div className="flex flex-wrap items-center gap-3">
          <span className="rounded-lg border border-zead-blue/45 bg-zead-blue/15 px-3 py-1 text-xs font-bold text-blue-700">
            {layout.screenName} • {layout.format}
          </span>
          <span className="text-xs text-zead-muted">
            <strong className="text-zead-gold">{totalSeats}</strong> Total Seats •{' '}
            <strong className="text-zead-text">{layout.tiers.length}</strong>{' '}
            {layout.tiers.length === 1 ? 'Section' : 'Sections'}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setIsEditing(true)}
            className="cursor-pointer rounded-lg border border-zead-gold/45 bg-zead-gold/10 px-3 py-1 text-xs font-semibold text-zead-gold hover:bg-zead-gold/20"
          >
            Edit Layout
          </button>
          {onDeleteLayout && (
            <button
              type="button"
              onClick={() => onDeleteLayout(screenName)}
              className="cursor-pointer rounded-lg border border-red-500/35 bg-red-500/10 px-3 py-1 text-xs font-semibold text-red-700 hover:bg-red-500/20"
            >
              Delete
            </button>
          )}
          <button
            type="button"
            onClick={() => setZoom((z) => Math.max(0.7, Number((z - 0.1).toFixed(2))))}
            className="cursor-pointer rounded-lg border border-zead-ring bg-zead-surface px-2.5 py-1 text-xs font-bold text-zead-text hover:border-zead-gold/50"
            title="Zoom Out"
          >
            −
          </button>
          <span className="min-w-[44px] text-center text-xs font-semibold text-zead-muted">
            {Math.round(zoom * 100)}%
          </span>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(1.25, Number((z + 0.1).toFixed(2))))}
            className="cursor-pointer rounded-lg border border-zead-ring bg-zead-surface px-2.5 py-1 text-xs font-bold text-zead-text hover:border-zead-gold/50"
            title="Zoom In"
          >
            +
          </button>
        </div>
      </div>

      {/* Seat Grid Container */}
      <div className="overflow-x-auto pb-4">
        <div
          className="mx-auto flex w-max flex-col items-stretch space-y-7 transition-transform duration-150"
          style={{ transform: `scale(${zoom})`, transformOrigin: 'top center' }}
        >
          {layout.tiers.map((tier) => (
            <div key={tier.name} className="w-full space-y-2.5">
              <div className="border-b border-zead-ring/80 pb-1.5 text-left">
                <span className="text-xs font-bold tracking-wider text-zead-gold">
                  ₹{tier.price} {tier.name}
                </span>
              </div>

              <div className="space-y-1.5">
                {tier.rows.map((row, rowIdx) => (
                  <div key={`${tier.name}-${row.label}-${rowIdx}`} className="flex items-center gap-4">
                    <span className="w-5 shrink-0 text-left text-[11px] font-bold text-zead-muted">
                      {row.label}
                    </span>

                    <div className="flex items-center gap-1.5">
                      {row.cells.map((cell, cellIdx) => {
                        if (!cell) {
                          return <span key={cellIdx} className="inline-block h-[28px] w-[28px]" />;
                        }
                        return (
                          <span key={`${tier.name}-${row.label}-${cell}-${cellIdx}`} className="zead-seat-box">
                            {cell}
                          </span>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}

          {/* Screen Indicator */}
          <div className="w-full pt-6 text-center">
            <div className="zead-screen-trapezoid" />
            <p className="mt-3 text-xs font-semibold tracking-wide text-zead-muted">
              All eyes this way please!
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
