const API_BASE = '/api';
const DEFAULT_TIMEOUT = 30000;
const AUTH_KEY = 'ghv_auth';

async function getApiBase() {
  return API_BASE;
}

function saveAuth(data) {
  localStorage.setItem(AUTH_KEY, JSON.stringify(data));
}

function getAuth() {
  const raw = localStorage.getItem(AUTH_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

function clearAuth() {
  localStorage.removeItem(AUTH_KEY);
}

function requireAuth(redirect = '/login.html') {
  const auth = getAuth();
  if (!auth) {
    window.location.href = redirect;
    return null;
  }
  return auth;
}

async function fetchWithTimeout(url, options = {}, timeout = DEFAULT_TIMEOUT) {
  const controller = new AbortController();
  const id = setTimeout(() => controller.abort(), timeout);
  try {
    const headers = { ...(options.headers || {}) };
    const auth = getAuth();
    if (auth?.access_token) {
      headers.Authorization = `Bearer ${auth.access_token}`;
    }
    const res = await fetch(url, { ...options, headers, signal: controller.signal });
    clearTimeout(id);
    const contentType = res.headers.get('content-type') || '';
    if (contentType.includes('application/json')) {
      const data = await res.json();
      if (!res.ok) {
        throw new Error(JSON.stringify(data));
      }
      return data;
    }
    const text = await res.text();
    if (!res.ok) {
      throw new Error(text);
    }
    try {
      return JSON.parse(text);
    } catch (e) {
      throw new Error(text);
    }
  } finally {
    clearTimeout(id);
  }
}

function show(id, data) {
  const el = document.getElementById(id);
  if (!el) return;
  el.textContent = typeof data === 'string' ? data : JSON.stringify(data, null, 2);
}

function setLoading(btn, loading) {
  if (!btn) return;
  btn.disabled = loading;
  btn.textContent = loading ? 'Loading...' : btn.dataset.label || btn.textContent;
}
