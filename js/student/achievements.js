import { apiRequest, escHtml } from '/js/core/api-client.js';
import { getToken } from '/js/core/auth.js';
import { appStore } from '/js/core/state.js';
import { loadStudentAttendance } from '/js/student/calendar.js';

function formatRole(role) {
  if (role === 'president') return 'President';
  if (role === 'vice_president') return 'Vice President';
  return 'Member';
}

export async function loadStudentBadges() {
  const tok = getToken('student');
  const session = appStore.get().userProfile;
  const myGrid = document.getElementById('studentMyBadgesGrid');
  const clubGrid = document.getElementById('studentClubBadgesGrid');
  if (!tok || !session) return [];
  try {
    const d = await apiRequest('/api/club-space/badges', { token: tok, authScope: 'student' });
    const all = d.badges || [];
    const myId = session.enrollmentNo;
    const mine = all.filter(b => b.enrollmentNo === myId);
    appStore.set({ studentBadgesCache: mine });

    const renderCards = (items, showShare = false) => `<div class="cc-badge-grid">${items.map(b => `
      <div class="cc-badge-card">
        <div style="font-size:0.72rem;font-weight:800;text-transform:uppercase;letter-spacing:0.05em;color:#8B1D2C;">Achievement Badge</div>
        <div style="font-size:1rem;font-weight:700;color:#1B2A3A;">${escHtml(b.title)}</div>
        <div style="font-size:0.82rem;font-weight:600;color:#0F172A;">${escHtml(b.studentName || b.enrollmentNo)}</div>
        ${b.note ? `<div style="font-size:0.78rem;color:#475569;">${escHtml(b.note)}</div>` : ''}
        ${(b.competencyTags?.length || Number(b.sewaHours || 0) > 0) ? `
          <div style="display:flex;flex-wrap:wrap;gap:5px;margin-top:6px;">
            ${(b.competencyTags || []).map(t => `<span class="cc-parakh-pill">${escHtml(t)}</span>`).join('')}
            ${Number(b.sewaHours || 0) > 0 ? `<span class="cc-sewa-pill">${Number(b.sewaHours)} SEWA hrs</span>` : ''}
          </div>
        ` : ''}
        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-top:auto;padding-top:6px;">
          <div style="font-size:0.72rem;color:#64748B;">Awarded by ${escHtml(b.awardedBy || 'Club Mentor')}</div>
          ${showShare ? `<button type="button" class="s-head-action-btn" style="padding:4px 9px;font-size:0.72rem;" onclick="generateStatusCardPng({ badgeTitle: '${escHtml(b.title).replace(/'/g, '&#39;')}', studentName: '${escHtml(b.studentName || b.enrollmentNo).replace(/'/g, '&#39;')}', issueDate: '${escHtml(b.awardedAt || '')}', note: '${escHtml(b.note || '').replace(/'/g, '&#39;')}' })">9:16 Card</button>` : ''}
        </div>
      </div>
    `).join('')}</div>`;

    if (myGrid) {
      myGrid.innerHTML = mine.length
        ? renderCards(mine, true)
        : '<p style="color:#64748b;font-size:13.5px;">You have not earned a badge in this club yet. Keep participating!</p>';
    }
    if (clubGrid) {
      clubGrid.innerHTML = all.length
        ? renderCards(all)
        : '<p style="color:#64748b;font-size:13.5px;">No club badges awarded yet.</p>';
    }
    return mine;
  } catch (err) {
    if (myGrid) myGrid.innerHTML = `<p style="color:#991B1B;font-size:13px;">${escHtml(err.message)}</p>`;
    return [];
  }
}

export async function openCertificateModal() {
  const session = appStore.get().userProfile;
  if (!session) return;
  await Promise.all([loadStudentAttendance(), loadStudentBadges()]);
  const st = appStore.get();
  const att = st.studentAttendanceCache || {};
  const myBadges = st.studentBadgesCache || [];
  const info = session.clubInfo || {};
  const clubLabel = (info.name || session.clubId || 'Cambridge') + ' Club';
  const studentName = session.studentName || session.enrollmentNo;
  const pct = att.myAttendancePct !== null && att.myAttendancePct !== undefined ? `${att.myAttendancePct}%` : 'Active';

  document.getElementById('certStudentName').textContent = studentName;
  document.getElementById('certStudentMeta').textContent = [
    session.enrollmentNo,
    session.grade ? `Grade ${session.grade}${session.section || ''}` : '',
    formatRole(session.memberRole)
  ].filter(Boolean).join(' · ');
  document.getElementById('certClubName').textContent = clubLabel;
  document.getElementById('certMentorName').textContent = info.mentorName || 'Club Mentor';
  document.getElementById('certIssuedDate').textContent = new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
  document.getElementById('certStatsRow').innerHTML = `
    <div><strong>Role:</strong> ${escHtml(formatRole(session.memberRole))}</div>
    <div><strong>Attendance:</strong> ${escHtml(pct)}</div>
    <div><strong>Badges:</strong> ${myBadges.length}</div>
  `;
  document.getElementById('certBadgesRow').innerHTML = myBadges.length
    ? `<strong>Earned Honors:</strong> ${myBadges.map(b => escHtml(b.title)).join(' &bull; ')}`
    : 'Recognized for consistent participation and team spirit.';
  document.getElementById('ccCertBackdrop').classList.add('is-open');
}

export function initCertificateModal() {
  const closeCert = () => {
    document.getElementById('ccCertBackdrop')?.classList.remove('is-open');
    document.body.classList.remove('cc-printing-cert');
  };
  document.getElementById('openCertModalBtn')?.addEventListener('click', openCertificateModal);
  document.getElementById('openCertBtnFromBadges')?.addEventListener('click', openCertificateModal);
  document.getElementById('closeCertModalBtn')?.addEventListener('click', closeCert);
  document.getElementById('ccCertBackdrop')?.addEventListener('click', closeCert);
  document.getElementById('printCertBtn')?.addEventListener('click', () => {
    document.body.classList.add('cc-printing-cert');
    window.print();
    setTimeout(() => document.body.classList.remove('cc-printing-cert'), 500);
  });
}
