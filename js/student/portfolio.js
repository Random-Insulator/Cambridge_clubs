import { apiRequest, escHtml } from '/js/core/api-client.js';
import { getToken } from '/js/core/auth.js';
import { appStore } from '/js/core/state.js';
import { showToast } from '/js/core/notifications.js';

function fmtRole(role) {
  if (role === 'president') return 'Club President';
  if (role === 'vice_president') return 'Vice President';
  return 'Member';
}

function wrapCanvasText(ctx, text, x, maxWidth, startY, lineHeight, maxLines = 4) {
  const words = String(text || '').trim().split(/\s+/).filter(Boolean);
  const lines = [];
  let line = '';
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = word;
      if (lines.length >= maxLines) break;
    } else {
      line = test;
    }
  }
  if (line && lines.length < maxLines) lines.push(line);
  let y = startY;
  lines.forEach(l => {
    ctx.fillText(l, x, y);
    y += lineHeight;
  });
  return y;
}

export function generateStatusCardPng(opts = {}) {
  const st = appStore.get();
  const pf = st.studentPortfolioCache || {};
  const profile = pf.profile || st.userProfile || {};
  const topBadge = (pf.badges && pf.badges[0]) || (st.studentBadgesCache && st.studentBadgesCache[0]) || null;

  const badgeTitle = String(opts.badgeTitle || topBadge?.title || 'Active Co-Curricular Scholar').trim();
  const clubLabel = String(opts.clubName || topBadge?.clubName || profile.clubInfo?.name || profile.clubId || 'Cambridge Club').trim();
  const displayName = String(opts.studentName || profile.name || profile.studentName || profile.enrollmentNo || 'CCWS Student').trim();
  const houseLabel = String(opts.house || profile.house || '').trim();
  const rawDate = opts.issueDate || topBadge?.awardedAt || new Date().toISOString();
  const issueDate = new Date(rawDate).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
  const note = String(opts.note || topBadge?.note || 'NEP 2020 Holistic Co-Curricular Recognition').trim();

  const W = 1080;
  const H = 1920;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');

  // Oxford Navy Deep Backdrop
  const bg = ctx.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, '#13202E');
  bg.addColorStop(0.55, '#1B2A3A');
  bg.addColorStop(1, '#261420');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Decorative soft radial glow behind centrepiece
  const rad = ctx.createRadialGradient(W / 2, 740, 40, W / 2, 740, 520);
  rad.addColorStop(0, 'rgba(212, 175, 55, 0.22)');
  rad.addColorStop(0.55, 'rgba(139, 29, 44, 0.14)');
  rad.addColorStop(1, 'rgba(27, 42, 58, 0)');
  ctx.fillStyle = rad;
  ctx.fillRect(0, 0, W, H);

  // Outer Gold Double Frame
  ctx.strokeStyle = '#D4AF37';
  ctx.lineWidth = 6;
  ctx.strokeRect(48, 48, W - 96, H - 96);
  ctx.lineWidth = 2;
  ctx.strokeStyle = 'rgba(212, 175, 55, 0.45)';
  ctx.strokeRect(68, 68, W - 136, H - 136);

  // Regal Crimson Header Band
  ctx.fillStyle = '#8B1D2C';
  ctx.fillRect(110, 120, W - 220, 108);
  ctx.strokeStyle = '#D4AF37';
  ctx.lineWidth = 3;
  ctx.strokeRect(110, 120, W - 220, 108);

  ctx.textAlign = 'center';
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '700 28px "Plus Jakarta Sans", Arial, sans-serif';
  ctx.fillText('CAMBRIDGE COURT WORLD SCHOOL', W / 2, 172);
  ctx.fillStyle = '#FDE68A';
  ctx.font = '600 21px "Plus Jakarta Sans", Arial, sans-serif';
  ctx.fillText('CAMBRIDGECLUBS · NEP 2020 HONOR RECORD', W / 2, 208);

  // Geometric Crest Emblem
  ctx.save();
  ctx.translate(W / 2, 415);
  ctx.beginPath();
  ctx.arc(0, 0, 118, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(212, 175, 55, 0.12)';
  ctx.fill();
  ctx.lineWidth = 5;
  ctx.strokeStyle = '#D4AF37';
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(0, 0, 92, 0, Math.PI * 2);
  ctx.fillStyle = '#8B1D2C';
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = '#FDE68A';
  ctx.stroke();

  ctx.fillStyle = '#FDE68A';
  ctx.font = '700 84px Georgia, serif';
  ctx.fillText('★', 0, 28);
  ctx.restore();

  // Ribbon Label
  ctx.fillStyle = '#D4AF37';
  ctx.font = '800 26px "Plus Jakarta Sans", Arial, sans-serif';
  ctx.fillText('ACHIEVEMENT & BADGE AWARD', W / 2, 620);

  // Badge Title (Main Focal Point)
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '700 66px Georgia, serif';
  const afterTitleY = wrapCanvasText(ctx, badgeTitle, W / 2, W - 210, 725, 82, 3);

  // Gold Divider
  ctx.strokeStyle = '#D4AF37';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(W / 2 - 140, afterTitleY + 18);
  ctx.lineTo(W / 2 + 140, afterTitleY + 18);
  ctx.stroke();

  // Presented To Block
  ctx.fillStyle = '#CBD5E1';
  ctx.font = '600 26px "Plus Jakarta Sans", Arial, sans-serif';
  ctx.fillText('PROUDLY AWARDED TO', W / 2, afterTitleY + 94);

  ctx.fillStyle = '#FDE68A';
  ctx.font = '700 54px Georgia, serif';
  const afterNameY = wrapCanvasText(ctx, displayName, W / 2, W - 200, afterNameYStart(afterTitleY + 162), 68, 2);

  // Club & House Card Box
  const boxY = Math.max(afterNameY + 46, 1180);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
  ctx.strokeStyle = 'rgba(212, 175, 55, 0.55)';
  ctx.lineWidth = 2;
  ctx.fillRect(140, boxY, W - 280, 210);
  ctx.strokeRect(140, boxY, W - 280, 210);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '700 38px "Plus Jakarta Sans", Arial, sans-serif';
  ctx.fillText(`${clubLabel.replace(/\s+Club$/i, '')} Club`, W / 2, boxY + 76);

  ctx.fillStyle = '#E2E8F0';
  ctx.font = '500 25px "Plus Jakarta Sans", Arial, sans-serif';
  const subMeta = [houseLabel ? `${houseLabel} House` : null, `Issued ${issueDate}`].filter(Boolean).join('  ·  ');
  ctx.fillText(subMeta, W / 2, boxY + 132);

  ctx.fillStyle = '#94A3B8';
  ctx.font = 'italic 22px Georgia, serif';
  wrapCanvasText(ctx, note, W / 2, W - 340, boxY + 178, 30, 1);

  // Footer Signature
  ctx.fillStyle = '#D4AF37';
  ctx.font = '700 24px "Plus Jakarta Sans", Arial, sans-serif';
  ctx.fillText('VERIFIED STUDENT ACHIEVEMENT · 9:16 STATUS CARD', W / 2, H - 140);
  ctx.fillStyle = '#94A3B8';
  ctx.font = '500 20px "Plus Jakarta Sans", Arial, sans-serif';
  const schoolBrand = (typeof globalThis !== 'undefined' && globalThis.__ccSchoolBranding?.schoolName) || 'ABC School';
  ctx.fillText(`${schoolBrand} · Co-Curricular Portal`, W / 2, H - 100);

  const dataUrl = canvas.toDataURL('image/png');
  window.__lastStatusCardMeta = { width: W, height: H, badgeTitle, clubLabel, displayName, dataUrl };

  const previewBox = document.getElementById('statusCardPreviewBox');
  if (previewBox) {
    previewBox.style.display = 'block';
    previewBox.innerHTML = `
      <div style="display:flex;align-items:center;justify-content:space-between;gap:14px;flex-wrap:wrap;">
        <div style="display:flex;align-items:center;gap:14px;">
          <img src="${dataUrl}" alt="9:16 Achievement Status Card Preview" style="width:72px;height:128px;object-fit:cover;border-radius:10px;border:2px solid #D4AF37;box-shadow:0 6px 16px rgba(27,42,58,0.18);" />
          <div>
            <div style="font-weight:800;color:#1B2A3A;font-size:0.95rem;">9:16 Status Card Ready (1080×1920 PNG)</div>
            <div style="font-size:0.8rem;color:#475569;margin-top:2px;">${escHtml(badgeTitle)} &middot; ${escHtml(clubLabel)}</div>
          </div>
        </div>
        <div style="display:flex;gap:8px;align-items:center;">
          <a id="statusCardDownloadLink" href="#" download="ccws-status-card.png" class="s-chat-send-btn" style="text-decoration:none;">Download PNG</a>
          <button type="button" class="s-head-action-btn" onclick="document.getElementById('statusCardPreviewBox').style.display='none'">Hide</button>
        </div>
      </div>
    `;
  }

  try {
    canvas.toBlob(blob => {
      if (!blob) return;
      const blobUrl = URL.createObjectURL(blob);
      const previewDl = document.getElementById('statusCardDownloadLink');
      const fileName = `ccws-status-${badgeTitle.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.png`;
      if (previewDl) {
        previewDl.href = blobUrl;
        previewDl.download = fileName;
      }
      const link = document.createElement('a');
      link.href = blobUrl;
      link.download = fileName;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      setTimeout(() => URL.revokeObjectURL(blobUrl), 5000);
    }, 'image/png');
  } catch {}

  showToast({ title: 'Status Card generated (1080×1920)', subtitle: `${badgeTitle} PNG ready for sharing.` });
  return dataUrl;
}

function afterNameYStart(v) {
  return v;
}

export function printStudentPortfolio() {
  document.body.classList.remove('cc-printing-cert');
  document.body.classList.add('cc-printing-portfolio');
  const cleanup = () => {
    document.body.classList.remove('cc-printing-portfolio');
  };
  if ('onafterprint' in window) {
    window.addEventListener('afterprint', cleanup, { once: true });
  }
  window.print();
  setTimeout(cleanup, 1500);
}

export async function loadStudentPortfolio() {
  const tok = getToken('student');
  const host = document.getElementById('ccPortfolioPrint');
  if (!tok || !host) return;
  try {
    const data = await apiRequest('/api/student/portfolio', { token: tok, authScope: 'student' });
    appStore.set({ studentPortfolioCache: data });
    const p = data.profile || {};
    const sum = data.summary || {};
    const memberships = data.memberships || [];
    const compBars = data.competencyBreakdown || [];
    const approvedHpc = data.approvedHpcRemarks || [];
    const reflections = data.reflections || [];
    const badges = data.badges || [];
    const tasks = data.completedTasks || [];
    const acts = data.approvedActivities || [];

    const attStr = sum.attendancePct !== null && sum.attendancePct !== undefined ? `${sum.attendancePct}%` : 'Active';

    host.innerHTML = `
      <div class="cc-portfolio-sheet">
        <div class="cc-pf-banner">
          <div>
            <div class="cc-pf-school">CAMBRIDGE COURT WORLD SCHOOL &middot; ANNUAL DIGITAL PORTFOLIO</div>
            <h2 class="cc-pf-name">${escHtml(p.name || p.enrollmentNo)}</h2>
            <div class="cc-pf-meta">
              Enrollment No: <strong>${escHtml(p.enrollmentNo || '')}</strong>
              ${p.grade ? ` &middot; Grade ${escHtml(p.grade)}${p.section ? ` ${escHtml(p.section)}` : ''}` : ''}
              ${p.house ? ` &middot; ${escHtml(p.house)} House` : ''}
            </div>
          </div>
          <div style="text-align:right;font-size:0.78rem;color:#E2E8F0;">
            <div>NEP 2020 &amp; PARAKH Record</div>
            <div style="font-weight:700;color:#FFFFFF;margin-top:2px;">Generated ${escHtml(new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }))}</div>
          </div>
        </div>

        <div class="cc-pf-kpis">
          <div class="cc-pf-kpi"><span>Cumulative Attendance</span><strong>${escHtml(attStr)}</strong></div>
          <div class="cc-pf-kpi"><span>Verified SEWA Hours</span><strong>${escHtml(String(sum.sewaHours || 0))} hrs</strong></div>
          <div class="cc-pf-kpi"><span>Verified Tasks</span><strong>${sum.tasksCompleted || 0}</strong></div>
          <div class="cc-pf-kpi"><span>Badges Earned</span><strong>${sum.badgesEarned || 0}</strong></div>
          <div class="cc-pf-kpi"><span>Peer Endorsements</span><strong>${sum.peerEndorsementsCount || 0}</strong></div>
        </div>

        <div class="cc-pf-section">
          <h3 class="cc-pf-sec-title">Club Memberships &amp; Leadership Roles</h3>
          <div style="display:flex;flex-wrap:wrap;gap:10px;">
            ${memberships.map(m => `
              <div class="cc-pf-chip-card" style="border-left:4px solid ${escHtml(m.color || '#1B2A3A')};">
                <div style="font-weight:800;color:#1B2A3A;font-size:0.9rem;">${escHtml(m.clubName)} Club</div>
                <div style="font-size:0.76rem;color:#475569;margin-top:2px;">
                  ${escHtml(fmtRole(m.role))}${m.mentorName ? ` &middot; Mentor: ${escHtml(m.mentorName)}` : ''}
                </div>
              </div>
            `).join('') || '<p style="font-size:0.84rem;color:#64748B;">Active Club Member</p>'}
          </div>
        </div>

        <div class="cc-pf-section">
          <h3 class="cc-pf-sec-title">NEP 2020 / PARAKH Competency Breakdown</h3>
          <div class="cc-pf-bars-grid">
            ${compBars.map(c => `
              <div class="cc-pf-bar-item">
                <div style="display:flex;justify-content:space-between;font-size:0.78rem;font-weight:700;color:#1E293B;margin-bottom:4px;">
                  <span>${escHtml(c.competency)}</span>
                  <span style="color:#64748B;">${c.count} evidence</span>
                </div>
                <div class="cc-comp-bar-track">
                  <div class="cc-comp-bar-fill" style="width:${c.count > 0 ? Math.max(12, c.pctOfMax) : 0}%"></div>
                </div>
              </div>
            `).join('')}
          </div>
        </div>

        <div class="cc-pf-section">
          <h3 class="cc-pf-sec-title">Mentor-Approved Holistic Progress Card (HPC) Observations</h3>
          ${approvedHpc.length ? approvedHpc.map(h => `
            <div class="cc-pf-quote-card">
              <div style="font-size:0.74rem;font-weight:800;text-transform:uppercase;color:#8B1D2C;margin-bottom:4px;">
                ${escHtml(h.clubName)} Club &middot; ${escHtml(h.term)}
              </div>
              <p style="font-size:0.88rem;color:#0F172A;line-height:1.55;margin:0;">${escHtml(h.remark)}</p>
              <div style="font-size:0.74rem;color:#64748B;margin-top:6px;">Approved by ${escHtml(h.reviewedBy || h.mentorName || 'Club Mentor')}</div>
            </div>
          `).join('') : '<p style="font-size:0.84rem;color:#64748B;">Mentor HPC report card observations appear here once approved at term end.</p>'}
        </div>

        ${reflections.some(r => r.skillBuilt || r.projectContribution) ? `
          <div class="cc-pf-section">
            <h3 class="cc-pf-sec-title">360° Student Self-Reflections</h3>
            ${reflections.filter(r => r.skillBuilt || r.projectContribution).map(r => `
              <div class="cc-pf-list-row">
                <div style="font-weight:700;color:#1B2A3A;font-size:0.84rem;">${escHtml(r.clubName)} &middot; ${escHtml(r.term)}</div>
                ${r.skillBuilt ? `<div style="font-size:0.82rem;color:#334155;margin-top:3px;"><strong>Skills Built:</strong> ${escHtml(r.skillBuilt)}</div>` : ''}
                ${r.projectContribution ? `<div style="font-size:0.82rem;color:#334155;margin-top:2px;"><strong>Contribution:</strong> ${escHtml(r.projectContribution)}</div>` : ''}
              </div>
            `).join('')}
          </div>
        ` : ''}

        <div class="cc-pf-two-col">
          <div class="cc-pf-section" style="margin-bottom:0;">
            <h3 class="cc-pf-sec-title">Earned Badges &amp; Honours (${badges.length})</h3>
            ${badges.length ? badges.map(b => `
              <div class="cc-pf-list-row" style="display:flex;justify-content:space-between;align-items:flex-start;gap:10px;">
                <div>
                  <div style="font-weight:700;color:#8B1D2C;font-size:0.85rem;">★ ${escHtml(b.title)}</div>
                  <div style="font-size:0.76rem;color:#64748B;">${escHtml(b.clubName)}${b.sewaHours ? ` · ${b.sewaHours} SEWA hrs` : ''}</div>
                  ${b.note ? `<div style="font-size:0.78rem;color:#334155;margin-top:2px;">${escHtml(b.note)}</div>` : ''}
                </div>
                <button type="button" class="s-head-action-btn s-no-print" style="padding:4px 9px;font-size:0.72rem;white-space:nowrap;" onclick="generateStatusCardPng({ badgeTitle: '${escHtml(b.title).replace(/'/g, '&#39;')}', clubName: '${escHtml(b.clubName).replace(/'/g, '&#39;')}', issueDate: '${escHtml(b.awardedAt || '')}', note: '${escHtml(b.note || '').replace(/'/g, '&#39;')}' })">9:16 Card</button>
              </div>
            `).join('') : '<p style="font-size:0.82rem;color:#64748B;">No badges earned yet.</p>'}
          </div>

          <div class="cc-pf-section" style="margin-bottom:0;">
            <h3 class="cc-pf-sec-title">Verified Tasks &amp; Projects (${tasks.length})</h3>
            ${tasks.length ? tasks.slice(0, 8).map(t => `
              <div class="cc-pf-list-row">
                <div style="font-weight:700;color:#1B2A3A;font-size:0.84rem;">✓ ${escHtml(t.title)}</div>
                <div style="font-size:0.74rem;color:#64748B;">
                  ${escHtml(t.clubName)}${t.sewaHours ? ` · ${t.sewaHours} SEWA hrs` : ''}
                  ${t.competencyTags?.length ? ` · ${escHtml(t.competencyTags.join(', '))}` : ''}
                </div>
              </div>
            `).join('') : '<p style="font-size:0.82rem;color:#64748B;">No verified tasks completed yet.</p>'}
          </div>
        </div>

        ${acts.length ? `
          <div class="cc-pf-section" style="margin-top:18px;">
            <h3 class="cc-pf-sec-title">Approved Club Activity Gallery</h3>
            <div class="cc-pf-gallery-grid">
              ${acts.slice(0, 6).map(a => `
                <div class="cc-pf-photo-card">
                  ${a.img ? `<img src="${escHtml(a.img)}" alt="${escHtml(a.title)}" loading="lazy" />` : ''}
                  <div style="padding:8px 10px;">
                    <div style="font-size:0.78rem;font-weight:700;color:#1B2A3A;">${escHtml(a.title)}</div>
                    <div style="font-size:0.7rem;color:#64748B;">${escHtml(a.clubName)} · ${escHtml(a.date || '')}</div>
                  </div>
                </div>
              `).join('')}
            </div>
          </div>
        ` : ''}
      </div>
    `;
  } catch (err) {
    host.innerHTML = `<div class="s-panel-card" style="color:#991B1B;">${escHtml(err.message)}</div>`;
    showToast({ title: 'Could not load portfolio', subtitle: err.message, isError: true });
  }
}

export function initPortfolioView() {
  document.getElementById('printPortfolioBtn')?.addEventListener('click', printStudentPortfolio);
  document.getElementById('shareStatusCardBtn')?.addEventListener('click', () => generateStatusCardPng());
}
