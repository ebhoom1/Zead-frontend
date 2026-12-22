import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { getUserPortalPath, logoutAccount, readStoredUser } from '../../api/zeadApi';
import './TheatreAdminSidebar.css';

export default function TheatreAdminSidebar({
  activeTab,
  onSelectTab,
  counts
}) {
  const navigate = useNavigate();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const user = readStoredUser();
  const userEmail = user?.email || 'admin@zead.io';
  const theatreLabel = user?.theatreName || 'Theatre';
  const userPortalPath = getUserPortalPath(user);
  const avatarInitial = (user?.name || theatreLabel || userEmail).charAt(0).toUpperCase();

  function handleNavClick(tabId) {
    onSelectTab(tabId);
    setMobileMenuOpen(false);
  }

  async function handleSignOut() {
    await logoutAccount();
    navigate('/');
  }

  const navItems = [
    {
      id: 'overview',
      label: 'Overview',
      count: null,
      icon: (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" className="h-4 w-4">
          <rect x="3" y="3" width="7" height="9" rx="1.5" />
          <rect x="14" y="3" width="7" height="5" rx="1.5" />
          <rect x="14" y="12" width="7" height="9" rx="1.5" />
          <rect x="3" y="16" width="7" height="5" rx="1.5" />
        </svg>
      )
    },
    {
      id: 'screens-shows',
      label: 'Screens & Shows',
      count: counts.screens,
      icon: (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" className="h-4 w-4">
          <rect x="2" y="4" width="20" height="13" rx="2" />
          <path d="M8 21h8M12 17v4" />
        </svg>
      )
    },
    {
      id: 'counter-pos',
      label: 'Counter POS',
      count: null,
      icon: (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" className="h-4 w-4">
          <rect x="2" y="4" width="20" height="14" rx="2" />
          <path d="M6 10h4M6 14h2M14 10h4M8 21h8" />
        </svg>
      )
    },
    {
      id: 'layouts',
      label: 'Layouts',
      count: null,
      icon: (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" className="h-4 w-4">
          <rect x="3" y="3" width="7" height="7" rx="1" />
          <rect x="14" y="3" width="7" height="7" rx="1" />
          <rect x="3" y="14" width="18" height="7" rx="1" />
        </svg>
      )
    },
    {
      id: 'movies',
      label: 'Movies',
      count: counts.movies,
      icon: (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" className="h-4 w-4">
          <rect x="2" y="4" width="20" height="16" rx="2" />
          <path d="M7 4v16M17 4v16M2 12h20" />
        </svg>
      )
    },
    {
      id: 'reports',
      label: 'Reports',
      count: null,
      icon: (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" className="h-4 w-4">
          <line x1="18" y1="20" x2="18" y2="10" />
          <line x1="12" y1="20" x2="12" y2="4" />
          <line x1="6" y1="20" x2="6" y2="14" />
        </svg>
      )
    }
  ];

  return (
    <header className="zead-admin-topbar sticky top-0 z-30 w-full">
      <div className="mx-auto flex max-w-[1600px] items-center justify-between gap-4 px-4 py-3 lg:px-8">
        {/* Brand + Theatre Label */}
        <Link
          to={userPortalPath}
          onClick={() => handleNavClick('overview')}
          className="flex shrink-0 items-center gap-3"
        >
          <span className="zead-admin-logo-box flex h-9 w-9 items-center justify-center rounded-xl p-1.5">
            <img src="/zead-icon.svg" alt="ZEAD logo" className="h-full w-full" />
          </span>
          <div className="leading-none">
            <div className="flex items-center gap-2">
              <span className="text-base font-extrabold tracking-widest text-zead-text">ZEAD</span>
              <span className="rounded bg-zead-blue/15 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-blue-700">
                Admin
              </span>
            </div>
            <div className="mt-1 text-[11px] font-medium text-zead-gold">
              {theatreLabel}
            </div>
          </div>
        </Link>

        {/* Horizontal Top Navigation Pills (Desktop) */}
        <nav
          className="hidden flex-1 items-center justify-center gap-1.5 overflow-x-auto px-2 lg:flex"
          aria-label="Theatre Admin Navigation"
        >
          {navItems.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavClick(item.id)}
                className={`zead-admin-item flex shrink-0 cursor-pointer items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-semibold ${
                  isActive ? 'zead-admin-item--active' : 'text-zead-muted'
                }`}
              >
                <span className="zead-admin-icon-wrap flex h-6 w-6 shrink-0 items-center justify-center rounded-md">
                  {item.icon}
                </span>
                <span>{item.label}</span>
                {item.count !== null && (
                  <span
                    className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                      isActive
                        ? 'bg-zead-blue/15 text-blue-700'
                        : 'bg-zead-elevated text-zead-muted'
                    }`}
                  >
                    {item.count}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Right User + Sign Out + Mobile Menu Trigger */}
        <div className="flex shrink-0 items-center gap-2.5">
          <div className="hidden items-center gap-2.5 rounded-xl border border-zead-ring bg-zead-bg px-3 py-1.5 sm:flex">
            <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#9a7322] to-[#2563eb] p-[1.5px]">
              <div className="flex h-full w-full items-center justify-center rounded-full bg-white text-[11px] font-bold text-zead-text">
                {avatarInitial}
              </div>
            </div>
            <div className="max-w-[140px] leading-tight">
              <div className="truncate text-xs font-semibold text-zead-text">
                {user?.name || userEmail}
              </div>
              <div className="truncate text-[10px] text-zead-muted">{userEmail}</div>
            </div>
          </div>

          <button
            type="button"
            onClick={handleSignOut}
            className="hidden cursor-pointer rounded-xl border border-zead-ring bg-white px-3 py-2 text-xs font-semibold text-zead-text transition hover:border-zead-gold/55 hover:text-zead-gold sm:inline-flex"
          >
            Sign Out
          </button>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-label="Toggle navigation menu"
            className="cursor-pointer rounded-xl border border-zead-ring bg-white p-2 text-zead-text lg:hidden"
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-5 w-5">
              {mobileMenuOpen ? (
                <path d="M18 6L6 18M6 6l12 12" />
              ) : (
                <>
                  <line x1="3" y1="6" x2="21" y2="6" />
                  <line x1="3" y1="12" x2="21" y2="12" />
                  <line x1="3" y1="18" x2="21" y2="18" />
                </>
              )}
            </svg>
          </button>
        </div>
      </div>

      {/* Mobile / Tablet Dropdown Menu */}
      {mobileMenuOpen && (
        <div className="border-t border-zead-ring bg-white px-4 py-3 lg:hidden">
          <nav className="grid gap-1.5 sm:grid-cols-2" aria-label="Mobile Theatre Navigation">
            {navItems.map((item) => {
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNavClick(item.id)}
                  className={`zead-admin-item flex cursor-pointer items-center justify-between rounded-xl px-3 py-2.5 text-left text-xs font-semibold ${
                    isActive ? 'zead-admin-item--active' : 'text-zead-muted'
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <span className="zead-admin-icon-wrap flex h-7 w-7 items-center justify-center rounded-lg">
                      {item.icon}
                    </span>
                    <span>{item.label}</span>
                  </span>
                  {item.count !== null && (
                    <span className="rounded-full bg-zead-elevated px-2 py-0.5 text-[10px] font-bold text-zead-text">
                      {item.count}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          <div className="mt-3 flex items-center justify-between border-t border-zead-ring pt-3 sm:hidden">
            <span className="truncate text-xs font-semibold text-zead-text">{userEmail}</span>
            <button
              type="button"
              onClick={handleSignOut}
              className="cursor-pointer rounded-lg border border-zead-ring bg-zead-bg px-3 py-1.5 text-xs font-semibold text-zead-text"
            >
              Sign Out
            </button>
          </div>
        </div>
      )}
    </header>
  );
}
