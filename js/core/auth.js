export const TOKEN_KEYS = {
  mentor: 'cc_token',
  student: 'ccws_student_token',
  admin: 'cc_admin_token'
};

export const REDIRECT_URLS = {
  mentor: '/portal/mentor.html',
  student: '/student.html',
  admin: '/admin'
};

const LOGOUT_ENDPOINTS = {
  mentor: '/api/auth/logout',
  student: '/api/student/logout',
  admin: '/api/admin/logout'
};

export function decodeJwtPayload(token) {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  try {
    const b64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const padded = b64.padEnd(b64.length + ((4 - (b64.length % 4)) % 4), '=');
    const json = atob(padded);
    return JSON.parse(json);
  } catch {
    return null;
  }
}

export function isTokenExpired(token) {
  const payload = decodeJwtPayload(token);
  if (!payload) return true;
  if (!payload.exp) return false;
  return Date.now() >= Number(payload.exp) * 1000;
}

export function inferAuthScope(explicitScope) {
  if (explicitScope && TOKEN_KEYS[explicitScope]) return explicitScope;
  const path = String(window.location?.pathname || '').toLowerCase();
  if (path.includes('admin')) return 'admin';
  if (path.includes('student')) return 'student';
  if (path.includes('dashboard') || path.includes('portal') || path.includes('mentor')) return 'mentor';
  if (localStorage.getItem(TOKEN_KEYS.mentor)) return 'mentor';
  if (localStorage.getItem(TOKEN_KEYS.student)) return 'student';
  if (localStorage.getItem(TOKEN_KEYS.admin)) return 'admin';
  return 'mentor';
}

export function getToken(scope) {
  const resolved = inferAuthScope(scope);
  return localStorage.getItem(TOKEN_KEYS[resolved]) || '';
}

export function setToken(scope, token) {
  const resolved = inferAuthScope(scope);
  if (token) localStorage.setItem(TOKEN_KEYS[resolved], token);
}

export function clearAuthSession(scope) {
  const resolved = inferAuthScope(scope);
  if (resolved === 'mentor') {
    localStorage.removeItem(TOKEN_KEYS.mentor);
    localStorage.removeItem('cc_clubId');
    localStorage.removeItem('cc_clubName');
    localStorage.removeItem('cc_mentorName');
  } else {
    localStorage.removeItem(TOKEN_KEYS[resolved]);
  }
}

export function hasRoleClaim(token, expectedRole) {
  const payload = decodeJwtPayload(token);
  if (!payload || isTokenExpired(token)) return false;
  if (expectedRole === 'student') return payload.role === 'student' && Boolean(payload.enrollmentNo);
  if (expectedRole === 'admin') return payload.role === 'admin';
  if (expectedRole === 'mentor') {
    return payload.role !== 'student' && payload.role !== 'admin' && Boolean(payload.clubId);
  }
  return false;
}

export function requireRoleGuard(expectedRole, redirectUrl) {
  const tok = getToken(expectedRole);
  if (!hasRoleClaim(tok, expectedRole)) {
    clearAuthSession(expectedRole);
    const dest = redirectUrl || REDIRECT_URLS[expectedRole];
    if (dest) window.location.href = dest;
    return null;
  }
  return { token: tok, payload: decodeJwtPayload(tok) };
}

export async function performLogout(scope, { redirectUrl, skipServerRevoke = false } = {}) {
  const resolved = inferAuthScope(scope);
  const tok = getToken(resolved);
  if (tok && !skipServerRevoke) {
    try {
      await fetch(LOGOUT_ENDPOINTS[resolved], {
        method: 'POST',
        headers: { Authorization: `Bearer ${tok}` }
      });
    } catch {}
  }
  clearAuthSession(resolved);
  if (redirectUrl) {
    window.location.href = redirectUrl;
  }
}
