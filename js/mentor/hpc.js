import { apiRequest, escHtml } from '/js/core/api-client.js';
import { moduleCallbacks } from '/js/core/state.js';
import { showToast } from '/js/core/notifications.js';
import {
  bindDrawer, renderCompetencySelector, getSelectedCompetencies, setSelectedCompetencies
} from '/js/shared/components.js';

let editMetaDrawerCtrl = null;
let hpcRosterCache = [];
let activeTerm = '2026-27-T1';
let syncedConfigTerm = false;

export function closeEditEntityMetaDrawer() {
  editMetaDrawerCtrl?.close();
}

export function openEditEntityMetaDrawer(kind, id, label, tags = [], sewaHours = 0) {
  document.getElementById('editMetaKind').value = kind || '';
  document.getElementById('editMetaId').value = id || '';
  const sub = document.getElementById('editEntityMetaSub');
  if (sub) sub.textContent = label || `${kind} #${id}`;
  renderCompetencySelector('editMetaCompPicker', Array.isArray(tags) ? tags : []);
  const sewaEl = document.getElementById('editMetaSewaInput');
  if (sewaEl) sewaEl.value = String(Number(sewaHours || 0));
  const errEl = document.getElementById('editMetaDrawerError');
  if (errEl) errEl.className = 'status-msg';
  editMetaDrawerCtrl?.open();
}

function renderHpcList() {
  const box = document.getElementById('mentorHpcList');
  if (!box) return;
  if (!hpcRosterCache.length) {
    box.innerHTML = '<div class="empty-state">No active club members found yet.</div>';
    return;
  }

  box.innerHTML = hpcRosterCache.map(stu => {
    const enr = stu.enrollmentNo;
    const ref = stu.reflection || {};
    const draftRemark = ref.mentorApprovedRemark || ref.aiHpcRemark || '';
    const isApproved = Boolean(ref.approvedForHpc);
    const attText = stu.attendancePct !== null && stu.attendancePct !== undefined ? `${stu.attendancePct}%` : '—';
    const topCompHtml = stu.topCompetencies && stu.topCompetencies.length
      ? stu.topCompetencies.map(c => `<span class="cc-parakh-pill">${escHtml(c)}</span>`).join('')
      : '<span style="font-size:0.78rem;color:#64748B;">No tagged competency evidence yet</span>';

    const refHtml = ref.skillBuilt || ref.projectContribution
      ? `
        <div style="margin-top:10px;padding:10px 12px;border-radius:10px;background:#F8FAFC;border:1px solid #E2E8F0;font-size:0.82rem;color:#334155;">
          <div style="font-weight:800;color:#1B2A3A;margin-bottom:4px;">Student 360° Self-Reflection (${escHtml(activeTerm)})</div>
          ${ref.skillBuilt ? `<div><strong>Skills Built:</strong> ${escHtml(ref.skillBuilt)}</div>` : ''}
          ${ref.projectContribution ? `<div style="margin-top:3px;"><strong>Project Contribution:</strong> ${escHtml(ref.projectContribution)}</div>` : ''}
        </div>
      `
      : '<div style="margin-top:8px;font-size:0.78rem;color:#64748B;"><em>Student has not submitted a 360° term reflection yet.</em></div>';

    const peersHtml = (stu.peerEndorsements && stu.peerEndorsements.length)
      ? `
        <div style="margin-top:8px;padding:8px 12px;border-radius:9px;background:#FFFBEB;border:1px solid #FDE68A;font-size:0.78rem;color:#78350F;">
          <strong>Peer Endorsements Received (${stu.peerEndorsements.length}):</strong>
          ${stu.peerEndorsements.map(p => `${escHtml(p.category)} from ${escHtml(p.fromName)}${p.reason ? ` ("${escHtml(p.reason)}")` : ''}`).join(' · ')}
        </div>
      `
      : '';

    return `
      <div class="task-row" style="flex-direction:column;align-items:stretch;gap:10px;">
        <div style="display:flex;align-items:flex-start;justify-content:space-between;gap:12px;flex-wrap:wrap;">
          <div>
            <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
              <span class="task-title" style="margin:0;">${escHtml(stu.name)}</span>
              <span class="enroll-mono" style="font-size:0.76rem;color:#64748B;">${escHtml(enr)}</span>
              ${stu.grade ? `<span class="task-chip">Grade ${escHtml(stu.grade)}${stu.section ? ` ${escHtml(stu.section)}` : ''}</span>` : ''}
              ${stu.role !== 'member' ? `<span class="task-chip" style="background:#EDF1F6;color:#1B2A3A;font-weight:800;text-transform:capitalize;">${escHtml(stu.role.replace('_', ' '))}</span>` : ''}
              <span class="task-chip ${isApproved ? 'done' : ''}" id="hpcStatusBadge_${escHtml(enr)}">${isApproved ? '✓ Approved for Report Card' : 'Draft / Pending Approval'}</span>
            </div>
            <div class="task-meta-row" style="margin-top:6px;">
              <span class="task-chip">Attendance: <strong>${escHtml(attText)}</strong></span>
              <span class="task-chip">Tasks Completed: <strong>${stu.tasksCompleted}</strong></span>
              <span class="task-chip" style="background:#FEF3C7;color:#92400E;border-color:#FDE68A;">SEWA: <strong>${stu.sewaHours} hrs</strong></span>
              <span class="task-chip">Badges: <strong>${stu.badgesCount}</strong></span>
              <span class="task-chip">Peer Endorsements: <strong>${stu.peerEndorsementsCount}</strong></span>
            </div>
          </div>
          <button type="button" class="saas-btn-secondary" data-hpc-gen="${escHtml(enr)}" style="padding:7px 14px;font-size:0.8rem;">
            ✨ Generate AI Draft
          </button>
        </div>

        <div style="display:flex;flex-wrap:wrap;gap:6px;align-items:center;">
          <span style="font-size:0.74rem;font-weight:700;color:#475569;">Competency Evidence:</span>
          ${topCompHtml}
        </div>

        ${refHtml}
        ${peersHtml}

        <div style="margin-top:4px;">
          <label for="hpcRemark_${escHtml(enr)}" style="display:block;font-size:0.74rem;font-weight:800;text-transform:uppercase;color:#1B2A3A;margin-bottom:4px;">PARAKH Descriptive Remark (60–80 words recommended)</label>
          <textarea id="hpcRemark_${escHtml(enr)}" rows="3" style="width:100%;padding:10px 12px;border:1px solid #CBD5E1;border-radius:10px;font-family:inherit;font-size:0.86rem;line-height:1.5;resize:vertical;" placeholder="Click 'Generate AI Draft' or type a personalized PARAKH observation…">${escHtml(draftRemark)}</textarea>
          <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;margin-top:8px;flex-wrap:wrap;">
            <label style="display:inline-flex;align-items:center;gap:8px;font-size:0.84rem;font-weight:700;color:#1B2A3A;cursor:pointer;margin:0;text-transform:none;">
              <input type="checkbox" id="hpcApprove_${escHtml(enr)}" ${isApproved ? 'checked' : ''} style="width:auto;margin:0;" />
              <span>Approve for Official Report Card &amp; Student Portfolio</span>
            </label>
            <button type="button" class="saas-btn-primary" data-hpc-save="${escHtml(enr)}" style="padding:7px 16px;font-size:0.82rem;">Save &amp; Update HPC</button>
          </div>
        </div>
      </div>
    `;
  }).join('');

  box.querySelectorAll('button[data-hpc-gen]').forEach(btn => {
    btn.addEventListener('click', async () => {
      const enr = btn.getAttribute('data-hpc-gen');
      const textarea = document.getElementById(`hpcRemark_${enr}`);
      const prevLabel = btn.textContent;
      btn.disabled = true;
      btn.textContent = 'Generating Draft…';
      try {
        const d = await apiRequest('/api/mentor/hpc/generate', {
          authScope: 'mentor',
          method: 'POST',
          body: { enrollmentNo: enr, term: activeTerm, saveDraft: true },
          autoRedirectOn401: true
        });
        if (textarea) textarea.value = d.remark || d.aiHpcRemark || '';
        showToast({
          title: 'PARAKH HPC Draft Ready',
          subtitle: d.source === 'groq' ? `Generated via ${d.modelUsed}` : 'Drafted directly from verified club telemetry'
        });
      } catch (err) {
        showToast({ title: 'Could not generate draft', subtitle: err.message, isError: true });
      } finally {
        btn.disabled = false;
        btn.textContent = prevLabel;
      }
    });
  });

  box.querySelectorAll('button[data-hpc-save]').forEach(btn => {
    btn.addEventListener('click', async () => {
      const enr = btn.getAttribute('data-hpc-save');
      const textarea = document.getElementById(`hpcRemark_${enr}`);
      const approveChk = document.getElementById(`hpcApprove_${enr}`);
      const remark = (textarea?.value || '').trim();
      const approved = Boolean(approveChk?.checked);
      btn.disabled = true;
      try {
        const d = await apiRequest(`/api/mentor/hpc/${encodeURIComponent(enr)}`, {
          authScope: 'mentor',
          method: 'PATCH',
          body: { term: activeTerm, remark, approved },
          autoRedirectOn401: true
        });
        const badge = document.getElementById(`hpcStatusBadge_${enr}`);
        if (badge) {
          badge.textContent = d.reflection?.approvedForHpc ? '✓ Approved for Report Card' : 'Draft / Pending Approval';
          badge.className = `task-chip ${d.reflection?.approvedForHpc ? 'done' : ''}`;
        }
        showToast({
          title: approved ? 'HPC Approved for Report Card' : 'HPC Draft Saved',
          subtitle: `${enr} (${activeTerm})`
        });
      } catch (err) {
        showToast({ title: 'Could not save HPC', subtitle: err.message, isError: true });
      } finally {
        btn.disabled = false;
      }
    });
  });
}

export async function loadMentorHpc() {
  const box = document.getElementById('mentorHpcList');
  const badge = document.getElementById('hpcTermBadge');
  if (!syncedConfigTerm) {
    syncedConfigTerm = true;
    try {
      const cfg = await apiRequest('/api/public/school-config', { authScope: 'mentor' });
      if (cfg?.activeTerm) {
        activeTerm = cfg.activeTerm;
        const termSel = document.getElementById('hpcTermSelect');
        if (termSel) {
          if (!Array.from(termSel.options).some(o => o.value === activeTerm)) {
            const opt = document.createElement('option');
            opt.value = activeTerm;
            opt.textContent = activeTerm;
            termSel.appendChild(opt);
          }
          termSel.value = activeTerm;
        }
      }
    } catch {}
  }
  if (badge) badge.textContent = activeTerm;
  try {
    const d = await apiRequest(`/api/mentor/hpc?term=${encodeURIComponent(activeTerm)}`, {
      authScope: 'mentor',
      autoRedirectOn401: true
    });
    hpcRosterCache = d.students || [];
    renderHpcList();
  } catch (err) {
    if (box) box.innerHTML = `<div class="empty-state">${escHtml(err.message)}</div>`;
  }
}

export function initHpcModule() {
  renderCompetencySelector('actCompPicker', []);
  renderCompetencySelector('taskCompPicker', []);
  renderCompetencySelector('eventCompPicker', []);
  renderCompetencySelector('badgeCompPicker', []);

  editMetaDrawerCtrl = bindDrawer(
    'editEntityMetaDrawer',
    'editEntityMetaDrawerBackdrop',
    ['closeEditMetaDrawerBtn', 'cancelEditMetaDrawerBtn']
  );

  document.getElementById('editEntityMetaForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const kind = document.getElementById('editMetaKind').value;
    const id = document.getElementById('editMetaId').value;
    const errBox = document.getElementById('editMetaDrawerError');
    if (errBox) errBox.className = 'status-msg';
    try {
      const tags = getSelectedCompetencies('editMetaCompPicker');
      const sewa = Number(document.getElementById('editMetaSewaInput').value || 0);
      await apiRequest(`/api/mentor/entities/${encodeURIComponent(kind)}/${encodeURIComponent(id)}/competencies`, {
        authScope: 'mentor',
        method: 'PUT',
        body: { competencyTags: tags, sewaHours: sewa },
        autoRedirectOn401: true
      });
      closeEditEntityMetaDrawer();
      showToast({ title: 'PARAKH competencies & SEWA hours updated' });
      if (kind === 'activity' && moduleCallbacks.reloadActivities) moduleCallbacks.reloadActivities();
      if (kind === 'task' && moduleCallbacks.reloadTasks) moduleCallbacks.reloadTasks();
      if (kind === 'event' && moduleCallbacks.reloadCalendar) moduleCallbacks.reloadCalendar();
      if (kind === 'badge' && moduleCallbacks.reloadBadges) moduleCallbacks.reloadBadges();
    } catch (err) {
      if (errBox) {
        errBox.textContent = err.message;
        errBox.className = 'status-msg error';
      }
    }
  });

  document.getElementById('hpcTermSelect')?.addEventListener('change', (e) => {
    activeTerm = e.target.value || '2026-27-T1';
    loadMentorHpc();
  });
  document.getElementById('reloadHpcBtn')?.addEventListener('click', loadMentorHpc);
}

export { getSelectedCompetencies, setSelectedCompetencies };
