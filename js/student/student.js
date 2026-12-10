import { apiRequest, escHtml } from '/js/core/api-client.js';
import { getToken, setToken, performLogout } from '/js/core/auth.js';
import { appStore } from '/js/core/state.js';
import { showToast } from '/js/core/notifications.js';
import { applyStudentClubWaves, animateCount, formatGreeting } from '/js/shared/theme.js';
import { enhanceCustomSelect, syncCustomSelect, initGlobalComponentListeners, renderCompetencyPillsHtml } from '/js/shared/components.js';
import { loadStudentTasks, toggleStudentTask, loadStudentPolls, voteStudentPoll } from '/js/student/tasks-polls.js';
import { loadStudentAttendance, loadStudentCalendarWorkspace, initStudentAttendanceForm } from '/js/student/calendar.js';
import { loadStudentResources } from '/js/student/resources.js';
import {
  loadStudentOverviewChat,
  loadStudentPeers,
  selectStudentChatChannel,
  onStudentFileSelect,
  clearStudentAttachment,
  loadStudentMessages,
  refreshStudentChatUnreads,
  reportStudentMessage,
  initStudentChatForm
} from '/js/student/chat.js';
import { loadStudentBadges, initCertificateModal } from '/js/student/achievements.js';
import { loadStudentPortfolio, initPortfolioView, generateStatusCardPng } from '/js/student/portfolio.js';
import { loadAndRenderHouseCup, registerPwaServiceWorker } from '/js/shared/house-cup.js';
import { applySchoolBranding, getActiveSchoolSlug } from '/js/shared/branding.js';

const loginView = document.getElementById('loginView');
const memberHub = document.getElementById('memberHub');
const clubSelect = document.getElementById('clubSelect');
const submitBtn = document.getElementById('loginSubmitBtn');
let studentChatTimer = null;
let studentActiveTerm = '2026-27-T1';

function showLoginError(msg) {
  const loginError = document.getElementById('loginError');
  if (!loginError) return;
  loginError.textContent = msg;
  loginError.classList.remove('show');
  void loginError.offsetWidth;
  loginError.classList.add('show');
}

async function loadStudentActivities() {
  const session = appStore.get().userProfile;
  if (!session) return;
  const grid = document.getElementById('studentActivitiesGrid');
  try {
    const data = await apiRequest(`/api/activities/${encodeURIComponent(session.clubId)}`, { authScope: 'student' });
    const acts = Array.isArray(data) ? data : [];
    appStore.set({ activitiesCache: acts });
    if (grid) {
      if (!acts.length) {
        grid.innerHTML = '<div class="s-panel-card" style="grid-column:1/-1; color:#64748B;">No published activities for this club yet.</div>';
      } else {
        grid.innerHTML = acts.map(a => `
          <div class="s-act-card">
            ${a.img ? `<img class="s-act-img" src="${escHtml(a.img)}" alt="${escHtml(a.title)}" loading="lazy" />` : ''}
            <div class="s-act-body">
              <div class="s-act-meta">${escHtml(a.tag || 'Activity')}${a.date ? ` · ${escHtml(a.date)}` : ''}</div>
              <div class="s-act-title">${escHtml(a.title)}</div>
              ${a.desc ? `<div class="s-act-desc">${escHtml(a.desc)}</div>` : ''}
              ${renderCompetencyPillsHtml(a.competencyTags, a.sewaHours)}
            </div>
          </div>
        `).join('');
      }
    }
  } catch {}
  renderStudentOverview();
}

function renderStudentOverview() {
  const recWrap = document.getElementById('sOverviewRecent');
  const subWrap = document.getElementById('sOverviewSubmissions');
  const st = appStore.get();
  const session = st.userProfile;
  if (!recWrap || !subWrap || !session) return;

  const myEnroll = session.enrollmentNo;
  const tasks = st.tasksCache || [];
  const polls = st.pollsCache || [];
  const acts = st.activitiesCache || [];
  const groupMsgs = st.studentGroupMsgsCache || [];

  const openTasks = tasks.filter(t => !(t.assignedTo === 'all' ? t.studentDone : t.status === 'done'));
  const doneTasks = tasks.filter(t => (t.assignedTo === 'all' ? t.studentDone : t.status === 'done'));

  animateCount(document.getElementById('sStatOpenTasks'), openTasks.length);
  animateCount(document.getElementById('sStatSubmitted'), doneTasks.length);
  animateCount(document.getElementById('sStatPolls'), polls.length);
  animateCount(document.getElementById('sStatActivities'), acts.length);

  const recent = [];
  const pinned = [...groupMsgs].reverse().find(m => m.pinned);
  if (pinned) {
    recent.push(`
      <div class="cc-brief-row" style="cursor:pointer;" onclick="switchStudentTab('chat')">
        <div style="min-width:0; flex:1;">
          <div class="cc-brief-row-title">Pinned Announcement · ${escHtml(pinned.senderName)}</div>
          <div class="cc-brief-row-meta">${escHtml(pinned.body.slice(0, 120))}</div>
        </div>
        <span class="cc-brief-pill">Pinned</span>
      </div>
    `);
  }
  polls.slice(0, 2).forEach(p => {
    recent.push(`
      <div class="cc-brief-row" style="cursor:pointer;" onclick="switchStudentTab('tasks')">
        <div style="min-width:0; flex:1;">
          <div class="cc-brief-row-title">Poll: ${escHtml(p.question)}</div>
          <div class="cc-brief-row-meta">${p.totalVotes || 0} vote${p.totalVotes === 1 ? '' : 's'} cast</div>
        </div>
        <span class="cc-brief-pill">Vote →</span>
      </div>
    `);
  });
  acts.slice(0, 3).forEach(a => {
    recent.push(`
      <div class="cc-brief-row" style="cursor:pointer;" onclick="switchStudentTab('activities')">
        <div style="min-width:0; flex:1;">
          <div class="cc-brief-row-title">${escHtml(a.title)}</div>
          <div class="cc-brief-row-meta">${escHtml(a.tag || 'Activity')} · ${escHtml(a.date || '')}</div>
        </div>
        <span class="cc-brief-pill is-done">Live</span>
      </div>
    `);
  });
  recWrap.innerHTML = recent.length
    ? recent.slice(0, 3).join('')
    : '<div style="padding:22px; color:#64748B; font-size:13.5px;">No recent club updates right now. Check Group Chat or Club Activities.</div>';

  const subItems = [];
  doneTasks.slice(0, 3).forEach(t => {
    const entry = (t.completedBy || []).find(c => c.enrollmentNo === myEnroll);
    const dt = entry?.completedAt ? new Date(entry.completedAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }) : 'Completed';
    subItems.push(`
      <div class="cc-brief-row">
        <div style="min-width:0; flex:1;">
          <div class="cc-brief-row-title">${escHtml(t.title)}</div>
          <div class="cc-brief-row-meta">Submitted · ${escHtml(dt)}</div>
          ${entry?.note ? `<div class="cc-brief-note">${escHtml(entry.note)}</div>` : ''}
        </div>
        <span class="cc-brief-pill is-done">Submitted ✓</span>
      </div>
    `);
  });
  openTasks.slice(0, 3).forEach(t => {
    subItems.push(`
      <div class="cc-brief-row" style="cursor:pointer;" onclick="switchStudentTab('tasks')">
        <div style="min-width:0; flex:1;">
          <div class="cc-brief-row-title">${escHtml(t.title)}</div>
          <div class="cc-brief-row-meta">${t.dueDate ? `Due ${escHtml(t.dueDate)}` : 'Open task'} · Tap to submit</div>
        </div>
        <span class="cc-brief-pill is-pending">To Do</span>
      </div>
    `);
  });
  subWrap.innerHTML = subItems.length
    ? subItems.slice(0, 3).join('')
    : '<div style="padding:22px; color:#64748B; font-size:13.5px;">No tasks assigned yet.</div>';
}

function switchStudentTab(tab) {
  document.getElementById('sTabOverview')?.classList.toggle('is-active', tab === 'overview');
  document.getElementById('sTabTasks')?.classList.toggle('is-active', tab === 'tasks');
  document.getElementById('sTabCalendar')?.classList.toggle('is-active', tab === 'calendar');
  document.getElementById('sTabResources')?.classList.toggle('is-active', tab === 'resources');
  document.getElementById('sTabChat')?.classList.toggle('is-active', tab === 'chat');
  document.getElementById('sTabActivities')?.classList.toggle('is-active', tab === 'activities');
  document.getElementById('sTabBadges')?.classList.toggle('is-active', tab === 'badges');
  document.getElementById('sTabPortfolio')?.classList.toggle('is-active', tab === 'portfolio');

  const views = {
    overview: document.getElementById('sViewOverview'),
    tasks: document.getElementById('sViewTasks'),
    calendar: document.getElementById('sViewCalendar'),
    resources: document.getElementById('sViewResources'),
    chat: document.getElementById('sViewChat'),
    activities: document.getElementById('sViewActivities'),
    badges: document.getElementById('sViewBadges'),
    portfolio: document.getElementById('sViewPortfolio')
  };
  Object.entries(views).forEach(([k, el]) => {
    if (!el) return;
    if (k === tab) {
      el.style.display = 'block';
      el.classList.remove('para-tab-animate');
      void el.offsetWidth;
      el.classList.add('para-tab-animate');
    } else {
      el.style.display = 'none';
    }
  });

  const session = appStore.get().userProfile;
  if (session) applyStudentClubWaves(session.clubId);

  if (studentChatTimer) { clearInterval(studentChatTimer); studentChatTimer = null; }
  if (tab === 'overview') {
    loadStudentPolls(renderStudentOverview);
    loadStudentTasks(renderStudentOverview);
    loadStudentActivities();
    loadStudentOverviewChat(renderStudentOverview);
    loadStudentAttendance();
    refreshStudentChatUnreads();
    loadStudentReflectionCard();
    loadAndRenderHouseCup('studentHouseCup');
  }
  if (tab === 'tasks') {
    loadStudentTasks(renderStudentOverview);
    loadStudentPolls(renderStudentOverview);
  }
  if (tab === 'calendar') loadStudentCalendarWorkspace();
  if (tab === 'resources') loadStudentResources();
  if (tab === 'chat') {
    loadStudentPeers().then(() => loadStudentMessages());
    studentChatTimer = setInterval(() => loadStudentMessages(true), 5000);
  }
  if (tab === 'activities') loadStudentActivities();
  if (tab === 'badges') loadStudentBadges();
  if (tab === 'portfolio') loadStudentPortfolio();
}

async function loadStudentReflectionCard() {
  const tok = getToken('student');
  const peerSel = document.getElementById('refPeerNomSelect');
  const endBadge = document.getElementById('sEndorsementsBadge');
  if (!tok || !peerSel) return;
  try {
    const cfg = await apiRequest('/api/public/school-config', { authScope: 'student' }).catch(() => null);
    if (cfg?.activeTerm) studentActiveTerm = cfg.activeTerm;
    const d = await apiRequest(`/api/student/reflection?term=${encodeURIComponent(studentActiveTerm)}`, { token: tok, authScope: 'student' });
    const ref = d.reflection || null;
    const teammates = d.teammates || [];
    if (endBadge) {
      const n = d.endorsementsReceived || 0;
      endBadge.textContent = `${n} Peer Endorsement${n === 1 ? '' : 's'} Received`;
    }
    peerSel.innerHTML = '<option value="">Select teammate…</option>' + teammates
      .map(m => `<option value="${escHtml(m.enrollmentNo)}">${escHtml(m.name)} (${escHtml(m.enrollmentNo)})</option>`)
      .join('');
    if (ref) {
      document.getElementById('refSkillBuiltInput').value = ref.skillBuilt || '';
      document.getElementById('refProjectContribInput').value = ref.projectContribution || '';
      if (ref.peerNominationEnrollmentNo) peerSel.value = ref.peerNominationEnrollmentNo;
      if (ref.peerNominationCategory) document.getElementById('refPeerCategorySelect').value = ref.peerNominationCategory;
      document.getElementById('refPeerReasonInput').value = ref.peerNominationReason || '';
    }
  } catch {}
}

function initStudentReflectionForm() {
  const form = document.getElementById('sReflectionForm');
  if (!form) return;
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const tok = getToken('student');
    const btn = document.getElementById('refSubmitBtn');
    const msgEl = document.getElementById('refStatusMsg');
    if (!tok) return;
    if (msgEl) msgEl.textContent = '';
    if (btn) btn.disabled = true;
    try {
      await apiRequest('/api/student/reflection', {
        token: tok,
        authScope: 'student',
        method: 'POST',
        body: {
          term: studentActiveTerm,
          skill_built: document.getElementById('refSkillBuiltInput').value.trim(),
          project_contribution: document.getElementById('refProjectContribInput').value.trim(),
          peer_nomination_enrollment_no: document.getElementById('refPeerNomSelect').value,
          peer_nomination_category: document.getElementById('refPeerCategorySelect').value,
          peer_nomination_reason: document.getElementById('refPeerReasonInput').value.trim()
        }
      });
      if (msgEl) {
        msgEl.style.color = '#166534';
        msgEl.textContent = '✓ Reflection & teammate nomination saved for this term.';
      }
      showToast({ title: '360° Reflection saved' });
    } catch (err) {
      if (msgEl) {
        msgEl.style.color = '#991B1B';
        msgEl.textContent = err.message;
      }
    } finally {
      if (btn) btn.disabled = false;
    }
  });
}

function renderHub(data) {
  appStore.set({ scope: 'student', activeClub: data.clubId, userProfile: data, clubMeta: data.clubInfo });
  document.body.classList.add('dashboard-mode');
  if (loginView) loginView.style.display = 'none';
  if (memberHub) memberHub.style.display = 'block';

  const info = data.clubInfo || {};
  const { part, cleanName } = formatGreeting(data.studentName || data.enrollmentNo, 'there');
  document.getElementById('sHeroGreeting').innerHTML = `${part}, <span class="cc-club-name-accent">${escHtml(cleanName)}</span>`;

  const clubDisplay = (info.name || data.clubId || 'Club') + ' Club';
  document.getElementById('hubClubMeta').textContent = [
    clubDisplay,
    info.mentorName ? `Mentor: ${info.mentorName}` : '',
    `${data.memberCount || 1} member${data.memberCount === 1 ? '' : 's'}`,
    info.timings || ''
  ].filter(Boolean).join(' · ');

  const clubLink = document.getElementById('hubClubPageLink');
  if (clubLink) clubLink.href = info.link ? info.link : 'explore.html';

  applyStudentClubWaves(data.clubId);
  setTimeout(() => applyStudentClubWaves(data.clubId), 60);

  const switcher = document.getElementById('studentClubSwitcher');
  const memberships = Array.isArray(data.memberships) ? data.memberships : [];
  if (switcher) {
    if (memberships.length > 1) {
      switcher.innerHTML = memberships
        .map(m => `<option value="${escHtml(m.clubId)}" ${m.clubId === data.clubId ? 'selected' : ''}>${escHtml(m.clubName || m.clubId)} Club</option>`)
        .join('');
      switcher.style.display = 'inline-block';
      switcher.onchange = async () => {
        const nextClub = switcher.value;
        if (!nextClub || nextClub === appStore.get().activeClub) return;
        try {
          const swData = await apiRequest('/api/student/switch-club', {
            token: getToken('student'),
            authScope: 'student',
            method: 'POST',
            body: { clubId: nextClub }
          });
          setToken('student', swData.token);
          renderHub(swData);
          showToast({ title: `Switched to ${swData.clubInfo?.name || nextClub} Club` });
        } catch (err) {
          showToast({ title: 'Could not switch club', subtitle: err.message, isError: true });
        }
      };
    } else {
      switcher.style.display = 'none';
    }
  }

  switchStudentTab('overview');
}

function initClubSelect() {
  if (!clubSelect) return;
  enhanceCustomSelect(clubSelect, { variant: 'default' });
}

function initPasswordChangeModal() {
  const pwBackdrop = document.getElementById('sChangePwBackdrop');
  const closePwModal = () => pwBackdrop?.classList.remove('is-open');
  document.getElementById('openChangePwBtn')?.addEventListener('click', () => {
    document.getElementById('sChangePwStatus').className = 'cc-join-status';
    document.getElementById('sChangePwForm').reset();
    pwBackdrop?.classList.add('is-open');
  });
  document.getElementById('closeChangePwBtn')?.addEventListener('click', closePwModal);
  pwBackdrop?.addEventListener('click', closePwModal);

  document.getElementById('sChangePwForm')?.addEventListener('submit', async e => {
    e.preventDefault();
    const tok = getToken('student');
    const statusEl = document.getElementById('sChangePwStatus');
    const btn = document.getElementById('sChangePwSubmitBtn');
    const currentPassword = document.getElementById('sCurrentPwInput').value;
    const newPassword = document.getElementById('sNewPwInput').value.trim();
    const confirmPw = document.getElementById('sConfirmPwInput').value.trim();

    statusEl.className = 'cc-join-status';
    if (newPassword !== confirmPw) {
      statusEl.className = 'cc-join-status is-error';
      statusEl.textContent = 'New passwords do not match.';
      return;
    }

    btn.disabled = true;
    try {
      const d = await apiRequest('/api/student/change-password', {
        token: tok,
        authScope: 'student',
        method: 'POST',
        body: { currentPassword, newPassword }
      });
      statusEl.className = 'cc-join-status is-ok';
      statusEl.textContent = d.message || 'Password updated! Use your new password next time you sign in.';
      e.target.reset();
    } catch (err) {
      statusEl.className = 'cc-join-status is-error';
      statusEl.textContent = err.message;
    } finally {
      btn.disabled = false;
    }
  });
}

async function initClubsAndSession() {
  try {
    const slug = getActiveSchoolSlug();
    const clubs = await apiRequest(`/api/clubs${slug ? `?school=${encodeURIComponent(slug)}` : ''}`, { authScope: 'student' });
    if (Array.isArray(clubs) && clubs.length && clubSelect) {
      clubSelect.innerHTML = '<option value="" selected>All My Clubs (Auto-detect)</option>';
      clubs.forEach(c => {
        const opt = document.createElement('option');
        opt.value = (c.clubId || '').toLowerCase();
        opt.textContent = c.name;
        clubSelect.appendChild(opt);
      });
    }
  } catch {}

  const clubParam = new URLSearchParams(window.location.search).get('club');
  if (clubParam && clubSelect) {
    const lower = clubParam.toLowerCase();
    const match = Array.from(clubSelect.options).find(opt =>
      opt.value.includes(lower) ||
      opt.textContent.toLowerCase().includes(lower) ||
      (lower.includes('science') && opt.value === 'technocrates') ||
      (lower.includes('drama') && opt.value === 'theatre')
    );
    if (match) clubSelect.value = match.value;
  }

  if (clubSelect) {
    syncCustomSelect(clubSelect);
    clubSelect.addEventListener('change', () => applyStudentClubWaves(clubSelect.value));
    if (clubSelect.value) applyStudentClubWaves(clubSelect.value);
  }

  const existingToken = getToken('student');
  if (existingToken) {
    try {
      const meData = await apiRequest('/api/student/me', { token: existingToken, authScope: 'student' });
      renderHub(meData);
      return;
    } catch {}
  }
}

document.getElementById('studentLoginForm')?.addEventListener('submit', async (e) => {
  e.preventDefault();
  document.getElementById('loginError')?.classList.remove('show');
  const enrollmentNo = document.getElementById('enrollmentInput').value.trim();
  const clubId = clubSelect?.value || '';
  const password = document.getElementById('passwordInput').value;

  if (!enrollmentNo || !password) {
    showLoginError('Please enter your enrollment number and password.');
    return;
  }

  submitBtn.disabled = true;
  submitBtn.textContent = 'Verifying...';

  try {
    const slug = getActiveSchoolSlug();
    const data = await apiRequest('/api/student/login', {
      authScope: 'student',
      method: 'POST',
      body: { enrollmentNo, clubId, password, schoolId: slug || undefined }
    });
    setToken('student', data.token);
    renderHub(data);
  } catch (err) {
    showLoginError(err.message);
  } finally {
    submitBtn.disabled = false;
    submitBtn.textContent = 'Enter Student Space';
  }
});

document.getElementById('studentLogoutBtn')?.addEventListener('click', async () => {
  if (studentChatTimer) { clearInterval(studentChatTimer); studentChatTimer = null; }
  await performLogout('student');
  document.getElementById('passwordInput').value = '';
  document.body.classList.remove('dashboard-mode');
  if (memberHub) memberHub.style.display = 'none';
  if (loginView) loginView.style.display = 'block';
  applyStudentClubWaves(clubSelect ? clubSelect.value : 'student');
});

Object.assign(window, {
  switchStudentTab,
  toggleStudentTask: (id, st) => toggleStudentTask(id, st, renderStudentOverview),
  voteStudentPoll: (pid, oid) => voteStudentPoll(pid, oid, renderStudentOverview),
  selectStudentChatChannel,
  onStudentFileSelect,
  clearStudentAttachment,
  reportStudentMessage,
  generateStatusCardPng
});

initGlobalComponentListeners();
initClubSelect();
initStudentAttendanceForm();
initStudentChatForm();
initCertificateModal();
initPasswordChangeModal();
initPortfolioView();
initStudentReflectionForm();
registerPwaServiceWorker();
applySchoolBranding();
initClubsAndSession();
