import { Link, useNavigate } from 'react-router-dom';
import { getUserPortalPath, logoutAccount, readStoredUser } from '../../api/zeadApi';
import './AdvertiserSidebar.css';

export default function AdvertiserSidebar({
  activeTab,
  onSelectTab,
  counts,
  mobileOpen,
  onCloseMobile
}) {
  const navigate = useNavigate();
  const user = readStoredUser();
  const userEmail = user?.email || 'advertiser@zead.io';
  const displayName = user?.name || userEmail;
  const userPortalPath = getUserPortalPath(user);
  const avatarInitial = displayName.charAt(0).toUpperCase();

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
      id: 'list',
      label: 'List Ads',
      subtitle: 'All uploaded spots',
      count: counts.total,
      icon: (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" className="h-4 w-4">
          <rect x="3" y="4" width="18" height="16" rx="2" />
          <line x1="7" y1="9" x2="17" y2="9" />
          <line x1="7" y1="13" x2="17" y2="13" />
          <line x1="7" y1="17" x2="12" y2="17" />
        </svg>
      )
    },
    {
      id: 'approved',
      label: 'Approved Ads',
      subtitle: 'Ready for screens',
      count: counts.approved,
      icon: (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" className="h-4 w-4">
          <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
          <polyline points="22 4 12 14.01 9 11.01" />
        </svg>
      )
    },
    {
      id: 'pending',
      label: 'Pending Review',
      subtitle: 'Awaiting clearance',
      count: counts.pending,
      icon: (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" className="h-4 w-4">
          <circle cx="12" cy="12" r="10" />
          <polyline points="12 6 12 12 16 14" />
        </svg>
      )
    },
    {
      id: 'deals',
      label: 'Theatre Deals & Bids',
      subtitle: 'Requests & negotiations',
      count: counts.deals,
      icon: (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" className="h-4 w-4">
          <path d="M12 2v20M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6" />
        </svg>
      )
    }
  ];

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between px-4 py-5">
      <div>
        {/* Brand Header */}
        <div className="zead-sidebar-brand mb-5 flex items-center justify-between pb-5">
          <Link
            to={userPortalPath}
            onClick={() => handleNavClick('list')}
            className="flex items-center gap-3"
          >
            <span className="zead-sidebar-logo-box flex h-10 w-10 items-center justify-center rounded-xl p-1.5">
              <img src="/zead-icon.svg" alt="ZEAD logo" className="h-full w-full" />
            </span>
            <div className="leading-none">
              <div className="flex items-center gap-2">
                <span className="text-lg font-extrabold tracking-widest text-zead-text">
                  ZEAD
                </span>
                <span className="rounded bg-zead-gold/15 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-zead-gold">
                  Studio
                </span>
              </div>
              <div className="mt-1 text-[11px] font-medium text-zead-muted">
                Advertiser Portal
              </div>
            </div>
          </Link>

          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Close sidebar"
            className="cursor-pointer rounded-lg border border-zead-ring bg-zead-surface px-2.5 py-1 text-xs font-medium text-zead-muted hover:text-zead-text lg:hidden"
          >
            Close
          </button>
        </div>

        {/* Primary CTA */}
        <button
          type="button"
          onClick={() => handleNavClick('add')}
          className={`zead-sidebar-add-btn mb-6 flex w-full cursor-pointer items-center justify-center gap-2.5 rounded-xl px-4 py-3 text-sm font-semibold text-white ${
            activeTab === 'add' ? 'zead-sidebar-add-btn--active' : ''
          }`}
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" className="h-4 w-4">
            <rect x="3" y="3" width="18" height="18" rx="4" />
            <line x1="12" y1="8" x2="12" y2="16" />
            <line x1="8" y1="12" x2="16" y2="12" />
          </svg>
          <span>Add New Ad</span>
        </button>

        {/* Navigation Section */}
        <div className="mb-2.5 flex items-center justify-between px-2">
          <span className="text-[10px] font-semibold uppercase tracking-[0.2em] text-zead-muted">
            Campaign Library
          </span>
          <span className="text-[10px] font-semibold text-zead-gold/80">
            {counts.total} total
          </span>
        </div>

        <nav className="space-y-1.5" aria-label="Advertiser Sidebar Navigation">
          {navItems.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavClick(item.id)}
                className={`zead-sidebar-item flex w-full cursor-pointer items-center justify-between rounded-xl px-3 py-2.5 text-left ${
                  isActive ? 'zead-sidebar-item--active' : 'text-zead-muted'
                }`}
              >
                <span className="flex items-center gap-3">
                  <span className="zead-sidebar-icon-wrap flex h-8 w-8 shrink-0 items-center justify-center rounded-lg">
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

                <span
                  className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                    isActive
                      ? 'bg-zead-gold/20 text-zead-gold'
                      : 'bg-zead-bg/90 text-zead-muted'
                  }`}
                >
                  {item.count}
                </span>
              </button>
            );
          })}
        </nav>
      </div>

      {/* Account Footer Card */}
      <div className="zead-sidebar-profile mt-6 rounded-xl p-3">
        <div className="flex items-center gap-3">
          <div className="zead-avatar-ring flex h-9 w-9 shrink-0 items-center justify-center rounded-full p-[1.5px]">
            <div className="flex h-full w-full items-center justify-center rounded-full bg-zead-bg text-xs font-bold text-zead-text">
              {avatarInitial}
            </div>
          </div>
          <div className="min-w-0 flex-1">
            <div className="truncate text-xs font-semibold text-zead-text">{displayName}</div>
            <div className="truncate text-[10px] text-zead-muted">
              {user?.companyName ? `${user.companyName} • ` : ''}
              {userEmail}
            </div>
            <div className="mt-0.5 flex items-center gap-1.5 text-[10px] text-zead-gold">
              <span className="inline-block h-1.5 w-1.5 rounded-full bg-emerald-400" />
              <span>Advertiser{user?.id ? ` • ${user.id}` : ''}</span>
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={handleSignOut}
          className="mt-3 flex w-full cursor-pointer items-center justify-center gap-2 rounded-lg border border-zead-ring bg-zead-bg/80 px-3 py-2 text-xs font-semibold text-zead-muted transition hover:border-zead-gold/45 hover:text-zead-gold"
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-3.5 w-3.5">
            <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
            <polyline points="16 17 21 12 16 7" />
            <line x1="21" y1="12" x2="9" y2="12" />
          </svg>
          <span>Sign Out</span>
        </button>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Sidebar */}
      <aside className="zead-sidebar hidden w-[272px] shrink-0 lg:block">
        <div className="sticky top-0 h-screen overflow-y-auto">{sidebarContent}</div>
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-900/40 backdrop-blur-sm lg:hidden"
          onClick={onCloseMobile}
        >
          <aside
            className="zead-sidebar h-full w-[272px] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            {sidebarContent}
          </aside>
        </div>
      )}
    </>
  );
}
