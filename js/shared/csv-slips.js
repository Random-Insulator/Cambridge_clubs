import { escHtml } from '/js/core/api-client.js';

function parseCsvLine(line) {
  const out = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      out.push(cur.trim());
      cur = '';
    } else {
      cur += ch;
    }
  }
  out.push(cur.trim());
  return out;
}

export function parseStudentCsvText(rawText) {
  const clean = String(rawText || '').replace(/^\uFEFF/, '').trim();
  if (!clean) return [];
  const lines = clean.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
  if (!lines.length) return [];

  const firstCells = parseCsvLine(lines[0]).map(h => h.toLowerCase().replace(/[^a-z0-9]/g, ''));
  const looksLikeHeader = firstCells.some(h =>
    ['enrollment', 'enrollmentno', 'admissionno', 'id', 'name', 'studentname'].includes(h)
  );

  const startIdx = looksLikeHeader ? 1 : 0;
  const colIdx = {
    enrollmentNo: 0,
    name: 1,
    grade: 2,
    section: 3,
    house: 4,
    role: 5,
    clubId: 6
  };

  if (looksLikeHeader) {
    colIdx.enrollmentNo = firstCells.findIndex(h => ['enrollmentno', 'enrollment', 'admissionno', 'enroll', 'id'].includes(h));
    colIdx.name = firstCells.findIndex(h => ['name', 'studentname', 'fullname'].includes(h));
    colIdx.grade = firstCells.findIndex(h => ['grade', 'class', 'std'].includes(h));
    colIdx.section = firstCells.findIndex(h => ['section', 'sec'].includes(h));
    colIdx.house = firstCells.findIndex(h => ['house', 'schoolhouse'].includes(h));
    colIdx.role = firstCells.findIndex(h => ['role', 'position'].includes(h));
    colIdx.clubId = firstCells.findIndex(h => ['club', 'clubid', 'clubslug'].includes(h));
  }

  const rows = [];
  for (let i = startIdx; i < lines.length; i++) {
    const cells = parseCsvLine(lines[i]);
    if (!cells.length) continue;
    const get = (idx, fallbackIdx) => {
      const k = idx >= 0 ? idx : fallbackIdx;
      return k >= 0 && k < cells.length ? cells[k] : '';
    };
    const enrollmentNo = get(colIdx.enrollmentNo, 0);
    const name = get(colIdx.name, 1);
    if (!enrollmentNo && !name) continue;
    rows.push({
      enrollmentNo,
      name,
      grade: get(colIdx.grade, 2),
      section: get(colIdx.section, 3),
      house: get(colIdx.house, 4),
      role: get(colIdx.role, 5) || 'member',
      clubId: get(colIdx.clubId, looksLikeHeader ? -1 : 6)
    });
  }
  return rows;
}

export function downloadSampleCsvTemplate(includeClubCol = false) {
  const header = includeClubCol
    ? 'enrollmentNo,name,grade,section,house,role,clubId\n'
    : 'enrollmentNo,name,grade,section,house,role\n';
  const sampleRows = includeClubCol
    ? [
        'CCWS2026-101,Aarav Sharma,8,A,Ruby,member,robotics',
        'CCWS2026-102,Ananya Iyer,9,B,Emerald,president,robotics',
        'CCWS2026-103,Rohan Mehta,7,C,Sapphire,member,teded'
      ]
    : [
        'CCWS2026-101,Aarav Sharma,8,A,Ruby,member',
        'CCWS2026-102,Ananya Iyer,9,B,Emerald,president',
        'CCWS2026-103,Rohan Mehta,7,C,Sapphire,member'
      ];
  const csv = header + sampleRows.join('\n') + '\n';
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = includeClubCol ? 'ccws-school-roster-template.csv' : 'ccws-club-roster-template.csv';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 3000);
}

export function renderPrintableCredentialSlipsHtml(credentials = [], schoolName = (globalThis.__ccSchoolBranding?.schoolName || 'ABC School')) {
  if (!credentials.length) {
    return '<div style="padding:18px;color:#64748B;font-size:0.85rem;">No student credentials to print yet.</div>';
  }
  const portalUrl = `${window.location.origin}/student.html`;
  return `
    <div class="cc-slips-sheet-grid" style="display:grid;grid-template-columns:repeat(auto-fill,minmax(250px,1fr));gap:12px;">
      ${credentials.map(c => `
        <div class="cc-cred-slip" style="border:1.5px dashed #1B2A3A;border-radius:12px;padding:14px 16px;background:#FFFFFF;page-break-inside:avoid;break-inside:avoid;">
          <div style="font-size:0.68rem;font-weight:800;letter-spacing:0.06em;text-transform:uppercase;color:#8B1D2C;">${escHtml(schoolName)} · Student Login Slip</div>
          <div style="font-size:0.98rem;font-weight:800;color:#1B2A3A;margin:4px 0 2px;">${escHtml(c.name)}</div>
          <div style="font-size:0.78rem;color:#475569;margin-bottom:8px;">
            Club: <strong>${escHtml(c.clubName || c.clubId)}</strong>
            ${c.grade ? ` · Gr ${escHtml(c.grade)}${c.section ? ` ${escHtml(c.section)}` : ''}` : ''}
            ${c.house ? ` · ${escHtml(c.house)} House` : ''}
          </div>
          <div style="background:#F8FAFC;border:1px solid #E2E8F0;border-radius:8px;padding:8px 10px;font-size:0.82rem;">
            <div>Enrollment ID: <strong style="font-family:monospace;color:#0F172A;">${escHtml(c.enrollmentNo)}</strong></div>
            <div style="margin-top:3px;">Password: <strong style="font-family:monospace;color:#8B1D2C;font-size:0.92rem;">${escHtml(c.password)}</strong></div>
          </div>
          <div style="font-size:0.68rem;color:#64748B;margin-top:6px;">Sign in at: ${escHtml(portalUrl)}</div>
        </div>
      `).join('')}
    </div>
  `;
}

export function printCredentialSlips() {
  document.body.classList.add('cc-printing-slips');
  const cleanup = () => document.body.classList.remove('cc-printing-slips');
  if ('onafterprint' in window) window.addEventListener('afterprint', cleanup, { once: true });
  window.print();
  setTimeout(cleanup, 1500);
}
