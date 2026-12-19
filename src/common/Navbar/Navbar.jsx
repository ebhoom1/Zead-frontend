import { useEffect, useState } from 'react';
import { NavLink, Link, useNavigate } from 'react-router-dom';
import { logoutAccount, readStoredUser } from '../../api/zeadApi';
import './Navbar.css';

export default function Navbar() {
  const navigate = useNavigate();
  const [user, setUser] = useState(readStoredUser);

  useEffect(() => {
    setUser(readStoredUser());
  }, []);

  async function handleSignOut() {
    await logoutAccount();
    setUser(null);
    navigate('/');
  }

  const linkClass = ({ isActive }) =>
    `zead-nav-link px-3 py-2 rounded-lg text-sm font-medium ${
      isActive
        ? 'active text-zead-text bg-zead-elevated/80 border border-zead-gold/30'
        : 'text-zead-muted hover:text-zead-text hover:bg-zead-surface'
    }`;

  return (
    <header className="zead-navbar sticky top-0 z-30">
      <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-5 py-3.5">
        <Link to={user?.route || '/'} className="flex items-center gap-3">
          <span className="zead-brand-mark h-9 w-9 p-1.5">
            <img src="/zead-icon.svg" alt="ZEAD logo" className="h-full w-full" />
          </span>
          <span className="text-lg font-bold tracking-wider text-zead-text">
            ZEAD
          </span>
        </Link>

        <nav className="flex flex-wrap items-center gap-1.5" aria-label="Primary Navigation">
          <NavLink to="/advertiser" className={linkClass}>
            Advertiser
          </NavLink>
          <NavLink to="/distributor" className={linkClass}>
            Distributor
          </NavLink>
          <NavLink to="/theatre-admin" className={linkClass}>
            Theatre Admin
          </NavLink>
          <NavLink to="/about" className={linkClass}>
            About
          </NavLink>

          {user ? (
            <div className="ml-1 flex items-center gap-2">
              {user.roleLabel && (
                <span className="hidden rounded-md border border-zead-blue/40 bg-zead-blue/15 px-2.5 py-1 text-[11px] font-semibold text-zead-text sm:inline-block">
                  {user.roleLabel}
                </span>
              )}
              <button
                type="button"
                onClick={handleSignOut}
                className="cursor-pointer rounded-lg border border-zead-gold/40 bg-zead-elevated px-3.5 py-2 text-xs font-semibold text-zead-gold transition hover:bg-zead-surface"
                title={`Signed in as ${user.email}`}
              >
                Sign Out
              </button>
            </div>
          ) : (
            <Link
              to="/"
              className="ml-1 rounded-lg bg-zead-blue px-4 py-2 text-sm font-semibold text-white transition hover:bg-zead-blue-hover"
            >
              Sign In
            </Link>
          )}
        </nav>
      </div>
    </header>
  );
}
