import { useMemo, useState } from 'react';
import { SHENOYS_LAYOUTS } from '../../api/screenLayouts';
import './ScreenLayoutViewer.css';

export default function ScreenLayoutViewer({ screenName }) {
  const layout = SHENOYS_LAYOUTS[screenName] || SHENOYS_LAYOUTS['Screen 1'];
  const [zoom, setZoom] = useState(1);

  const totalSeats = useMemo(() => {
    let total = 0;
    for (const tier of layout.tiers) {
      for (const row of tier.rows) {
        for (const cell of row.cells) {
          if (cell) total += 1;
        }
      }
    }
    return total;
  }, [layout]);

  return (
    <div className="zead-layout-stage rounded-2xl p-5 sm:p-7">
      {/* Top Info & Zoom Toolbar */}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4 border-b border-zead-ring/80 pb-4">
        <div className="flex flex-wrap items-center gap-3">
          <span className="rounded-lg border border-zead-blue/45 bg-zead-blue/15 px-3 py-1 text-xs font-bold text-blue-200">
            {layout.screenName} • {layout.format}
          </span>
          <span className="text-xs text-zead-muted">
            <strong className="text-zead-gold">{totalSeats}</strong> Total Seats •{' '}
            <strong className="text-zead-text">{layout.tiers.length}</strong>{' '}
            {layout.tiers.length === 1 ? 'Section' : 'Sections'}
          </span>
        </div>

        <div className="flex items-center gap-2">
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
          className="mx-auto flex w-max flex-col items-center space-y-7 transition-transform duration-150"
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
                          <span key={`${tier.name}-${row.label}-${cell}`} className="zead-seat-box">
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
