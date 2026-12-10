import { apiRequest, escHtml } from '/js/core/api-client.js';
import { appStore, moduleCallbacks } from '/js/core/state.js';
import { showToast } from '/js/core/notifications.js';
import {
  openConfirmModal, enhanceCustomSelect, syncCustomSelect, registerEscClose,
  renderCompetencyPillsHtml, getSelectedCompetencies, setSelectedCompetencies
} from '/js/shared/components.js';

export function openTaskDrawer() {
  const sel = document.getElementById('taskAssignSelect');
  const allMembers = appStore.get().rosterCache || [];
  sel.innerHTML = '<option value="all">All Club Members</option>' + allMembers
    .filter(m => m.status !== 'revoked')
    .map(m => `<option value="${escHtml(m.enrollmentNo)}">${escHtml(m.name ? `${m.name} (${m.enrollmentNo})` : m.enrollmentNo)}</option>`)
    .join('');
  if (!sel._ccEnhanced) enhanceCustomSelect(sel, { variant: 'default' });
  else syncCustomSelect(sel);
  const err = document.getElementById('taskDrawerError');
  if (err) err.className = 'status-msg';
  document.getElementById('assignTaskDrawerBackdrop')?.classList.add('open');
  document.getElementById('assignTaskDrawer')?.classList.add('open');
}

export function closeTaskDrawer() {
  document.getElementById('assignTaskDrawerBackdrop')?.classList.remove('open');
  document.getElementById('assignTaskDrawer')?.classList.remove('open');
}

export function openPollDrawer() {
  const err = document.getElementById('pollDrawerError');
  if (err) err.className = 'status-msg';
  document.getElementById('createPollDrawerBackdrop')?.classList.add('open');
  document.getElementById('createPollDrawer')?.classList.add('open');
}

export function closePollDrawer() {
  document.getElementById('createPollDrawerBackdrop')?.classList.remove('open');
  document.getElementById('createPollDrawer')?.classList.remove('open');
}

export async function loadTasks() {
  const body = document.getElementById('taskListBody');
  if (!body) return;
  try {
    const d = await apiRequest('/api/club-space/tasks', { authScope: 'mentor', autoRedirectOn401: true });
    const tasks = d.tasks || [];
    appStore.set({ tasksCache: tasks });
    if (moduleCallbacks.renderMentorOverview) moduleCallbacks.renderMentorOverview();
    const badge = document.getElementById('taskCountBadge');
    if (badge) badge.textContent = `${tasks.length} task${tasks.length === 1 ? '' : 's'}`;
    if (!tasks.length) {
      body.innerHTML = '<div class="empty-state">No tasks assigned yet. Click "+ Assign Task" to get started.</div>';
      return;
    }
    body.innerHTML = tasks.map(t => {
      const doneBy = Array.isArray(t.completedBy) ? t.completedBy : [];
      const progLabel = t.assignedTo === 'all'
        ? `${t.completedCount || 0} / ${t.totalActiveMembers || 0} completed`
        : (t.status === 'done' ? 'Completed' : t.status === 'in_progress' ? 'In Progress' : 'To Do');
      const statusCls = t.status === 'done' ? 'done' : t.status === 'in_progress' ? 'prog' : '';
      const subsHtml = doneBy.length ? `
        <div style="margin-top:8px; display:flex; flex-direction:column; gap:5px;">
          ${doneBy.slice(0, 4).map(c => `
            <div class="cc-brief-note" style="margin-top:0;">
              <strong>${escHtml(c.name || c.enrollmentNo)}</strong> submitted${c.note ? `: ${escHtml(c.note)}` : ' completion'}
            </div>
          `).join('')}
        </div>
      ` : '';
      return `
        <div class="task-row">
          <div style="min-width:0; flex:1;">
            <div class="task-title">${escHtml(t.title)}</div>
            ${t.description ? `<div class="task-desc">${escHtml(t.description)}</div>` : ''}
            <div class="task-meta-row">
              <span class="task-chip">Assigned: ${escHtml(t.assignedToName || 'All Members')}</span>
              ${t.priority === 'high' ? '<span class="task-chip high">High Priority</span>' : ''}
              ${t.dueDate ? `<span class="task-chip">Due: ${escHtml(t.dueDate)}</span>` : ''}
              <span class="task-chip ${statusCls}">${escHtml(progLabel)}</span>
            </div>
            ${renderCompetencyPillsHtml(t.competencyTags, t.sewaHours)}
            ${subsHtml}
          </div>
          <div style="display:flex; gap:8px; align-items:center;">
            <button type="button" class="saas-btn-secondary" style="padding:5px 10px; font-size:0.74rem;" data-edit-task-meta="${escHtml(t._id)}">Tag PARAKH</button>
            <button type="button" class="saas-btn-secondary" style="padding:5px 10px; font-size:0.76rem;" onclick="toggleMentorTaskDone('${escHtml(t._id)}', '${t.status === 'done' ? 'todo' : 'done'}')">
              ${t.status === 'done' ? 'Reopen' : 'Mark Done'}
            </button>
            <button type="button" class="delete-btn" title="Delete task" onclick="deleteMentorTask('${escHtml(t._id)}')">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14H6L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/></svg>
            </button>
          </div>
        </div>
      `;
    }).join('');
    body.querySelectorAll('button[data-edit-task-meta]').forEach(btn => {
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-edit-task-meta');
        const tk = tasks.find(x => String(x._id) === String(id));
        if (tk && window.openEditEntityMetaDrawer) {
          window.openEditEntityMetaDrawer('task', tk._id, tk.title, tk.competencyTags || [], tk.sewaHours || 0);
        }
      });
    });
  } catch (err) {
    body.innerHTML = `<div class="empty-state">${escHtml(err.message)}</div>`;
  }
}

export async function toggleMentorTaskDone(id, nextStatus) {
  await apiRequest(`/api/club-space/tasks/${encodeURIComponent(id)}`, {
    authScope: 'mentor',
    method: 'PATCH',
    body: { status: nextStatus },
    autoRedirectOn401: true
  });
  loadTasks();
}

export async function deleteMentorTask(id) {
  const ok = await openConfirmModal({
    title: 'Delete this task?',
    description: 'This task will be removed from all assigned students.',
    confirmLabel: 'Delete Task',
    danger: true
  });
  if (!ok) return;
  await apiRequest(`/api/mentor/tasks/${encodeURIComponent(id)}`, {
    authScope: 'mentor',
    method: 'DELETE',
    autoRedirectOn401: true
  });
  loadTasks();
  showToast({ title: 'Task removed' });
}

export async function loadPolls() {
  const body = document.getElementById('pollListBody');
  if (!body) return;
  try {
    const d = await apiRequest('/api/club-space/polls', { authScope: 'mentor', autoRedirectOn401: true });
    const polls = d.polls || [];
    appStore.set({ pollsCache: polls });
    if (moduleCallbacks.renderMentorOverview) moduleCallbacks.renderMentorOverview();
    const badge = document.getElementById('pollCountBadge');
    if (badge) badge.textContent = `${polls.length} poll${polls.length === 1 ? '' : 's'}`;
    if (!polls.length) {
      body.innerHTML = '<div class="empty-state">No polls created yet.</div>';
      return;
    }
    body.innerHTML = polls.map(p => `
      <div class="poll-card">
        <div style="display:flex; justify-content:space-between; align-items:center; gap:10px;">
          <div>
            <div class="task-title">${escHtml(p.question)}</div>
            <div class="saas-subtitle">${p.totalVotes} total vote${p.totalVotes === 1 ? '' : 's'}</div>
          </div>
          <button type="button" class="delete-btn" title="Delete poll" onclick="deleteMentorPoll('${escHtml(p._id)}')">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14H6L5 6"/></svg>
          </button>
        </div>
        ${(p.options || []).map(o => {
          const pct = p.totalVotes ? Math.round((o.voteCount / p.totalVotes) * 100) : 0;
          return `
            <div class="poll-bar-wrap">
              <div class="poll-bar-fill" style="width:${pct}%"></div>
              <span style="position:relative;">${escHtml(o.label)}</span>
              <span style="position:relative; font-weight:600; color:#475569;">${o.voteCount} (${pct}%)</span>
            </div>
          `;
        }).join('')}
      </div>
    `).join('');
  } catch (err) {
    body.innerHTML = `<div class="empty-state">${escHtml(err.message)}</div>`;
  }
}

export async function deleteMentorPoll(id) {
  const ok = await openConfirmModal({
    title: 'Delete poll?',
    description: 'Remove this poll and its votes?',
    confirmLabel: 'Delete Poll',
    danger: true
  });
  if (!ok) return;
  await apiRequest(`/api/mentor/polls/${encodeURIComponent(id)}`, {
    authScope: 'mentor',
    method: 'DELETE',
    autoRedirectOn401: true
  });
  loadPolls();
}

export function initTasksModule() {
  document.getElementById('openAssignTaskBtn')?.addEventListener('click', openTaskDrawer);
  document.getElementById('closeTaskDrawerBtn')?.addEventListener('click', closeTaskDrawer);
  document.getElementById('cancelTaskDrawerBtn')?.addEventListener('click', closeTaskDrawer);
  document.getElementById('assignTaskDrawerBackdrop')?.addEventListener('click', closeTaskDrawer);

  document.getElementById('openCreatePollBtn')?.addEventListener('click', openPollDrawer);
  document.getElementById('closePollDrawerBtn')?.addEventListener('click', closePollDrawer);
  document.getElementById('cancelPollDrawerBtn')?.addEventListener('click', closePollDrawer);
  document.getElementById('createPollDrawerBackdrop')?.addEventListener('click', closePollDrawer);

  registerEscClose(closeTaskDrawer);
  registerEscClose(closePollDrawer);

  document.getElementById('assignTaskForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const err = document.getElementById('taskDrawerError');
    err.className = 'status-msg';
    try {
      const d = await apiRequest('/api/mentor/tasks', {
        authScope: 'mentor',
        method: 'POST',
        body: {
          title: document.getElementById('taskTitleInput').value,
          assignedTo: document.getElementById('taskAssignSelect').value,
          dueDate: document.getElementById('taskDueInput').value,
          priority: document.getElementById('taskPrioritySelect').value,
          description: document.getElementById('taskDescInput').value,
          competencyTags: getSelectedCompetencies('taskCompPicker'),
          sewaHours: Number(document.getElementById('taskSewaInput')?.value || 0)
        },
        autoRedirectOn401: true
      });
      e.target.reset();
      setSelectedCompetencies('taskCompPicker', []);
      if (moduleCallbacks.taskDuePickerCtrl) moduleCallbacks.taskDuePickerCtrl.setValue('');
      syncCustomSelect(document.getElementById('taskPrioritySelect'));
      closeTaskDrawer();
      loadTasks();
      showToast({ title: 'Task assigned', subtitle: d.message || '' });
    } catch (ex) {
      err.textContent = ex.message;
      err.className = 'status-msg error';
    }
  });

  document.getElementById('createPollForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const err = document.getElementById('pollDrawerError');
    err.className = 'status-msg';
    try {
      const options = [
        document.getElementById('pollOpt1').value,
        document.getElementById('pollOpt2').value,
        document.getElementById('pollOpt3').value
      ].filter(Boolean);
      await apiRequest('/api/mentor/polls', {
        authScope: 'mentor',
        method: 'POST',
        body: { question: document.getElementById('pollQuestionInput').value, options },
        autoRedirectOn401: true
      });
      e.target.reset();
      closePollDrawer();
      loadPolls();
      showToast({ title: 'Poll published' });
    } catch (ex) {
      err.textContent = ex.message;
      err.className = 'status-msg error';
    }
  });
}
