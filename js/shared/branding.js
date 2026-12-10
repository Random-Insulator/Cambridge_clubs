export function getActiveSchoolSlug() {
  try {
    const p = new URLSearchParams(window.location.search).get('school');
    return p ? p.toLowerCase().trim().replace(/[^a-z0-9_-]/g, '') : '';
  } catch {
    return '';
  }
}

export function getContrastTextColor(hex) {
  const raw = String(hex || '').replace('#', '').trim();
  const full = raw.length === 3 ? raw.split('').map(c => c + c).join('') : raw.slice(0, 6);
  if (full.length !== 6) return '#FFFFFF';
  const toLinear = (c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  const r = toLinear(parseInt(full.slice(0, 2), 16));
  const g = toLinear(parseInt(full.slice(2, 4), 16));
  const b = toLinear(parseInt(full.slice(4, 6), 16));
  const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  return lum > 0.179 ? '#141414' : '#FFFFFF';
}

function renderSandboxBanner(previewData) {
  if (typeof document === 'undefined' || !previewData || !previewData.name) return;
  let bar = document.getElementById('ccSandboxPreviewBanner');
  if (!bar) {
    bar = document.createElement('div');
    bar.id = 'ccSandboxPreviewBanner';
    bar.style.cssText = 'background:#141414;color:#FAF9F6;padding:8px 20px;font-size:13px;font-family:var(--font-ui,sans-serif);display:flex;align-items:center;justify-content:space-between;gap:12px;border-bottom:1.5px solid #141414;z-index:250;position:relative;';
    bar.innerHTML = `
      <span>Sandbox Preview: <strong id="ccSandboxName"></strong> (<span id="ccSandboxFw"></span>)</span>
      <div style="display:flex;gap:8px;align-items:center;">
        <a href="/sandbox.html" style="color:#EBD075;font-weight:700;text-decoration:none;">Customize</a>
        <button type="button" id="ccSandboxExitBtn" style="background:transparent;border:1px solid rgba(255,255,255,0.35);color:#fff;padding:3px 10px;border-radius:6px;cursor:pointer;font-size:12px;">Exit</button>
      </div>
    `;
    document.body.prepend(bar);
    bar.querySelector('#ccSandboxExitBtn')?.addEventListener('click', () => {
      try { sessionStorage.removeItem('cc_sandbox_preview'); } catch {}
      const u = new URL(window.location.href);
      ['previewName', 'previewPrimary', 'previewAccent', 'previewFramework'].forEach(k => u.searchParams.delete(k));
      window.location.href = u.toString();
    });
  }
  const nEl = bar.querySelector('#ccSandboxName');
  const fEl = bar.querySelector('#ccSandboxFw');
  if (nEl) nEl.textContent = previewData.name;
  if (fEl) fEl.textContent = previewData.framework || 'SEWA';
}

export async function applySchoolBranding() {
  try {
    const params = new URLSearchParams(window.location.search);
    const school = getActiveSchoolSlug();
    const qs = school ? `?school=${encodeURIComponent(school)}` : '';
    const res = await fetch(`/api/public/school-config${qs}`);
    const cfg = res.ok ? await res.json() : {};

    let previewData = null;
    const previewName = params.get('previewName');
    const previewPrimary = params.get('previewPrimary');
    const previewAccent = params.get('previewAccent');
    const previewFramework = params.get('previewFramework');

    if (previewName) {
      previewData = {
        name: previewName.trim().slice(0, 120),
        primary: previewPrimary && /^#[0-9a-f]{3,6}$/i.test(previewPrimary) ? previewPrimary : '',
        accent: previewAccent && /^#[0-9a-f]{3,6}$/i.test(previewAccent) ? previewAccent : '',
        framework: previewFramework && ['SEWA', 'SUPW', 'CAS'].includes(previewFramework.toUpperCase()) ? previewFramework.toUpperCase() : 'SEWA'
      };
      try { sessionStorage.setItem('cc_sandbox_preview', JSON.stringify(previewData)); } catch {}
    } else if (!school) {
      try {
        const saved = sessionStorage.getItem('cc_sandbox_preview');
        if (saved) previewData = JSON.parse(saved);
      } catch {}
    }

    if (previewData && previewData.name) {
      cfg.schoolName = previewData.name;
      cfg.shortName = previewData.name.split(/\s+/).slice(0, 2).join(' ');
      if (previewData.primary) cfg.primaryColor = previewData.primary;
      if (previewData.accent) cfg.accentColor = previewData.accent;
      if (previewData.framework) cfg.frameworkLabel = previewData.framework;
      renderSandboxBanner(previewData);
    }

    const root = document.documentElement;
    if (cfg.primaryColor) {
      root.style.setProperty('--brand-primary', cfg.primaryColor);
      root.style.setProperty('--school-primary-ink', getContrastTextColor(cfg.primaryColor));
    }
    if (cfg.accentColor) {
      root.style.setProperty('--brand-accent', cfg.accentColor);
      root.style.setProperty('--school-accent-ink', getContrastTextColor(cfg.accentColor));
    }
    if (cfg.goldColor) root.style.setProperty('--brand-gold', cfg.goldColor);

    if (cfg.schoolName) {
      document.querySelectorAll('[data-brand-school-name]').forEach(el => {
        el.textContent = cfg.schoolName;
      });
    }
    if (cfg.shortName) {
      document.querySelectorAll('[data-brand-short-name]').forEach(el => {
        el.textContent = cfg.shortName;
      });
    }
    if (cfg.tagline) {
      document.querySelectorAll('[data-brand-tagline]').forEach(el => {
        el.textContent = cfg.tagline;
      });
    }
    if (cfg.logoUrl) {
      document.querySelectorAll('[data-brand-logo]').forEach(el => {
        el.setAttribute('src', cfg.logoUrl);
      });
    }
    if (cfg.crestUrl) {
      document.querySelectorAll('[data-brand-crest]').forEach(el => {
        el.setAttribute('src', cfg.crestUrl);
      });
    }
    if (cfg.frameworkLabel) {
      document.querySelectorAll('[data-brand-framework]').forEach(el => {
        el.textContent = cfg.frameworkLabel;
      });
    }

    if (typeof globalThis !== 'undefined') {
      globalThis.__ccSchoolBranding = cfg;
    }
    return cfg;
  } catch {
    return null;
  }
}

if (typeof globalThis !== 'undefined') {
  globalThis.ccwsApplySchoolBranding = applySchoolBranding;
}
