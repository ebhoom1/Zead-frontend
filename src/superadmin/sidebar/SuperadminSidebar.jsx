import { Link, useNavigate } from 'react-router-dom';
import { logoutAccount, readStoredUser } from '../../api/zeadApi';
import './SuperadminSidebar.css';

export default function SuperadminSidebar({
  activeTab,
  onSelectTab,
  counts,
  mobileOpen,
  onCloseMobile
}) {
  const navigate = useNavigate();
  const userEmail = readStoredUser()?.email || 'superadmin@zead.io';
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
      id: 'overview',
      label: 'Overview',
      subtitle: 'Network summary & KPIs',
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
      id: 'theatres',
      label: 'All Theatres',
      subtitle: '11 partner cinemas & screens',
      count: counts.theatres,
      icon: (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" className="h-4 w-4">
          <rect x="2" y="4" width="20" height="13" rx="2" />
          <path d="M8 21h8M12 17v4" />
        </svg>
      )
    },
    {
      id: 'deals',
      label: 'All Ads & Bids',
      subtitle: 'Campaigns & negotiations',
      count: counts.deals,
      icon: (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" className="h-4 w-4">
          <path d="M12 2v20M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6" />
        </svg>
      )
    },
    {
      id: 'activities',
      label: 'All Activities',
      subtitle: 'Live platform audit feed',
      count: counts.activities,
      icon: (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" className="h-4 w-4">
          <polyline points="22 12 18 12 15 21 9 3 6 12 2 12" />
        </svg>
      )
    }
  ];

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between px-4 py-5">
      <div>
        <div className="zead-super-brand mb-6 flex items-center justify-between pb-5">
          <Link
            to="/superadmin"
            onClick={() => handleNavClick('overview')}
            className="flex items-center gap-3"
          >
            <span className="zead-super-logo-box flex h-10 w-10 items-center justify-center rounded-xl p-1.5">
              <img src="/zead-icon.svg" alt="ZEAD logo" className="h-full w-full" />
            </span>
            <div className="leading-none">
              <div className="flex items-center gap-2">
                <span className="text-lg font-extrabold tracking-widest text-zead-text">ZEAD</span>
                <span className="rounded bg-zead-gold/20 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-zead-gold">
                  Root
                </span>
              </div>
              <div className="mt-1 text-[11px] font-medium text-zead-muted">
                Superadmin Console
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
          Network Control
        </div>

        <nav className="space-y-1.5" aria-label="Superadmin Navigation">
          {navItems.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavClick(item.id)}
                className={`zead-super-item flex w-full cursor-pointer items-center justify-between rounded-xl px-3 py-2.5 text-left ${
                  isActive ? 'zead-super-item--active' : 'text-zead-muted'
                }`}
              >
                <span className="flex items-center gap-3">
                  <span className="zead-super-icon-wrap flex h-8 w-8 shrink-0 items-center justify-center rounded-lg">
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
                      isActive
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

      <div className="mt-6 rounded-xl border border-zead-gold/30 bg-zead-surface/90 p-3">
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
              <span>Superadmin</span>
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
      <aside className="zead-super-sidebar hidden w-[272px] shrink-0 lg:block">
        <div className="sticky top-0 h-screen overflow-y-auto">{sidebarContent}</div>
      </aside>

      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-900/40 backdrop-blur-sm lg:hidden"
          onClick={onCloseMobile}
        >
          <aside
            className="zead-super-sidebar h-full w-[272px] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            {sidebarContent}
          </aside>
        </div>
      )}
    </>
  );
}
