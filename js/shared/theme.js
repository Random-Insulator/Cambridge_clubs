export const CLUB_COLOR_MAP = {
  teded: '#e8504a',
  robotics: '#2563eb',
  cookery: '#df4615',
  theatre: '#d946b0',
  drama: '#d946b0',
  eco: '#16a34a',
  technocrates: '#0284c7',
  technogrades: '#0284c7',
  science: '#0284c7',
  literary: '#b45309'
};

export function resolveClubColor(clubId) {
  if (window.ccwsResolveClubColor) return window.ccwsResolveClubColor(clubId);
  return CLUB_COLOR_MAP[String(clubId || '').toLowerCase()] || '#1b2a3a';
}

export function hexToRgbString(hex) {
  const clean = String(hex || '').replace('#', '').trim();
  const full = clean.length === 3
    ? clean.split('').map(c => c + c).join('')
    : clean.padEnd(6, '0').slice(0, 6);
  const num = parseInt(full, 16);
  if (Number.isNaN(num)) return '27, 42, 58';
  return `${(num >> 16) & 255}, ${(num >> 8) & 255}, ${num & 255}`;
}

export function applyClubTheme(clubId, scopeEl = document) {
  const hex = resolveClubColor(clubId);
  const rgb = hexToRgbString(hex);
  const target = scopeEl === document ? document.documentElement : scopeEl;
  if (target && target.style) {
    target.style.setProperty('--club-color', hex);
    target.style.setProperty('--club-rgb', rgb);
  }
  if (window.ccwsApplyClubTheme) {
    window.ccwsApplyClubTheme(clubId, scopeEl);
  }
  return hex;
}

export function refreshParaWaves() {
  if (window.ccwsRefreshParaWaves) window.ccwsRefreshParaWaves();
}

export function applyStudentClubWaves(clubId) {
  refreshParaWaves();
  const hex = applyClubTheme(clubId || 'student');
  const lp = document.querySelector('.left-panel');
  if (lp && clubId) {
    lp.style.background = `linear-gradient(155deg, #162535 12%, ${hex} 115%)`;
  }
}

export function animateCount(el, val) {
  if (!el) return;
  if (window.ccwsAnimateCount) window.ccwsAnimateCount(el, val);
  else el.textContent = String(val);
}

export function formatGreeting(rawName, fallback = 'Mentor') {
  const raw = String(rawName || '').split('&')[0].trim()
    .replace(/^(ms|mrs|mr|dr|prof|miss|shri|smt)\.?\s*/i, '').trim();
  const token = (raw.split(/\s+/)[0] || '').replace(/[^a-zA-Z'-]/g, '');
  const clean = token ? (token.charAt(0).toUpperCase() + token.slice(1)) : fallback;
  const hr = new Date().getHours();
  const part = hr < 12 ? 'Good morning' : hr < 17 ? 'Good afternoon' : 'Good evening';
  return { part, cleanName: clean };
}
