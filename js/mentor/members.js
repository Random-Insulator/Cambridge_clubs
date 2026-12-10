import { apiRequest, escHtml } from '/js/core/api-client.js';
import { appStore, moduleCallbacks } from '/js/core/state.js';
import { showToast } from '/js/core/notifications.js';
import {
  openConfirmModal, bindDrawer, enhanceCustomSelect, syncCustomSelect, registerEscClose,
  renderCompetencyPillsHtml, getSelectedCompetencies, setSelectedCompetencies
} from '/js/shared/components.js';
import {
  parseStudentCsvText, downloadSampleCsvTemplate, renderPrintableCredentialSlipsHtml, printCredentialSlips
} from '/js/shared/csv-slips.js';

let openMenuEncId = null;
let badgeDrawerCtrl = null;
let bulkDrawerCtrl = null;
let configuredHouses = ['Amber', 'Emerald', 'Ruby', 'Sapphire'];

async function ensureConfiguredHouses() {
  try {
    const d = await apiRequest('/api/public/house-standings', { authScope: 'mentor' });
    const list = Array.isArray(d?.housesConfig) ? d.housesConfig : (Array.isArray(d?.standings) ? d.standings : []);
    const names = list.map(h => h.name || h.house).filter(Boolean);
    if (names.length) {
      configuredHouses = names;
      const addSel = document.getElementById('addHouseSelect');
      if (addSel) {
        const cur = addSel.value;
        addSel.innerHTML = '<option value="">Auto / Unassigned</option>' +
          names.map(n => `<option value="${escHtml(n)}">${escHtml(n)} House</option>`).join('');
        addSel.value = cur;
        syncCustomSelect(addSel);
      }
    }
  } catch {}
}

function getInitials(name, fallback) {
  const clean = String(name || '').trim();
  if (!clean) return String(fallback || '?').slice(-2).toUpperCase();
  const parts = clean.split(/\s+/).filter(Boolean);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

function fmtRoleLabel(role) {
  if (role === 'president') return 'President';
  if (role === 'vice_president') return 'Vice President';
  return 'Member';
}

export function closeRowMenu() {
  const menu = document.getElementById('rowActionMenu');
  if (!menu) return;
  menu.classList.remove('open');
  menu.setAttribute('aria-hidden', 'true');
  openMenuEncId = null;
  document.querySelectorAll('.row-menu-btn.is-open').forEach(b => b.classList.remove('is-open'));
}

export function openAddDrawer() {
  const err = document.getElementById('addDrawerError');
  if (err) {
    err.textContent = '';
    err.className = 'status-msg';
  }
  document.getElementById('addMemberDrawerBackdrop')?.classList.add('open');
  document.getElementById('addMemberDrawer')?.classList.add('open');
  setTimeout(() => document.getElementById('addEnrollInput')?.focus(), 120);
}

export function closeAddDrawer() {
  document.getElementById('addMemberDrawerBackdrop')?.classList.remove('open');
  document.getElementById('addMemberDrawer')?.classList.remove('open');
}

export function openBadgeDrawer(preselectEnr) {
  badgeDrawerCtrl?.open(preselectEnr);
}

export function closeBadgeDrawer() {
  badgeDrawerCtrl?.close();
}

export function closeBulkImportDrawer() {
  bulkDrawerCtrl?.close();
}

export function openMentorSlipsModal(credentials = [], summaryText = '') {
  const modal = document.getElementById('ccMentorSlipsModal');
  const host = document.getElementById('ccMentorSlipsPrint');
  const sumEl = document.getElementById('mentorSlipsSummary');
  if (!modal || !host) return;
  const schoolName = appStore.get().schoolName || globalThis.__ccSchoolBranding?.schoolName || 'ABC School';
  host.innerHTML = renderPrintableCredentialSlipsHtml(credentials, schoolName);
  if (sumEl && summaryText) sumEl.textContent = summaryText;
  modal.style.display = 'block';
}

export async function loadMembers() {
  const tbody = document.getElementById('memberRosterBody');
  try {
    const [data] = await Promise.all([
      apiRequest('/api/mentor/members', {
        authScope: 'mentor',
        autoRedirectOn401: true
      }),
      ensureConfiguredHouses()
    ]);
    const members = data.members || [];
    appStore.set({ rosterCache: members });
    const activeCount = members.filter(m => m.status !== 'revoked').length;
    const badgeEl = document.getElementById('memberCountBadge');
    if (badgeEl) badgeEl.textContent = `${activeCount} active`;
    renderMembersTable();
  } catch (err) {
    if (tbody) tbody.innerHTML = `<tr><td colspan="8"><div class="empty-state">${escHtml(err.message)}</div></td></tr>`;
  }
}

export function renderMembersTable() {
  const tbody = document.getElementById('memberRosterBody');
  if (!tbody) return;
  const allMembers = appStore.get().rosterCache || [];
  const query = (document.getElementById('memberSearchInput')?.value || '').trim().toLowerCase();
  const roleFilter = document.getElementById('memberRoleFilter')?.value || 'all';

  const filtered = allMembers.filter(m => {
    const role = m.role || 'member';
    if (roleFilter !== 'all' && role !== roleFilter) return false;
    if (query) {
      const hay = `${m.name || ''} ${m.enrollmentNo || ''}`.toLowerCase();
      if (!hay.includes(query)) return false;
    }
    return true;
  });

  if (!allMembers.length) {
    tbody.innerHTML = '<tr><td colspan="8"><div class="empty-state">No club members added yet. Click "+ Add Member" to add students.</div></td></tr>';
    return;
  }

  if (!filtered.length) {
    tbody.innerHTML = '<tr><td colspan="8"><div class="empty-state">No members match your current search or filter.</div></td></tr>';
    return;
  }

  tbody.innerHTML = filtered.map(m => {
    const isRevoked = m.status === 'revoked';
    const role = m.role || 'member';
    const displayName = m.name ? m.name : 'Unnamed Student';
    const initials = getInitials(m.name, m.enrollmentNo);
    const gradeSec = (m.grade || m.section)
      ? `${m.grade ? 'Grade ' + m.grade : ''}${m.grade && m.section ? ' · ' : ''}${m.section ? m.section : ''}`
      : '—';

    let dotClass = 'is-pending';
    let statusLabel = 'Not signed in yet';
    if (isRevoked) {
      dotClass = 'is-revoked';
      statusLabel = 'Revoked';
    } else if (m.lastLoginAt) {
      dotClass = 'is-active';
      const dt = new Date(m.lastLoginAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
      statusLabel = `Active (${dt})`;
    }

    const attPct = m.attendancePct;
    const attText = attPct !== null && attPct !== undefined
      ? `${attPct}%`
      : '—';
    const attColor = attPct === null || attPct === undefined
      ? '#64748B'
      : attPct >= 75 ? '#166534' : attPct >= 50 ? '#B45309' : '#991B1B';
    const attBg = attPct === null || attPct === undefined
      ? '#F1F5F9'
      : attPct >= 75 ? '#DCFCE7' : attPct >= 50 ? '#FEF3C7' : '#FEE2E2';

    const encId = encodeURIComponent(m.enrollmentNo);
    return `
      <tr class="${isRevoked ? 'is-revoked' : ''}">
        <td>
          <div class="member-cell">
            <span class="member-avatar">${escHtml(initials)}</span>
            <span class="member-name">${escHtml(displayName)}</span>
          </div>
        </td>
        <td><span class="enroll-mono">${escHtml(m.enrollmentNo)}</span></td>
        <td><span class="grade-text">${escHtml(gradeSec)}</span></td>
        <td>
          <span class="status-dot-wrap">
            <span class="status-dot ${dotClass}"></span>
            <span>${escHtml(statusLabel)}</span>
          </span>
        </td>
        <td>
          <span title="${m.attendanceMarked ? `${m.attendancePresent}/${m.attendanceMarked} sessions` : 'No submitted sessions yet'}" style="display:inline-block;padding:3px 10px;border-radius:999px;font-size:0.76rem;font-weight:800;background:${attBg};color:${attColor};">${escHtml(attText)}</span>
        </td>
        <td>
          <select
            class="house-pill-select"
            aria-label="House for ${escHtml(displayName)}"
            onchange="onHouseSelectChange(this, '${encId}', '${escHtml(m.house || '')}')"
            ${isRevoked ? 'disabled' : ''}
            style="padding:4px 8px;border:1px solid #CBD5E1;border-radius:999px;font-size:0.75rem;font-weight:700;background:#F8FAFC;color:#1B2A3A;cursor:pointer;"
          >
            <option value="" ${!m.house ? 'selected' : ''}>Unassigned</option>
            ${configuredHouses.map(h => `<option value="${escHtml(h)}" ${m.house === h ? 'selected' : ''}>${escHtml(h)}</option>`).join('')}
          </select>
        </td>
        <td>
          <select
            class="role-pill-select role-${escHtml(role)}"
            aria-label="Role for ${escHtml(displayName)}"
            onchange="onRoleSelectChange(this, '${encId}', '${escHtml(role)}')"
            ${isRevoked ? 'disabled' : ''}
          >
            <option value="member" ${role === 'member' ? 'selected' : ''}>Member</option>
            <option value="vice_president" ${role === 'vice_president' ? 'selected' : ''}>Vice President</option>
            <option value="president" ${role === 'president' ? 'selected' : ''}>President</option>
          </select>
        </td>
        <td>
          <button
            type="button"
            class="row-menu-btn"
            aria-label="More actions for ${escHtml(displayName)}"
            onclick="toggleRowMenu(this, '${encId}')"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><circle cx="12" cy="5" r="1.75"/><circle cx="12" cy="12" r="1.75"/><circle cx="12" cy="19" r="1.75"/></svg>
          </button>
        </td>
      </tr>
    `;
  }).join('');

  tbody.querySelectorAll('select.role-pill-select').forEach(sel => {
    enhanceCustomSelect(sel, { variant: 'pill', onBeforeOpen: closeRowMenu });
  });
}

export async function onHouseSelectChange(selectEl, encId, previousHouse) {
  const nextHouse = selectEl.value;
  if (nextHouse === previousHouse) return;
  try {
    const d = await apiRequest(`/api/mentor/members/${encId}/house`, {
      authScope: 'mentor',
      method: 'PUT',
      body: { house: nextHouse },
      autoRedirectOn401: true
    });
    const resolved = d?.member?.house || nextHouse;
    const all = (appStore.get().rosterCache || []).map(m =>
      encodeURIComponent(m.enrollmentNo) === encId ? { ...m, house: resolved } : m
    );
    appStore.set({ rosterCache: all });
    showToast({ title: 'House updated', subtitle: `${decodeURIComponent(encId)} -> ${resolved || 'Unassigned'}` });
  } catch (err) {
    selectEl.value = previousHouse || '';
    showToast({ title: 'Could not update house', subtitle: err.message, isError: true });
  }
}

export async function onRoleSelectChange(selectEl, encId, previousRole) {
  const nextRole = selectEl.value;
  if (nextRole === previousRole) return;
  selectEl.className = `role-pill-select role-${nextRole}`;
  syncCustomSelect(selectEl);
  const ok = await setMemberRole(encId, nextRole);
  if (!ok) {
    selectEl.value = previousRole;
    selectEl.className = `role-pill-select role-${previousRole}`;
    syncCustomSelect(selectEl);
  }
}

export async function setMemberRole(encEnrollmentNo, role) {
  try {
    const d = await apiRequest(`/api/mentor/members/${encEnrollmentNo}/role`, {
      authScope: 'mentor',
      method: 'PUT',
      body: { role },
      autoRedirectOn401: true
    });
    showToast({
      title: `Role updated to ${fmtRoleLabel(role)}`,
      subtitle: d.message || ''
    });
    await loadMembers();
    return true;
  } catch (err) {
    showToast({ title: 'Role update failed', subtitle: err.message, isError: true });
    return false;
  }
}

export async function resetMemberPassword(encEnrollmentNo, member) {
  const label = member?.name ? `${member.name} (${member.enrollmentNo})` : decodeURIComponent(encEnrollmentNo);
  const confirmed = await openConfirmModal({
    title: 'Reset student password?',
    description: `Generate a new password for ${label}? Their previous sign-in password will stop working immediately.`,
    confirmLabel: 'Reset Password',
    danger: false
  });
  if (!confirmed) return;

  try {
    const d = await apiRequest(`/api/mentor/members/${encEnrollmentNo}/reset-password`, {
      authScope: 'mentor',
      method: 'POST',
      autoRedirectOn401: true
    });
    showToast({
      title: `New password for ${d.enrollmentNo || decodeURIComponent(encEnrollmentNo)}`,
      subtitle: 'Share this sign-in code with the student.',
      copyText: d.generatedPassword || ''
    });
  } catch (err) {
    showToast({ title: 'Could not reset password', subtitle: err.message, isError: true });
  }
}

export async function revokeMember(encEnrollmentNo, member) {
  const label = member?.name ? `${member.name} (${member.enrollmentNo})` : decodeURIComponent(encEnrollmentNo);
  const confirmed = await openConfirmModal({
    title: 'Remove member?',
    description: `Are you sure you want to remove ${label} from this club? Their access will be revoked immediately.`,
    confirmLabel: 'Remove Member',
    danger: true
  });
  if (!confirmed) return;

  try {
    await apiRequest(`/api/mentor/members/${encEnrollmentNo}`, {
      authScope: 'mentor',
      method: 'DELETE',
      autoRedirectOn401: true
    });
    showToast({ title: 'Member removed', subtitle: `${label} was removed from the roster.` });
    loadMembers();
  } catch (err) {
    showToast({ title: 'Could not remove member', subtitle: err.message, isError: true });
  }
}

export function toggleRowMenu(btn, encId) {
  const menu = document.getElementById('rowActionMenu');
  if (openMenuEncId === encId && menu.classList.contains('open')) {
    closeRowMenu();
    return;
  }
  closeRowMenu();
  const allMembers = appStore.get().rosterCache || [];
  const member = allMembers.find(m => encodeURIComponent(m.enrollmentNo) === encId);
  if (!member) return;

  openMenuEncId = encId;
  btn.classList.add('is-open');

  menu.innerHTML = `
    <button type="button" class="row-menu-item" id="menuResetPwBtn">
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>
      Reset Password
    </button>
    ${member.status !== 'revoked' ? `
      <button type="button" class="row-menu-item" id="menuAwardBadgeBtn">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="8" r="6"/><path d="M15.477 12.89L17 22l-5-3-5 3 1.523-9.11"/></svg>
        Award Badge
      </button>
    ` : ''}
    ${member.status === 'revoked' ? '<button type="button" class="row-menu-item" id="menuRestoreBtn">Restore Member</button>' : ''}
    <div class="row-menu-divider"></div>
    <button type="button" class="row-menu-item danger" id="menuRemoveBtn">
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/></svg>
      Remove Member
    </button>
  `;

  menu.querySelector('#menuResetPwBtn').addEventListener('click', () => {
    closeRowMenu();
    resetMemberPassword(encId, member);
  });
  menu.querySelector('#menuAwardBadgeBtn')?.addEventListener('click', () => {
    closeRowMenu();
    openBadgeDrawer(member.enrollmentNo);
  });
  menu.querySelector('#menuRestoreBtn')?.addEventListener('click', () => {
    closeRowMenu();
    setMemberRole(encId, 'member');
  });
  menu.querySelector('#menuRemoveBtn').addEventListener('click', () => {
    closeRowMenu();
    revokeMember(encId, member);
  });

  menu.classList.add('open');
  menu.setAttribute('aria-hidden', 'false');

  const rect = btn.getBoundingClientRect();
  const menuW = menu.offsetWidth || 176;
  const menuH = menu.offsetHeight || 96;
  const left = Math.max(12, Math.min(window.innerWidth - menuW - 12, rect.right - menuW));
  const openUp = rect.bottom + menuH + 8 > window.innerHeight;
  const top = openUp ? Math.max(12, rect.top - menuH - 6) : rect.bottom + 6;
  menu.style.left = `${left}px`;
  menu.style.top = `${top}px`;
}

export async function loadJoinRequests() {
  const box = document.getElementById('joinRequestsList');
  const countBadge = document.getElementById('joinReqCountBadge');
  const tabBadge = document.getElementById('mMembersPendingBadge');
  if (!box) return;
  try {
    const d = await apiRequest('/api/mentor/join-requests', { authScope: 'mentor', autoRedirectOn401: true });
    const all = d.requests || [];
    const pending = all.filter(r => r.status === 'pending');
    if (countBadge) countBadge.textContent = String(pending.length);
    if (tabBadge) {
      tabBadge.textContent = String(pending.length);
      tabBadge.style.display = pending.length > 0 ? 'inline-flex' : 'none';
    }
    if (!all.length) {
      box.innerHTML = '<div class="empty-state">No join applications yet. Students applying on the website appear here.</div>';
      return;
    }
    box.innerHTML = all.map(r => `
      <div class="cc-join-req-row">
        <div style="min-width:0;flex:1;">
          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
            <strong style="font-size:0.94rem;color:#0F172A;">${escHtml(r.studentName)}</strong>
            <span class="task-chip">${escHtml(r.enrollmentNo)}</span>
            ${r.gradeSection ? `<span class="task-chip">Grade ${escHtml(r.gradeSection)}</span>` : ''}
            <span class="task-chip ${r.status === 'approved' ? 'done' : r.status === 'rejected' ? 'high' : ''}">${escHtml(r.status)}</span>
          </div>
          ${r.email ? `<div style="font-size:0.78rem;color:#64748B;margin-top:3px;">${escHtml(r.email)}</div>` : ''}
          ${r.interestNote ? `<div class="cc-brief-note" style="margin-top:6px;">${escHtml(r.interestNote)}</div>` : ''}
        </div>
        ${r.status === 'pending' ? `
          <div style="display:flex;gap:8px;align-items:center;">
            <button type="button" class="saas-btn-primary" style="padding:6px 12px;font-size:0.78rem;" data-join-id="${escHtml(r._id)}" data-decision="approved">Approve &amp; Enroll</button>
            <button type="button" class="saas-btn-secondary" style="padding:6px 12px;font-size:0.78rem;color:#991B1B;border-color:#FECACA;" data-join-id="${escHtml(r._id)}" data-decision="rejected">Reject</button>
          </div>
        ` : `<span style="font-size:0.75rem;color:#64748B;">Reviewed by ${escHtml(r.reviewedBy || 'Mentor')}</span>`}
      </div>
    `).join('');

    box.querySelectorAll('button[data-join-id]').forEach(btn => {
      btn.addEventListener('click', () => decideJoinRequest(btn.getAttribute('data-join-id'), btn.getAttribute('data-decision')));
    });
  } catch (err) {
    box.innerHTML = `<div class="empty-state">${escHtml(err.message)}</div>`;
  }
}

export async function decideJoinRequest(id, decision) {
  try {
    const d = await apiRequest(`/api/mentor/join-requests/${encodeURIComponent(id)}/decision`, {
      authScope: 'mentor',
      method: 'POST',
      body: { decision },
      autoRedirectOn401: true
    });
    if (decision === 'approved') {
      const deliveryNote = d.emailSent
        ? 'Welcome email sent automatically. The student can also pick it up with their Claim Code.'
        : 'Student can claim this password on the club website with their Claim Code.';
      showToast({
        title: `${d.member?.name || d.member?.enrollmentNo} enrolled`,
        subtitle: deliveryNote,
        copyText: d.generatedPassword || ''
      });
      await loadMembers();
      if (moduleCallbacks.renderMentorOverview) moduleCallbacks.renderMentorOverview();
    } else {
      showToast({ title: 'Application declined', subtitle: 'The request has been marked rejected.' });
    }
    await loadJoinRequests();
  } catch (err) {
    showToast({ title: 'Could not process request', subtitle: err.message, isError: true });
  }
}

export async function loadClubBadges() {
  const box = document.getElementById('clubBadgesList');
  const countBadge = document.getElementById('badgeCountBadge');
  if (!box) return;
  try {
    const d = await apiRequest('/api/club-space/badges', { authScope: 'mentor', autoRedirectOn401: true });
    const list = d.badges || [];
    if (countBadge) countBadge.textContent = String(list.length);
    if (!list.length) {
      box.innerHTML = '<div class="empty-state">No achievement badges awarded yet. Click "+ Award Badge" to recognize top contributors.</div>';
      return;
    }
    box.innerHTML = `<div class="cc-badge-grid">${list.map(b => `
      <div class="cc-badge-card">
        <div style="display:flex;align-items:flex-start;justify-content:space-between;gap:8px;">
          <div>
            <div style="font-size:0.72rem;font-weight:700;text-transform:uppercase;letter-spacing:0.05em;color:#8B1D2C;">Achievement Badge</div>
            <div style="font-size:0.96rem;font-weight:700;color:#1B2A3A;margin-top:2px;">${escHtml(b.title)}</div>
          </div>
          <button type="button" class="delete-btn" title="Revoke badge" data-del-badge="${escHtml(b._id)}">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14H6L5 6"/></svg>
          </button>
        </div>
        <div style="font-size:0.84rem;font-weight:600;color:#0F172A;">${escHtml(b.studentName || b.enrollmentNo)} <span style="color:#64748B;font-weight:500;">(${escHtml(b.enrollmentNo)})</span></div>
        ${b.note ? `<div style="font-size:0.78rem;color:#475569;line-height:1.4;">${escHtml(b.note)}</div>` : ''}
        ${renderCompetencyPillsHtml(b.competencyTags, b.sewaHours)}
        <div style="margin-top:6px;">
          <button type="button" class="saas-btn-secondary" style="padding:3px 9px;font-size:0.72rem;" data-edit-badge-meta="${escHtml(b._id)}">Tag PARAKH</button>
        </div>
      </div>
    `).join('')}</div>`;
    box.querySelectorAll('button[data-del-badge]').forEach(btn => {
      btn.addEventListener('click', () => deleteClubBadge(btn.getAttribute('data-del-badge')));
    });
    box.querySelectorAll('button[data-edit-badge-meta]').forEach(btn => {
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-edit-badge-meta');
        const bd = list.find(x => String(x._id) === String(id));
        if (bd && window.openEditEntityMetaDrawer) {
          window.openEditEntityMetaDrawer('badge', bd._id, bd.title, bd.competencyTags || [], bd.sewaHours || 0);
        }
      });
    });
  } catch (err) {
    box.innerHTML = `<div class="empty-state">${escHtml(err.message)}</div>`;
  }
}

export async function deleteClubBadge(id) {
  try {
    await apiRequest(`/api/mentor/badges/${encodeURIComponent(id)}`, {
      authScope: 'mentor',
      method: 'DELETE',
      autoRedirectOn401: true
    });
    await loadClubBadges();
  } catch (err) {
    showToast({ title: 'Error', subtitle: err.message, isError: true });
  }
}

export function initMembersModule() {
  badgeDrawerCtrl = bindDrawer(
    'awardBadgeDrawer',
    'awardBadgeDrawerBackdrop',
    ['closeBadgeDrawerBtn', 'cancelBadgeDrawerBtn'],
    (preselectEnr) => {
      const errBox = document.getElementById('badgeDrawerError');
      if (errBox) errBox.className = 'status-msg';
      const sel = document.getElementById('badgeMemberSelect');
      const allMembers = appStore.get().rosterCache || [];
      const active = allMembers.filter(m => m.status !== 'revoked');
      sel.innerHTML = active.length
        ? active.map(m => `<option value="${escHtml(m.enrollmentNo)}">${escHtml(m.name ? `${m.name} (${m.enrollmentNo})` : m.enrollmentNo)}</option>`).join('')
        : '<option value="">No active members found</option>';
      if (preselectEnr) sel.value = preselectEnr;
      if (!sel._ccEnhanced) enhanceCustomSelect(sel, { variant: 'default' });
      else syncCustomSelect(sel);
    }
  );

  document.getElementById('openAddDrawerBtn')?.addEventListener('click', openAddDrawer);
  document.getElementById('closeAddDrawerBtn')?.addEventListener('click', closeAddDrawer);
  document.getElementById('cancelAddDrawerBtn')?.addEventListener('click', closeAddDrawer);
  document.getElementById('addMemberDrawerBackdrop')?.addEventListener('click', closeAddDrawer);
  registerEscClose(closeAddDrawer);
  registerEscClose(closeRowMenu);

  document.getElementById('openAwardBadgeBtn')?.addEventListener('click', () => openBadgeDrawer());
  document.getElementById('memberSearchInput')?.addEventListener('input', renderMembersTable);
  document.getElementById('memberRoleFilter')?.addEventListener('change', renderMembersTable);

  document.getElementById('addMemberForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const errBox = document.getElementById('addDrawerError');
    const enrollEl = document.getElementById('addEnrollInput');
    const nameEl = document.getElementById('addNameInput');
    const gradeEl = document.getElementById('addGradeInput');
    const sectionEl = document.getElementById('addSectionInput');
    const houseEl = document.getElementById('addHouseSelect');
    const roleEl = document.getElementById('addRoleSelect');
    const submitBtn = document.getElementById('submitAddMemberBtn');

    errBox.textContent = '';
    errBox.className = 'status-msg';
    submitBtn.disabled = true;
    submitBtn.textContent = 'Adding…';

    try {
      const d = await apiRequest('/api/mentor/members', {
        authScope: 'mentor',
        method: 'POST',
        body: {
          enrollmentNo: enrollEl.value,
          name: nameEl.value,
          grade: gradeEl.value,
          section: sectionEl.value,
          house: houseEl?.value || '',
          role: roleEl.value
        },
        autoRedirectOn401: true
      });

      const addedEnroll = d.member?.enrollmentNo || enrollEl.value.trim().toUpperCase();
      const addedName = d.member?.name || nameEl.value.trim();

      enrollEl.value = '';
      nameEl.value = '';
      gradeEl.value = '';
      sectionEl.value = '';
      if (houseEl) {
        houseEl.value = '';
        syncCustomSelect(houseEl);
      }
      roleEl.value = 'member';
      syncCustomSelect(roleEl);
      closeAddDrawer();
      await loadMembers();
      if (moduleCallbacks.renderMentorOverview) moduleCallbacks.renderMentorOverview();

      showToast({
        title: `New password for ${addedEnroll}`,
        subtitle: addedName ? `${addedName} added to the club roster.` : 'Member added to the club roster.',
        copyText: d.generatedPassword || ''
      });
    } catch (err) {
      errBox.textContent = err.message;
      errBox.className = 'status-msg error';
    } finally {
      submitBtn.disabled = false;
      submitBtn.textContent = 'Add Member';
    }
  });

  document.getElementById('awardBadgeForm')?.addEventListener('submit', async e => {
    e.preventDefault();
    const errBox = document.getElementById('badgeDrawerError');
    errBox.className = 'status-msg';
    try {
      const d = await apiRequest('/api/mentor/badges', {
        authScope: 'mentor',
        method: 'POST',
        body: {
          enrollmentNo: document.getElementById('badgeMemberSelect').value,
          title: document.getElementById('badgeTitleInput').value.trim(),
          note: document.getElementById('badgeNoteInput').value.trim(),
          competencyTags: getSelectedCompetencies('badgeCompPicker'),
          sewaHours: Number(document.getElementById('badgeSewaInput')?.value || 0)
        },
        autoRedirectOn401: true
      });
      e.target.reset();
      setSelectedCompetencies('badgeCompPicker', []);
      closeBadgeDrawer();
      showToast({
        title: 'Badge awarded!',
        subtitle: `${d.badge?.title} granted to ${d.badge?.studentName || d.badge?.enrollmentNo}`
      });
      await loadClubBadges();
    } catch (ex) {
      errBox.textContent = ex.message;
      errBox.className = 'status-msg error';
    }
  });

  bulkDrawerCtrl = bindDrawer(
    'bulkImportDrawer',
    'bulkImportDrawerBackdrop',
    ['closeBulkImportDrawerBtn', 'cancelBulkImportDrawerBtn'],
    () => {
      const st = document.getElementById('bulkImportStatus');
      if (st) st.className = 'status-msg';
    }
  );
  document.getElementById('openBulkCsvDrawerBtn')?.addEventListener('click', () => bulkDrawerCtrl?.open());
  document.getElementById('downloadCsvTplBtn')?.addEventListener('click', () => downloadSampleCsvTemplate(false));
  document.getElementById('bulkCsvFileInput')?.addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const ta = document.getElementById('bulkCsvTextarea');
    if (ta) ta.value = text;
    e.target.value = '';
  });

  document.getElementById('closeMentorSlipsModalBtn')?.addEventListener('click', () => {
    const modal = document.getElementById('ccMentorSlipsModal');
    if (modal) modal.style.display = 'none';
  });
  document.getElementById('printMentorSlipsBtn')?.addEventListener('click', () => printCredentialSlips());

  document.getElementById('printPendingSlipsBtn')?.addEventListener('click', async () => {
    try {
      const d = await apiRequest('/api/mentor/members/issue-pending-slips', {
        authScope: 'mentor',
        method: 'POST',
        autoRedirectOn401: true
      });
      const slips = d.slips || [];
      if (!slips.length) {
        showToast({ title: 'All active students have already signed in', subtitle: 'Use Bulk CSV Import or individual Reset Password for specific slips.' });
        return;
      }
      openMentorSlipsModal(slips, `Generated ${slips.length} fresh credential slip${slips.length === 1 ? '' : 's'} for unactivated members.`);
    } catch (err) {
      showToast({ title: 'Could not issue slips', subtitle: err.message, isError: true });
    }
  });

  document.getElementById('bulkImportForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const statusEl = document.getElementById('bulkImportStatus');
    const btn = document.getElementById('submitBulkImportBtn');
    const raw = document.getElementById('bulkCsvTextarea')?.value || '';
    const rows = parseStudentCsvText(raw);
    if (!rows.length) {
      if (statusEl) {
        statusEl.textContent = 'No valid CSV rows found. Include at least enrollmentNo and student name.';
        statusEl.className = 'status-msg error';
      }
      return;
    }
    if (btn) { btn.disabled = true; btn.textContent = 'Importing…'; }
    try {
      const d = await apiRequest('/api/mentor/members/bulk-import', {
        authScope: 'mentor',
        method: 'POST',
        body: {
          rows,
          resetExisting: Boolean(document.getElementById('bulkResetExistingCheck')?.checked)
        },
        autoRedirectOn401: true
      });
      closeBulkImportDrawer();
      await loadMembers();
      if (moduleCallbacks.renderMentorOverview) moduleCallbacks.renderMentorOverview();
      showToast({
        title: `Imported ${d.importedCount} new · updated ${d.updatedCount}`,
        subtitle: d.skippedCount ? `${d.skippedCount} row(s) skipped.` : 'Credential slips ready to print.'
      });
      if (Array.isArray(d.credentials) && d.credentials.length) {
        openMentorSlipsModal(
          d.credentials,
          `Imported ${d.importedCount} new, updated ${d.updatedCount} existing${d.skippedCount ? `, skipped ${d.skippedCount}` : ''}.`
        );
      }
    } catch (err) {
      if (statusEl) {
        statusEl.textContent = err.message;
        statusEl.className = 'status-msg error';
      }
    } finally {
      if (btn) { btn.disabled = false; btn.textContent = 'Import & Generate Slips'; }
    }
  });
}
