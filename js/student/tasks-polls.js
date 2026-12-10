import { apiRequest, escHtml } from '/js/core/api-client.js';
import { getToken } from '/js/core/auth.js';
import { appStore } from '/js/core/state.js';

export async function loadStudentTasks(onOverviewRefresh) {
  const tok = getToken('student');
  const wrap = document.getElementById('studentTasksList');
  if (!tok || !wrap) return;
  try {
    const d = await apiRequest('/api/club-space/tasks', { token: tok, authScope: 'student' });
    const tasks = d.tasks || [];
    appStore.set({ tasksCache: tasks });
    const myEnroll = appStore.get().userProfile?.enrollmentNo;
    const openCount = tasks.filter(t => !(t.assignedTo === 'all' ? t.studentDone : t.status === 'done')).length;
    document.getElementById('sTabTasks').textContent = openCount ? `Tasks & Polls (${openCount})` : 'Tasks & Polls';
    if (!tasks.length) {
      wrap.innerHTML = '<div style="padding:24px; text-align:center; color:#64748b; font-size:13.5px;">No tasks assigned right now.</div>';
      if (onOverviewRefresh) onOverviewRefresh();
      return;
    }
    wrap.innerHTML = tasks.map(t => {
      const isDone = t.assignedTo === 'all' ? t.studentDone : t.status === 'done';
      const mySub = (t.completedBy || []).find(c => c.enrollmentNo === myEnroll);
      return `
        <div class="s-task-item ${isDone ? 'is-done' : ''}">
          <div style="flex:1; min-width:0;">
            <div class="s-task-title">${escHtml(t.title)}</div>
            ${t.description ? `<div class="s-task-desc">${escHtml(t.description)}</div>` : ''}
            <div class="s-task-meta">
              <span class="s-chip">${t.assignedTo === 'all' ? 'All Members' : 'Assigned to You'}</span>
              ${t.priority === 'high' ? '<span class="s-chip high">High Priority</span>' : ''}
              ${t.dueDate ? `<span class="s-chip">Due: ${escHtml(t.dueDate)}</span>` : ''}
              ${(t.competencyTags || []).map(tag => `<span class="cc-parakh-pill">${escHtml(tag)}</span>`).join('')}
              ${Number(t.sewaHours || 0) > 0 ? `<span class="cc-sewa-pill">${Number(t.sewaHours)} SEWA hrs</span>` : ''}
            </div>
            ${!isDone
              ? `<input type="text" class="s-task-note-input" id="subNote-${escHtml(t._id)}" placeholder="Optional submission note or link for your mentor..." maxlength="400" />`
              : (mySub?.note ? `<div class="cc-brief-note" style="margin-top:8px;">Your submission: ${escHtml(mySub.note)}</div>` : '')}
          </div>
          <button type="button" class="s-task-btn ${isDone ? 'is-done' : ''}" onclick="toggleStudentTask('${escHtml(t._id)}', '${isDone ? 'todo' : 'done'}')">
            ${isDone ? 'Submitted ✓' : 'Submit Done'}
          </button>
        </div>
      `;
    }).join('');
    if (onOverviewRefresh) onOverviewRefresh();
  } catch {}
}

export async function toggleStudentTask(id, nextStatus, onOverviewRefresh) {
  const tok = getToken('student');
  if (!tok) return;
  const noteEl = document.getElementById(`subNote-${id}`);
  const note = noteEl ? noteEl.value.trim() : '';
  await apiRequest(`/api/club-space/tasks/${encodeURIComponent(id)}`, {
    token: tok,
    authScope: 'student',
    method: 'PATCH',
    body: { status: nextStatus, note }
  });
  await loadStudentTasks(onOverviewRefresh);
}

export async function loadStudentPolls(onOverviewRefresh) {
  const tok = getToken('student');
  const wrap = document.getElementById('studentPollsWrap');
  if (!tok || !wrap) return;
  try {
    const d = await apiRequest('/api/club-space/polls', { token: tok, authScope: 'student' });
    const polls = d.polls || [];
    appStore.set({ pollsCache: polls });
    if (onOverviewRefresh) onOverviewRefresh();
    if (!polls.length) { wrap.innerHTML = ''; return; }
    wrap.innerHTML = polls.map(p => `
      <div class="s-poll-box">
        <div style="font-size:11px; font-weight:800; text-transform:uppercase; letter-spacing:0.06em; color:var(--ccws-crimson); margin-bottom:4px;">Club Poll · ${p.totalVotes} vote${p.totalVotes === 1 ? '' : 's'}</div>
        <div style="font-size:14.5px; font-weight:700; color:var(--ccws-navy); margin-bottom:6px;">${escHtml(p.question)}</div>
        ${(p.options || []).map(o => {
          const pct = p.totalVotes ? Math.round((o.voteCount / p.totalVotes) * 100) : 0;
          return `
            <button type="button" class="s-poll-opt ${o.votedByMe ? 'is-voted' : ''}" onclick="voteStudentPoll('${escHtml(p._id)}', '${escHtml(o.id)}')">
              <div class="s-poll-fill" style="width:${pct}%"></div>
              <span style="position:relative;">${o.votedByMe ? '✓ ' : ''}${escHtml(o.label)}</span>
              <span style="position:relative; font-size:12px; color:#475569;">${pct}%</span>
            </button>
          `;
        }).join('')}
      </div>
    `).join('');
  } catch {}
}

export async function voteStudentPoll(pollId, optionId, onOverviewRefresh) {
  const tok = getToken('student');
  if (!tok) return;
  await apiRequest(`/api/student/polls/${encodeURIComponent(pollId)}/vote`, {
    token: tok,
    authScope: 'student',
    method: 'POST',
    body: { optionId }
  });
  await loadStudentPolls(onOverviewRefresh);
}
