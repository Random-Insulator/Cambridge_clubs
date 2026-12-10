import { apiRequest, escHtml, fmtFileSize } from '/js/core/api-client.js';
import { appStore } from '/js/core/state.js';
import { showToast } from '/js/core/notifications.js';
import { openConfirmModal } from '/js/shared/components.js';

let activeChatChannel = 'group';
let activeChatEnrollment = '';
let directThreadCache = [];
let peerThreadCache = [];
let reportedMessagesCache = [];
let lastMentorFeedSig = '';
let lastPeerFeedSig = '';
let activeMsgSubtab = 'inbox';
let activePeerThreadId = '';
let pendingMentorFile = null;
let msgPollTimer = null;

function getClubKey() {
  return appStore.get().activeClub || localStorage.getItem('cc_clubId') || 'club';
}

function getMentorSeenMap() {
  try {
    return JSON.parse(localStorage.getItem(`cc_mentor_seen_${getClubKey()}`) || '{}');
  } catch { return {}; }
}

function markMentorThreadSeen(key, ts) {
  if (!key) return;
  const map = getMentorSeenMap();
  const stamp = ts || new Date().toISOString();
  if (!map[key] || stamp > map[key]) {
    map[key] = stamp;
    try { localStorage.setItem(`cc_mentor_seen_${getClubKey()}`, JSON.stringify(map)); } catch {}
  }
}

function formatShortChatTime(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const now = new Date();
  const sameDay = d.toDateString() === now.toDateString();
  return sameDay
    ? d.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })
    : d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
}

function isThreadUnread(key, lastAt, lastSenderRole) {
  if (!lastAt || lastSenderRole === 'mentor') return false;
  const seen = getMentorSeenMap()[key] || '';
  return !seen || lastAt > seen;
}

export function stopChatPolling() {
  if (msgPollTimer) {
    clearInterval(msgPollTimer);
    msgPollTimer = null;
  }
}

export function startChatPolling() {
  stopChatPolling();
  msgPollTimer = setInterval(() => loadActiveMessages(true), 5000);
}

export function switchMessageSubtab(subtab) {
  activeMsgSubtab = subtab === 'peer' ? 'peer' : subtab === 'reported' ? 'reported' : 'inbox';
  const inboxPane = document.getElementById('msgInboxPane');
  const peerPane = document.getElementById('msgPeerPane');
  const repPane = document.getElementById('msgReportedPane');
  const inboxBtn = document.getElementById('msgSubtabInbox');
  const peerBtn = document.getElementById('msgSubtabPeer');
  const repBtn = document.getElementById('msgSubtabReported');

  if (inboxPane) inboxPane.style.display = activeMsgSubtab === 'inbox' ? 'grid' : 'none';
  if (peerPane) peerPane.style.display = activeMsgSubtab === 'peer' ? 'grid' : 'none';
  if (repPane) repPane.style.display = activeMsgSubtab === 'reported' ? 'block' : 'none';
  if (inboxBtn) inboxBtn.classList.toggle('is-active', activeMsgSubtab === 'inbox');
  if (peerBtn) peerBtn.classList.toggle('is-active', activeMsgSubtab === 'peer');
  if (repBtn) repBtn.classList.toggle('is-active', activeMsgSubtab === 'reported');

  if (activeMsgSubtab === 'peer') {
    if (!activePeerThreadId) {
      peerThreadCache.forEach(pt => markMentorThreadSeen(`peer:${pt.threadId}`, pt.lastAt));
    }
    renderDirectSidebar();
    loadPeerOversightMessages();
  } else if (activeMsgSubtab === 'reported') {
    loadMentorReportedMessages();
  } else {
    renderDirectSidebar();
    loadActiveMessages();
  }
}

export async function loadMentorReportedMessages() {
  const listEl = document.getElementById('mentorReportedList');
  const countBadge = document.getElementById('reportedCountBadge');
  const repSubBtn = document.getElementById('msgSubtabReported');
  try {
    const d = await apiRequest('/api/mentor/reported-messages', { authScope: 'mentor', autoRedirectOn401: true });
    reportedMessagesCache = d.reports || [];
    const openCount = reportedMessagesCache.filter(r => r.status === 'open').length;
    if (countBadge) countBadge.textContent = String(reportedMessagesCache.length);
    if (repSubBtn) {
      repSubBtn.innerHTML = openCount > 0
        ? `Reported Messages <span class="tab-unread-badge">${openCount}</span>`
        : 'Reported Messages';
    }
    if (!listEl) return;
    if (!reportedMessagesCache.length) {
      listEl.innerHTML = '<div class="empty-state">No reported messages — student channels are clear.</div>';
      return;
    }
    listEl.innerHTML = reportedMessagesCache.map(r => {
      const chip = r.status === 'open'
        ? '<span class="task-chip high">Needs Review</span>'
        : `<span class="task-chip done">${escHtml(r.status)}</span>`;
      const peerLabel = r.channel === 'peer' && r.recipientName
        ? `${escHtml(r.senderName)} → ${escHtml(r.recipientName)}`
        : `${escHtml(r.senderName)} (#${escHtml(r.channel)})`;
      return `
        <div class="task-row" style="flex-direction:column;align-items:stretch;">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;">
            <div>
              <div class="task-title">${peerLabel}</div>
              <div class="task-meta-row">
                ${chip}
                <span class="task-chip">Reported by: ${escHtml(r.reportedByName || r.reportedById)}</span>
                <span class="task-chip">${escHtml(formatShortChatTime(r.createdAt))}</span>
              </div>
            </div>
            <div style="display:flex;gap:8px;flex-wrap:wrap;">
              ${r.status === 'open' ? `<button type="button" class="saas-btn-secondary" style="padding:5px 11px;font-size:0.78rem;" data-resolve-report="${escHtml(r.reportId)}" data-action="dismissed">Dismiss</button>` : ''}
              <button type="button" class="saas-btn-secondary" style="padding:5px 11px;font-size:0.78rem;color:#991B1B;border-color:#FECACA;" data-resolve-report="${escHtml(r.reportId)}" data-action="deleted">Remove Message</button>
            </div>
          </div>
          <div style="margin-top:8px;padding:10px 12px;border-radius:9px;background:#F8FAFC;border:1px solid #E2E8F0;font-size:0.86rem;color:#0F172A;">
            ${r.messageBody ? escHtml(r.messageBody) : '<em>[Attachment only]</em>'}
          </div>
          <div style="font-size:0.78rem;color:#8B1D2C;margin-top:5px;font-weight:600;">Reason: ${escHtml(r.reason || 'Flagged for safeguarding review')}</div>
        </div>
      `;
    }).join('');

    listEl.querySelectorAll('button[data-resolve-report]').forEach(btn => {
      btn.addEventListener('click', async () => {
        const id = btn.getAttribute('data-resolve-report');
        const action = btn.getAttribute('data-action');
        if (action === 'deleted') {
          const ok = await openConfirmModal({
            title: 'Remove offending message?',
            description: 'This permanently deletes the message from the student chat and records an audit entry.',
            confirmLabel: 'Remove Message',
            danger: true
          });
          if (!ok) return;
        }
        await apiRequest(`/api/mentor/reported-messages/${encodeURIComponent(id)}`, {
          authScope: 'mentor',
          method: 'PATCH',
          body: { status: action, deleteMessage: action === 'deleted' },
          autoRedirectOn401: true
        });
        showToast({ title: action === 'deleted' ? 'Message removed' : 'Report dismissed' });
        await loadMentorReportedMessages();
      });
    });
  } catch (err) {
    if (listEl) listEl.innerHTML = `<div class="empty-state">${escHtml(err.message)}</div>`;
  }
}

export async function loadMessagesInbox() {
  try {
    const [d, p, rep] = await Promise.all([
      apiRequest('/api/mentor/direct-threads', { authScope: 'mentor', autoRedirectOn401: true }).catch(() => null),
      apiRequest('/api/mentor/peer-threads', { authScope: 'mentor', autoRedirectOn401: true }).catch(() => null),
      apiRequest('/api/mentor/reported-messages', { authScope: 'mentor', autoRedirectOn401: true }).catch(() => null)
    ]);
    if (d) directThreadCache = d.threads || [];
    if (p) peerThreadCache = p.threads || [];
    if (rep) reportedMessagesCache = rep.reports || [];
  } catch {}
  renderDirectSidebar();
  const openRep = reportedMessagesCache.filter(r => r.status === 'open').length;
  const repSubBtn = document.getElementById('msgSubtabReported');
  if (repSubBtn) {
    repSubBtn.innerHTML = openRep > 0
      ? `Reported Messages <span class="tab-unread-badge">${openRep}</span>`
      : 'Reported Messages';
  }
  if (activeMsgSubtab === 'peer') {
    await loadPeerOversightMessages();
  } else if (activeMsgSubtab === 'reported') {
    await loadMentorReportedMessages();
  } else {
    await loadActiveMessages();
  }
}

export function renderDirectSidebar() {
  const container = document.getElementById('directThreadList');
  const peerContainer = document.getElementById('peerThreadList');
  if (!container) return;
  const allMembers = appStore.get().rosterCache || [];
  const threadMap = new Map(directThreadCache.map(t => [t.enrollmentNo, t]));
  const activeStudents = allMembers.filter(m => m.status !== 'revoked');
  document.getElementById('chanGroupBtn')?.classList.toggle('is-active', activeChatChannel === 'group');
  document.getElementById('chanPeerAllBtn')?.classList.toggle('is-active', !activePeerThreadId);

  const sortedStudents = [...activeStudents].sort((a, b) => {
    const ta = threadMap.get(a.enrollmentNo)?.lastAt || '';
    const tb = threadMap.get(b.enrollmentNo)?.lastAt || '';
    if (ta !== tb) return tb.localeCompare(ta);
    return String(a.name || a.enrollmentNo).localeCompare(String(b.name || b.enrollmentNo));
  });

  let inboxUnread = 0;
  let peerUnread = 0;

  container.innerHTML = sortedStudents.map(m => {
    const t = threadMap.get(m.enrollmentNo);
    const isAct = activeMsgSubtab === 'inbox' && activeChatChannel === 'direct' && activeChatEnrollment === m.enrollmentNo;
    const unread = !isAct && t && isThreadUnread(`direct:${m.enrollmentNo}`, t.lastAt, t.lastSenderRole);
    if (unread) inboxUnread += 1;
    const preview = t ? t.lastMessage : m.enrollmentNo;
    const timeLbl = t ? formatShortChatTime(t.lastAt) : '';
    return `
      <button type="button" class="inbox-chan-btn ${isAct ? 'is-active' : ''} ${unread ? 'is-unread' : ''}" onclick="selectMessageChannel('direct', '${escHtml(m.enrollmentNo)}')">
        <div class="inbox-chan-top">
          <span class="inbox-chan-name">${escHtml(m.name || m.enrollmentNo)}</span>
          ${timeLbl ? `<span class="inbox-chan-time">${escHtml(timeLbl)}</span>` : ''}
        </div>
        <div class="inbox-chan-bottom">
          <span class="inbox-chan-preview">${escHtml(preview)}</span>
          ${unread ? '<span class="inbox-unread-dot" title="Unread"></span>' : ''}
        </div>
      </button>
    `;
  }).join('') || '<div style="padding:12px 16px; font-size:0.8rem; color:#64748B;">No active students yet</div>';

  if (peerContainer) {
    const sortedPeers = [...peerThreadCache].sort((a, b) => String(b.lastAt || '').localeCompare(String(a.lastAt || '')));
    peerContainer.innerHTML = sortedPeers.map(pt => {
      const isAct = activeMsgSubtab === 'peer' && activePeerThreadId === pt.threadId;
      const unread = !isAct && isThreadUnread(`peer:${pt.threadId}`, pt.lastAt, 'student');
      if (unread) peerUnread += 1;
      const timeLbl = formatShortChatTime(pt.lastAt);
      return `
        <button type="button" class="inbox-chan-btn ${isAct ? 'is-active' : ''} ${unread ? 'is-unread' : ''}" onclick="selectPeerOversightThread('${escHtml(pt.threadId)}')">
          <div class="inbox-chan-top">
            <span class="inbox-chan-name">${escHtml(pt.label || 'Member Chat')}</span>
            ${timeLbl ? `<span class="inbox-chan-time">${escHtml(timeLbl)}</span>` : ''}
          </div>
          <div class="inbox-chan-bottom">
            <span class="inbox-chan-preview">${escHtml(pt.lastSenderName ? pt.lastSenderName + ': ' : '')}${escHtml(pt.lastMessage)}</span>
            ${unread ? '<span class="inbox-unread-dot" title="Unread"></span>' : ''}
          </div>
        </button>
      `;
    }).join('') || '<div style="padding:10px 16px; font-size:0.78rem; color:#64748B;">No student-to-student chats yet</div>';
  }

  const totalUnread = inboxUnread + peerUnread;
  appStore.set({ unreadCounts: { group: 0, direct: inboxUnread, peer: peerUnread, total: totalUnread } });

  const inboxSubBtn = document.getElementById('msgSubtabInbox');
  if (inboxSubBtn) {
    inboxSubBtn.innerHTML = inboxUnread > 0
      ? `Club &amp; Direct Messages <span class="tab-unread-badge">${inboxUnread}</span>`
      : 'Club &amp; Direct Messages';
  }
  const peerSubBtn = document.getElementById('msgSubtabPeer');
  if (peerSubBtn) {
    peerSubBtn.innerHTML = peerUnread > 0
      ? `Student-to-Student Messages <span class="tab-unread-badge">${peerUnread}</span>`
      : 'Student-to-Student Messages';
  }
  const tabBtn = document.getElementById('dashTabMessages');
  if (tabBtn) {
    tabBtn.innerHTML = totalUnread > 0
      ? `Messages <span class="tab-unread-badge">${totalUnread}</span>`
      : 'Messages';
  }
}

export function selectMessageChannel(channel, targetId) {
  const allMembers = appStore.get().rosterCache || [];
  activeChatChannel = channel === 'direct' ? 'direct' : 'group';
  activeChatEnrollment = targetId || '';
  if (activeChatChannel === 'direct' && activeChatEnrollment) {
    const t = directThreadCache.find(x => x.enrollmentNo === activeChatEnrollment);
    markMentorThreadSeen(`direct:${activeChatEnrollment}`, t?.lastAt);
  }
  const member = allMembers.find(m => m.enrollmentNo === activeChatEnrollment);
  document.getElementById('inboxActiveTitle').textContent = activeChatChannel === 'group'
    ? '# Club Group Chat'
    : `Direct · ${member?.name || activeChatEnrollment}`;
  document.getElementById('inboxActiveSub').textContent = activeChatChannel === 'group'
    ? 'Visible to all active members of your club'
    : `Private 1-on-1 conversation with ${activeChatEnrollment}`;
  document.getElementById('msgComposerInput').placeholder = activeChatChannel === 'group'
    ? 'Message everyone in your club...'
    : `Message ${member?.name || activeChatEnrollment} privately...`;
  renderDirectSidebar();
  loadActiveMessages();
}

export function selectPeerOversightThread(threadId) {
  activePeerThreadId = threadId || '';
  if (activePeerThreadId) {
    const pt = peerThreadCache.find(p => p.threadId === activePeerThreadId);
    markMentorThreadSeen(`peer:${activePeerThreadId}`, pt?.lastAt);
  } else {
    peerThreadCache.forEach(pt => markMentorThreadSeen(`peer:${pt.threadId}`, pt.lastAt));
  }
  const pt = peerThreadCache.find(p => p.threadId === activePeerThreadId);
  document.getElementById('peerActiveTitle').textContent = pt ? pt.label : 'All Member-to-Member Chats';
  document.getElementById('peerActiveSub').textContent = 'Broadcasted student messages · Students cannot delete these';
  renderDirectSidebar();
  loadPeerOversightMessages();
}

export function onMentorFileSelect(input) {
  const file = input.files && input.files[0];
  if (!file) return;
  if (file.size > 15 * 1024 * 1024) {
    showToast({ title: 'File too large', subtitle: 'Maximum file size is 15 MB.', isError: true });
    input.value = '';
    return;
  }
  pendingMentorFile = file;
  const prev = document.getElementById('mentorAttachPreview');
  const lbl = document.getElementById('mentorAttachPreviewLabel');
  if (lbl) lbl.textContent = `📎 ${file.name} (${fmtFileSize(file.size)})`;
  if (prev) prev.style.display = 'flex';
}

export function clearMentorAttachment() {
  pendingMentorFile = null;
  const fi = document.getElementById('mentorChatFileInput');
  const prev = document.getElementById('mentorAttachPreview');
  if (fi) fi.value = '';
  if (prev) prev.style.display = 'none';
}

function renderChatAttachment(att) {
  if (!att || !att.url) return '';
  const safeUrl = escHtml(att.url);
  const safeName = escHtml(att.name || 'Attachment');
  const sizeLbl = att.size ? fmtFileSize(att.size) : '';
  const isImg = String(att.mimeType || '').startsWith('image/');
  return `
    <div class="chat-att">
      ${isImg ? `<a href="${safeUrl}" target="_blank" rel="noopener"><img class="chat-att-img" src="${safeUrl}" alt="${safeName}" loading="lazy" /></a>` : ''}
      <a class="chat-att-file" href="${safeUrl}" download="${safeName}" target="_blank" rel="noopener">
        <span>📎 ${safeName}</span>
        ${sizeLbl ? `<span class="chat-att-size">(${escHtml(sizeLbl)})</span>` : ''}
      </a>
    </div>
  `;
}

export async function loadPeerOversightMessages(silent = false) {
  const feed = document.getElementById('peerFeed');
  if (!feed) return;
  try {
    const qs = activePeerThreadId
      ? `channel=peer&threadId=${encodeURIComponent(activePeerThreadId)}`
      : 'channel=peer';
    const d = await apiRequest(`/api/club-space/messages?${qs}`, { authScope: 'mentor', autoRedirectOn401: true });
    const msgs = d.messages || [];
    if (!msgs.length) {
      const emptySig = `peer|${activePeerThreadId}|empty`;
      if (silent && lastPeerFeedSig === emptySig) return;
      lastPeerFeedSig = emptySig;
      feed.innerHTML = '<div class="empty-state">No student-to-student messages recorded yet.</div>';
      return;
    }
    const sig = `peer|${activePeerThreadId}|${msgs.map(m => `${m._id}:${m.pinned ? 1 : 0}`).join(',')}`;
    if (silent && sig === lastPeerFeedSig) return;
    lastPeerFeedSig = sig;
    const wasNearBottom = feed.scrollHeight - feed.scrollTop - feed.clientHeight < 80;
    feed.innerHTML = msgs.map(m => {
      const badgeCls = (m.senderBadge || '').toLowerCase().replace(/\s+/g, '_');
      const timeStr = m.createdAt ? new Date(m.createdAt).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }) : '';
      const peerArrow = m.recipientName
        ? ` <span style="color:#64748B;">→</span> <strong>${escHtml(m.recipientName)}</strong>`
        : '';
      return `
        <div class="chat-msg-row">
          <div class="chat-msg-meta">
            <strong>${escHtml(m.senderName)}</strong>${peerArrow}
            <span class="chat-role-pill ${escHtml(badgeCls)}">${escHtml(m.senderBadge)}</span>
            <span>${escHtml(timeStr)}</span>
          </div>
          <div class="chat-bubble">${m.body ? escHtml(m.body) : ''}${renderChatAttachment(m.attachment)}</div>
          <div class="chat-msg-actions">
            <button type="button" class="chat-mini-btn" onclick="deleteChatMessage('${escHtml(m._id)}')">Delete</button>
          </div>
        </div>
      `;
    }).join('');
    if (!silent || wasNearBottom) feed.scrollTop = feed.scrollHeight;
  } catch (err) {
    if (!silent) feed.innerHTML = `<div class="empty-state">${escHtml(err.message)}</div>`;
  }
}

export async function loadActiveMessages(silent = false) {
  if (silent && activeMsgSubtab === 'peer') {
    return loadPeerOversightMessages(true);
  }
  const feed = document.getElementById('inboxFeed');
  const pinnedEl = document.getElementById('inboxPinnedBanner');
  if (!feed || !pinnedEl) return;
  try {
    const qs = activeChatChannel === 'direct'
      ? `channel=direct&enrollmentNo=${encodeURIComponent(activeChatEnrollment)}`
      : 'channel=group';
    const d = await apiRequest(`/api/club-space/messages?${qs}`, { authScope: 'mentor', autoRedirectOn401: true });
    const msgs = d.messages || [];

    const pinnedMsg = activeChatChannel === 'group' ? [...msgs].reverse().find(m => m.pinned) : null;
    if (pinnedMsg) {
      pinnedEl.style.display = 'flex';
      pinnedEl.innerHTML = `<strong>Pinned:</strong> <span>${escHtml(pinnedMsg.body)}</span>`;
    } else {
      pinnedEl.style.display = 'none';
    }

    if (!msgs.length) {
      const emptySig = `${activeChatChannel}|${activeChatEnrollment}|empty`;
      if (silent && lastMentorFeedSig === emptySig) return;
      lastMentorFeedSig = emptySig;
      feed.innerHTML = '<div class="empty-state">No messages yet. Start the conversation below.</div>';
      return;
    }
    const sig = `${activeChatChannel}|${activeChatEnrollment}|${msgs.map(m => `${m._id}:${m.pinned ? 1 : 0}`).join(',')}`;
    if (silent && sig === lastMentorFeedSig) return;
    lastMentorFeedSig = sig;
    const wasNearBottom = feed.scrollHeight - feed.scrollTop - feed.clientHeight < 80;
    feed.innerHTML = msgs.map(m => {
      const isMe = m.senderRole === 'mentor';
      const badgeCls = (m.senderBadge || '').toLowerCase().replace(/\s+/g, '_');
      const timeStr = m.createdAt ? new Date(m.createdAt).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }) : '';
      return `
        <div class="chat-msg-row ${isMe ? 'is-me' : ''}">
          <div class="chat-msg-meta">
            <strong>${escHtml(m.senderName)}</strong>
            <span class="chat-role-pill ${escHtml(badgeCls)}">${escHtml(m.senderBadge)}</span>
            <span>${escHtml(timeStr)}</span>
          </div>
          <div class="chat-bubble">${m.body ? escHtml(m.body) : ''}${renderChatAttachment(m.attachment)}</div>
          <div class="chat-msg-actions">
            ${activeChatChannel === 'group' ? `<button type="button" class="chat-mini-btn" onclick="togglePinMessage('${escHtml(m._id)}')">${m.pinned ? 'Unpin' : 'Pin'}</button>` : ''}
            <button type="button" class="chat-mini-btn" onclick="deleteChatMessage('${escHtml(m._id)}')">Delete</button>
          </div>
        </div>
      `;
    }).join('');
    if (!silent || wasNearBottom) feed.scrollTop = feed.scrollHeight;
  } catch (err) {
    if (!silent) feed.innerHTML = `<div class="empty-state">${escHtml(err.message)}</div>`;
  }
}

export async function togglePinMessage(id) {
  await apiRequest(`/api/mentor/messages/${encodeURIComponent(id)}/pin`, {
    authScope: 'mentor',
    method: 'PATCH',
    autoRedirectOn401: true
  });
  loadActiveMessages();
}

export async function deleteChatMessage(id) {
  const ok = await openConfirmModal({
    title: 'Delete message?',
    description: 'Remove this message from the chat history?',
    confirmLabel: 'Delete',
    danger: true
  });
  if (!ok) return;
  await apiRequest(`/api/mentor/messages/${encodeURIComponent(id)}`, {
    authScope: 'mentor',
    method: 'DELETE',
    autoRedirectOn401: true
  });
  loadMessagesInbox();
}

export function initMessagesModule() {
  document.getElementById('msgComposerForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const input = document.getElementById('msgComposerInput');
    const sendBtn = document.getElementById('mentorSendBtn');
    const body = input.value.trim();
    if (!body && !pendingMentorFile) return;

    const fileToSend = pendingMentorFile;
    input.value = '';
    clearMentorAttachment();
    if (sendBtn) sendBtn.disabled = true;

    try {
      let attachment = null;
      if (fileToSend) {
        const fd = new FormData();
        fd.append('file', fileToSend);
        const upData = await apiRequest('/api/club-space/upload', {
          authScope: 'mentor',
          method: 'POST',
          formData: fd,
          autoRedirectOn401: true
        });
        attachment = upData.attachment;
      }
      await apiRequest('/api/club-space/messages', {
        authScope: 'mentor',
        method: 'POST',
        body: {
          channel: activeChatChannel,
          threadEnrollmentNo: activeChatEnrollment,
          body,
          attachment
        },
        autoRedirectOn401: true
      });
      await loadMessagesInbox();
    } catch (err) {
      showToast({ title: 'Could not send message', subtitle: err.message, isError: true });
    } finally {
      if (sendBtn) sendBtn.disabled = false;
    }
  });
}
