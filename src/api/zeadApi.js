const PROD_API_BASE =
  import.meta.env.VITE_API_BASE_URL || 'https://zead-backend.onrender.com';
const LOCAL_API_BASE =
  import.meta.env.VITE_LOCAL_API_BASE_URL || 'http://localhost:5001';

const isLocalHost =
  typeof window !== 'undefined' &&
  (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1');

const RAW_API_BASE = isLocalHost ? LOCAL_API_BASE : PROD_API_BASE;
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

export const STANDARD_SHOWS = [];

export const PARTNER_THEATRES = [];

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

export function getUserPortalPath(user) {
  if (!user) return '/';
  if (user.role === 'advertiser' && user.id) return `/advertiser/${user.id}`;
  if (user.role === 'theatre_admin' && user.id) return `/theatre-admin/${user.id}`;
  if (user.role === 'superadmin') return '/superadmin';
  if (user.role === 'distributor') return '/distributor';
  return user.route || '/';
}

export async function loginAccount({ email, password, role, rememberMe = true }) {
  return postAuthRequest('/api/auth/login', { email, password, role }, rememberMe);
}

export async function registerAccount({
  email,
  password,
  role,
  name = '',
  phone = '',
  theatreName = '',
  companyName = '',
  location = '',
  hasGapHardware = false
}) {
  return requestJson('/api/auth/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email,
      password,
      role,
      name,
      phone,
      theatreName,
      companyName,
      location,
      hasGapHardware: role === 'theatre_admin' ? Boolean(hasGapHardware) : false
    })
  });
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
    return Array.isArray(data.theatres) ? data.theatres : [];
  } catch {
    return [];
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

function buildEmptyTheatreConfig(user) {
  return {
    theatreAdminId: user?.id || 'local',
    theatreId: user?.theatreId || '',
    theatreName: user?.theatreName || '',
    screens: [],
    shows: [],
    layouts: {},
    movies: [],
    updatedAt: new Date().toISOString()
  };
}

export async function fetchTheatreConfig() {
  const user = readStoredUser();
  const storageKey = `zead_theatre_cfg_${user?.id || 'default'}`;

  try {
    const data = await requestJson('/api/theatre-config');
    if (data?.config) {
      try {
        localStorage.setItem(storageKey, JSON.stringify(data.config));
      } catch {
        // ignore storage errors
      }
      return data.config;
    }
  } catch {
    // Fallback to user-scoped localStorage if backend route isn't deployed yet
  }

  try {
    const raw = localStorage.getItem(storageKey);
    if (raw) return JSON.parse(raw);
  } catch {
    // ignore
  }

  return buildEmptyTheatreConfig(user);
}

export async function saveTheatreConfig(payload) {
  const user = readStoredUser();
  const storageKey = `zead_theatre_cfg_${user?.id || 'default'}`;

  try {
    const data = await requestJson('/api/theatre-config', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    if (data?.config) {
      try {
        localStorage.setItem(storageKey, JSON.stringify(data.config));
      } catch {
        // ignore
      }
      return data.config;
    }
  } catch (err) {
    if (!/404|Cannot PUT|Cannot connect/i.test(err?.message || '')) {
      throw err;
    }
  }

  const current = await fetchTheatreConfig();
  const next = {
    ...current,
    ...payload,
    updatedAt: new Date().toISOString()
  };
  try {
    localStorage.setItem(storageKey, JSON.stringify(next));
  } catch {
    // ignore
  }
  return next;
}

function buildLocalDefaultGapConfig(user) {
  return {
    theatreAdminId: user?.id || 'local',
    theatreId: user?.theatreId || '',
    theatreName: user?.theatreName || '',
    updatedAt: new Date().toISOString(),
    devices: []
  };
}

export async function fetchGapDevices() {
  const user = readStoredUser();
  const storageKey = `zead_gap_devices_v2_${user?.id || 'default'}`;

  try {
    localStorage.removeItem(`zead_gap_devices_${user?.id || 'default'}`);
  } catch {
    // ignore
  }

  try {
    const data = await requestJson('/api/gap-devices');
    if (data?.config) {
      try {
        localStorage.setItem(storageKey, JSON.stringify(data.config));
      } catch {
        // ignore storage errors
      }
      return data.config;
    }
  } catch {
    // Fallback to user-scoped localStorage if backend doesn't have /api/gap-devices deployed yet
  }

  try {
    const raw = localStorage.getItem(storageKey);
    if (raw) return JSON.parse(raw);
  } catch {
    // ignore
  }

  return buildLocalDefaultGapConfig(user);
}

export async function addGapDeviceConfig(payload) {
  const user = readStoredUser();
  const storageKey = `zead_gap_devices_v2_${user?.id || 'default'}`;

  try {
    const data = await requestJson('/api/gap-devices', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    if (data?.config) {
      try {
        localStorage.setItem(storageKey, JSON.stringify(data.config));
      } catch {
        // ignore
      }
      return data.config;
    }
  } catch (err) {
    if (!/404|Cannot POST|Cannot connect/i.test(err?.message || '')) {
      throw err;
    }
  }

  const currentConfig = await fetchGapDevices();
  const now = new Date().toISOString();
  const parsedGb = Number(payload.storageTotalGb || 0);
  const newDevice = {
    deviceId: String(payload.deviceId || '').trim(),
    deviceName: String(payload.deviceName || '').trim() || `${payload.screenName} GAP Device`,
    screenName: payload.screenName,
    status: 'Configured',
    firmware: String(payload.firmware || '').trim(),
    storageTotalMb: Number.isFinite(parsedGb) && parsedGb > 0 ? Math.round(parsedGb * 1024) : 0,
    preShowMinutesBefore: Number(payload.preShowMinutesBefore ?? 0),
    intervalDelaySeconds: Number(payload.intervalDelaySeconds ?? 0),
    intervalDurationMinutes: Number(payload.intervalDurationMinutes ?? 0),
    autoPlayPreShow: payload.autoPlayPreShow !== false,
    autoPlayInterval: payload.autoPlayInterval !== false,
    lastSyncedAt: ''
  };
  const nextConfig = {
    ...currentConfig,
    devices: [...(currentConfig.devices || []), newDevice],
    updatedAt: now
  };
  try {
    localStorage.setItem(storageKey, JSON.stringify(nextConfig));
  } catch {
    // ignore
  }
  return nextConfig;
}

export async function updateGapDeviceConfig(deviceId, updates) {
  const user = readStoredUser();
  const storageKey = `zead_gap_devices_v2_${user?.id || 'default'}`;

  try {
    const data = await requestJson(`/api/gap-devices/${encodeURIComponent(deviceId)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(updates)
    });
    if (data?.config) {
      try {
        localStorage.setItem(storageKey, JSON.stringify(data.config));
      } catch {
        // ignore
      }
      return data.config;
    }
  } catch (err) {
    // Only fall back locally when endpoint isn't available yet (e.g. older deployed server)
    if (!/404|Cannot PATCH|Cannot connect/i.test(err?.message || '')) {
      throw err;
    }
  }

  const currentConfig = await fetchGapDevices();
  const now = new Date().toISOString();
  const nextDevices = (currentConfig.devices || []).map((dev) =>
    dev.deviceId === deviceId
      ? {
          ...dev,
          ...updates,
          lastSyncedAt: updates.syncNow ? now : dev.lastSyncedAt || now
        }
      : dev
  );
  const nextConfig = { ...currentConfig, devices: nextDevices, updatedAt: now };
  try {
    localStorage.setItem(storageKey, JSON.stringify(nextConfig));
  } catch {
    // ignore
  }
  return nextConfig;
}

export async function deleteGapDeviceConfig(deviceId) {
  const user = readStoredUser();
  const storageKey = `zead_gap_devices_v2_${user?.id || 'default'}`;

  try {
    const data = await requestJson(`/api/gap-devices/${encodeURIComponent(deviceId)}`, {
      method: 'DELETE'
    });
    if (data?.config) {
      try {
        localStorage.setItem(storageKey, JSON.stringify(data.config));
      } catch {
        // ignore
      }
      return data.config;
    }
  } catch (err) {
    if (!/404|Cannot DELETE|Cannot connect/i.test(err?.message || '')) {
      throw err;
    }
  }

  const currentConfig = await fetchGapDevices();
  const nextConfig = {
    ...currentConfig,
    devices: (currentConfig.devices || []).filter((d) => d.deviceId !== deviceId),
    updatedAt: new Date().toISOString()
  };
  try {
    localStorage.setItem(storageKey, JSON.stringify(nextConfig));
  } catch {
    // ignore
  }
  return nextConfig;
}
