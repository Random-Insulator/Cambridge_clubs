import { apiRequest, escHtml } from '/js/core/api-client.js';
import { getToken } from '/js/core/auth.js';
import { appStore } from '/js/core/state.js';
import { todayIso, formatDisplayDate, renderBoard } from '/cc-calendar.js';

const stuCalState = {
  selectedIso: todayIso(),
  viewYear: new Date().getFullYear(),
  viewMonth: new Date().getMonth(),
  events: [],
  sessions: [],
  tasks: [],
  bookings: []
};

export async function loadStudentAttendance() {
  const tok = getToken('student');
  const session = appStore.get().userProfile;
  if (!tok || !session) return [];
  const histEl = document.getElementById('sAttHistoryList');
  const subEl = document.getElementById('sAttSummarySub');
  const statEl = document.getElementById('sStatAttendance');
  const checkinForm = document.getElementById('sAttCheckinForm');
  const policyNote = document.getElementById('sAttPhonePolicyNote');
  try {
    const d = await apiRequest('/api/club-space/attendance', { token: tok, authScope: 'student' });
    appStore.set({ studentAttendanceCache: d });
    const pctText = d.myAttendancePct !== null && d.myAttendancePct !== undefined ? `${d.myAttendancePct}%` : '—';
    if (statEl) statEl.textContent = pctText;
    const allowForm = Boolean(d.hasActiveSelfCheckin);
    if (checkinForm) checkinForm.style.display = allowForm ? 'flex' : 'none';
    if (policyNote) policyNote.style.display = allowForm ? 'none' : 'inline-flex';
    if (subEl) {
      if (d.totalSessions) {
        const denom = d.markedSessions || d.totalSessions;
        subEl.textContent = allowForm
          ? `Attended ${d.presentCount || 0} of ${denom} session${denom === 1 ? '' : 's'} (${pctText}). Enter the 4-digit code to check in.`
          : `Attended ${d.presentCount || 0} of ${denom} marked session${denom === 1 ? '' : 's'} (${pctText}). Recorded by your mentor.`;
      } else {
        subEl.textContent = 'No club attendance sessions recorded yet.';
      }
    }
    if (histEl) {
      const sessions = d.sessions || [];
      if (!sessions.length) {
        histEl.innerHTML = '<p style="color:#64748b;font-size:13px;">No attendance sessions recorded yet.</p>';
      } else {
        const myId = session.enrollmentNo;
        histEl.innerHTML = sessions.map(ss => {
          const rec = (ss.records || []).find(r => r.enrollmentNo === myId);
          const status = rec ? rec.status : 'unmarked';
          const pillColor = status === 'present' ? '#166534' : status === 'absent' ? '#991B1B' : status === 'excused' ? '#92400E' : '#64748B';
          const pillBg = status === 'present' ? '#DCFCE7' : status === 'absent' ? '#FEE2E2' : status === 'excused' ? '#FEF3C7' : '#F1F5F9';
          return `
            <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;padding:10px 0;border-bottom:1px solid #F1F5F9;flex-wrap:wrap;">
              <div>
                <div style="font-size:0.9rem;font-weight:700;color:#0F172A;">${escHtml(ss.title)}</div>
                <div style="font-size:0.78rem;color:#64748B;">${escHtml(formatDisplayDate(ss.sessionDate))}${ss.startTime ? ` &middot; ${escHtml(ss.startTime)}` : ''}</div>
              </div>
              <span style="padding:4px 10px;border-radius:999px;font-size:0.74rem;font-weight:700;text-transform:capitalize;background:${pillBg};color:${pillColor};">${escHtml(status)}</span>
            </div>
          `;
        }).join('');
      }
    }
    return d.sessions || [];
  } catch (err) {
    if (histEl) histEl.innerHTML = `<p style="color:#991B1B;font-size:13px;">${escHtml(err.message)}</p>`;
    return [];
  }
}

export function renderStudentCalendarBoard() {
  const el = document.getElementById('studentCalendarBoard');
  if (!el) return;
  renderBoard({
    containerEl: el,
    selectedIso: stuCalState.selectedIso,
    viewYear: stuCalState.viewYear,
    viewMonth: stuCalState.viewMonth,
    events: stuCalState.events,
    sessions: stuCalState.sessions,
    tasks: stuCalState.tasks,
    bookings: stuCalState.bookings,
    role: 'student',
    onSelectDate: iso => { stuCalState.selectedIso = iso; renderStudentCalendarBoard(); },
    onMonthChange: (y, m) => { stuCalState.viewYear = y; stuCalState.viewMonth = m; renderStudentCalendarBoard(); },
    onRsvp: async (eventId, status) => {
      const tok = getToken('student');
      await apiRequest(`/api/student/events/${encodeURIComponent(eventId)}/rsvp`, {
        token: tok,
        authScope: 'student',
        method: 'POST',
        body: { status }
      });
      await loadStudentCalendarWorkspace();
    }
  });
}

export async function loadStudentCalendarWorkspace() {
  const tok = getToken('student');
  if (!tok) return;
  try {
    const [evData, attSessions, tkData, bkData] = await Promise.all([
      apiRequest('/api/club-space/events', { token: tok, authScope: 'student' }).catch(() => ({ events: [] })),
      loadStudentAttendance(),
      apiRequest('/api/club-space/tasks', { token: tok, authScope: 'student' }).catch(() => ({ tasks: [] })),
      apiRequest('/api/club-space/bookings', { token: tok, authScope: 'student' }).catch(() => ({ bookings: [] }))
    ]);
    stuCalState.events = evData.events || [];
    stuCalState.sessions = Array.isArray(attSessions) ? attSessions : [];
    stuCalState.tasks = tkData.tasks || [];
    stuCalState.bookings = bkData.bookings || [];
    renderStudentCalendarBoard();
  } catch {}
}

export function initStudentAttendanceForm() {
  const form = document.getElementById('sAttCheckinForm');
  if (!form) return;
  form.addEventListener('submit', async e => {
    e.preventDefault();
    const tok = getToken('student');
    const codeInput = document.getElementById('sAttCodeInput');
    const statusEl = document.getElementById('sAttStatusMsg');
    const btn = document.getElementById('sAttCheckinBtn');
    statusEl.style.display = 'none';
    btn.disabled = true;
    try {
      const d = await apiRequest('/api/student/attendance/checkin', {
        token: tok,
        authScope: 'student',
        method: 'POST',
        body: { code: codeInput.value.trim() }
      });
      codeInput.value = '';
      statusEl.style.display = 'block';
      statusEl.style.color = '#166534';
      statusEl.textContent = `Checked in as Present for "${d.sessionTitle}"!`;
      await loadStudentCalendarWorkspace();
    } catch (err) {
      statusEl.style.display = 'block';
      statusEl.style.color = '#991B1B';
      statusEl.textContent = err.message;
    } finally {
      btn.disabled = false;
    }
  });
}
