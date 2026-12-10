import { apiRequest, escHtml } from '/js/core/api-client.js';
import { moduleCallbacks } from '/js/core/state.js';
import { showToast } from '/js/core/notifications.js';
import {
  openConfirmModal, bindDrawer, syncCustomSelect, getSelectedCompetencies, setSelectedCompetencies
} from '/js/shared/components.js';
import { todayIso, formatDisplayDate, renderBoard } from '/cc-calendar.js';

let eventDrawerCtrl = null;
let attDrawerCtrl = null;
let bookingDrawerCtrl = null;

const calBoardState = {
  selectedIso: todayIso(),
  viewYear: new Date().getFullYear(),
  viewMonth: new Date().getMonth(),
  events: [],
  sessions: [],
  tasks: [],
  bookings: [],
  roster: []
};

// Local roll-call draft map: sessionId -> Map<enrollmentNo, status>
const rollDrafts = new Map();
const rollSearchTerms = new Map();

export function closeEventDrawer() {
  eventDrawerCtrl?.close();
}

export function closeAttDrawer() {
  attDrawerCtrl?.close();
}

export function closeBookingDrawer() {
  bookingDrawerCtrl?.close();
}

function getSessionDraftMap(ss) {
  if (!rollDrafts.has(ss._id)) {
    const map = new Map();
    const recMap = new Map((ss.records || []).map(r => [r.enrollmentNo, r.status || 'unmarked']));
    calBoardState.roster.forEach(m => {
      map.set(m.enrollmentNo, recMap.get(m.enrollmentNo) || 'unmarked');
    });
    (ss.records || []).forEach(r => {
      if (!map.has(r.enrollmentNo)) map.set(r.enrollmentNo, r.status || 'unmarked');
    });
    rollDrafts.set(ss._id, map);
  }
  return rollDrafts.get(ss._id);
}

function computeRollCounts(draftMap) {
  const counts = { present: 0, late: 0, absent: 0, excused: 0, unmarked: 0 };
  for (const st of draftMap.values()) {
    if (st === 'present') counts.present += 1;
    else if (st === 'late') counts.late += 1;
    else if (st === 'absent') counts.absent += 1;
    else if (st === 'excused') counts.excused += 1;
    else counts.unmarked += 1;
  }
  return counts;
}

function updateStickyBarDom(sid) {
  const draftMap = rollDrafts.get(sid);
  if (!draftMap) return;
  const c = computeRollCounts(draftMap);
  const countsEl = document.getElementById(`rollCounts_${sid}`);
  if (countsEl) {
    countsEl.innerHTML = `
      <span class="task-chip done">Present: ${c.present}</span>
      <span class="task-chip" style="background:#E0F2FE;color:#075985;border-color:#BAE6FD;">Late: ${c.late}</span>
      <span class="task-chip high">Absent: ${c.absent}</span>
      <span class="task-chip" style="background:#FEF3C7;color:#92400E;border-color:#FDE68A;">Excused: ${c.excused}</span>
      <span class="task-chip" style="${c.unmarked > 0 ? 'background:#FEE2E2;color:#991B1B;border-color:#FCA5A5;font-weight:800;' : 'background:#F1F5F9;color:#475569;'}">Unmarked: ${c.unmarked}</span>
    `;
  }
  const warnEl = document.getElementById(`rollUnmarkedWarn_${sid}`);
  if (warnEl) {
    warnEl.style.display = c.unmarked > 0 ? 'block' : 'none';
    if (c.unmarked > 0) {
      warnEl.textContent = `${c.unmarked} member${c.unmarked === 1 ? '' : 's'} still Unmarked — mark everyone Present, Late, Absent, or Excused before submitting.`;
    }
  }
  const btn = document.getElementById(`rollSubmitBtn_${sid}`);
  if (btn) btn.dataset.unmarked = String(c.unmarked);
}

export function renderMentorCalendarBoard() {
  const el = document.getElementById('mentorCalendarBoard');
  if (!el) return;
  renderBoard({
    containerEl: el,
    selectedIso: calBoardState.selectedIso,
    viewYear: calBoardState.viewYear,
    viewMonth: calBoardState.viewMonth,
    events: calBoardState.events,
    sessions: calBoardState.sessions,
    tasks: calBoardState.tasks,
    bookings: calBoardState.bookings,
    role: 'mentor',
    onSelectDate: iso => { calBoardState.selectedIso = iso; renderMentorCalendarBoard(); },
    onMonthChange: (y, m) => { calBoardState.viewYear = y; calBoardState.viewMonth = m; renderMentorCalendarBoard(); },
    onDeleteEvent: async id => {
      const ok = await openConfirmModal({
        title: 'Delete event?',
        description: 'Remove this event from the club calendar?',
        confirmLabel: 'Delete',
        danger: true
      });
      if (!ok) return;
      await apiRequest(`/api/mentor/events/${encodeURIComponent(id)}`, {
        authScope: 'mentor',
        method: 'DELETE',
        autoRedirectOn401: true
      });
      loadCalendarWorkspace();
    },
    onEditEventMeta: id => {
      const ev = calBoardState.events.find(x => String(x._id) === String(id));
      if (ev && window.openEditEntityMetaDrawer) {
        window.openEditEntityMetaDrawer('event', ev._id, ev.title, ev.competencyTags || [], ev.sewaHours || 0);
      }
    }
  });
}

function renderAttendanceList() {
  const attBox = document.getElementById('mentorAttendanceList');
  const attBadge = document.getElementById('attCountBadge');
  if (attBadge) attBadge.textContent = String(calBoardState.sessions.length);
  if (!attBox) return;

  if (!calBoardState.sessions.length) {
    attBox.innerHTML = '<div class="empty-state">No attendance sessions yet. Click "+ New Attendance Session" to take roll call.</div>';
    return;
  }

  attBox.innerHTML = calBoardState.sessions.map((ss, idx) => {
    const draftMap = getSessionDraftMap(ss);
    const counts = computeRollCounts(draftMap);
    const searchQ = (rollSearchTerms.get(ss._id) || '').toLowerCase();

    const filteredRoster = calBoardState.roster.filter(m => {
      if (!searchQ) return true;
      return `${m.name || ''} ${m.enrollmentNo || ''}`.toLowerCase().includes(searchQ);
    });

    const rosterRows = filteredRoster.map(m => {
      const st = draftMap.get(m.enrollmentNo) || 'unmarked';
      const pctBadge = m.attendancePct !== null && m.attendancePct !== undefined
        ? `<span style="font-size:0.72rem;color:#64748B;margin-left:6px;">(${m.attendancePct}%)</span>`
        : '';
      return `
        <div class="cc-roll-row" style="display:flex;align-items:center;justify-content:space-between;gap:10px;padding:10px 0;border-bottom:1px solid #F1F5F9;flex-wrap:wrap;">
          <div>
            <span style="font-size:0.88rem;font-weight:700;color:#0F172A;">${escHtml(m.name || m.enrollmentNo)}</span>
            <span style="font-size:0.76rem;color:#64748B;margin-left:6px;">${escHtml(m.enrollmentNo)}</span>
            ${pctBadge}
          </div>
          <div style="display:flex;gap:6px;flex-wrap:wrap;">
            <button type="button" class="cc-att-mark-btn ${st === 'present' ? 'is-present' : ''}" data-roll-session="${escHtml(ss._id)}" data-roll-enr="${escHtml(m.enrollmentNo)}" data-roll-status="present">Present</button>
            <button type="button" class="cc-att-mark-btn ${st === 'late' ? 'is-late' : ''}" data-roll-session="${escHtml(ss._id)}" data-roll-enr="${escHtml(m.enrollmentNo)}" data-roll-status="late">Late</button>
            <button type="button" class="cc-att-mark-btn ${st === 'absent' ? 'is-absent' : ''}" data-roll-session="${escHtml(ss._id)}" data-roll-enr="${escHtml(m.enrollmentNo)}" data-roll-status="absent">Absent</button>
            <button type="button" class="cc-att-mark-btn ${st === 'excused' ? 'is-excused' : ''}" data-roll-session="${escHtml(ss._id)}" data-roll-enr="${escHtml(m.enrollmentNo)}" data-roll-status="excused">Excused</button>
            <button type="button" class="cc-att-mark-btn ${st === 'unmarked' ? 'is-unmarked' : ''}" data-roll-session="${escHtml(ss._id)}" data-roll-enr="${escHtml(m.enrollmentNo)}" data-roll-status="unmarked">Unmarked</button>
          </div>
        </div>
      `;
    }).join('');

    const corrListHtml = (ss.corrections && ss.corrections.length)
      ? `
        <div style="margin-top:12px;padding:10px 12px;background:#FFFBEB;border:1px solid #FDE68A;border-radius:8px;font-size:0.78rem;color:#78350F;">
          <div style="font-weight:800;margin-bottom:4px;">Correction Audit Log (${ss.corrections.length})</div>
          ${ss.corrections.slice(0, 5).map(c => `
            <div style="padding:2px 0;">
              <strong>${escHtml(c.studentName || c.enrollmentNo)}</strong>: ${escHtml(c.previousStatus)} → <strong>${escHtml(c.newStatus)}</strong>
              · <em>"${escHtml(c.reason)}"</em>
              <span style="color:#92400E;">(${escHtml(c.correctedBy)})</span>
            </div>
          `).join('')}
        </div>
      `
      : '';

    return `
      <div class="task-row" style="flex-direction:column;align-items:stretch;">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;">
          <div>
            <div class="task-title">${escHtml(ss.title)}</div>
            <div class="task-meta-row">
              <span class="task-chip">${escHtml(formatDisplayDate(ss.sessionDate))}${ss.startTime ? ` &middot; ${escHtml(ss.startTime)}` : ''}${ss.location ? ` &middot; ${escHtml(ss.location)}` : ''}</span>
              ${ss.submitted ? '<span class="task-chip done">Roll Call Submitted</span>' : '<span class="task-chip" style="background:#FEF3C7;color:#92400E;border-color:#FDE68A;">Draft Roll Call</span>'}
              <span class="task-chip done">Present: ${counts.present}</span>
              ${counts.absent ? `<span class="task-chip high">Absent: ${counts.absent}</span>` : ''}
              ${ss.checkInCode ? `<span class="task-chip" style="background:#FDF2F4;color:#8B1D2C;border-color:#F5C6CE;font-weight:700;">Check-in Code: ${escHtml(ss.checkInCode)}${ss.codeActive ? '' : ' (Expired)'}</span>` : ''}
            </div>
          </div>
          <div style="display:flex;gap:8px;align-items:center;">
            <button type="button" class="saas-btn-secondary" style="padding:5px 11px;font-size:0.78rem;" data-toggle-roll="${escHtml(ss._id)}">${idx === 0 ? 'Hide Roll Call' : 'Take Roll Call'}</button>
            <button type="button" class="delete-btn" title="Delete session" data-del-att="${escHtml(ss._id)}">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14H6L5 6"/></svg>
            </button>
          </div>
        </div>

        <div id="rollCall_${escHtml(ss._id)}" style="margin-top:12px;padding:14px 16px;background:#FAFBFD;border:1px solid #E2E8F0;border-radius:12px;display:${idx === 0 ? 'block' : 'none'};">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;margin-bottom:10px;">
            <input type="text" class="cc-roll-search-input" data-roll-search="${escHtml(ss._id)}" value="${escHtml(rollSearchTerms.get(ss._id) || '')}" placeholder="Search member by name or enrollment no…" style="flex:1;min-width:210px;padding:8px 12px;border:1px solid #CBD5E1;border-radius:9px;font-size:0.84rem;background:#FFFFFF;" />
            <button type="button" class="saas-btn-secondary" style="padding:7px 14px;font-size:0.8rem;" data-mark-all-present="${escHtml(ss._id)}">Mark All Present</button>
          </div>

          <div id="rollList_${escHtml(ss._id)}">
            ${rosterRows || '<div style="font-size:0.84rem;color:#64748B;padding:12px 0;">No matching club members.</div>'}
          </div>

          ${ss.submitted ? `
            <div style="margin-top:12px;">
              <label for="corrReason_${escHtml(ss._id)}" style="display:block;font-size:0.74rem;font-weight:800;text-transform:uppercase;color:#1B2A3A;margin-bottom:4px;">Correction Reason (Required to update submitted roll call) *</label>
              <input type="text" id="corrReason_${escHtml(ss._id)}" placeholder="e.g., Late arrival verified at reception / excused medical note" style="width:100%;padding:8px 12px;border:1px solid #CBD5E1;border-radius:9px;font-size:0.84rem;background:#FFFFFF;" />
            </div>
          ` : ''}

          <div id="rollUnmarkedWarn_${escHtml(ss._id)}" style="display:${counts.unmarked > 0 ? 'block' : 'none'};margin-top:10px;padding:9px 12px;border-radius:8px;background:#FEE2E2;border:1px solid #FCA5A5;color:#991B1B;font-size:0.8rem;font-weight:700;">
            ${counts.unmarked} member${counts.unmarked === 1 ? '' : 's'} still Unmarked — mark everyone Present, Late, Absent, or Excused before submitting.
          </div>

          <div id="rollSubmitError_${escHtml(ss._id)}" class="status-msg" style="margin-top:10px;"></div>

          <div class="cc-roll-sticky-bar">
            <div id="rollCounts_${escHtml(ss._id)}" style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;">
              <span class="task-chip done">Present: ${counts.present}</span>
              <span class="task-chip" style="background:#E0F2FE;color:#075985;border-color:#BAE6FD;">Late: ${counts.late}</span>
              <span class="task-chip high">Absent: ${counts.absent}</span>
              <span class="task-chip" style="background:#FEF3C7;color:#92400E;border-color:#FDE68A;">Excused: ${counts.excused}</span>
              <span class="task-chip" style="${counts.unmarked > 0 ? 'background:#FEE2E2;color:#991B1B;border-color:#FCA5A5;font-weight:800;' : 'background:#F1F5F9;color:#475569;'}">Unmarked: ${counts.unmarked}</span>
            </div>
            <button type="button" class="saas-btn-primary" id="rollSubmitBtn_${escHtml(ss._id)}" data-submit-roll="${escHtml(ss._id)}" data-unmarked="${counts.unmarked}">
              ${ss.submitted ? 'Save Roll-Call Correction' : 'Submit Roll Call'}
            </button>
          </div>
          ${corrListHtml}
        </div>
      </div>
    `;
  }).join('');

  attBox.querySelectorAll('button[data-toggle-roll]').forEach(btn => {
    btn.addEventListener('click', () => {
      const pane = document.getElementById(`rollCall_${btn.getAttribute('data-toggle-roll')}`);
      if (!pane) return;
      const showing = pane.style.display !== 'none';
      pane.style.display = showing ? 'none' : 'block';
      btn.textContent = showing ? 'Take Roll Call' : 'Hide Roll Call';
    });
  });

  attBox.querySelectorAll('button[data-del-att]').forEach(btn => {
    btn.addEventListener('click', async () => {
      const id = btn.getAttribute('data-del-att');
      await apiRequest(`/api/mentor/attendance/${encodeURIComponent(id)}`, {
        authScope: 'mentor',
        method: 'DELETE',
        autoRedirectOn401: true
      });
      rollDrafts.delete(id);
      loadCalendarWorkspace();
    });
  });

  attBox.querySelectorAll('input[data-roll-search]').forEach(inp => {
    inp.addEventListener('input', () => {
      const sid = inp.getAttribute('data-roll-search');
      rollSearchTerms.set(sid, inp.value);
      const pos = inp.selectionStart;
      renderAttendanceList();
      const restored = attBox.querySelector(`input[data-roll-search="${sid}"]`);
      if (restored) {
        restored.focus();
        try { restored.setSelectionRange(pos, pos); } catch {}
      }
    });
  });

  attBox.querySelectorAll('button[data-mark-all-present]').forEach(btn => {
    btn.addEventListener('click', () => {
      const sid = btn.getAttribute('data-mark-all-present');
      const ss = calBoardState.sessions.find(s => s._id === sid);
      if (!ss) return;
      const draftMap = getSessionDraftMap(ss);
      for (const enr of draftMap.keys()) draftMap.set(enr, 'present');
      renderAttendanceList();
      showToast({ title: 'Marked all members Present', subtitle: 'Review and click Submit Roll Call to save.' });
    });
  });

  attBox.querySelectorAll('button[data-roll-session]').forEach(btn => {
    btn.addEventListener('click', () => {
      const sid = btn.getAttribute('data-roll-session');
      const enr = btn.getAttribute('data-roll-enr');
      const st = btn.getAttribute('data-roll-status');
      const ss = calBoardState.sessions.find(s => s._id === sid);
      if (!ss) return;
      const draftMap = getSessionDraftMap(ss);
      draftMap.set(enr, st);

      const row = btn.closest('.cc-roll-row');
      if (row) {
        row.querySelectorAll('.cc-att-mark-btn').forEach(b => {
          b.className = 'cc-att-mark-btn';
          if (b.getAttribute('data-roll-status') === st) b.classList.add(`is-${st}`);
        });
      }
      updateStickyBarDom(sid);
    });
  });

  attBox.querySelectorAll('button[data-submit-roll]').forEach(btn => {
    btn.addEventListener('click', async () => {
      const sid = btn.getAttribute('data-submit-roll');
      const ss = calBoardState.sessions.find(s => s._id === sid);
      if (!ss) return;
      const errEl = document.getElementById(`rollSubmitError_${sid}`);
      if (errEl) errEl.className = 'status-msg';

      const draftMap = getSessionDraftMap(ss);
      const counts = computeRollCounts(draftMap);
      if (counts.unmarked > 0) {
        if (errEl) {
          errEl.textContent = `${counts.unmarked} student(s) still Unmarked. Please mark every member before submitting.`;
          errEl.className = 'status-msg error';
        }
        return;
      }

      const corrInput = document.getElementById(`corrReason_${sid}`);
      const correctionReason = corrInput ? corrInput.value.trim() : '';
      if (ss.submitted && !correctionReason) {
        if (errEl) {
          errEl.textContent = 'Please provide a correction reason before updating submitted attendance.';
          errEl.className = 'status-msg error';
        }
        corrInput?.focus();
        return;
      }

      const records = Array.from(draftMap.entries()).map(([enrollmentNo, status]) => ({ enrollmentNo, status }));
      btn.disabled = true;
      try {
        const res = await apiRequest(`/api/mentor/attendance/${encodeURIComponent(sid)}/submit`, {
          authScope: 'mentor',
          method: 'PUT',
          body: { records, isCorrection: Boolean(ss.submitted), correctionReason },
          autoRedirectOn401: true
        });
        rollDrafts.delete(sid);
        showToast({
          title: res.isCorrection ? 'Roll-call correction saved' : 'Roll call submitted',
          subtitle: res.correctionsLogged ? `${res.correctionsLogged} change(s) recorded in audit log.` : ss.title
        });
        await loadCalendarWorkspace();
        if (typeof moduleCallbacks.reloadMembers === 'function') moduleCallbacks.reloadMembers();
      } catch (err) {
        if (errEl) {
          errEl.textContent = err.message;
          errEl.className = 'status-msg error';
        }
      } finally {
        btn.disabled = false;
      }
    });
  });
}

function renderBookingsList() {
  const box = document.getElementById('mentorBookingsList');
  const badge = document.getElementById('bookingCountBadge');
  const activeClub = (localStorage.getItem('cc_clubId') || '').toLowerCase();
  const list = calBoardState.bookings || [];
  if (badge) badge.textContent = String(list.length);
  if (!box) return;

  if (!list.length) {
    box.innerHTML = '<div class="empty-state">No facility bookings scheduled yet. Click "+ Book Facility" to reserve a room or lab.</div>';
    return;
  }

  box.innerHTML = list.map(b => {
    const isMine = (b.clubId || '').toLowerCase() === activeClub;
    const statusChip = b.status === 'approved' || b.status === 'confirmed'
      ? '<span class="task-chip done">Approved</span>'
      : b.status === 'rejected'
        ? '<span class="task-chip high">Rejected</span>'
        : '<span class="task-chip" style="background:#FEF3C7;color:#92400E;border-color:#FDE68A;">Pending Admin Review</span>';

    return `
      <div class="task-row">
        <div style="min-width:0;flex:1;">
          <div class="task-title">${escHtml(b.resourceName || b.facilityName)} · ${escHtml(formatDisplayDate(b.bookingDate))} (${escHtml(b.startTime)}–${escHtml(b.endTime)})</div>
          <div class="task-meta-row">
            ${statusChip}
            <span class="task-chip">Club: ${escHtml(b.clubId)}</span>
            ${b.expectedHeadcount ? `<span class="task-chip">${b.expectedHeadcount} students</span>` : ''}
          </div>
          ${b.purpose ? `<div style="font-size:0.82rem;color:#475569;margin-top:6px;">${escHtml(b.purpose)}</div>` : ''}
          ${b.adminNote ? `<div style="font-size:0.78rem;color:#8B1D2C;margin-top:4px;font-weight:600;">Admin note: ${escHtml(b.adminNote)}</div>` : ''}
        </div>
        ${isMine ? `
          <button type="button" class="delete-btn" title="Cancel booking" data-del-booking="${escHtml(b._id)}">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14H6L5 6"/></svg>
          </button>
        ` : ''}
      </div>
    `;
  }).join('');

  box.querySelectorAll('button[data-del-booking]').forEach(btn => {
    btn.addEventListener('click', async () => {
      const id = btn.getAttribute('data-del-booking');
      await apiRequest(`/api/mentor/bookings/${encodeURIComponent(id)}`, {
        authScope: 'mentor',
        method: 'DELETE',
        autoRedirectOn401: true
      });
      showToast({ title: 'Facility booking cancelled' });
      loadCalendarWorkspace();
    });
  });
}

export async function loadCalendarWorkspace() {
  const attBox = document.getElementById('mentorAttendanceList');
  try {
    const [evData, attData, tkData, bkData] = await Promise.all([
      apiRequest('/api/club-space/events', { authScope: 'mentor', autoRedirectOn401: true }).catch(() => ({ events: [] })),
      apiRequest('/api/club-space/attendance', { authScope: 'mentor', autoRedirectOn401: true }).catch(() => ({ sessions: [], roster: [] })),
      apiRequest('/api/club-space/tasks', { authScope: 'mentor', autoRedirectOn401: true }).catch(() => ({ tasks: [] })),
      apiRequest('/api/club-space/bookings', { authScope: 'mentor', autoRedirectOn401: true }).catch(() => ({ bookings: [] }))
    ]);

    calBoardState.events = evData.events || [];
    calBoardState.sessions = attData.sessions || [];
    calBoardState.roster = attData.roster || [];
    calBoardState.tasks = tkData.tasks || [];
    calBoardState.bookings = bkData.bookings || [];
    rollDrafts.clear();

    renderMentorCalendarBoard();
    renderAttendanceList();
    renderBookingsList();
  } catch (err) {
    if (attBox) attBox.innerHTML = `<div class="empty-state">${escHtml(err.message)}</div>`;
  }
}

export function initAttendanceModule() {
  eventDrawerCtrl = bindDrawer(
    'createEventDrawer',
    'createEventDrawerBackdrop',
    ['closeEventDrawerBtn', 'cancelEventDrawerBtn'],
    () => {
      const err = document.getElementById('eventDrawerError');
      if (err) err.className = 'status-msg';
      if (moduleCallbacks.eventDatePickerCtrl) moduleCallbacks.eventDatePickerCtrl.setValue(todayIso());
    }
  );
  attDrawerCtrl = bindDrawer(
    'createAttDrawer',
    'createAttDrawerBackdrop',
    ['closeAttDrawerBtn', 'cancelAttDrawerBtn'],
    () => {
      const err = document.getElementById('attDrawerError');
      if (err) err.className = 'status-msg';
      if (moduleCallbacks.attDatePickerCtrl) moduleCallbacks.attDatePickerCtrl.setValue(todayIso());
    }
  );
  bookingDrawerCtrl = bindDrawer(
    'createBookingDrawer',
    'createBookingDrawerBackdrop',
    ['closeBookingDrawerBtn', 'cancelBookingDrawerBtn'],
    () => {
      const err = document.getElementById('bookingDrawerError');
      if (err) err.className = 'status-msg';
      if (moduleCallbacks.bookingDatePickerCtrl) moduleCallbacks.bookingDatePickerCtrl.setValue(todayIso());
    }
  );

  document.getElementById('openCreateEventDrawerBtn')?.addEventListener('click', () => eventDrawerCtrl.open());
  document.getElementById('openCreateAttDrawerBtn')?.addEventListener('click', () => attDrawerCtrl.open());
  document.getElementById('openBookingDrawerBtn')?.addEventListener('click', () => bookingDrawerCtrl.open());
  document.getElementById('openBookingDrawerBtn2')?.addEventListener('click', () => bookingDrawerCtrl.open());

  apiRequest('/api/public/school-config', { authScope: 'mentor' })
    .then(cfg => {
      const sel = document.getElementById('bookingResourceSelect');
      if (sel && Array.isArray(cfg?.venues) && cfg.venues.length) {
        const prev = sel.value;
        sel.innerHTML = cfg.venues.map(v => `<option value="${escHtml(v)}">${escHtml(v)}</option>`).join('');
        if (prev && cfg.venues.includes(prev)) sel.value = prev;
        syncCustomSelect(sel);
      }
    })
    .catch(() => {});

  document.getElementById('createEventForm')?.addEventListener('submit', async e => {
    e.preventDefault();
    const errBox = document.getElementById('eventDrawerError');
    errBox.className = 'status-msg';
    try {
      const d = await apiRequest('/api/mentor/events', {
        authScope: 'mentor',
        method: 'POST',
        body: {
          title: document.getElementById('eventTitleInput').value.trim(),
          eventDate: document.getElementById('eventDateInput').value,
          startTime: document.getElementById('eventTimeInput').value.trim(),
          location: document.getElementById('eventLocationInput').value.trim(),
          description: document.getElementById('eventDescInput').value.trim(),
          competencyTags: getSelectedCompetencies('eventCompPicker'),
          sewaHours: Number(document.getElementById('eventSewaInput')?.value || 0)
        },
        autoRedirectOn401: true
      });
      e.target.reset();
      setSelectedCompetencies('eventCompPicker', []);
      closeEventDrawer();
      showToast({ title: 'Event published', subtitle: d.event?.title || '' });
      if (d.event?.eventDate) calBoardState.selectedIso = d.event.eventDate;
      await loadCalendarWorkspace();
    } catch (ex) {
      errBox.textContent = ex.message;
      errBox.className = 'status-msg error';
    }
  });

  document.getElementById('createAttForm')?.addEventListener('submit', async e => {
    e.preventDefault();
    const errBox = document.getElementById('attDrawerError');
    errBox.className = 'status-msg';
    try {
      const allowSelf = Boolean(document.getElementById('attGenCodeCheck')?.checked);
      const d = await apiRequest('/api/mentor/attendance', {
        authScope: 'mentor',
        method: 'POST',
        body: {
          title: document.getElementById('attTitleInput').value.trim(),
          sessionDate: document.getElementById('attDateInput').value,
          startTime: document.getElementById('attTimeInput').value.trim(),
          location: document.getElementById('attLocationInput')?.value.trim() || '',
          description: document.getElementById('attDescInput')?.value.trim() || '',
          allowSelfCheckin: allowSelf,
          generateCode: allowSelf
        },
        autoRedirectOn401: true
      });
      e.target.reset();
      closeAttDrawer();
      showToast({
        title: 'Attendance session ready',
        subtitle: d.session?.checkInCode
          ? `Optional self check-in code: ${d.session.checkInCode}`
          : 'All members initialized as Unmarked — take roll call below.',
        copyText: d.session?.checkInCode || ''
      });
      await loadCalendarWorkspace();
    } catch (ex) {
      errBox.textContent = ex.message;
      errBox.className = 'status-msg error';
    }
  });

  document.getElementById('createBookingForm')?.addEventListener('submit', async e => {
    e.preventDefault();
    const errBox = document.getElementById('bookingDrawerError');
    errBox.className = 'status-msg';
    try {
      const resourceName = document.getElementById('bookingResourceSelect').value;
      const bookingDate = document.getElementById('bookingDateInput').value;
      const startTime = document.getElementById('bookingStartInput').value;
      const endTime = document.getElementById('bookingEndInput').value;
      const expectedHeadcount = Number(document.getElementById('bookingHeadcountInput').value || 0);
      const purpose = document.getElementById('bookingPurposeInput').value.trim();

      const d = await apiRequest('/api/mentor/bookings', {
        authScope: 'mentor',
        method: 'POST',
        body: {
          resource_name: resourceName,
          booking_date: bookingDate,
          start_time: startTime,
          end_time: endTime,
          expected_headcount: expectedHeadcount,
          purpose
        },
        autoRedirectOn401: true
      });
      e.target.reset();
      closeBookingDrawer();
      if (d.booking?.bookingDate) calBoardState.selectedIso = d.booking.bookingDate;
      showToast({
        title: 'Booking submitted for approval',
        subtitle: `${resourceName} on ${formatDisplayDate(bookingDate)} (${startTime}–${endTime})`
      });
      await loadCalendarWorkspace();
    } catch (ex) {
      errBox.textContent = ex.message;
      errBox.className = 'status-msg error';
    }
  });
}
