import { apiRequest, escHtml } from '/js/core/api-client.js';
import { getToken } from '/js/core/auth.js';
import { appStore, moduleCallbacks } from '/js/core/state.js';
import { showToast } from '/js/core/notifications.js';
import {
  openPortalLightbox, openConfirmModal, syncCustomSelect, registerEscClose,
  renderCompetencyPillsHtml, getSelectedCompetencies, setSelectedCompetencies
} from '/js/shared/components.js';
import { todayIso } from '/cc-calendar.js';

let croppedBlob = null;
let srcImage = null;
let zoom = 1;
let baseScale = 1;
let offsetX = 0;
let offsetY = 0;
let dragStart = null;
let selectedFiles = [];

export function setActivityDateValue(iso) {
  const val = iso || todayIso();
  const ctrl = moduleCallbacks.activityDatePickerCtrl;
  if (ctrl) {
    ctrl.setValue(val);
  } else {
    const input = document.getElementById('dateInput');
    const display = document.getElementById('datePickerDisplay');
    if (input) input.value = val;
    if (display && window.CCWSCalendar) {
      display.textContent = window.CCWSCalendar.formatDisplayDate(val);
    }
  }
}

export function fmtActivityDate(raw) {
  if (!raw) return '';
  const iso = String(raw).trim();
  const m = iso.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m) return iso;
  const dt = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  return dt.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

export function openUploadDrawer() {
  const msg = document.getElementById('statusMsg');
  if (msg) {
    msg.className = 'status-msg';
    msg.textContent = '';
  }
  document.getElementById('uploadActivityDrawerBackdrop')?.classList.add('open');
  document.getElementById('uploadActivityDrawer')?.classList.add('open');
  setTimeout(() => document.getElementById('titleInput')?.focus(), 120);
}

export function closeUploadDrawer() {
  document.getElementById('uploadActivityDrawerBackdrop')?.classList.remove('open');
  document.getElementById('uploadActivityDrawer')?.classList.remove('open');
}

export async function loadActivities() {
  const list = document.getElementById('actList');
  const clubId = appStore.get().activeClub || localStorage.getItem('cc_clubId');
  try {
    const data = await apiRequest(`/api/activities/${clubId}?all=true`, { authScope: 'mentor' });
    appStore.set({ activitiesCache: Array.isArray(data) ? data : [] });
    renderActivities();
  } catch {
    if (list) list.innerHTML = '<div class="empty-state">Could not load activities. Is the server running?</div>';
  }
}

export function renderActivities() {
  const list = document.getElementById('actList');
  if (!list) return;
  const allActivities = appStore.get().activitiesCache || [];
  const query = (document.getElementById('actSearchInput')?.value || '').trim().toLowerCase();
  const tagFilter = document.getElementById('actTagFilter')?.value || 'all';

  const totalCount = allActivities.length;
  const countText = `${totalCount} post${totalCount !== 1 ? 's' : ''}`;
  const countEl = document.getElementById('actCount');
  if (countEl) countEl.textContent = `Your Activities (${countText})`;

  const filtered = allActivities.filter(a => {
    if (tagFilter !== 'all' && String(a.tag || '').toLowerCase() !== tagFilter.toLowerCase()) return false;
    if (query) {
      const hay = `${a.title || ''} ${a.desc || ''} ${a.tag || ''}`.toLowerCase();
      if (!hay.includes(query)) return false;
    }
    return true;
  });

  if (!totalCount) {
    list.innerHTML = `
      <div class="empty-state">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/></svg>
        No activities yet. Click "+ Create Activity" to upload your first post.
      </div>`;
    return;
  }

  if (!filtered.length) {
    list.innerHTML = '<div class="empty-state">No activities match your current search or filter.</div>';
    return;
  }

  list.innerHTML = filtered.map((a, aIdx) => {
    const isApproved = a.approved || a._status === 'approved';
    let statusBadge = isApproved
      ? '<span class="act-pill-status approved">Approved</span>'
      : '<span class="act-pill-status pending">Pending Approval</span>';

    if (a.deleteRequested) {
      statusBadge = '<span class="act-pill-status removal">Removal Requested</span>';
    }

    const imagesArr = (a.images && a.images.length) ? a.images : [a.img];
    const primaryImg = imagesArr[0] || a.img;
    const photoCountOverlay = imagesArr.length > 1
      ? `<span class="act-thumb-count">${imagesArr.length} photos</span>`
      : '';
    const formattedDate = fmtActivityDate(a.date);

    return `
      <div class="activity-row" id="item-${escHtml(a.id)}">
        <div class="act-thumb-wrap act-img-${aIdx}" data-act-idx="${aIdx}" data-img-idx="0" title="Click to preview photo${imagesArr.length > 1 ? 's' : ''}">
          <img class="act-thumb-img" src="${escHtml(primaryImg || '')}" alt="${escHtml(a.title)}" onerror="this.parentElement.style.display='none';this.parentElement.nextElementSibling.style.display='flex'" />
          ${photoCountOverlay}
        </div>
        <div class="activity-thumb-ph" style="display:none">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/></svg>
        </div>
        <div class="activity-body">
          <div class="act-title-line">
            <div class="activity-title">${escHtml(a.title)}</div>
            ${formattedDate ? `<span class="act-date">${escHtml(formattedDate)}</span>` : ''}
          </div>
          <div class="act-pills-row">
            <span class="act-pill-tag">${escHtml(a.tag || 'Activity')}</span>
            ${statusBadge}
          </div>
          ${renderCompetencyPillsHtml(a.competencyTags, a.sewaHours)}
          ${a.desc ? `<div class="activity-desc">${escHtml(a.desc)}</div>` : ''}
        </div>
        <div class="act-row-actions" style="display:flex;align-items:center;gap:6px;">
          <button type="button" class="saas-btn-secondary" style="padding:4px 9px;font-size:0.72rem;" data-edit-act-meta="${escHtml(a.id)}">Tag PARAKH</button>
          <button type="button" class="delete-btn" onclick="deleteActivity('${escHtml(a.id)}')" title="${a.deleteRequested ? 'Removal request pending admin approval' : 'Request activity removal'}" ${a.deleteRequested ? 'disabled' : ''}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14H6L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/><path d="M9 6V4h6v2"/></svg>
          </button>
        </div>
      </div>
    `;
  }).join('');

  list.querySelectorAll('button[data-edit-act-meta]').forEach(btn => {
    btn.addEventListener('click', () => {
      const id = btn.getAttribute('data-edit-act-meta');
      const act = filtered.find(x => String(x.id) === String(id));
      if (act && window.openEditEntityMetaDrawer) {
        window.openEditEntityMetaDrawer('activity', act.id, act.title, act.competencyTags || [], act.sewaHours || 0);
      }
    });
  });

  filtered.forEach((a, aIdx) => {
    const imagesArr = (a.images && a.images.length) ? a.images : [a.img];
    list.querySelectorAll(`.act-img-${aIdx}`).forEach(el => {
      el.onclick = () => {
        const startIdx = parseInt(el.getAttribute('data-img-idx') || '0', 10);
        const fullList = imagesArr.map(url => ({ img: `${url}`, title: `${a.title}` }));
        openPortalLightbox(fullList, startIdx);
      };
    });
  });
}

export async function deleteActivity(id) {
  const clubId = appStore.get().activeClub || localStorage.getItem('cc_clubId');
  const allActivities = appStore.get().activitiesCache || [];
  const target = allActivities.find(a => String(a.id) === String(id));
  const label = target?.title ? `"${target.title}"` : 'this activity';
  const confirmed = await openConfirmModal({
    title: 'Request activity removal?',
    description: `Submit a removal request for ${label}? The site admin must approve before it is removed from the live club page.`,
    confirmLabel: 'Request Removal',
    danger: true
  });
  if (!confirmed) return;

  try {
    await apiRequest(`/api/activities/${clubId}/${encodeURIComponent(id)}`, {
      authScope: 'mentor',
      method: 'DELETE',
      autoRedirectOn401: true
    });
    showToast({
      title: 'Removal request submitted',
      subtitle: 'The admin will review and approve your request.'
    });
    loadActivities();
  } catch (ex) {
    showToast({
      title: 'Removal request failed',
      subtitle: ex.message,
      isError: true
    });
  }
}

export function initActivitiesModule() {
  const fileInput = document.getElementById('imageInput');
  const fileZone = document.getElementById('fileZone');
  const fileName = document.getElementById('fileName');
  const imgPreview = document.getElementById('imgPreview');
  const cropBadge = document.getElementById('cropBadge');
  const cropModal = document.getElementById('cropModal');
  const cropStage = document.getElementById('cropStage');
  const cropCanvas = document.getElementById('cropCanvas');
  const zoomSlider = document.getElementById('zoomSlider');
  const zoomVal = document.getElementById('zoomVal');
  const multiGrid = document.getElementById('multiPreviewGrid');
  const fileBadge = document.getElementById('fileCountBadge');
  const limitAlert = document.getElementById('maxPhotoWarning');

  function drawCrop() {
    if (!srcImage) return;
    const ctx = cropCanvas.getContext('2d');
    const W = cropCanvas.width, H = cropCanvas.height;
    ctx.clearRect(0, 0, W, H);
    const drawW = srcImage.naturalWidth * baseScale * zoom;
    const drawH = srcImage.naturalHeight * baseScale * zoom;
    ctx.drawImage(srcImage, offsetX, offsetY, drawW, drawH);
  }

  function clampOffset() {
    if (!srcImage) return;
    const drawW = srcImage.naturalWidth * baseScale * zoom;
    const drawH = srcImage.naturalHeight * baseScale * zoom;
    const W = cropCanvas.width, H = cropCanvas.height;
    offsetX = Math.min(0, Math.max(offsetX, W - drawW));
    offsetY = Math.min(0, Math.max(offsetY, H - drawH));
  }

  function openCropper(file) {
    const url = URL.createObjectURL(file);
    srcImage = new Image();
    srcImage.onload = () => {
      const rect = cropStage.getBoundingClientRect();
      const W = Math.round(rect.width) || 680;
      const H = Math.round(rect.height) || 425;
      cropCanvas.width = W;
      cropCanvas.height = H;

      const scaleX = W / srcImage.naturalWidth;
      const scaleY = H / srcImage.naturalHeight;
      baseScale = Math.max(scaleX, scaleY);

      zoom = 1;
      zoomSlider.value = 100;
      zoomVal.textContent = '1×';

      offsetX = (W - srcImage.naturalWidth * baseScale) / 2;
      offsetY = (H - srcImage.naturalHeight * baseScale) / 2;

      drawCrop();
      cropModal.classList.add('open');
    };
    srcImage.src = url;
  }

  zoomSlider?.addEventListener('input', () => {
    const newZoom = zoomSlider.value / 100;
    const W = cropCanvas.width, H = cropCanvas.height;
    offsetX = W / 2 - (W / 2 - offsetX) * (newZoom / zoom);
    offsetY = H / 2 - (H / 2 - offsetY) * (newZoom / zoom);
    zoom = newZoom;
    zoomVal.textContent = zoom.toFixed(1) + '×';
    clampOffset();
    drawCrop();
  });

  cropStage?.addEventListener('wheel', e => {
    e.preventDefault();
    const delta = -e.deltaY * 0.001;
    const newZoom = Math.min(4, Math.max(1, zoom + delta));
    const rect = cropCanvas.getBoundingClientRect();
    const px = (e.clientX - rect.left) * (cropCanvas.width / rect.width);
    const py = (e.clientY - rect.top) * (cropCanvas.height / rect.height);
    offsetX = px - (px - offsetX) * (newZoom / zoom);
    offsetY = py - (py - offsetY) * (newZoom / zoom);
    zoom = newZoom;
    zoomSlider.value = Math.round(zoom * 100);
    zoomVal.textContent = zoom.toFixed(1) + '×';
    clampOffset();
    drawCrop();
  }, { passive: false });

  cropStage?.addEventListener('pointerdown', e => {
    cropStage.setPointerCapture(e.pointerId);
    cropStage.classList.add('dragging');
    dragStart = { x: e.clientX - offsetX, y: e.clientY - offsetY };
  });
  cropStage?.addEventListener('pointermove', e => {
    if (!dragStart) return;
    offsetX = e.clientX - dragStart.x;
    offsetY = e.clientY - dragStart.y;
    clampOffset();
    drawCrop();
  });
  cropStage?.addEventListener('pointerup', () => {
    dragStart = null;
    cropStage.classList.remove('dragging');
  });

  document.getElementById('cropConfirm')?.addEventListener('click', () => {
    const OUT_W = cropCanvas.width * 2;
    const OUT_H = cropCanvas.height * 2;
    const offscreen = document.createElement('canvas');
    offscreen.width = OUT_W;
    offscreen.height = OUT_H;
    const ctx = offscreen.getContext('2d');
    const drawW = srcImage.naturalWidth * baseScale * zoom * 2;
    const drawH = srcImage.naturalHeight * baseScale * zoom * 2;
    ctx.drawImage(srcImage, offsetX * 2, offsetY * 2, drawW, drawH);
    offscreen.toBlob(blob => {
      croppedBlob = blob;
      const previewUrl = URL.createObjectURL(blob);
      imgPreview.src = previewUrl;
      imgPreview.style.display = 'block';
      cropBadge.style.display = 'block';
      cropModal.classList.remove('open');
    }, 'image/jpeg', 0.92);
  });

  document.getElementById('cropCancel')?.addEventListener('click', () => {
    cropModal.classList.remove('open');
    if (!croppedBlob) {
      fileInput.value = '';
      fileName.textContent = '';
      imgPreview.style.display = 'none';
      cropBadge.style.display = 'none';
    }
  });

  function compressImage(file, maxWidth = 1400, maxHeight = 1400, quality = 0.82) {
    return new Promise((resolve) => {
      if (!file || !(file instanceof Blob) || (file.type && !file.type.startsWith('image/'))) return resolve(file);
      const img = new Image();
      const url = URL.createObjectURL(file);
      img.onload = () => {
        URL.revokeObjectURL(url);
        let { width, height } = img;
        if (width > maxWidth || height > maxHeight) {
          if (width > height) {
            height = Math.round((height * maxWidth) / width);
            width = maxWidth;
          } else {
            width = Math.round((width * maxHeight) / height);
            height = maxHeight;
          }
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        canvas.getContext('2d').drawImage(img, 0, 0, width, height);
        canvas.toBlob(
          (blob) => {
            if (blob && blob.size < file.size) {
              const newName = (file.name || 'photo.jpg').replace(/\.[^/.]+$/, '') + '.jpg';
              resolve(new File([blob], newName, { type: 'image/jpeg' }));
            } else {
              resolve(file);
            }
          },
          'image/jpeg',
          quality
        );
      };
      img.onerror = () => resolve(file);
      img.src = url;
    });
  }

  function handleFiles(files) {
    if (!files || !files.length) return;
    let rawFiles = Array.from(files);

    if (rawFiles.length > 3) {
      rawFiles = rawFiles.slice(0, 3);
      limitAlert.style.display = 'block';
      limitAlert.textContent = '⚠️ Maximum 3 photos allowed per activity post to ensure fast page loads. Only the first 3 photos were selected.';
    } else {
      limitAlert.style.display = 'none';
    }

    selectedFiles = rawFiles;
    croppedBlob = null;
    cropBadge.style.display = 'none';

    fileName.textContent = selectedFiles.length === 1 ? selectedFiles[0].name : `${selectedFiles.length} photos selected (Max 3)`;
    fileBadge.textContent = `✓ ${selectedFiles.length} Photo${selectedFiles.length > 1 ? 's' : ''} Ready (Max 3)`;
    fileBadge.style.display = 'block';

    if (selectedFiles.length === 1) {
      multiGrid.style.display = 'none';
      openCropper(selectedFiles[0]);
    } else {
      imgPreview.style.display = 'none';
      multiGrid.innerHTML = '';
      selectedFiles.forEach(file => {
        const thumb = document.createElement('img');
        thumb.style.cssText = 'width:100%; height:76px; object-fit:cover; border-radius:10px; border:1px solid rgba(27,42,58,0.18);';
        thumb.src = URL.createObjectURL(file);
        multiGrid.appendChild(thumb);
      });
      multiGrid.style.display = 'grid';
    }
  }

  fileInput?.addEventListener('change', () => handleFiles(fileInput.files));
  fileZone?.addEventListener('dragover', e => { e.preventDefault(); fileZone.classList.add('drag-over'); });
  fileZone?.addEventListener('dragleave', () => fileZone.classList.remove('drag-over'));
  fileZone?.addEventListener('drop', e => {
    e.preventDefault(); fileZone.classList.remove('drag-over');
    if (e.dataTransfer.files.length) {
      fileInput.files = e.dataTransfer.files;
      handleFiles(e.dataTransfer.files);
    }
  });

  document.getElementById('openCreateActDrawerBtn')?.addEventListener('click', openUploadDrawer);
  document.getElementById('closeUploadDrawerBtn')?.addEventListener('click', closeUploadDrawer);
  document.getElementById('cancelUploadDrawerBtn')?.addEventListener('click', closeUploadDrawer);
  document.getElementById('uploadActivityDrawerBackdrop')?.addEventListener('click', closeUploadDrawer);
  registerEscClose(closeUploadDrawer);

  document.getElementById('actSearchInput')?.addEventListener('input', renderActivities);
  document.getElementById('actTagFilter')?.addEventListener('change', renderActivities);

  document.getElementById('uploadForm')?.addEventListener('submit', async e => {
    e.preventDefault();
    const clubId = appStore.get().activeClub || localStorage.getItem('cc_clubId');
    const token = getToken('mentor');
    const btn = document.getElementById('uploadBtn');
    const msg = document.getElementById('statusMsg');
    msg.className = 'status-msg';

    const formData = new FormData();
    const submittedTitle = document.getElementById('titleInput').value.trim();
    formData.append('title', submittedTitle);
    formData.append('date', document.getElementById('dateInput').value);
    formData.append('tag', document.getElementById('tagInput').value);
    formData.append('desc', document.getElementById('descInput').value);
    formData.append('competency_tags', JSON.stringify(getSelectedCompetencies('actCompPicker')));
    formData.append('sewa_hours', String(Number(document.getElementById('actSewaInput')?.value || 0)));

    let filesToUpload = [];
    if (selectedFiles && selectedFiles.length > 1) {
      filesToUpload = selectedFiles.slice(0, 3);
    } else if (croppedBlob) {
      filesToUpload = [croppedBlob];
    } else if (selectedFiles && selectedFiles.length === 1) {
      filesToUpload = [selectedFiles[0]];
    } else if (fileInput.files && fileInput.files.length > 0) {
      filesToUpload = Array.from(fileInput.files).slice(0, 3);
    }

    if (!filesToUpload.length) {
      msg.textContent = 'Please select at least one photo.';
      msg.className = 'status-msg error';
      return;
    }

    btn.disabled = true; btn.textContent = 'Compressing & Uploading…';

    try {
      const compressedFiles = await Promise.all(filesToUpload.map(f => compressImage(f)));
      compressedFiles.forEach((file, idx) => {
        formData.append('images', file, file.name || `photo_${idx}.jpg`);
      });

      await apiRequest(`/api/upload/${clubId}`, {
        token,
        authScope: 'mentor',
        method: 'POST',
        formData,
        autoRedirectOn401: true
      });

      croppedBlob = null;
      selectedFiles = [];
      e.target.reset();
      setSelectedCompetencies('actCompPicker', []);
      limitAlert.style.display = 'none';
      fileName.textContent = '';
      fileBadge.style.display = 'none';
      multiGrid.style.display = 'none';
      multiGrid.innerHTML = '';
      imgPreview.style.display = 'none';
      cropBadge.style.display = 'none';
      syncCustomSelect(document.getElementById('tagInput'));
      setActivityDateValue(todayIso());
      closeUploadDrawer();
      await loadActivities();
      if (moduleCallbacks.renderMentorOverview) moduleCallbacks.renderMentorOverview();
      showToast({
        title: 'Activity submitted',
        subtitle: submittedTitle ? `"${submittedTitle}" uploaded successfully.` : 'Uploaded successfully.'
      });
    } catch (ex) {
      msg.textContent = ex.message;
      msg.className = 'status-msg error';
    } finally {
      btn.disabled = false; btn.textContent = 'Upload Activity';
    }
  });
}
