function esc(val) {
  return String(val ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function renderHouseCupMarkup(data, { compact = false, title = 'Inter-House Cup Standings', subtitle = 'School-Wide Championship' } = {}) {
  const standings = Array.isArray(data?.standings) ? data.standings : [];
  const maxPts = Math.max(1, ...standings.map(s => Number(s.points || 0)));
  const leader = data?.leader || (standings.length && standings[0].points > 0 ? standings[0] : null);

  if (compact) {
    return `
      <div class="cc-hc-compact" style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;justify-content:center;background:rgba(255,255,255,0.95);backdrop-filter:blur(12px);padding:8px 16px;border-radius:999px;border:1px solid rgba(212,175,55,0.45);box-shadow:0 8px 26px rgba(15,28,41,0.22);font-family:'DM Sans',sans-serif;">
        <span style="font-size:0.74rem;font-weight:800;letter-spacing:0.05em;text-transform:uppercase;color:#1b2a3a;">🏆 Inter-House Cup</span>
        ${standings.map((h, i) => `
          <span style="display:inline-flex;align-items:center;gap:5px;padding:3px 9px;border-radius:999px;font-size:0.75rem;font-weight:700;background:#F8FAFC;color:#0F172A;border:1px solid #E2E8F0;">
            <span style="width:8px;height:8px;border-radius:50%;background:${esc(h.color || '#1B2A3A')};display:inline-block;"></span>
            <span>${i === 0 && h.points > 0 ? '★ ' : ''}${esc(h.house)}</span>
            <strong style="color:#8B1D2C;">${Number(h.points || 0)}</strong>
          </span>
        `).join('')}
      </div>
    `;
  }

  return `
    <div class="cc-house-cup-card" style="background:#FFFFFF;border:1px solid #E2E8F0;border-radius:16px;padding:18px 22px;box-shadow:0 6px 22px rgba(27,42,58,0.06);">
      <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;margin-bottom:14px;">
        <div>
          <div style="font-size:0.72rem;font-weight:800;text-transform:uppercase;letter-spacing:0.06em;color:#8B1D2C;">${esc(subtitle)}</div>
          <h3 style="margin:2px 0 0;font-size:1.08rem;font-weight:800;color:#1B2A3A;">🏆 ${esc(title)}</h3>
        </div>
        ${leader && leader.points > 0
          ? `<span style="padding:4px 12px;border-radius:999px;background:#F7EED8;color:#78350F;border:1px solid #D4AF37;font-size:0.76rem;font-weight:800;">Leading: ${esc(leader.house)} (${leader.points} pts)</span>`
          : `<span style="padding:4px 12px;border-radius:999px;background:#F1F5F9;color:#475569;font-size:0.75rem;font-weight:700;">Season Kickoff</span>`}
      </div>
      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:12px;">
        ${standings.map((h, idx) => {
          const pct = h.points > 0 ? Math.max(8, Math.round((h.points / maxPts) * 100)) : 4;
          return `
            <div style="background:#F8FAFC;border:1px solid #E2E8F0;border-radius:12px;padding:12px 14px;">
              <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:6px;">
                <span style="display:inline-flex;align-items:center;gap:7px;font-weight:800;font-size:0.9rem;color:#0F172A;">
                  <span style="width:10px;height:10px;border-radius:50%;background:${esc(h.color || '#1B2A3A')};"></span>
                  #${idx + 1} ${esc(h.house)}
                </span>
                <span style="font-weight:800;font-size:1rem;color:#1B2A3A;">${Number(h.points || 0)} <span style="font-size:0.72rem;font-weight:600;color:#64748B;">pts</span></span>
              </div>
              <div style="height:7px;background:#E2E8F0;border-radius:999px;overflow:hidden;">
                <div style="height:100%;width:${pct}%;background:${esc(h.color || '#1B2A3A')};border-radius:999px;transition:width 0.35s ease;"></div>
              </div>
              <div style="font-size:0.72rem;color:#64748B;margin-top:6px;">${Number(h.memberCount || 0)} members &middot; ${Number(h.awardsCount || 0)} awards</div>
            </div>
          `;
        }).join('')}
      </div>
    </div>
  `;
}

export async function loadAndRenderHouseCup(containerOrId, opts = {}) {
  const el = typeof containerOrId === 'string' ? document.getElementById(containerOrId) : containerOrId;
  if (!el) return null;
  try {
    let schoolSlug = '';
    try {
      const p = new URLSearchParams(window.location.search).get('school');
      if (p) schoolSlug = p.toLowerCase().trim().replace(/[^a-z0-9_-]/g, '');
    } catch {}
    const res = await fetch(`/api/public/house-standings${schoolSlug ? `?school=${encodeURIComponent(schoolSlug)}` : ''}`);
    if (!res.ok) throw new Error('Could not load standings');
    const data = await res.json();
    el.innerHTML = renderHouseCupMarkup(data, opts);
    return data;
  } catch {
    return null;
  }
}

export function registerPwaServiceWorker() {
  if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('/sw.js').catch(() => {});
    });
  }
}

if (typeof globalThis !== 'undefined') {
  globalThis.ccwsRenderHouseCup = loadAndRenderHouseCup;
  globalThis.ccwsRegisterPwa = registerPwaServiceWorker;
}
