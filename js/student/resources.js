import { apiRequest, escHtml, fmtFileSize } from '/js/core/api-client.js';
import { getToken } from '/js/core/auth.js';

export async function loadStudentResources() {
  const tok = getToken('student');
  const resEl = document.getElementById('studentResourcesList');
  const filesEl = document.getElementById('studentChatFilesList');
  if (!tok || !resEl) return;
  try {
    const d = await apiRequest('/api/club-space/resources', { token: tok, authScope: 'student' });
    const list = d.resources || [];
    const chatFiles = d.chatFiles || [];

    resEl.innerHTML = list.length
      ? list.map(r => `
        <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;padding:12px 0;border-bottom:1px solid #F1F5F9;flex-wrap:wrap;">
          <div style="min-width:0;flex:1;">
            <div style="font-size:0.94rem;font-weight:700;color:#0F172A;">${escHtml(r.title)}</div>
            ${r.description ? `<div style="font-size:0.8rem;color:#64748B;margin-top:2px;">${escHtml(r.description)}</div>` : ''}
            <div style="font-size:0.74rem;color:#475569;margin-top:4px;font-weight:600;">${escHtml(r.category || 'Guide')} &middot; ${r.kind === 'file' ? escHtml(r.fileName || 'File') : 'Link'}</div>
          </div>
          <a href="${escHtml(r.url)}" target="_blank" rel="noopener noreferrer" class="cc-brief-link" style="text-decoration:none;">Open Resource</a>
        </div>
      `).join('')
      : '<p style="color:#64748b;font-size:13.5px;">Your club mentor has not pinned resources yet.</p>';

    if (filesEl) {
      filesEl.innerHTML = chatFiles.length
        ? chatFiles.map(f => `
          <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;padding:10px 0;border-bottom:1px solid #F1F5F9;flex-wrap:wrap;">
            <div>
              <div style="font-size:0.9rem;font-weight:700;color:#0F172A;">${escHtml(f.name)}</div>
              <div style="font-size:0.76rem;color:#64748B;">Shared by ${escHtml(f.sharedBy)} &middot; ${fmtFileSize(f.size)}</div>
            </div>
            <a href="${escHtml(f.url)}" target="_blank" rel="noopener noreferrer" class="cc-brief-link" style="text-decoration:none;">Download</a>
          </div>
        `).join('')
        : '<p style="color:#64748b;font-size:13.5px;">No files shared in # Club Group Chat yet.</p>';
    }
  } catch (err) {
    resEl.innerHTML = `<p style="color:#991B1B;font-size:13px;">${escHtml(err.message)}</p>`;
  }
}
