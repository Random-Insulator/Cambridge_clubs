import { escHtml } from './api-client.js';

function ensureToastContainer() {
  let container = document.getElementById('saasToastContainer');
  if (container) return container;

  container = document.createElement('div');
  container.id = 'saasToastContainer';
  container.setAttribute('aria-live', 'polite');
  container.setAttribute('aria-atomic', 'false');
  container.style.cssText = 'position:fixed;bottom:24px;left:24px;z-index:1250;display:flex;flex-direction:column;gap:10px;max-width:min(390px,calc(100vw - 32px));pointer-events:none;';
  document.body.appendChild(container);
  return container;
}

export function showToast({ title, subtitle = '', copyText = '', isError = false, duration = 4000 }) {
  const container = ensureToastContainer();
  const toast = document.createElement('div');
  toast.className = `saas-toast ${isError ? 'is-error' : ''}`;
  toast.setAttribute('role', isError ? 'alert' : 'status');
  toast.style.pointerEvents = 'auto';

  if (!document.querySelector('style[data-cc-toast-inline]') && !document.getElementById('saasToastContainer')?.classList.contains('styled')) {
    // Fallback inline look for portals without inline toast CSS rules (e.g. student/admin)
    if (!getComputedStyle(toast).backgroundColor || getComputedStyle(toast).backgroundColor === 'rgba(0, 0, 0, 0)') {
      toast.style.background = isError ? '#fef2f2' : '#ffffff';
      toast.style.border = `1px solid ${isError ? '#fecaca' : '#e2e8f0'}`;
      toast.style.borderRadius = '12px';
      toast.style.padding = '14px 16px';
      toast.style.boxShadow = '0 8px 24px rgba(15, 23, 42, 0.12)';
      toast.style.display = 'flex';
      toast.style.alignItems = 'flex-start';
      toast.style.justifyContent = 'space-between';
      toast.style.gap = '12px';
    }
  }

  const copyRow = copyText ? `
    <div class="saas-toast-code-row" style="display:flex;align-items:center;gap:8px;margin-top:8px;">
      <span class="saas-toast-code" style="font-family:ui-monospace,Menlo,monospace;font-size:0.84rem;font-weight:600;color:#0f172a;background:#f1f5f9;padding:4px 8px;border-radius:6px;">${escHtml(copyText)}</span>
      <button type="button" class="saas-copy-btn" style="background:#1b2a3a;color:#fff;border:none;border-radius:6px;padding:4px 10px;font-size:0.76rem;font-weight:600;cursor:pointer;">Copy</button>
    </div>
  ` : '';

  toast.innerHTML = `
    <div style="min-width:0; flex:1;">
      <div class="saas-toast-title">${escHtml(title)}</div>
      ${subtitle ? `<div class="saas-toast-sub">${escHtml(subtitle)}</div>` : ''}
      ${copyRow}
    </div>
    <button type="button" class="saas-toast-close" aria-label="Dismiss notification">✕</button>
  `;

  const removeToast = () => {
    if (toast.parentNode) toast.remove();
  };
  toast.querySelector('.saas-toast-close')?.addEventListener('click', removeToast);

  const copyBtn = toast.querySelector('.saas-copy-btn');
  if (copyBtn) {
    copyBtn.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(copyText);
        copyBtn.textContent = 'Copied!';
        setTimeout(() => { copyBtn.textContent = 'Copy'; }, 2000);
      } catch {
        copyBtn.textContent = 'Select & Copy';
      }
    });
  }

  container.appendChild(toast);
  if (!copyText && duration > 0) {
    setTimeout(removeToast, duration);
  }
  return toast;
}

export const showSaasToast = showToast;

export function showRateLimitBanner(message, retryAfterSeconds = 60) {
  let banner = document.getElementById('ccRateLimitBanner');
  if (!banner) {
    banner = document.createElement('div');
    banner.id = 'ccRateLimitBanner';
    banner.setAttribute('role', 'alert');
    banner.setAttribute('aria-live', 'assertive');
    banner.style.cssText = 'position:fixed;top:16px;left:50%;transform:translateX(-50%);z-index:10050;background:#fef2f2;color:#991b1b;border:1px solid #fca5a5;border-radius:12px;padding:10px 18px;font-size:0.86rem;font-weight:700;box-shadow:0 10px 26px rgba(153,27,27,0.16);display:flex;align-items:center;gap:12px;max-width:min(560px,calc(100vw - 24px));';
    document.body.appendChild(banner);
  }
  const waitSec = Math.max(1, Number(retryAfterSeconds) || 60);
  banner.innerHTML = `
    <span>${escHtml(message || `Rate limit reached. Please wait ${waitSec}s before retrying.`)}</span>
    <button type="button" aria-label="Dismiss alert" style="background:none;border:none;color:#991b1b;font-weight:800;cursor:pointer;font-size:1rem;">✕</button>
  `;
  banner.querySelector('button')?.addEventListener('click', () => banner.remove());
  setTimeout(() => { if (banner.parentNode) banner.remove(); }, Math.min(waitSec * 1000, 12000));
}
