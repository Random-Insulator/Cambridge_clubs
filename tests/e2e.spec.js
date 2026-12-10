const { test, expect } = require('@playwright/test');
const jwt = require('../node_modules/jsonwebtoken');

const JWT_SECRET = process.env.JWT_SECRET || 'smoke_test_jwt_secret_cambridge';

test.describe('CambridgeClubs Full Platform E2E Suite', () => {
  test('Public discovery & PWA -> Join & Approval -> Roll-call Guardrail -> 360 Reflection & Status Card -> HPC AI -> House Cup & Command Centre', async ({ browser, request }) => {
    test.setTimeout(90000);
    const enrollmentNo = 'E2E2026-201';
    const studentName = 'Kabir Verma';

    const mentorToken = jwt.sign(
      { clubId: 'robotics', clubName: 'Robotics Club', mentorName: 'Ms. Manpreet (Grades 8-10)' },
      JWT_SECRET,
      { expiresIn: '2h' }
    );
    const adminToken = jwt.sign(
      { role: 'admin', username: 'e2e-principal' },
      JWT_SECRET,
      { expiresIn: '2h' }
    );

    const pageErrors = [];
    const localConsoleErrors = [];
    const failedLocalRequests = [];
    const trackErrors = (page, label) => {
      page.on('pageerror', err => pageErrors.push(`${label} pageerror: ${err.message}`));
      page.on('console', msg => {
        if (msg.type() === 'error') {
          const text = msg.text();
          if (
            !text.includes('ERR_CERT_AUTHORITY_INVALID') &&
            !text.includes('Failed to load resource: the server responded with a status of 404')
          ) {
            localConsoleErrors.push(`${label} console.error: ${text}`);
          }
        }
      });
      page.on('response', res => {
        const u = res.url();
        if (u.startsWith('http://127.0.0.1') && res.status() >= 400) {
          failedLocalRequests.push(`${label} ${res.status()} ${u}`);
        }
      });
    };

    // ── 1. PWA Manifest/SW & Public House Cup Standings ───────────────────
    const manifestRes = await request.get('/manifest.json');
    expect(manifestRes.status()).toBe(200);
    const manifestJson = await manifestRes.json();
    expect(manifestJson.short_name).toBe('CambridgeClubs');
    expect(manifestJson.display).toBe('standalone');

    const swRes = await request.get('/sw.js');
    expect(swRes.status()).toBe(200);

    // Security check: backend files & data JSONs must never be served statically
    expect((await request.get('/backend/data/admin.json')).status()).toBe(404);
    expect((await request.get('/backend/data/sample_members.json')).status()).toBe(404);
    expect((await request.get('/backend/.env')).status()).toBe(404);

    const publicCtx = await browser.newContext();
    const publicPage = await publicCtx.newPage();
    trackErrors(publicPage, 'public');

    await publicPage.goto('/start.html', { waitUntil: 'load' });
    await expect(publicPage.locator('#startHouseCupDock')).toContainText('Inter-House Cup');
    await expect(publicPage.locator('#startHouseCupDock')).toContainText('Amber');

    await publicPage.goto('/explore.html', { waitUntil: 'load' });
    await expect(publicPage.locator('#exploreHouseCup')).toContainText('Sapphire');

    // Join Application on /robotics/robotics.html
    await publicPage.goto('/robotics/robotics.html', { waitUntil: 'load' });
    await publicPage.locator('.v2-join-btn').first().click();
    await expect(publicPage.locator('#ccJoinModalBackdrop')).toHaveClass(/is-open/);

    await publicPage.fill('#ccJoinEnrollment', enrollmentNo);
    await publicPage.fill('#ccJoinGrade', '9B');
    await publicPage.fill('#ccJoinName', studentName);
    await publicPage.fill('#ccJoinEmail', 'kabir@ccws.edu');
    await publicPage.fill('#ccJoinNote', 'Building autonomous competition bots.');
    await publicPage.click('#ccJoinSubmitBtn');

    await expect(publicPage.locator('#ccJoinStatus')).toContainText('Application submitted');
    const claimCode = (await publicPage.inputValue('#ccClaimCodeInput')).trim();
    expect(claimCode).toMatch(/^[A-Z0-9]{6}$/);

    // ── 2. Mentor Portal: WhatsApp Pulse, Approval, House, Badge Award ────
    const mentorCtx = await browser.newContext();
    await mentorCtx.addInitScript(({ t }) => {
      localStorage.setItem('cc_token', t);
      localStorage.setItem('cc_clubId', 'robotics');
      localStorage.setItem('cc_clubName', 'Robotics Club');
      localStorage.setItem('cc_mentorName', 'Ms. Manpreet (Grades 8-10)');
    }, { t: mentorToken });
    const mentorPage = await mentorCtx.newPage();
    trackErrors(mentorPage, 'mentor');

    await mentorPage.goto('/portal/dashboard.html', { waitUntil: 'load' });
    await expect(mentorPage.locator('#waParentPulseCard')).toBeVisible();
    await mentorPage.click('button[data-wa-tpl="consent"]');
    const waHref = await mentorPage.locator('#waPulseShareLink').getAttribute('href');
    expect(waHref).toMatch(/^https:\/\/wa\.me\/\?text=/);
    expect(decodeURIComponent(waHref)).toContain('Robotics Club');

    // Approve Join Request & assign Ruby House
    await mentorPage.click('#dashTabMembers');
    const reqRow = mentorPage.locator('#joinRequestsList .cc-join-req-row', { hasText: enrollmentNo });
    await expect(reqRow).toBeVisible();
    await reqRow.locator('button[data-decision="approved"]').click();
    await expect(mentorPage.locator('#memberRosterBody')).toContainText(studentName);

    const kabirRow = mentorPage.locator('#memberRosterBody tr', { hasText: enrollmentNo });
    const houseSelect = kabirRow.locator('select.house-pill-select');
    await houseSelect.selectOption('Ruby');
    await expect(mentorPage.locator('#saasToastContainer')).toContainText('House updated');

    // Mentor Bulk CSV Import -> Printable Credential Slips
    await mentorPage.click('#openBulkCsvDrawerBtn');
    await mentorPage.fill('#bulkCsvTextarea', 'enrollmentNo,name,grade,section,house,role\nCSV2026-301,Meera Nair,8,C,Emerald,member');
    await mentorPage.click('#submitBulkImportBtn');
    await expect(mentorPage.locator('#ccMentorSlipsModal')).toBeVisible();
    await expect(mentorPage.locator('#ccMentorSlipsPrint')).toContainText('Meera Nair');
    await expect(mentorPage.locator('#ccMentorSlipsPrint')).toContainText('ROB-');
    await mentorPage.click('#closeMentorSlipsModalBtn');
    await expect(mentorPage.locator('#memberRosterBody')).toContainText('Meera Nair');

    // Award Badge (with Leadership competency + 4 SEWA hours) -> credits Ruby House
    await mentorPage.click('#openAwardBadgeBtn');
    await mentorPage.selectOption('#badgeMemberSelect', enrollmentNo);
    await mentorPage.fill('#badgeTitleInput', 'Robotics Pathfinder');
    await mentorPage.fill('#badgeNoteInput', 'Led microcontroller wiring sprint.');
    await mentorPage.click('#badgeCompPicker button:has-text("Leadership")');
    await mentorPage.fill('#badgeSewaInput', '4');
    await mentorPage.click('#awardBadgeForm button[type="submit"]');
    await expect(mentorPage.locator('#clubBadgesList')).toContainText('Robotics Pathfinder');

    // Verify Ruby House gained automatic badge points via public standings
    const standingsAfterBadge = await (await request.get('/api/public/house-standings')).json();
    const rubyAfterBadge = standingsAfterBadge.standings.find(s => s.house === 'Ruby');
    expect(rubyAfterBadge.points).toBeGreaterThanOrEqual(15);

    // ── 3. Mentor-Controlled Attendance Roll Call & Unmarked Guardrail ─────
    await mentorPage.click('#dashTabCalendar');
    await mentorPage.click('#openCreateAttDrawerBtn');
    await mentorPage.fill('#attTitleInput', 'E2E Roll Call');
    await expect(mentorPage.locator('#attGenCodeCheck')).not.toBeChecked();
    await mentorPage.click('#createAttForm button[type="submit"]');

    const attList = mentorPage.locator('#mentorAttendanceList');
    await expect(attList).toContainText('E2E Roll Call');
    const rollBtn = attList.locator('button[data-submit-roll]').first();
    const sessionId = await rollBtn.getAttribute('data-submit-roll');

    // Attempt submit while unmarked -> client guardrail blocks cleanly
    await rollBtn.click();
    await expect(mentorPage.locator(`#rollSubmitError_${sessionId}`)).toContainText('still Unmarked');

    // Also verify backend 400 guardrail against direct API submission with unmarked status
    const rawUnmarkedRes = await request.put(`/api/mentor/attendance/${encodeURIComponent(sessionId)}/submit`, {
      headers: { Authorization: `Bearer ${mentorToken}` },
      data: { records: [{ enrollmentNo, status: 'unmarked' }] }
    });
    expect(rawUnmarkedRes.status()).toBe(400);

    // Mark All Present & Submit Roll Call cleanly
    await attList.locator(`button[data-mark-all-present="${sessionId}"]`).click();
    await rollBtn.click();
    await expect(attList).toContainText('Roll Call Submitted');

    // Submitted roll call rejects direct PATCH bypass (409 Conflict)
    const patchBypassRes = await request.patch(`/api/mentor/attendance/${encodeURIComponent(sessionId)}`, {
      headers: { Authorization: `Bearer ${mentorToken}` },
      data: { records: [{ enrollmentNo, status: 'absent' }] }
    });
    expect(patchBypassRes.status()).toBe(409);

    // ── 4. Student Claims Password, Logs In, 360° Reflection & 9:16 Card ───
    await publicPage.goto('/robotics/robotics.html', { waitUntil: 'load' });
    await publicPage.locator('.v2-join-btn').first().click();
    await publicPage.click('#ccJoinTabClaim');
    await publicPage.fill('#ccClaimEnrollment', enrollmentNo);
    await publicPage.fill('#ccClaimCodeInput', claimCode);
    await publicPage.click('#ccClaimSubmitBtn');

    const claimResult = publicPage.locator('#ccClaimStatus');
    await expect(claimResult).toContainText('one-time initial password');
    const claimText = await claimResult.innerText();
    const pwMatch = claimText.match(/one-time initial password is:\s*(ROB-[A-Z0-9]+)/i);
    expect(pwMatch).not.toBeNull();
    const claimedPassword = pwMatch[1];
    await publicCtx.close();

    const studentCtx = await browser.newContext();
    const studentPage = await studentCtx.newPage();
    trackErrors(studentPage, 'student');

    await studentPage.goto('/student.html?club=Robotics%20Club', { waitUntil: 'load' });
    // Verify custom club dropdown UI opens cleanly when clicked
    await studentPage.locator('.cc-select-trigger').click();
    await expect(studentPage.locator('#ccSelectMenu')).toHaveClass(/open/);
    await studentPage.locator('#ccSelectMenu .cc-select-option', { hasText: 'Robotics' }).click();

    await studentPage.fill('#enrollmentInput', enrollmentNo);
    await studentPage.fill('#passwordInput', claimedPassword);
    await studentPage.click('#loginSubmitBtn');

    await expect(studentPage.locator('#memberHub')).toBeVisible();
    await expect(studentPage.locator('#studentHouseCup')).toContainText('Ruby');

    // Submit 360° Reflection
    await studentPage.fill('#refSkillBuiltInput', 'Sensor fusion and structured team leadership');
    await studentPage.fill('#refProjectContribInput', 'Built line-follower chassis & coached peers');
    await studentPage.click('#refSubmitBtn');
    await expect(studentPage.locator('#refStatusMsg')).toContainText('saved');

    // ── 5. Mentor HPC Remark Generation & Approval ─────────────────────────
    await mentorPage.click('#dashTabHpc');
    await expect(mentorPage.locator('#mentorHpcList')).toContainText(studentName);
    await mentorPage.click(`button[data-hpc-gen="${enrollmentNo}"]`);
    const remarkBox = mentorPage.locator(`#hpcRemark_${enrollmentNo}`);
    await expect(remarkBox).not.toHaveValue('');
    await mentorPage.locator(`#hpcApprove_${enrollmentNo}`).check();
    await mentorPage.click(`button[data-hpc-save="${enrollmentNo}"]`);
    await expect(mentorPage.locator(`#hpcStatusBadge_${enrollmentNo}`)).toContainText('Approved');

    // Student views approved HPC + Portfolio + 9:16 Status Card generation
    await studentPage.click('#sTabPortfolio');
    await expect(studentPage.locator('#ccPortfolioPrint')).toContainText('Robotics Pathfinder');
    await expect(studentPage.locator('#ccPortfolioPrint')).toContainText('4 hrs');
    await expect(studentPage.locator('#ccPortfolioPrint')).toContainText('Leadership');

    await studentPage.click('#shareStatusCardBtn');
    await expect(studentPage.locator('#statusCardPreviewBox')).toBeVisible();
    const cardMeta = await studentPage.evaluate(() => window.__lastStatusCardMeta);
    expect(cardMeta.width).toBe(1080);
    expect(cardMeta.height).toBe(1920);
    expect(cardMeta.dataUrl.startsWith('data:image/png;base64,')).toBe(true);

    // ── 6. Principal's Command Centre, House Adjustments, AI & Dossier ─────
    const adminCtx = await browser.newContext();
    await adminCtx.addInitScript(({ t }) => {
      localStorage.setItem('cc_admin_token', t);
    }, { t: adminToken });
    const adminPage = await adminCtx.newPage();
    trackErrors(adminPage, 'admin');

    await adminPage.goto('/admin', { waitUntil: 'load' });
    await adminPage.click('#tabAnalytics');
    await expect(adminPage.locator('#analyticsKpiGrid')).toContainText('Verified SEWA Hours');
    await expect(adminPage.locator('#commandAlertsRow')).toBeVisible();
    await expect(adminPage.locator('#adminHouseCup')).toContainText('Ruby');

    // Admin manual House point adjustment (+25 to Sapphire) & School Branding / Settings / Venues
    await expect(adminPage.locator('#setupChecklistCard')).toContainText('School Onboarding Checklist');
    await adminPage.fill('#scShortName', 'CCWS Live');
    await adminPage.fill('#scTagline', 'Future Leaders & Makers');
    await adminPage.selectOption('#scFrameworkLabel', 'SUPW');
    await adminPage.selectOption('#scPeerChatEnabled', 'true');
    await adminPage.fill('#scVenuesInput', 'Auditorium, Robotics Lab, Maker Studio');
    await adminPage.click('#schoolConfigForm button[type="submit"]');
    await expect(adminPage.locator('#saasToastContainer')).toContainText('School branding & settings saved');

    const schoolCfgJson = await (await request.get('/api/public/school-config')).json();
    expect(schoolCfgJson.venues).toContain('Maker Studio');
    expect(schoolCfgJson.shortName).toBe('CCWS Live');
    expect(schoolCfgJson.tagline).toBe('Future Leaders & Makers');
    expect(schoolCfgJson.frameworkLabel).toBe('SUPW');
    expect(schoolCfgJson.peerChatEnabled).toBe(true);

    // Multi-Tenant School Onboarding & Isolation check (Oakridge Academy)
    await adminPage.locator('summary:has-text("Multi-Tenant School Onboarding")').click();
    await adminPage.fill('#tpSchoolId', 'oakridge');
    await adminPage.fill('#tpSchoolName', 'Oakridge World Academy');
    await adminPage.fill('#tpStarterClub', 'Robotics');
    await adminPage.click('#tenantProvisionForm button[type="submit"]');
    await expect(adminPage.locator('#saasToastContainer')).toContainText('Oakridge World Academy');

    const oakCfg = await (await request.get('/api/public/school-config?school=oakridge')).json();
    expect(oakCfg.schoolId).toBe('oakridge');
    expect(oakCfg.schoolName).toBe('Oakridge World Academy');
    const oakClubs = await (await request.get('/api/clubs?school=oakridge')).json();
    expect(oakClubs.some(c => c.clubId === 'robotics')).toBe(true);
    const oakStandings = await (await request.get('/api/public/house-standings?school=oakridge')).json();
    expect(oakStandings.schoolId).toBe('oakridge');
    const oakSapphire = oakStandings.standings.find(s => s.house === 'Sapphire');
    expect(oakSapphire.points).toBe(0);

    await adminPage.selectOption('#hmHouseSelect', 'Sapphire');
    await adminPage.fill('#hmPointsInput', '25');
    await adminPage.fill('#hmReasonInput', 'E2E Inter-School Championship');
    await adminPage.click('#houseManualAwardForm button[type="submit"]');
    await expect(adminPage.locator('#adminHouseCup')).toContainText('Sapphire');

    const standingsAfterAdmin = await (await request.get('/api/public/house-standings')).json();
    const sapphireNow = standingsAfterAdmin.standings.find(s => s.house === 'Sapphire');
    expect(sapphireNow.points).toBeGreaterThanOrEqual(25);

    // Admin AI Insights
    await adminPage.fill('#adminAiQuestion', 'Summarize House Cup standings and attendance');
    await adminPage.click('#adminAiAskBtn');
    await expect(adminPage.locator('#adminAiAnswerBox')).toContainText('Source:');

    // Inspection Readiness Dossier
    await adminPage.click('#tabInspection');
    await expect(adminPage.locator('#ccInspectionPrint')).toContainText('CBSE Evidence & SARAS Preparation Dossier');
    await expect(adminPage.locator('#ccInspectionPrint')).toContainText('E2E Roll Call');

    // Safeguarding & Facility Bookings tabs load cleanly
    await adminPage.click('#tabModeration');
    await expect(adminPage.locator('#moderationList')).toBeVisible();
    await adminPage.click('#tabBookings');
    await expect(adminPage.locator('#bookingsList')).toBeVisible();

    // Dynamic DB-backed Club Creation (non-tech flow: auto-generates Club ID from Club Name)
    await adminPage.click('#tabClubs');
    await adminPage.locator('#clubsSection button:has-text("Add New Club")').click();
    await adminPage.fill('#fClubName', 'Chess');
    await adminPage.fill('#fMentorName', 'Mr. Anand');
    await adminPage.click('#btnModalSave');
    await expect(adminPage.locator('#saasToastContainer')).toContainText('CCWS-');
    await expect(adminPage.locator('#clubsGrid')).toContainText('Chess');

    // Admin & Mentor password change endpoints reject wrong current password cleanly (401)
    const badAdminPwRes = await request.post('/api/admin/change-password', {
      headers: { Authorization: `Bearer ${adminToken}` },
      data: { currentPassword: 'wrong-password', newPassword: 'NewStrongPassword123' }
    });
    expect(badAdminPwRes.status()).toBe(401);
    const badMentorPwRes = await request.post('/api/mentor/change-password', {
      headers: { Authorization: `Bearer ${mentorToken}` },
      data: { currentPassword: 'wrong-password', newPassword: 'NewMentorPassword123' }
    });
    expect(badMentorPwRes.status()).toBe(401);

    const chessActs = await (await request.get('/api/activities/chess')).json();
    expect(chessActs).toEqual([]);

    // Confirm tenant club isolation: Chess belongs to CCWS, not Oakridge
    const oakClubsAfterChess = await (await request.get('/api/clubs?school=oakridge')).json();
    expect(oakClubsAfterChess.some(c => c.clubId === 'chess')).toBe(false);

    await adminPage.goto('/portal/mentor.html', { waitUntil: 'load' });
    await expect(adminPage.locator('#clubSelect option[value="chess"]')).toHaveCount(1);
    await adminPage.goto('/club.html?club=chess', { waitUntil: 'load' });
    await expect(adminPage.locator('#clubHeroTitle')).toContainText('Chess Club');
    await adminPage.goto('/club.html?club=robotics&school=oakridge', { waitUntil: 'load' });
    await expect(adminPage.locator('[data-brand-school-name]').first()).toContainText('Oakridge World Academy');

    // 30-Second Public Sandbox Generator preview + Sticky Banner + Framework Badge
    await adminPage.goto('/sandbox.html', { waitUntil: 'load' });
    await adminPage.fill('#sbSchoolName', 'DPS Jaipur Demo');
    await adminPage.selectOption('#sbFramework', 'SUPW');
    await adminPage.click('#sbLaunchBtn');
    await expect(adminPage).toHaveURL(/explore\.html\?.*previewName=DPS\+Jaipur\+Demo/);
    await expect(adminPage.locator('[data-brand-school-name]').first()).toContainText('DPS Jaipur Demo');
    await expect(adminPage.locator('#ccSandboxPreviewBanner')).toBeVisible();
    await expect(adminPage.locator('[data-brand-framework]').first()).toContainText('SUPW');
    await adminPage.click('#ccSandboxExitBtn');
    await expect(adminPage.locator('#ccSandboxPreviewBanner')).toHaveCount(0);

    // Tenant RBAC check: non-superadmin tenant cannot list or provision schools (403)
    const oakAdminToken = jwt.sign(
      { role: 'admin', schoolId: 'oakridge', username: 'oak-admin' },
      JWT_SECRET,
      { expiresIn: '1h' }
    );
    const forbiddenSchoolsRes = await request.get('/api/admin/schools', {
      headers: { Authorization: `Bearer ${oakAdminToken}` }
    });
    expect(forbiddenSchoolsRes.status()).toBe(403);

    // DPDP Guardian Consent gate on public student portfolio visibility
    const studentLoginRes = await request.post('/api/student/login', {
      data: { enrollmentNo, clubId: 'robotics', password: claimedPassword }
    });
    const studentJwt = (await studentLoginRes.json()).token;
    const blockedVisRes = await request.patch('/api/student/portfolio-visibility', {
      headers: { Authorization: `Bearer ${studentJwt}` },
      data: { portfolioPublic: true }
    });
    expect(blockedVisRes.status()).toBe(403);

    const grantConsentRes = await request.patch(`/api/mentor/members/${encodeURIComponent(enrollmentNo)}/consent`, {
      headers: { Authorization: `Bearer ${mentorToken}` },
      data: { guardianConsent: true }
    });
    expect(grantConsentRes.status()).toBe(200);

    const allowedVisRes = await request.patch('/api/student/portfolio-visibility', {
      headers: { Authorization: `Bearer ${studentJwt}` },
      data: { portfolioPublic: true }
    });
    expect(allowedVisRes.status()).toBe(200);
    expect((await allowedVisRes.json()).portfolioPublic).toBe(true);

    // Parent Read-Only Magic Link + Verifiable DPDP Consent signing
    const parentLinkRes = await request.post(`/api/mentor/members/${encodeURIComponent(enrollmentNo)}/parent-link`, {
      headers: { Authorization: `Bearer ${mentorToken}` }
    });
    expect(parentLinkRes.status()).toBe(200);
    const parentLinkJson = await parentLinkRes.json();
    expect(parentLinkJson.url).toContain('/parent.html?token=');

    await adminPage.goto(parentLinkJson.url, { waitUntil: 'load' });
    await expect(adminPage.locator('#pvStudentName')).toContainText(studentName);
    await adminPage.fill('#pvGuardianName', 'Rajesh Verma');
    await adminPage.locator('#pvConsentCheck').check();
    await adminPage.click('#pvSaveConsentBtn');
    await expect(adminPage.locator('#pvConsentStatus')).toContainText('Guardian consent verified');

    // Unified Multi-Club Student Auto-Detect Login & Live Club Switcher
    const tededToken = jwt.sign(
      { schoolId: 'ccws', clubId: 'teded', clubName: 'TedEd Club', mentorName: 'Ms. Shipika' },
      JWT_SECRET,
      { expiresIn: '2h' }
    );
    const secondEnrollRes = await request.post('/api/mentor/members', {
      headers: { Authorization: `Bearer ${tededToken}` },
      data: { enrollmentNo, studentName, grade: 'Grade 9', section: 'B', house: 'Ruby', memberRole: 'Member' }
    });
    expect(secondEnrollRes.status()).toBe(201);

    const multiStudentCtx = await browser.newContext();
    const multiStudentPage = await multiStudentCtx.newPage();
    trackErrors(multiStudentPage, 'student-multi');
    await multiStudentPage.goto('/student.html', { waitUntil: 'load' });
    // Leave club dropdown at default "All My Clubs (Auto-detect)"
    await multiStudentPage.fill('#enrollmentInput', enrollmentNo);
    await multiStudentPage.fill('#passwordInput', claimedPassword);
    await multiStudentPage.click('#loginSubmitBtn');

    await expect(multiStudentPage.locator('#memberHub')).toBeVisible();
    await expect(multiStudentPage.locator('#studentClubSwitcher')).toBeVisible();
    await multiStudentPage.selectOption('#studentClubSwitcher', 'teded');
    await expect(multiStudentPage.locator('#studentClubSwitcher')).toHaveValue('teded');
    await expect(multiStudentPage.locator('#hubClubMeta')).toContainText(/Shipika|TedEd/i);
    await multiStudentCtx.close();

    await studentCtx.close();
    await mentorCtx.close();
    await adminCtx.close();

    expect(pageErrors, `Uncaught page errors: ${pageErrors.join(' | ')}`).toEqual([]);
    expect(localConsoleErrors, `Browser console errors: ${localConsoleErrors.join(' | ')}`).toEqual([]);
    expect(failedLocalRequests, `Failed local HTTP requests: ${failedLocalRequests.join(' | ')}`).toEqual([]);
  });
});
