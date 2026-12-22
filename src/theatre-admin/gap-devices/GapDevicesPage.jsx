import { useEffect, useMemo, useState } from 'react';
import { formatBytes } from '../../api/zeadApi';

function parseShowMinutes(timeStr) {
  const match = /^(\d{1,2}):(\d{2})\s*(AM|PM)$/i.exec(String(timeStr || '').trim());
  if (!match) return null;
  let hours = Number(match[1]);
  const mins = Number(match[2]);
  const meridiem = match[3].toUpperCase();
  if (meridiem === 'PM' && hours !== 12) hours += 12;
  if (meridiem === 'AM' && hours === 12) hours = 0;
  return hours * 60 + mins;
}

function formatMinutesAsTime(totalMinutes) {
  const normalized = ((totalMinutes % 1440) + 1440) % 1440;
  const h24 = Math.floor(normalized / 60);
  const mins = normalized % 60;
  const meridiem = h24 >= 12 ? 'PM' : 'AM';
  const h12 = h24 % 12 || 12;
  return `${h12}:${String(mins).padStart(2, '0')} ${meridiem}`;
}

function computePreShowStartTime(showTime, minutesBefore) {
  const showMins = parseShowMinutes(showTime);
  if (showMins === null) return showTime;
  return formatMinutesAsTime(showMins - Number(minutesBefore || 0));
}

function formatSyncTime(iso) {
  if (!iso) return 'Not synced yet';
  try {
    return new Date(iso).toLocaleString(undefined, {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  } catch {
    return 'Not synced yet';
  }
}

export default function GapDevicesPage({
  activeTheatre,
  screens,
  shows,
  deals,
  gapConfig,
  onAddDevice,
  onSaveDevice,
  onDeleteDevice,
  onPlayVideo,
  onNavigateTab
}) {
  const devices = useMemo(() => gapConfig?.devices || [], [gapConfig]);

  const unlinkedScreens = useMemo(
    () =>
      screens.filter(
        (screen) => !devices.some((d) => d.screenName.toLowerCase() === screen.name.toLowerCase())
      ),
    [screens, devices]
  );

  const [newScreenName, setNewScreenName] = useState('');
  const [newDeviceId, setNewDeviceId] = useState('');
  const [newDeviceName, setNewDeviceName] = useState('');
  const [newFirmware, setNewFirmware] = useState('');
  const [newStorageGb, setNewStorageGb] = useState('');
  const [adding, setAdding] = useState(false);

  const [drafts, setDrafts] = useState({});
  const [savingId, setSavingId] = useState('');
  const [statusNotice, setStatusNotice] = useState('');

  useEffect(() => {
    if (unlinkedScreens.length > 0 && !unlinkedScreens.some((s) => s.name === newScreenName)) {
      setNewScreenName(unlinkedScreens[0].name);
    } else if (unlinkedScreens.length === 0) {
      setNewScreenName('');
    }
  }, [unlinkedScreens, newScreenName]);

  useEffect(() => {
    const next = {};
    for (const dev of devices) {
      next[dev.deviceId] = {
        preShowMinutesBefore: dev.preShowMinutesBefore ?? 0,
        intervalDelaySeconds: dev.intervalDelaySeconds ?? 0,
        intervalDurationMinutes: dev.intervalDurationMinutes ?? 0,
        autoPlayPreShow: dev.autoPlayPreShow !== false,
        autoPlayInterval: dev.autoPlayInterval !== false
      };
    }
    setDrafts(next);
  }, [devices]);

  const acceptedDeals = useMemo(
    () => deals.filter((d) => d.status === 'Accepted'),
    [deals]
  );

  function adsForDevice(screenName) {
    return acceptedDeals.filter(
      (deal) => !deal.selectedScreens?.length || deal.selectedScreens.includes(screenName)
    );
  }

  function updateDraft(deviceId, patch) {
    setStatusNotice('');
    setDrafts((prev) => ({
      ...prev,
      [deviceId]: { ...(prev[deviceId] || {}), ...patch }
    }));
  }

  async function handleAddDeviceSubmit(e) {
    e.preventDefault();
    setStatusNotice('');
    if (!newScreenName) {
      setStatusNotice('Select a screen to pair a GAP hardware device.');
      return;
    }
    if (!newDeviceId.trim()) {
      setStatusNotice('Please enter your GAP hardware serial / ID.');
      return;
    }

    setAdding(true);
    try {
      await onAddDevice({
        screenName: newScreenName,
        deviceId: newDeviceId.trim(),
        deviceName: newDeviceName.trim(),
        firmware: newFirmware.trim(),
        storageTotalGb: newStorageGb ? Number(newStorageGb) : 0
      });
      setNewDeviceId('');
      setNewDeviceName('');
      setNewFirmware('');
      setNewStorageGb('');
      setStatusNotice(`Added GAP hardware device for ${newScreenName}.`);
    } catch (err) {
      setStatusNotice(err.message || 'Could not add GAP device.');
    } finally {
      setAdding(false);
    }
  }

  async function handleSave(deviceId, syncNow = false) {
    setStatusNotice('');
    setSavingId(deviceId);
    try {
      const draft = drafts[deviceId] || {};
      await onSaveDevice(deviceId, {
        preShowMinutesBefore: Number(draft.preShowMinutesBefore ?? 0),
        intervalDelaySeconds: Number(draft.intervalDelaySeconds ?? 0),
        intervalDurationMinutes: Number(draft.intervalDurationMinutes ?? 0),
        autoPlayPreShow: Boolean(draft.autoPlayPreShow),
        autoPlayInterval: Boolean(draft.autoPlayInterval),
        syncNow
      });
      setStatusNotice(
        syncNow
          ? `Synced downloaded ad playlist & timings to ${deviceId}.`
          : `Saved ad playback timing configuration for ${deviceId}.`
      );
    } catch (err) {
      setStatusNotice(err.message || `Failed to update ${deviceId}.`);
    } finally {
      setSavingId('');
    }
  }

  async function handleRemoveDevice(deviceId) {
    setStatusNotice('');
    await onDeleteDevice?.(deviceId);
    setStatusNotice(`Removed GAP device ${deviceId}.`);
  }

  return (
    <div className="space-y-6">
      {/* Fleet Summary Banner */}
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="zead-theatre-card rounded-2xl p-5">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-zead-muted">
            GAP Hardware Nodes
          </div>
          <div className="mt-1.5 text-2xl font-bold text-emerald-700">
            {devices.length} {devices.length === 1 ? 'Device' : 'Devices'}
          </div>
          <div className="mt-1 text-xs text-zead-muted">
            Linked to {activeTheatre.name} screens
          </div>
        </div>

        <div className="zead-theatre-card rounded-2xl p-5">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-zead-muted">
            Downloaded Ad Contents
          </div>
          <div className="mt-1.5 text-2xl font-bold text-zead-gold">
            {acceptedDeals.length} {acceptedDeals.length === 1 ? 'Ad Spot' : 'Ad Spots'}
          </div>
          <div className="mt-1 text-xs text-zead-muted">
            From accepted theatre ad deals
          </div>
        </div>

        <div className="zead-theatre-card rounded-2xl p-5">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-zead-muted">
            Configured Show Timings
          </div>
          <div className="mt-1.5 text-2xl font-bold text-blue-700">{shows.length} Shows</div>
          <div className="mt-1 text-xs text-zead-muted">
            Pre-show & interval triggers align to your shows
          </div>
        </div>
      </div>

      {statusNotice && (
        <div className="rounded-xl border border-zead-gold/45 bg-zead-gold/10 px-4 py-3 text-xs font-medium text-zead-gold">
          {statusNotice}
        </div>
      )}

      {/* Add GAP Hardware Device Form */}
      <section className="zead-theatre-card rounded-2xl p-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-zead-text">Pair GAP Hardware Device</h3>
            <p className="text-xs text-zead-muted">
              Link each screen's GAP media player hardware to manage downloaded ads and playback start times.
            </p>
          </div>
          {screens.length === 0 && (
            <button
              type="button"
              onClick={() => onNavigateTab?.('screens-shows')}
              className="zead-approve-btn cursor-pointer rounded-xl px-4 py-2 text-xs font-semibold text-white"
            >
              + Add Screens First
            </button>
          )}
        </div>

        {screens.length === 0 ? (
          <div className="rounded-xl border border-zead-ring bg-zead-bg/60 p-4 text-xs text-zead-muted">
            No screens added yet. Go to <strong>Screens & Shows</strong> to add your screens first.
          </div>
        ) : unlinkedScreens.length === 0 ? (
          <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-xs text-emerald-700">
            All {screens.length} configured screens already have a GAP hardware player paired.
          </div>
        ) : (
          <form onSubmit={handleAddDeviceSubmit} className="grid gap-3 sm:grid-cols-12 sm:items-end">
            <div className="sm:col-span-3">
              <label className="mb-1 block text-[11px] font-medium text-zead-muted">
                Select Screen *
              </label>
              <select
                value={newScreenName}
                onChange={(e) => setNewScreenName(e.target.value)}
                className="zead-admin-input w-full rounded-xl px-3.5 py-2.5 text-xs text-zead-text"
              >
                {unlinkedScreens.map((screen) => (
                  <option key={screen.name} value={screen.name}>
                    {screen.name} ({screen.format})
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-3">
              <label className="mb-1 block text-[11px] font-medium text-zead-muted">
                GAP Device ID / Serial *
              </label>
              <input
                type="text"
                placeholder="Enter hardware ID"
                value={newDeviceId}
                onChange={(e) => setNewDeviceId(e.target.value)}
                className="zead-admin-input w-full rounded-xl px-3.5 py-2.5 text-xs text-zead-text"
                required
              />
            </div>

            <div className="sm:col-span-2">
              <label className="mb-1 block text-[11px] font-medium text-zead-muted">
                Device Name (optional)
              </label>
              <input
                type="text"
                placeholder="e.g. Rack Player 1"
                value={newDeviceName}
                onChange={(e) => setNewDeviceName(e.target.value)}
                className="zead-admin-input w-full rounded-xl px-3.5 py-2.5 text-xs text-zead-text"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="mb-1 block text-[11px] font-medium text-zead-muted">
                Firmware (optional)
              </label>
              <input
                type="text"
                placeholder="e.g. v3.4"
                value={newFirmware}
                onChange={(e) => setNewFirmware(e.target.value)}
                className="zead-admin-input w-full rounded-xl px-3.5 py-2.5 text-xs text-zead-text"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="mb-1 block text-[11px] font-medium text-zead-muted">
                Storage GB (optional)
              </label>
              <input
                type="number"
                min="0"
                placeholder="e.g. 64"
                value={newStorageGb}
                onChange={(e) => setNewStorageGb(e.target.value)}
                className="zead-admin-input w-full rounded-xl px-3.5 py-2.5 text-xs text-zead-text"
              />
            </div>

            <div className="sm:col-span-12 sm:flex sm:justify-end">
              <button
                type="submit"
                disabled={adding}
                className="zead-approve-btn w-full cursor-pointer rounded-xl px-5 py-2.5 text-xs font-bold text-white disabled:opacity-50 sm:w-auto"
              >
                {adding ? 'Adding...' : '+ Add GAP Device'}
              </button>
            </div>
          </form>
        )}
      </section>

      {/* Downloaded Ad Inventory Across GAP Devices */}
      <section className="zead-theatre-card rounded-2xl p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-zead-text">
              Downloaded Ad Contents on GAP Hardware
            </h3>
            <p className="text-xs text-zead-muted">
              All approved MP4 advertisements currently downloaded and ready for automated playback.
            </p>
          </div>
          <span className="rounded-full border border-emerald-500/40 bg-emerald-500/15 px-3 py-1 text-[11px] font-semibold text-emerald-700">
            {acceptedDeals.length} Active Downloads
          </span>
        </div>

        {acceptedDeals.length === 0 ? (
          <div className="rounded-xl border border-zead-ring bg-zead-bg/60 p-8 text-center text-xs text-zead-muted">
            No accepted ad campaigns yet. Once you accept an advertiser bid in Ad Requests, its MP4 ad file downloads onto the assigned GAP devices.
          </div>
        ) : (
          <div className="grid gap-3 md:grid-cols-2">
            {acceptedDeals.map((deal) => (
              <div
                key={deal.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-zead-ring bg-zead-bg/70 p-4"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-md border border-emerald-500/40 bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                      Downloaded
                    </span>
                    <span className="text-[10px] font-semibold text-zead-gold">
                      {deal.adDuration || '—'}
                    </span>
                  </div>
                  <div className="mt-1.5 truncate text-sm font-bold text-zead-text">
                    {deal.adTitle}
                  </div>
                  <div className="truncate text-[11px] text-zead-muted">
                    {deal.adFile?.originalName || 'Video file'} • {formatBytes(deal.adFile?.size)}
                    {deal.selectedScreens?.length ? ` • ${deal.selectedScreens.join(', ')}` : ''}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onPlayVideo?.(deal)}
                  className="cursor-pointer rounded-lg border border-zead-blue/45 bg-zead-blue/15 px-3 py-1.5 text-xs font-semibold text-blue-700 transition hover:bg-zead-blue/25"
                >
                  Preview MP4
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Per-Screen GAP Device Cards + Timing Configuration */}
      {devices.length > 0 && (
        <div className="grid gap-5 xl:grid-cols-2">
          {devices.map((device) => {
            const draft = drafts[device.deviceId] || device;
            const deviceAds = adsForDevice(device.screenName);
            const usedMb = deviceAds.reduce(
              (sum, d) =>
                sum + Math.round((Number(d.adFile?.size || 0) / (1024 * 1024)) * 10) / 10,
              0
            );
            const isSaving = savingId === device.deviceId;

            return (
              <article key={device.deviceId} className="zead-theatre-card rounded-2xl p-5">
                {/* Device Header */}
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-zead-ring/80 pb-4">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-bold text-zead-gold">
                        {device.deviceId}
                      </span>
                      {device.firmware && (
                        <span className="rounded bg-zead-bg px-2 py-0.5 text-[10px] text-zead-muted">
                          {device.firmware}
                        </span>
                      )}
                      <span className="rounded border border-zead-ring bg-zead-bg px-2 py-0.5 text-[10px] text-zead-muted">
                        {device.status || 'Configured'}
                      </span>
                    </div>
                    <h4 className="mt-1.5 text-base font-bold text-zead-text">
                      {device.screenName} — {device.deviceName || 'GAP Hardware'}
                    </h4>
                    <p className="text-[11px] text-zead-muted">
                      Last synced: {formatSyncTime(device.lastSyncedAt)} • Content used:{' '}
                      {usedMb.toFixed(1)} MB
                      {device.storageTotalMb > 0
                        ? ` / ${Math.round(device.storageTotalMb / 1024)} GB`
                        : ''}
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={isSaving}
                      onClick={() => handleSave(device.deviceId, true)}
                      className="cursor-pointer rounded-xl border border-zead-blue/50 bg-zead-blue/15 px-3 py-1.5 text-xs font-semibold text-blue-700 transition hover:bg-zead-blue/25 disabled:opacity-50"
                    >
                      {isSaving ? 'Syncing...' : 'Sync Device'}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleRemoveDevice(device.deviceId)}
                      className="cursor-pointer rounded-xl border border-red-500/35 bg-red-500/10 px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-500/20"
                    >
                      Remove
                    </button>
                  </div>
                </div>

                {/* Downloaded Content List on this Device */}
                <div className="mt-4">
                  <div className="mb-2 flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-zead-muted">
                    <span>Downloaded Ads on {device.screenName}</span>
                    <span className="text-zead-gold">{deviceAds.length} files</span>
                  </div>

                  {deviceAds.length === 0 ? (
                    <div className="rounded-xl border border-zead-ring/70 bg-zead-bg/55 px-3.5 py-3 text-xs text-zead-muted">
                      No ad contents downloaded on {device.deviceId} yet.
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {deviceAds.map((deal) => (
                        <div
                          key={deal.id}
                          className="flex items-center justify-between gap-2 rounded-xl border border-zead-ring/80 bg-zead-bg/65 px-3 py-2 text-xs"
                        >
                          <div className="min-w-0">
                            <div className="truncate font-semibold text-zead-text">
                              {deal.adTitle}
                            </div>
                            <div className="truncate text-[10px] text-zead-muted">
                              {deal.adFile?.originalName || 'Video'}
                              {deal.adDuration ? ` (${deal.adDuration})` : ''}
                              {deal.shows?.length ? ` • ${deal.shows.join(', ')}` : ''}
                            </div>
                          </div>
                          <span className="shrink-0 rounded border border-emerald-500/40 bg-emerald-500/10 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
                            Synced
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Timing Configuration Controls */}
                <div className="mt-5 space-y-4 rounded-xl border border-zead-ring bg-zead-bg/60 p-4">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-zead-gold">
                    Playback Start Timing Settings
                  </div>

                  {/* Before Show Timing */}
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <label
                        htmlFor={`preshow-${device.deviceId}`}
                        className="text-xs font-semibold text-zead-text"
                      >
                        Start ads before show (minutes)
                      </label>
                      <label className="flex cursor-pointer items-center gap-1.5 text-[11px] text-zead-muted">
                        <input
                          type="checkbox"
                          checked={Boolean(draft.autoPlayPreShow)}
                          onChange={(e) =>
                            updateDraft(device.deviceId, { autoPlayPreShow: e.target.checked })
                          }
                          className="h-3.5 w-3.5 accent-[#3b6cf5]"
                        />
                        <span>Auto-play pre-show</span>
                      </label>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        id={`preshow-${device.deviceId}`}
                        type="number"
                        min="0"
                        max="60"
                        value={draft.preShowMinutesBefore ?? 0}
                        onChange={(e) =>
                          updateDraft(device.deviceId, { preShowMinutesBefore: e.target.value })
                        }
                        className="zead-admin-input w-24 rounded-lg px-3 py-1.5 text-xs font-bold text-zead-gold"
                      />
                      {[5, 10, 15, 20].map((mins) => (
                        <button
                          key={mins}
                          type="button"
                          onClick={() =>
                            updateDraft(device.deviceId, { preShowMinutesBefore: mins })
                          }
                          className={`cursor-pointer rounded-lg px-2.5 py-1 text-[11px] font-semibold transition ${
                            Number(draft.preShowMinutesBefore) === mins
                              ? 'bg-zead-blue text-white'
                              : 'border border-zead-ring bg-zead-surface text-zead-muted hover:text-zead-text'
                          }`}
                        >
                          {mins}m before
                        </button>
                      ))}
                    </div>

                    {/* Live calculated show trigger preview for this screen */}
                    {(() => {
                      const firstScreenName = screens[0]?.name || '';
                      const deviceShows = shows.filter((s) =>
                        s.screenName
                          ? s.screenName === device.screenName
                          : device.screenName === firstScreenName
                      );
                      return deviceShows.length > 0 ? (
                        <div className="flex flex-wrap gap-1.5 pt-1">
                          {deviceShows.map((show) => (
                            <span
                              key={show.id}
                              className="rounded-md border border-zead-ring bg-zead-surface/75 px-2 py-0.5 text-[10px] text-zead-muted"
                            >
                              {show.label}:{' '}
                              <strong className="text-zead-text">
                                {computePreShowStartTime(show.time, draft.preShowMinutesBefore)}
                              </strong>
                            </span>
                          ))}
                        </div>
                      ) : null;
                    })()}
                  </div>

                  {/* Interval Timing */}
                  <div className="border-t border-zead-ring/60 pt-3">
                    <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-zead-text">
                        Interval ad playback timing
                      </span>
                      <label className="flex cursor-pointer items-center gap-1.5 text-[11px] text-zead-muted">
                        <input
                          type="checkbox"
                          checked={Boolean(draft.autoPlayInterval)}
                          onChange={(e) =>
                            updateDraft(device.deviceId, { autoPlayInterval: e.target.checked })
                          }
                          className="h-3.5 w-3.5 accent-[#3b6cf5]"
                        />
                        <span>Auto-play at interval</span>
                      </label>
                    </div>

                    <div className="grid gap-3 sm:grid-cols-2">
                      <div>
                        <label
                          htmlFor={`interval-delay-${device.deviceId}`}
                          className="mb-1 block text-[11px] text-zead-muted"
                        >
                          Start delay after interval begins (seconds)
                        </label>
                        <input
                          id={`interval-delay-${device.deviceId}`}
                          type="number"
                          min="0"
                          max="600"
                          value={draft.intervalDelaySeconds ?? 0}
                          onChange={(e) =>
                            updateDraft(device.deviceId, { intervalDelaySeconds: e.target.value })
                          }
                          className="zead-admin-input w-full rounded-lg px-3 py-1.5 text-xs font-bold text-zead-gold"
                        />
                      </div>

                      <div>
                        <label
                          htmlFor={`interval-duration-${device.deviceId}`}
                          className="mb-1 block text-[11px] text-zead-muted"
                        >
                          Interval ad slot window (minutes)
                        </label>
                        <input
                          id={`interval-duration-${device.deviceId}`}
                          type="number"
                          min="0"
                          max="30"
                          value={draft.intervalDurationMinutes ?? 0}
                          onChange={(e) =>
                            updateDraft(device.deviceId, { intervalDurationMinutes: e.target.value })
                          }
                          className="zead-admin-input w-full rounded-lg px-3 py-1.5 text-xs font-bold text-zead-gold"
                        />
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={isSaving}
                    onClick={() => handleSave(device.deviceId, false)}
                    className="zead-approve-btn w-full cursor-pointer rounded-xl py-2.5 text-xs font-bold text-white disabled:opacity-50"
                  >
                    {isSaving ? 'Saving Configuration...' : `Save ${device.screenName} GAP Settings`}
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
