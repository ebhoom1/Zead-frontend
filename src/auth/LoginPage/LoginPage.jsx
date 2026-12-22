import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  getUserPortalPath,
  loginAccount,
  registerAccount
} from '../../api/zeadApi';
import './LoginPage.css';

const assetModules = import.meta.glob('../../assests/*.{jpg,jpeg,png,webp,avif,svg}', {
  eager: true,
  import: 'default'
});

const ASSET_POSTERS = Object.entries(assetModules).map(([filePath, src]) => ({
  title: filePath.split('/').pop()?.replace(/\.[^.]+$/, '') || 'Poster',
  src
}));

const FALLBACK_POSTERS = [
  { title: 'Eclipse Protocol', src: '/posters/eclipse-protocol.svg' },
  { title: 'Golden Horizon', src: '/posters/golden-horizon.svg' },
  { title: 'Neon Meridian', src: '/posters/neon-meridian.svg' },
  { title: 'Velvet Cipher', src: '/posters/velvet-cipher.svg' }
];

const POSTERS = ASSET_POSTERS.length > 0 ? ASSET_POSTERS : FALLBACK_POSTERS;

const ROW_ONE = [...POSTERS, ...POSTERS];
const ROW_TWO = [
  ...POSTERS.slice(3),
  ...POSTERS.slice(0, 3),
  ...POSTERS.slice(3),
  ...POSTERS.slice(0, 3)
];
const ROW_THREE = [
  ...POSTERS.slice(6),
  ...POSTERS.slice(0, 6),
  ...POSTERS.slice(6),
  ...POSTERS.slice(0, 6)
];

const USER_ROLES = [
  // {
  //   id: 'advertiser',
  //   label: 'Advertiser',
  //   shortLabel: 'Advertiser',
  //   route: '/advertiser',
  //   description: 'Create and publish ad campaigns across ZEAD screens'
  // },
  // {
  //   id: 'distributor',
  //   label: 'Distributor',
  //   shortLabel: 'Distributor',
  //   route: '/distributor',
  //   description: 'Manage film distribution, schedules, and release rights'
  // },
  {
    id: 'theatre_admin',
    label: 'Theatre Admin',
    shortLabel: 'Theatre Admin',
    route: '/theatre-admin',
    description: 'Oversee theatre halls, screen bookings, and local ad slots'
  }
];

export default function LoginPage() {
  const navigate = useNavigate();

  const [selectedRole, setSelectedRole] = useState('theatre_admin');
  const [isSignUp, setIsSignUp] = useState(false);
  const [useCodeMode, setUseCodeMode] = useState(false);
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [theatreName, setTheatreName] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [location, setLocation] = useState('');
  const [hasGapHardware, setHasGapHardware] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [showHelp, setShowHelp] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [statusMessage, setStatusMessage] = useState('');

  const activeRole = USER_ROLES.find((role) => role.id === selectedRole) || USER_ROLES[0];

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setStatusMessage('');

    const trimmedEmail = email.trim();
    const normalizedEmail = trimmedEmail.toLowerCase();
    const isSuperadminLogin =
      !isSignUp &&
      (normalizedEmail === 'superadmin@zead.io' || normalizedEmail === 'superadmin');

    if (isSignUp) {
      if (!fullName.trim()) {
        setError('Please enter the name of the person.');
        return;
      }
      if (!trimmedEmail || !trimmedEmail.includes('@')) {
        setError('Please enter a valid email ID.');
        return;
      }
      if (phone.trim().length < 7) {
        setError('Please enter a valid phone number.');
        return;
      }
      if (activeRole.id === 'theatre_admin' && !theatreName.trim()) {
        setError('Please enter the theatre name.');
        return;
      }
      if (!location.trim()) {
        setError('Please enter your location.');
        return;
      }
      if (password.length < 4) {
        setError('Your password must contain at least 4 characters.');
        return;
      }
    } else {
      if (!trimmedEmail || (!isSuperadminLogin && !trimmedEmail.includes('@') && trimmedEmail.length < 6)) {
        setError('Please enter a valid email address or mobile number.');
        return;
      }

      if (!useCodeMode && password.length < 4) {
        setError('Your password must contain at least 4 characters.');
        return;
      }

      if (useCodeMode) {
        setStatusMessage(
          `A one-time ${isSuperadminLogin ? 'Superadmin' : activeRole.label} sign-in code was sent to ${trimmedEmail}.`
        );
        return;
      }
    }

    setSubmitting(true);
    try {
      if (isSignUp) {
        const data = await registerAccount({
          name: fullName.trim(),
          email: trimmedEmail,
          phone: phone.trim(),
          theatreName: activeRole.id === 'advertiser' ? '' : theatreName.trim(),
          companyName: activeRole.id === 'advertiser' ? companyName.trim() : '',
          location: location.trim(),
          hasGapHardware: activeRole.id === 'theatre_admin' ? hasGapHardware : false,
          password,
          role: activeRole.id
        });

        setIsSignUp(false);
        setUseCodeMode(false);
        setPassword('');
        setFullName('');
        setPhone('');
        setTheatreName('');
        setCompanyName('');
        setLocation('');
        setHasGapHardware(false);
        setEmail(data.user?.email || trimmedEmail);
        setStatusMessage(
          `Registration successful for ${data.user?.email || trimmedEmail}! Please sign in with your credentials.`
        );
        return;
      }

      const data = await loginAccount({
        email: trimmedEmail,
        password,
        role: activeRole.id,
        rememberMe
      });

      navigate(getUserPortalPath(data.user) || activeRole.route);
    } catch (err) {
      setError(err.message || 'Authentication failed.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="zead-login-screen flex flex-col">
      {/* Tilted Movie Poster Wall */}
      <div className="zead-poster-backdrop" aria-hidden="true">
        <div className="zead-poster-row zead-poster-row--left">
          {ROW_ONE.map((poster, idx) => (
            <div key={`r1-${idx}`} className="zead-poster-tile">
              <img src={poster.src} alt="" className="h-full w-full object-cover" />
            </div>
          ))}
        </div>

        <div className="zead-poster-row zead-poster-row--right">
          {ROW_TWO.map((poster, idx) => (
            <div key={`r2-${idx}`} className="zead-poster-tile">
              <img src={poster.src} alt="" className="h-full w-full object-cover" />
            </div>
          ))}
        </div>

        <div className="zead-poster-row zead-poster-row--left">
          {ROW_THREE.map((poster, idx) => (
            <div key={`r3-${idx}`} className="zead-poster-tile">
              <img src={poster.src} alt="" className="h-full w-full object-cover" />
            </div>
          ))}
        </div>
      </div>

      {/* Vignette Overlay */}
      <div className="zead-login-vignette" aria-hidden="true" />

      {/* Top Brand Header */}
      <header className="relative z-20 mx-auto flex w-full max-w-6xl items-center px-6 py-5">
        <Link to="/" className="flex items-center gap-3">
          <span className="flex h-11 w-11 items-center justify-center rounded-xl border border-zead-gold/40 bg-zead-surface/90 p-1.5 shadow-lg">
            <img src="/zead-icon.svg" alt="ZEAD logo" className="h-full w-full" />
          </span>
          <div className="flex flex-col leading-none">
            <span className="text-2xl font-extrabold tracking-widest text-white">
              ZEAD
            </span>
            <span className="mt-1 text-[10px] font-semibold uppercase tracking-[0.28em] text-[#cbb279]">
              Cinema Stream
            </span>
          </div>
        </Link>
      </header>

      {/* Centered Login / Registration Card */}
      <main className="relative z-20 flex flex-1 items-center justify-center px-4 pb-12 pt-2">
        <div
          className={`zead-login-card w-full rounded-2xl p-7 sm:p-10 ${
            isSignUp ? 'max-w-[520px]' : 'max-w-[430px]'
          }`}
        >
          <div className="mb-6 flex items-center gap-3">
            <img src="/zead-icon.svg" alt="ZEAD" className="h-9 w-9 rounded-lg" />
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-zead-text">
                {isSignUp ? 'Create Account' : 'Sign In'}
              </h1>
              <p className="text-xs text-zead-muted">
                {isSignUp
                  ? 'Register your theatre or campaign account with ZEAD'
                  : 'Welcome back to ZEAD Cinema'}
              </p>
            </div>
          </div>

          {error && (
            <div className="mb-4 rounded-lg border border-red-500/40 bg-red-500/15 px-3.5 py-2.5 text-xs font-medium text-red-700">
              {error}
            </div>
          )}

          {statusMessage && (
            <div className="mb-4 rounded-lg border border-zead-gold/45 bg-zead-gold/15 px-3.5 py-2.5 text-xs font-medium text-zead-gold">
              {statusMessage}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <span className="mb-1.5 block text-xs font-medium text-zead-muted">
                Account level
              </span>
              <div
                className={`grid gap-2 ${USER_ROLES.length === 1 ? 'grid-cols-1' : 'grid-cols-3'}`}
                role="radiogroup"
                aria-label="Account role"
              >
                {USER_ROLES.map((role) => {
                  const isActive = role.id === selectedRole;
                  return (
                    <button
                      key={role.id}
                      type="button"
                      role="radio"
                      aria-checked={isActive}
                      onClick={() => {
                        setSelectedRole(role.id);
                        setError('');
                        setStatusMessage('');
                      }}
                      className={`zead-role-pill cursor-pointer rounded-xl px-2 py-2.5 text-center text-xs font-semibold ${
                        isActive ? 'zead-role-pill--active' : ''
                      }`}
                    >
                      {role.shortLabel}
                    </button>
                  );
                })}
              </div>
              <p className="mt-2 min-h-[2.25rem] text-[11px] leading-snug text-zead-gold/90">
                {activeRole.label}: <span className="text-zead-muted">{activeRole.description}</span>
              </p>
            </div>

            {isSignUp ? (
              <>
                <div className="grid gap-3.5 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="reg-fullname"
                      className="mb-1.5 block text-xs font-medium text-zead-muted"
                    >
                      Name of person
                    </label>
                    <input
                      id="reg-fullname"
                      type="text"
                      autoComplete="name"
                      placeholder="Full name"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      className="zead-login-input w-full rounded-xl px-4 py-3 text-sm text-zead-text placeholder:text-zead-muted/50"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="reg-phone"
                      className="mb-1.5 block text-xs font-medium text-zead-muted"
                    >
                      Phone number
                    </label>
                    <input
                      id="reg-phone"
                      type="tel"
                      autoComplete="tel"
                      placeholder="+91 98765 43210"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      className="zead-login-input w-full rounded-xl px-4 py-3 text-sm text-zead-text placeholder:text-zead-muted/50"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="login-email"
                    className="mb-1.5 block text-xs font-medium text-zead-muted"
                  >
                    Email ID
                  </label>
                  <input
                    id="login-email"
                    type="email"
                    autoComplete="email"
                    placeholder="you@zead.io"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="zead-login-input w-full rounded-xl px-4 py-3 text-sm text-zead-text placeholder:text-zead-muted/50"
                  />
                </div>

                <div className="grid gap-3.5 sm:grid-cols-2">
                  {activeRole.id === 'advertiser' ? (
                    <div>
                      <label
                        htmlFor="reg-company"
                        className="mb-1.5 block text-xs font-medium text-zead-muted"
                      >
                        Company name{' '}
                        <span className="text-[10px] text-zead-muted/70">(optional)</span>
                      </label>
                      <input
                        id="reg-company"
                        type="text"
                        placeholder="e.g. ZEAD Media Pvt Ltd"
                        value={companyName}
                        onChange={(e) => setCompanyName(e.target.value)}
                        className="zead-login-input w-full rounded-xl px-4 py-3 text-sm text-zead-text placeholder:text-zead-muted/50"
                      />
                    </div>
                  ) : (
                    <div>
                      <label
                        htmlFor="reg-theatre"
                        className="mb-1.5 block text-xs font-medium text-zead-muted"
                      >
                        Theatre name{' '}
                        {activeRole.id !== 'theatre_admin' && (
                          <span className="text-[10px] text-zead-muted/70">(optional)</span>
                        )}
                      </label>
                      <input
                        id="reg-theatre"
                        type="text"
                        placeholder={
                          activeRole.id === 'theatre_admin'
                            ? 'e.g. Shenoys Cinema'
                            : 'Theatre or circuit name'
                        }
                        value={theatreName}
                        onChange={(e) => setTheatreName(e.target.value)}
                        className="zead-login-input w-full rounded-xl px-4 py-3 text-sm text-zead-text placeholder:text-zead-muted/50"
                      />
                    </div>
                  )}

                  <div>
                    <label
                      htmlFor="reg-location"
                      className="mb-1.5 block text-xs font-medium text-zead-muted"
                    >
                      Location
                    </label>
                    <input
                      id="reg-location"
                      type="text"
                      placeholder="City / Area (e.g. Kochi)"
                      value={location}
                      onChange={(e) => setLocation(e.target.value)}
                      className="zead-login-input w-full rounded-xl px-4 py-3 text-sm text-zead-text placeholder:text-zead-muted/50"
                    />
                  </div>
                </div>

                {activeRole.id === 'theatre_admin' && (
                  <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-zead-ring bg-zead-surface/65 px-3.5 py-3 text-xs transition hover:border-zead-gold/50">
                    <input
                      type="checkbox"
                      checked={hasGapHardware}
                      onChange={(e) => setHasGapHardware(e.target.checked)}
                      className="mt-0.5 h-4 w-4 shrink-0 accent-[#3b6cf5]"
                    />
                    <span className="leading-snug">
                      <span className="block font-semibold text-zead-text">
                        Do you have a GAP hardware device?
                      </span>
                      <span className="mt-0.5 block text-[11px] text-zead-muted">
                        Only theatres with GAP hardware installed are listed in the advertiser theatre selection dropdown.
                      </span>
                    </span>
                  </label>
                )}
              </>
            ) : (
              <div>
                <label htmlFor="login-email" className="mb-1.5 block text-xs font-medium text-zead-muted">
                  Email or mobile number
                </label>
                <input
                  id="login-email"
                  type="text"
                  autoComplete="email"
                  placeholder="you@zead.io"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="zead-login-input w-full rounded-xl px-4 py-3 text-sm text-zead-text placeholder:text-zead-muted/50"
                />
              </div>
            )}

            {(isSignUp || !useCodeMode) && (
              <div>
                <label htmlFor="login-password" className="mb-1.5 block text-xs font-medium text-zead-muted">
                  Password
                </label>
                <div className="relative">
                  <input
                    id="login-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete={isSignUp ? 'new-password' : 'current-password'}
                    placeholder="Enter your password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="zead-login-input w-full rounded-xl px-4 py-3 pr-12 text-sm text-zead-text placeholder:text-zead-muted/50"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-3.5 top-1/2 -translate-y-1/2 cursor-pointer text-zead-muted transition hover:text-zead-gold"
                  >
                    {showPassword ? (
                      <svg
                        xmlns="http://www.w3.org/2000/svg"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        className="h-5 w-5"
                      >
                        <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94" />
                        <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19" />
                        <path d="M14.12 14.12a3 3 0 1 1-4.24-4.24" />
                        <line x1="1" y1="1" x2="23" y2="23" />
                      </svg>
                    ) : (
                      <svg
                        xmlns="http://www.w3.org/2000/svg"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        className="h-5 w-5"
                      >
                        <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                        <circle cx="12" cy="12" r="3" />
                      </svg>
                    )}
                  </button>
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="zead-login-submit w-full cursor-pointer rounded-xl py-3 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-60"
            >
              {submitting
                ? isSignUp
                  ? 'Creating Account...'
                  : 'Signing In...'
                : !isSignUp && useCodeMode
                  ? `Send ${activeRole.label} Code`
                  : isSignUp
                    ? `Register as ${activeRole.label}`
                    : `Sign In as ${activeRole.label}`}
            </button>

            {!isSignUp && (
              <>
                <div className="flex items-center gap-3 py-1">
                  <div className="h-px flex-1 bg-zead-ring" />
                  <span className="text-[11px] font-semibold uppercase tracking-widest text-zead-muted">
                    OR
                  </span>
                  <div className="h-px flex-1 bg-zead-ring" />
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setUseCodeMode((prev) => !prev);
                    setError('');
                    setStatusMessage('');
                  }}
                  className="zead-code-btn w-full cursor-pointer rounded-xl py-2.5 text-sm font-semibold text-zead-gold"
                >
                  {useCodeMode ? 'Use Password Instead' : 'Use a Sign-In Code'}
                </button>
              </>
            )}

            <div className="flex items-center justify-between pt-1 text-xs text-zead-muted">
              <label className="flex cursor-pointer items-center gap-2 select-none">
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                  className="h-4 w-4 accent-[#3b6cf5]"
                />
                <span>Remember me</span>
              </label>

              <button
                type="button"
                onClick={() => setShowHelp((prev) => !prev)}
                className="cursor-pointer text-zead-muted hover:text-zead-gold hover:underline"
              >
                Need help?
              </button>
            </div>

            {showHelp && (
              <p className="rounded-lg border border-zead-ring bg-zead-bg/70 p-3 text-xs leading-relaxed text-zead-muted">
                Default demo accounts (<span className="text-zead-text">zead123</span>):{' '}
                {/* <span className="text-zead-text">advertiser@zead.io</span>,{' '}
                <span className="text-zead-text">distributor@zead.io</span>,{' '} */}
                <span className="text-zead-text">theatre@zead.io</span>, or{' '}
                <span className="text-zead-gold">superadmin@zead.io</span>. Use{' '}
                <span className="text-zead-text">sign up now</span> to create a new account.
              </p>
            )}
          </form>

          <div className="zead-signup-prompt mt-7 border-t border-zead-ring/80 pt-5 text-center text-sm text-zead-muted">
            <span>{isSignUp ? 'Already have a ZEAD account? ' : 'New to ZEAD? '}</span>
            <button
              type="button"
              onClick={() => {
                setIsSignUp((prev) => !prev);
                setUseCodeMode(false);
                setFullName('');
                setPhone('');
                setTheatreName('');
                setCompanyName('');
                setLocation('');
                setHasGapHardware(false);
                setError('');
                setStatusMessage('');
              }}
              className="zead-signup-cta cursor-pointer font-semibold underline-offset-4 hover:underline"
            >
              {isSignUp ? 'sign in now.' : 'sign up now.'}
            </button>
          </div>
        </div>
      </main>
    </div>
  );
}
