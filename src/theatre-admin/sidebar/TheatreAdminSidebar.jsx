import { Link, useNavigate } from 'react-router-dom';
import { logoutAccount, readStoredUser } from '../../api/zeadApi';
import './TheatreAdminSidebar.css';

export default function TheatreAdminSidebar({
  activeTab,
  onSelectTab,
  counts,
  mobileOpen,
  onCloseMobile
}) {
  const navigate = useNavigate();
  const userEmail = readStoredUser()?.email || 'admin@zead.io';
  const avatarInitial = userEmail.charAt(0).toUpperCase();

  function handleNavClick(tabId) {
    onSelectTab(tabId);
    onCloseMobile?.();
  }

  async function handleSignOut() {
    await logoutAccount();
    navigate('/');
  }

  const navItems = [
    {
      id: 'screens-shows',
      label: 'Screens & Shows',
      subtitle: 'Shenoys 5 screens & timings',
      count: counts.screens,
      icon: (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" className="h-4 w-4">
          <rect x="2" y="4" width="20" height="13" rx="2" />
          <path d="M8 21h8M12 17v4" />
        </svg>
      )
    },
    {
      id: 'layouts',
      label: 'Layouts',
      subtitle: 'Screen & seat maps',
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
      id: 'ad-requests',
      label: 'Ad Requests',
      subtitle: 'Bids & deal approvals',
      count: counts.pendingRequests > 0 ? counts.pendingRequests : counts.totalRequests,
      highlightCount: counts.pendingRequests > 0,
      icon: (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" className="h-4 w-4">
          <path d="M12 2v20M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6" />
        </svg>
      )
    },
    {
      id: 'movies',
      label: 'Movies',
      subtitle: 'Now showing & lineup',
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
      subtitle: 'Revenue & slot stats',
      count: null,
      icon: (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" className="h-4 w-4">
          <line x1="18" y1="20" x2="18" y2="10" />
          <line x1="12" y1="20" x2="12" y2="4" />
          <line x1="6" y1="20" x2="6" y2="14" />
        </svg>
      )
    },
    {
      id: 'logs',
      label: 'Logs',
      subtitle: 'Bid & action history',
      count: counts.logs,
      icon: (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" className="h-4 w-4">
          <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
          <polyline points="14 2 14 8 20 8" />
          <line x1="8" y1="13" x2="16" y2="13" />
          <line x1="8" y1="17" x2="13" y2="17" />
        </svg>
      )
    }
  ];

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between px-4 py-5">
      <div>
        <div className="zead-admin-brand mb-6 flex items-center justify-between pb-5">
          <Link
            to="/theatre-admin"
            onClick={() => handleNavClick('ad-requests')}
            className="flex items-center gap-3"
          >
            <span className="zead-admin-logo-box flex h-10 w-10 items-center justify-center rounded-xl p-1.5">
              <img src="/zead-icon.svg" alt="ZEAD logo" className="h-full w-full" />
            </span>
            <div className="leading-none">
              <div className="flex items-center gap-2">
                <span className="text-lg font-extrabold tracking-widest text-zead-text">ZEAD</span>
                <span className="rounded bg-zead-blue/20 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-blue-200">
                  Admin
                </span>
              </div>
              <div className="mt-1 text-[11px] font-medium text-zead-gold">
                Shenoys • Theatre Admin
              </div>
            </div>
          </Link>

          <button
            type="button"
            onClick={onCloseMobile}
            className="cursor-pointer rounded-lg border border-zead-ring bg-zead-surface px-2.5 py-1 text-xs text-zead-muted lg:hidden"
          >
            Close
          </button>
        </div>

        <div className="mb-2.5 px-2 text-[10px] font-semibold uppercase tracking-[0.2em] text-zead-muted">
          Theatre Console
        </div>

        <nav className="space-y-1.5" aria-label="Theatre Admin Navigation">
          {navItems.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavClick(item.id)}
                className={`zead-admin-item flex w-full cursor-pointer items-center justify-between rounded-xl px-3 py-2.5 text-left ${
                  isActive ? 'zead-admin-item--active' : 'text-zead-muted'
                }`}
              >
                <span className="flex items-center gap-3">
                  <span className="zead-admin-icon-wrap flex h-8 w-8 shrink-0 items-center justify-center rounded-lg">
                    {item.icon}
                  </span>
                  <span className="leading-tight">
                    <span className="block text-[13px] font-semibold text-inherit">
                      {item.label}
                    </span>
                    <span className="block text-[10px] text-zead-muted/80">
                      {item.subtitle}
                    </span>
                  </span>
                </span>

                {item.count !== null && (
                  <span
                    className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                      item.highlightCount
                        ? 'bg-zead-blue/25 text-blue-200'
                        : isActive
                          ? 'bg-zead-gold/20 text-zead-gold'
                          : 'bg-zead-bg/90 text-zead-muted'
                    }`}
                  >
                    {item.count}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </div>

      {/* Footer Account Card */}
      <div className="mt-6 rounded-xl border border-zead-ring bg-zead-surface/90 p-3">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#cbb279] to-[#3b6cf5] p-[1.5px]">
            <div className="flex h-full w-full items-center justify-center rounded-full bg-zead-bg text-xs font-bold text-zead-text">
              {avatarInitial}
            </div>
          </div>
          <div className="min-w-0 flex-1">
            <div className="truncate text-xs font-semibold text-zead-text">{userEmail}</div>
            <div className="flex items-center gap-1.5 text-[10px] text-zead-gold">
              <span className="inline-block h-1.5 w-1.5 rounded-full bg-emerald-400" />
              <span>Theatre Admin</span>
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={handleSignOut}
          className="mt-3 flex w-full cursor-pointer items-center justify-center gap-2 rounded-lg border border-zead-ring bg-zead-bg/80 px-3 py-2 text-xs font-semibold text-zead-muted transition hover:border-zead-gold/45 hover:text-zead-gold"
        >
          Sign Out
        </button>
      </div>
    </div>
  );

  return (
    <>
      <aside className="zead-admin-sidebar hidden w-[272px] shrink-0 lg:block">
        <div className="sticky top-0 h-screen overflow-y-auto">{sidebarContent}</div>
      </aside>

      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/75 backdrop-blur-sm lg:hidden"
          onClick={onCloseMobile}
        >
          <aside
            className="zead-admin-sidebar h-full w-[272px] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            {sidebarContent}
          </aside>
        </div>
      )}
    </>
  );
}
