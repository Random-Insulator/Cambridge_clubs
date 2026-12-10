import { apiRequest, escHtml } from '/js/core/api-client.js';
import { showToast } from '/js/core/notifications.js';
import { bindDrawer } from '/js/shared/components.js';

let resDrawerCtrl = null;

export function closeResDrawer() {
  resDrawerCtrl?.close();
}

export async function loadResourcesWorkspace() {
  const resBox = document.getElementById('mentorResourcesList');
  const filesBox = document.getElementById('mentorChatFilesList');
  const countBadge = document.getElementById('resCountBadge');
  try {
    const d = await apiRequest('/api/club-space/resources', { authScope: 'mentor', autoRedirectOn401: true });
    const list = d.resources || [];
    const chatFiles = d.chatFiles || [];
    if (countBadge) countBadge.textContent = String(list.length);

    if (resBox) {
      resBox.innerHTML = list.length
        ? list.map(r => `
          <div class="task-row">
            <div style="min-width:0;flex:1;">
              <div class="task-title">${escHtml(r.title)}</div>
              ${r.description ? `<div class="task-desc">${escHtml(r.description)}</div>` : ''}
              <div class="task-meta-row">
                <span class="task-chip">${escHtml(r.category || 'Guide')}</span>
                <span class="task-chip">${r.kind === 'file' ? escHtml(r.fileName || 'File') : 'External Link'}</span>
              </div>
            </div>
            <div style="display:flex;gap:8px;align-items:center;">
              <a href="${escHtml(r.url)}" target="_blank" rel="noopener noreferrer" class="saas-btn-secondary" style="padding:5px 12px;font-size:0.78rem;text-decoration:none;">Open</a>
              <button type="button" class="delete-btn" title="Delete resource" data-del-res="${escHtml(r._id)}">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14H6L5 6"/></svg>
              </button>
            </div>
          </div>
        `).join('')
        : '<div class="empty-state">No pinned resources yet. Click "+ Add Resource" to upload handbooks, slides, or links.</div>';

      resBox.querySelectorAll('button[data-del-res]').forEach(btn => {
        btn.addEventListener('click', async () => {
          await apiRequest(`/api/mentor/resources/${encodeURIComponent(btn.getAttribute('data-del-res'))}`, {
            authScope: 'mentor',
            method: 'DELETE',
            autoRedirectOn401: true
          });
          loadResourcesWorkspace();
        });
      });
    }

    if (filesBox) {
      filesBox.innerHTML = chatFiles.length
        ? chatFiles.map(f => `
          <div class="task-row">
            <div style="min-width:0;flex:1;">
              <div class="task-title">${escHtml(f.name)}</div>
              <div class="task-meta-row">
                <span class="task-chip">Shared by ${escHtml(f.sharedBy)}</span>
                <span class="task-chip">${Math.max(1, Math.round((f.size || 0) / 1024))} KB</span>
              </div>
            </div>
            <a href="${escHtml(f.url)}" target="_blank" rel="noopener noreferrer" class="saas-btn-secondary" style="padding:5px 12px;font-size:0.78rem;text-decoration:none;">Download</a>
          </div>
        `).join('')
        : '<div class="empty-state">No files shared in Club Group Chat yet.</div>';
    }
  } catch (err) {
    if (resBox) resBox.innerHTML = `<div class="empty-state">${escHtml(err.message)}</div>`;
  }
}

export function initResourcesModule() {
  resDrawerCtrl = bindDrawer(
    'createResDrawer',
    'createResDrawerBackdrop',
    ['closeResDrawerBtn', 'cancelResDrawerBtn'],
    () => {
      const err = document.getElementById('resDrawerError');
      if (err) err.className = 'status-msg';
    }
  );

  document.getElementById('openCreateResDrawerBtn')?.addEventListener('click', () => resDrawerCtrl.open());

  document.getElementById('createResForm')?.addEventListener('submit', async e => {
    e.preventDefault();
    const errBox = document.getElementById('resDrawerError');
    errBox.className = 'status-msg';
    const fileEl = document.getElementById('resFileInput');
    const title = document.getElementById('resTitleInput').value.trim();
    const category = document.getElementById('resCategorySelect').value;
    const description = document.getElementById('resDescInput').value.trim();
    const url = document.getElementById('resUrlInput').value.trim();

    try {
      let d;
      if (fileEl.files && fileEl.files[0]) {
        const fd = new FormData();
        fd.append('file', fileEl.files[0]);
        fd.append('title', title);
        fd.append('category', category);
        fd.append('description', description);
        d = await apiRequest('/api/mentor/resources', {
          authScope: 'mentor',
          method: 'POST',
          formData: fd,
          autoRedirectOn401: true
        });
      } else {
        d = await apiRequest('/api/mentor/resources', {
          authScope: 'mentor',
          method: 'POST',
          body: { title, category, description, url },
          autoRedirectOn401: true
        });
      }
      e.target.reset();
      closeResDrawer();
      showToast({ title: 'Resource saved', subtitle: d.resource?.title || title });
      await loadResourcesWorkspace();
    } catch (ex) {
      errBox.textContent = ex.message;
      errBox.className = 'status-msg error';
    }
  });
}
