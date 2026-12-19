const RAW_API_BASE = import.meta.env.VITE_API_BASE_URL || 'https://zead-backend.onrender.com';
export const API_BASE_URL = RAW_API_BASE.replace(/\/+$/, '');

export function apiUrl(path) {
  if (!path) return API_BASE_URL;
  if (/^https?:\/\//i.test(path)) return path;
  return `${API_BASE_URL}${path.startsWith('/') ? path : `/${path}`}`;
}

export function resolveMediaUrl(url) {
  if (!url) return '';
  if (/^(https?:\/\/|blob:|data:)/i.test(url)) return url;
  if (url.startsWith('/uploads/')) return apiUrl(url);
  return url;
}

function normalizeMediaRecord(record) {
  if (!record || typeof record !== 'object') return record;
  return {
    ...record,
    adFile: record.adFile
      ? { ...record.adFile, url: resolveMediaUrl(record.adFile.url) }
      : record.adFile,
    certificateFile: record.certificateFile
      ? { ...record.certificateFile, url: resolveMediaUrl(record.certificateFile.url) }
      : record.certificateFile
  };
}

export const STANDARD_SHOWS = [
  { id: 'morning', label: 'Morning Show', time: '11:30 AM' },
  { id: 'matinee', label: 'Matinee Show', time: '2:30 PM' },
  { id: 'first', label: 'First Show', time: '6:15 PM' },
  { id: 'second', label: 'Second Show', time: '9:30 PM' }
];

export const PARTNER_THEATRES = [
  { id: 'th-shenoys', name: 'Shenoys', location: 'Kochi • MG Road', screens: 5, basePrice: 15000 },
  { id: 'th-vanitha', name: 'Vanitha', location: 'Kochi • Edappally', screens: 4, basePrice: 12500 },
  { id: 'th-evm-fortkochi', name: 'Evm Fortkochi', location: 'Fort Kochi', screens: 2, basePrice: 7500 },
  { id: 'th-madhurya-fortkochi', name: 'Madhurya Fortkochi', location: 'Fort Kochi', screens: 2, basePrice: 7500 },
  { id: 'th-central-talkies', name: 'Central Talkies', location: 'Kochi', screens: 2, basePrice: 7500 },
  { id: 'th-new-central-talkies', name: 'New Central Talkies', location: 'Kochi', screens: 3, basePrice: 10000 },
  { id: 'th-padma', name: 'Padma', location: 'Kochi • MG Road', screens: 2, basePrice: 8000 },
  { id: 'th-kavitha', name: 'Kavitha', location: 'Kochi • MG Road', screens: 1, basePrice: 5000 },
  { id: 'th-pan-cinemas', name: 'Pan Cinemas', location: 'Kochi • Nucleus Mall', screens: 2, basePrice: 8000 },
  { id: 'th-sarita-cinema', name: 'Sarita Cinema', location: 'Kochi • Banerjee Rd', screens: 1, basePrice: 4800 },
  { id: 'th-sangeeta-cinema', name: 'Sangeeta Cinema', location: 'Kochi • Banerjee Rd', screens: 1, basePrice: 4800 }
];

// Clear any legacy dummy fallback caches from earlier sessions
try {
  localStorage.removeItem('zead_uploaded_ads_fallback');
  localStorage.removeItem('zead_deals_fallback_v2');
} catch {
  // ignore storage access issues
}

export function formatBytes(bytes) {
  if (!bytes) return '0 KB';
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function formatCurrency(amount) {
  const num = Number(amount);
  if (!Number.isFinite(num)) return '₹0';
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0
  }).format(num);
}

export function formatDate(iso) {
  try {
    return new Date(iso).toLocaleDateString(undefined, {
      month: 'short',
      day: 'numeric',
      year: 'numeric'
    });
  } catch {
    return '';
  }
}

export function readStoredUser() {
  try {
    const raw = localStorage.getItem('zead_user') || sessionStorage.getItem('zead_user');
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function saveUserSession(user, token, rememberMe = true) {
  const payload = JSON.stringify({
    ...user,
    token: token || ''
  });
  localStorage.removeItem('zead_user');
  sessionStorage.removeItem('zead_user');
  if (rememberMe) {
    localStorage.setItem('zead_user', payload);
  } else {
    sessionStorage.setItem('zead_user', payload);
  }
}

export function clearUserSession() {
  localStorage.removeItem('zead_user');
  sessionStorage.removeItem('zead_user');
}

export async function logoutAccount() {
  try {
    await fetch(apiUrl('/api/auth/logout'), { method: 'POST', keepalive: true });
  } catch {
    // ignore network errors on sign out
  }
  clearUserSession();
}

function getAuthHeaders(extraHeaders = {}) {
  const token = readStoredUser()?.token;
  return token ? { Authorization: `Bearer ${token}`, ...extraHeaders } : extraHeaders;
}

async function requestJson(url, options = {}) {
  let res;
  try {
    res = await fetch(apiUrl(url), {
      ...options,
      headers: getAuthHeaders(options.headers || {})
    });
  } catch {
    throw new Error('Cannot connect to ZEAD backend server. Please make sure it is running.');
  }

  let data = null;
  try {
    data = await res.json();
  } catch {
    throw new Error('Unexpected response from ZEAD backend server.');
  }

  if (!res.ok) {
    throw new Error(data?.error || `Request failed (${res.status})`);
  }

  return data;
}

async function postAuthRequest(endpoint, body, rememberMe) {
  const data = await requestJson(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body)
  });

  saveUserSession(data.user, data.token, rememberMe);
  return data;
}

export async function loginAccount({ email, password, role, rememberMe = true }) {
  return postAuthRequest('/api/auth/login', { email, password, role }, rememberMe);
}

export async function registerAccount({ email, password, role, name = '', rememberMe = true }) {
  return postAuthRequest('/api/auth/register', { email, password, role, name }, rememberMe);
}

export async function fetchAuthenticatedUser() {
  const session = readStoredUser();
  if (!session?.token) return { status: 401, user: null };

  const res = await fetch(apiUrl('/api/auth/me'), {
    headers: { Authorization: `Bearer ${session.token}` }
  });

  if (res.status === 401 || res.status === 403 || res.status === 404) {
    clearUserSession();
    return { status: res.status, user: null };
  }

  if (!res.ok) {
    throw new Error('Failed to validate session');
  }

  const data = await res.json();
  if (data?.user) {
    const rememberMe = Boolean(localStorage.getItem('zead_user'));
    saveUserSession(data.user, session.token, rememberMe);
  }
  return { status: res.status, user: data.user || null };
}

export async function fetchTheatres() {
  try {
    const data = await requestJson('/api/theatres');
    return Array.isArray(data.theatres) ? data.theatres : PARTNER_THEATRES;
  } catch {
    return PARTNER_THEATRES;
  }
}

export async function fetchAds() {
  try {
    const data = await requestJson('/api/ads');
    return Array.isArray(data.ads) ? data.ads.map(normalizeMediaRecord) : [];
  } catch {
    return [];
  }
}

export async function uploadAd({ title, duration, description, adFile, certificateFile }) {
  const formData = new FormData();
  formData.append('title', title);
  formData.append('duration', duration);
  formData.append('description', description);
  formData.append('advertiserEmail', readStoredUser()?.email || '');
  formData.append('adFile', adFile);
  formData.append('certificateFile', certificateFile);

  let res;
  try {
    res = await fetch(apiUrl('/api/ads'), {
      method: 'POST',
      headers: getAuthHeaders(),
      body: formData
    });
  } catch {
    throw new Error('Cannot connect to ZEAD backend server. Please make sure it is running.');
  }

  let data = null;
  try {
    data = await res.json();
  } catch {
    throw new Error('Unexpected response while uploading ad.');
  }

  if (!res.ok) {
    throw new Error(data?.error || 'Failed to upload ad.');
  }

  return { ad: normalizeMediaRecord(data.ad), persistedToServer: true };
}

export async function removeAd(id) {
  await requestJson(`/api/ads/${encodeURIComponent(id)}`, { method: 'DELETE' });
}

export async function fetchDeals() {
  try {
    const data = await requestJson('/api/deals');
    return Array.isArray(data.deals) ? data.deals.map(normalizeMediaRecord) : [];
  } catch {
    return [];
  }
}

export async function createTheatreDeals({
  ad,
  theatreRequests,
  theatreIds,
  shows = [],
  bidAmount,
  scheduleNote,
  advertiserEmail
}) {
  const selectedShows =
    Array.isArray(shows) && shows.length > 0
      ? shows
      : STANDARD_SHOWS.map((s) => `${s.label} (${s.time})`);

  const data = await requestJson('/api/deals', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      adId: ad.id,
      theatreRequests,
      theatreIds,
      shows: selectedShows,
      bidAmount,
      scheduleNote,
      advertiserEmail: advertiserEmail || readStoredUser()?.email || ''
    })
  });

  return Array.isArray(data.deals) ? data.deals.map(normalizeMediaRecord) : [];
}

export async function submitDealBid(
  dealId,
  { by, amount, showBids, note, acceptCounter = false }
) {
  const data = await requestJson(`/api/deals/${encodeURIComponent(dealId)}/bid`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ by, amount, showBids, note, acceptCounter })
  });

  return normalizeMediaRecord(data.deal);
}

export async function respondDeal(dealId, { decision, note }) {
  const data = await requestJson(`/api/deals/${encodeURIComponent(dealId)}/respond`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ decision, note })
  });

  return normalizeMediaRecord(data.deal);
}
