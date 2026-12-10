import { getToken, clearAuthSession, inferAuthScope, REDIRECT_URLS } from './auth.js';
import { showRateLimitBanner } from './notifications.js';

export function escHtml(str) {
  return String(str == null ? '' : str).replace(/[&<>"']/g, s => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  }[s]));
}

export function fmtFileSize(bytes) {
  if (!bytes || bytes < 1024) return `${bytes || 0} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function parseCsv(csvText) {
  const rows = [];
  let row = [];
  let field = '';
  let inQuotes = false;
  const src = String(csvText || '').replace(/^\uFEFF/, '');

  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    const next = src[i + 1];
    if (inQuotes) {
      if (ch === '"' && next === '"') {
        field += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(field);
      field = '';
    } else if (ch === '\r' && next === '\n') {
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
      i++;
    } else if (ch === '\n' || ch === '\r') {
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else {
      field += ch;
    }
  }
  if (field.length || row.length) {
    row.push(field);
    rows.push(row);
  }
  const [headers = [], ...dataRows] = rows;
  return { headers, rows: dataRows };
}

export async function apiRequest(
  url,
  {
    token,
    authScope,
    method = 'GET',
    body,
    formData,
    responseType = 'json',
    headers = {},
    autoRedirectOn401 = false,
    onUnauthorized,
    onRateLimit
  } = {}
) {
  const resolvedScope = inferAuthScope(authScope);
  const authToken = token !== undefined ? token : getToken(resolvedScope);
  const reqHeaders = { ...headers };
  if (authToken) reqHeaders.Authorization = `Bearer ${authToken}`;
  if (body && !formData && !reqHeaders['Content-Type']) {
    reqHeaders['Content-Type'] = 'application/json';
  }

  const res = await fetch(url, {
    method,
    headers: reqHeaders,
    body: formData || (body ? JSON.stringify(body) : undefined)
  });

  if (res.status === 429) {
    const retryAfter = Number(res.headers.get('Retry-After') || 60);
    const text = await res.text();
    let data = {};
    try { data = JSON.parse(text); } catch {}
    const msg = data.error || data.response || `Too many requests. Retry in ${retryAfter}s.`;
    if (typeof onRateLimit === 'function') {
      onRateLimit(msg, retryAfter);
    } else {
      showRateLimitBanner(msg, retryAfter);
    }
    const err = new Error(msg);
    err.status = 429;
    err.retryAfter = retryAfter;
    throw err;
  }

  if (res.status === 401 && !String(url).includes('/login')) {
    const text = await res.text();
    let data = {};
    try { data = JSON.parse(text); } catch {}
    const msg = data.error || 'Session expired. Please sign in again.';
    clearAuthSession(resolvedScope);
    if (typeof onUnauthorized === 'function') {
      onUnauthorized(msg);
    } else if (autoRedirectOn401 && REDIRECT_URLS[resolvedScope]) {
      window.location.href = REDIRECT_URLS[resolvedScope];
    }
    const err = new Error(msg);
    err.status = 401;
    throw err;
  }

  if (responseType === 'blob') {
    if (!res.ok) throw new Error(`Request failed (${res.status})`);
    return res.blob();
  }

  const text = await res.text();
  if (responseType === 'csv') {
    if (!res.ok) throw new Error(text || `CSV export failed (${res.status})`);
    return { raw: text, ...parseCsv(text) };
  }
  if (responseType === 'text') {
    if (!res.ok) throw new Error(text || `Request failed (${res.status})`);
    return text;
  }

  let data = {};
  try {
    data = JSON.parse(text);
  } catch {
    if (!res.ok) {
      const clean = text.replace(/<[^>]*>?/gm, '').trim();
      throw new Error(clean ? clean.slice(0, 150) : `Request failed (${res.status})`);
    }
    return text;
  }

  if (!res.ok) {
    const err = new Error(data.error || `Request failed (${res.status})`);
    err.status = res.status;
    err.data = data;
    throw err;
  }
  return data;
}
