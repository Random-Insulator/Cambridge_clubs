import { apiRequest, escHtml, fmtFileSize } from '/js/core/api-client.js';
import { getToken } from '/js/core/auth.js';
import { appStore } from '/js/core/state.js';
import { showToast } from '/js/core/notifications.js';
import { openConfirmModal } from '/js/shared/components.js';

let studentChatChannel = 'group';
let studentPeersCache = [];
let selectedPeerEnrollment = '';
let lastStudentFeedSig = '';
let pendingStudentFile = null;
let unreadCountsByThread = {};

function formatRole(role) {
  if (role === 'president') return 'President';
  if (role === 'vice_president') return 'Vice President';
  return 'Member';
}

function getStudentSeenKey() {
  const session = appStore.get().userProfile;
  if (!session) return 'cc_stu_seen_default';
  return `cc_stu_seen_${String(session.clubId || '').toLowerCase()}_${session.enrollmentNo}`;
}

function readStudentSeenMap() {
  try {
    return JSON.parse(localStorage.getItem(getStudentSeenKey()) || '{}') || {};
  } catch {
    return {};
  }
}

export function markStudentThreadSeen(threadKey, tsIso) {
  if (!threadKey) return;
  try {
    const map = readStudentSeenMap();
    const nextIso = tsIso || new Date().toISOString();
    if (!map[threadKey] || Date.parse(nextIso) >= Date.parse(map[threadKey])) {
      map[threadKey] = nextIso;
      localStorage.setItem(getStudentSeenKey(), JSON.stringify(map));
    }
    unreadCountsByThread[threadKey] = 0;
    applyStudentUnreadBadgesToDom();
  } catch {}
}

export function getThreadUnreadCount(key) {
  return unreadCountsByThread[key] || 0;
}

export function applyStudentUnreadBadgesToDom() {
  const grp = unreadCountsByThread.group || 0;
  const dir = unreadCountsByThread.direct || 0;
  let total = grp + dir;
  Object.entries(unreadCountsByThread).forEach(([k, v]) => {
    if (k.startsWith('peer|')) total += (v || 0);
  });
  appStore.set({ unreadCounts: { group: grp, direct: dir, peer: total - grp - dir, total } });

  const tabBadge = document.getElementById('sChatTabBadge');
  const grpBadge = document.getElementById('sChanGroupUnread');
  const dirBadge = document.getElementById('sChanDirectUnread');
  if (tabBadge) {
    tabBadge.textContent = String(total);
    tabBadge.style.display = total > 0 ? 'inline-flex' : 'none';
  }
  if (grpBadge) {
    grpBadge.textContent = String(grp);
    grpBadge.style.display = grp > 0 ? 'inline-flex' : 'none';
  }
  if (dirBadge) {
    dirBadge.textContent = String(dir);
    dirBadge.style.display = dir > 0 ? 'inline-flex' : 'none';
  }
}

export async function loadStudentOverviewChat(onOverviewRefresh) {
  const tok = getToken('student');
  if (!tok) return;
  try {
    const d = await apiRequest('/api/club-space/messages?channel=group', { token: tok, authScope: 'student' });
    appStore.set({ studentGroupMsgsCache: d.messages || [] });
    if (onOverviewRefresh) onOverviewRefresh();
  } catch {}
}

export async function loadStudentPeers() {
  const tok = getToken('student');
  if (!tok) return;
  try {
    const d = await apiRequest('/api/student/peers', { token: tok, authScope: 'student' });
    studentPeersCache = d.peers || [];
    renderStudentChatSidebar();
  } catch {}
}

export function renderStudentChatSidebar() {
  const grpBtn = document.getElementById('sChanGroup');
  const dirBtn = document.getElementById('sChanDirect');
  const peerList = document.getElementById('sPeerThreadList');
  if (grpBtn) grpBtn.classList.toggle('is-active', studentChatChannel === 'group');
  if (dirBtn) dirBtn.classList.toggle('is-active', studentChatChannel === 'direct');
  if (!peerList) return;
  if (!studentPeersCache.length) {
    peerList.innerHTML = '<div style="padding:10px 16px; font-size:0.78rem; color:#64748B;">No other active members yet</div>';
    return;
  }
  peerList.innerHTML = studentPeersCache.map(p => {
    const isAct = studentChatChannel === 'peer' && selectedPeerEnrollment === p.enrollmentNo;
    const roleLbl = p.memberRole && p.memberRole !== 'member' ? formatRole(p.memberRole) : (p.enrollmentNo || 'Member');
    const unreadN = getThreadUnreadCount(`peer|${p.enrollmentNo}`);
    return `
      <button type="button" class="s-inbox-chan-btn ${isAct ? 'is-active' : ''}" onclick="selectStudentChatChannel('peer', '${escHtml(p.enrollmentNo)}')">
        <span class="s-inbox-chan-name" style="display:flex;align-items:center;justify-content:space-between;gap:6px;">${escHtml(p.name)}${unreadN > 0 ? `<span class="cc-unread-pill">${unreadN}</span>` : ''}</span>
        <span class="s-inbox-chan-preview">${escHtml(roleLbl)}</span>
      </button>
    `;
  }).join('');
}

export async function selectStudentChatChannel(ch, peerEnroll) {
  studentChatChannel = ch;
  selectedPeerEnrollment = peerEnroll || '';
  const titleEl = document.getElementById('sInboxActiveTitle');
  const subEl = document.getElementById('sInboxActiveSub');
  const inputEl = document.getElementById('sChatInput');
  const peerBanner = document.getElementById('sPeerSafetyBanner');
  if (peerBanner) peerBanner.style.display = ch === 'peer' ? 'flex' : 'none';

  if (ch === 'group') {
    if (titleEl) titleEl.textContent = '# Club Group Chat';
    if (subEl) subEl.textContent = 'Visible to all active members of your club';
    if (inputEl) inputEl.placeholder = 'Write a message to your club...';
  } else if (ch === 'direct') {
    if (titleEl) titleEl.textContent = 'Message Mentor';
    if (subEl) subEl.textContent = 'Private 1-on-1 conversation with your club mentor';
    if (inputEl) inputEl.placeholder = 'Send a private message to your club mentor...';
  } else {
    const peer = studentPeersCache.find(p => p.enrollmentNo === selectedPeerEnrollment);
    if (titleEl) titleEl.textContent = peer ? peer.name : 'Member Chat';
    if (subEl) subEl.textContent = peer ? `Direct message with ${peer.name}` : 'Select a club member';
    if (inputEl) inputEl.placeholder = peer ? `Message ${peer.name}...` : 'Write a message to this member...';
  }
  renderStudentChatSidebar();
  await loadStudentMessages();
}

export function onStudentFileSelect(input) {
  const file = input.files && input.files[0];
  if (!file) return;
  if (file.size > 15 * 1024 * 1024) {
    showToast({ title: 'File too large', subtitle: 'Maximum file size is 15 MB.', isError: true });
    input.value = '';
    return;
  }
  pendingStudentFile = file;
  const prev = document.getElementById('sAttachPreview');
  const lbl = document.getElementById('sAttachPreviewLabel');
  if (lbl) lbl.textContent = `📎 ${file.name} (${fmtFileSize(file.size)})`;
  if (prev) prev.style.display = 'flex';
}

export function clearStudentAttachment() {
  pendingStudentFile = null;
  const fi = document.getElementById('sChatFileInput');
  const prev = document.getElementById('sAttachPreview');
  if (fi) fi.value = '';
  if (prev) prev.style.display = 'none';
}

function renderStudentAttachment(att) {
  if (!att || !att.url) return '';
  const safeUrl = escHtml(att.url);
  const safeName = escHtml(att.name || 'Attachment');
  const sizeLbl = att.size ? fmtFileSize(att.size) : '';
  const isImg = String(att.mimeType || '').startsWith('image/');
  return `
    <div class="s-msg-att">
      ${isImg ? `<a href="${safeUrl}" target="_blank" rel="noopener"><img class="s-msg-att-img" src="${safeUrl}" alt="${safeName}" loading="lazy" /></a>` : ''}
      <a class="s-msg-att-file" href="${safeUrl}" download="${safeName}" target="_blank" rel="noopener">
        <span>📎 ${safeName}</span>
        ${sizeLbl ? `<span class="s-msg-att-size">(${escHtml(sizeLbl)})</span>` : ''}
      </a>
    </div>
  `;
}

export async function loadStudentMessages(silent = false) {
  const tok = getToken('student');
  const session = appStore.get().userProfile;
  const feed = document.getElementById('sChatFeed');
  const pinned = document.getElementById('sChatPinned');
  if (!tok || !feed) return;
  try {
    if (studentChatChannel === 'peer' && !selectedPeerEnrollment) {
      pinned.style.display = 'none';
      feed.innerHTML = '<div style="padding:24px; text-align:center; color:#64748b; font-size:13px;">Select a club member above to start messaging.</div>';
      return;
    }
    const qs = studentChatChannel === 'peer'
      ? `channel=peer&peerEnrollmentNo=${encodeURIComponent(selectedPeerEnrollment)}`
      : `channel=${studentChatChannel}`;
    const d = await apiRequest(`/api/club-space/messages?${qs}`, { token: tok, authScope: 'student' });
    const msgs = d.messages || [];
    const threadKey = studentChatChannel === 'peer' ? `peer|${selectedPeerEnrollment}` : studentChatChannel;
    const latestTs = msgs.length ? msgs[msgs.length - 1].createdAt : new Date().toISOString();
    markStudentThreadSeen(threadKey, latestTs);

    const pinnedMsg = studentChatChannel === 'group' ? [...msgs].reverse().find(m => m.pinned) : null;
    if (pinnedMsg) {
      pinned.style.display = 'block';
      pinned.innerHTML = `<strong>Pinned:</strong> ${escHtml(pinnedMsg.body)}`;
    } else {
      pinned.style.display = 'none';
    }

    if (!msgs.length) {
      const emptySig = `${studentChatChannel}|${selectedPeerEnrollment}|empty`;
      if (silent && lastStudentFeedSig === emptySig) return;
      lastStudentFeedSig = emptySig;
      const emptyMsg = studentChatChannel === 'group'
        ? 'No group messages yet.'
        : studentChatChannel === 'direct'
          ? 'Start a direct conversation with your club mentor.'
          : 'No messages with this member yet. Say hello!';
      feed.innerHTML = `<div style="padding:24px; text-align:center; color:#64748b; font-size:13px;">${emptyMsg}</div>`;
      return;
    }
    const sig = `${studentChatChannel}|${selectedPeerEnrollment}|${msgs.map(m => `${m._id}:${m.pinned ? 1 : 0}:${m.reported ? 1 : 0}`).join(',')}`;
    if (silent && sig === lastStudentFeedSig) return;
    lastStudentFeedSig = sig;
    const nearBottom = feed.scrollHeight - feed.scrollTop - feed.clientHeight < 80;
    feed.innerHTML = msgs.map(m => {
      const isMe = session && m.senderId === session.enrollmentNo;
      const timeStr = m.createdAt ? new Date(m.createdAt).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }) : '';
      const reportControl = !isMe
        ? (m.reported
            ? '<span style="font-size:0.68rem;color:#991B1B;font-weight:700;margin-left:6px;">Reported</span>'
            : `<button type="button" onclick="reportStudentMessage('${escHtml(m._id)}')" style="margin-left:6px;background:none;border:none;color:#64748B;font-size:0.7rem;font-weight:700;cursor:pointer;text-decoration:underline;padding:0;" title="Report message for safeguarding review">Report</button>`)
        : '';
      return `
        <div class="s-msg ${isMe ? 'is-me' : ''}">
          <div class="s-msg-meta">
            <strong>${escHtml(m.senderName)}</strong>
            <span class="s-msg-badge ${m.senderRole === 'mentor' ? 'mentor' : ''}">${escHtml(m.senderBadge)}</span>
            <span>${escHtml(timeStr)}</span>
            ${reportControl}
          </div>
          <div class="s-msg-bubble">${m.body ? escHtml(m.body) : ''}${renderStudentAttachment(m.attachment)}</div>
        </div>
      `;
    }).join('');
    if (!silent || nearBottom) feed.scrollTop = feed.scrollHeight;
  } catch {}
}

export async function reportStudentMessage(messageId) {
  const tok = getToken('student');
  if (!tok || !messageId) return;
  const ok = await openConfirmModal({
    title: 'Report message to Mentor & Admin?',
    description: 'This flags the message in the safeguarding moderation queue so an authorised mentor or administrator can review it.',
    confirmLabel: 'Report Message',
    danger: true
  });
  if (!ok) return;
  try {
    await apiRequest(`/api/club-space/messages/${encodeURIComponent(messageId)}/report`, {
      token: tok,
      authScope: 'student',
      method: 'POST',
      body: { reason: 'Reported by student from club chat for safeguarding review.' }
    });
    showToast({ title: 'Message reported', subtitle: 'Your club mentor and administrator have been notified.' });
    lastStudentFeedSig = '';
    await loadStudentMessages();
  } catch (err) {
    showToast({ title: 'Could not report message', subtitle: err.message, isError: true });
  }
}

export async function refreshStudentChatUnreads() {
  const tok = getToken('student');
  const session = appStore.get().userProfile;
  if (!tok || !session) return;
  const seenMap = readStudentSeenMap();
  const myId = session.enrollmentNo;
  try {
    const [gd, dd, pd] = await Promise.all([
      apiRequest('/api/club-space/messages?channel=group', { token: tok, authScope: 'student' }).catch(() => null),
      apiRequest('/api/club-space/messages?channel=direct', { token: tok, authScope: 'student' }).catch(() => null),
      apiRequest('/api/student/peers', { token: tok, authScope: 'student' }).catch(() => null)
    ]);
    const nextCounts = { group: 0, direct: 0 };
    const countUnread = (msgs, key) => {
      const seenAt = seenMap[key] ? Date.parse(seenMap[key]) : 0;
      return (msgs || []).filter(m => m.senderId !== myId && Date.parse(m.createdAt || 0) > seenAt).length;
    };
    if (gd) nextCounts.group = countUnread(gd.messages, 'group');
    if (dd) nextCounts.direct = countUnread(dd.messages, 'direct');
    if (pd) {
      const peers = pd.peers || [];
      studentPeersCache = peers;
      await Promise.all(peers.slice(0, 15).map(async p => {
        const pKey = `peer|${p.enrollmentNo}`;
        const pData = await apiRequest(`/api/club-space/messages?channel=peer&peerEnrollmentNo=${encodeURIComponent(p.enrollmentNo)}`, { token: tok, authScope: 'student' }).catch(() => null);
        if (pData) nextCounts[pKey] = countUnread(pData.messages || [], pKey);
      }));
    }
    unreadCountsByThread = nextCounts;
    applyStudentUnreadBadgesToDom();
    renderStudentChatSidebar();
  } catch {}
}

export function initStudentChatForm() {
  const form = document.getElementById('sChatForm');
  if (!form) return;
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const tok = getToken('student');
    const input = document.getElementById('sChatInput');
    const sendBtn = document.getElementById('sChatSendBtn');
    const body = input.value.trim();
    if (!tok || (!body && !pendingStudentFile)) return;
    if (studentChatChannel === 'peer' && !selectedPeerEnrollment) return;

    const fileToSend = pendingStudentFile;
    input.value = '';
    clearStudentAttachment();
    if (sendBtn) sendBtn.disabled = true;

    try {
      let attachment = null;
      if (fileToSend) {
        const fd = new FormData();
        fd.append('file', fileToSend);
        const upData = await apiRequest('/api/club-space/upload', { token: tok, authScope: 'student', method: 'POST', formData: fd });
        attachment = upData.attachment;
      }
      await apiRequest('/api/club-space/messages', {
        token: tok,
        authScope: 'student',
        method: 'POST',
        body: {
          channel: studentChatChannel,
          recipientEnrollmentNo: studentChatChannel === 'peer' ? selectedPeerEnrollment : undefined,
          body,
          attachment
        }
      });
      await loadStudentMessages();
    } catch (err) {
      showToast({ title: 'Could not send message', subtitle: err.message || 'Send failed', isError: true });
    } finally {
      if (sendBtn) sendBtn.disabled = false;
    }
  });
}
