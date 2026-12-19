import { useState } from 'react';
import { Link } from 'react-router-dom';
import './HomePage.css';

export default function HomePage() {
  const [count, setCount] = useState(0);

  return (
    <div className="space-y-8">
      <section className="zead-hero-panel rounded-2xl p-8 sm:p-10">
        <div className="zead-orbital-ring" aria-hidden="true" />

        <div className="relative z-10 flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
          <div className="max-w-xl space-y-3">
            <span className="inline-flex items-center gap-2 rounded-full border border-zead-gold/35 bg-zead-elevated/90 px-3 py-1 text-xs font-semibold uppercase tracking-widest text-zead-gold">
              ZEAD PWA Theme
            </span>
            <h1 className="text-3xl font-bold tracking-tight text-zead-text sm:text-4xl">
              Ready for your <span className="text-zead-blue">ZEAD</span> workspace
            </h1>
            <p className="text-sm leading-relaxed text-zead-muted sm:text-base">
              Built with Vite, React, React Router, Tailwind CSS, and component-scoped stylesheets
              following your Cobalt Blue, Champagne Gold, and Midnight Obsidian logo palette.
            </p>
          </div>

          <div className="flex h-24 w-24 shrink-0 items-center justify-center rounded-2xl border border-zead-gold/30 bg-zead-bg/85 p-3 shadow-lg">
            <img src="/zead-icon.svg" alt="ZEAD Emblem" className="h-full w-full" />
          </div>
        </div>

        <div className="zead-horizon-divider my-7" />

        <div className="relative z-10 flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => setCount((c) => c + 1)}
            className="zead-primary-btn cursor-pointer rounded-xl px-5 py-2.5 text-sm font-semibold text-white"
          >
            Interactive Test Counter: {count}
          </button>

          <Link
            to="/login"
            className="rounded-xl border border-zead-blue/50 bg-zead-blue/15 px-5 py-2.5 text-sm font-semibold text-zead-text transition hover:bg-zead-blue/25"
          >
            Open Login Page
          </Link>

          <Link
            to="/about"
            className="rounded-xl border border-zead-gold/40 bg-zead-elevated/80 px-5 py-2.5 text-sm font-semibold text-zead-gold transition hover:bg-zead-elevated"
          >
            View Theme & Structure
          </Link>
        </div>
      </section>
    </div>
  );
}
