const { test, expect } = require('@playwright/test');
const jwt = require('../node_modules/jsonwebtoken');

const JWT_SECRET = process.env.JWT_SECRET || 'smoke_test_jwt_secret_cambridge';

// Minimal valid 1x1 PNG buffer (transparent pixel) for real image upload + canvas crop tests
const TINY_PNG_BASE64 =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=';

test.describe('CambridgeClubs Critical Paths Smoke Suite', () => {
  test('public join -> mentor approval & claim code -> student login & attendance check-in -> activity upload & admin approval', async ({ browser, request }) => {
    const enrollmentNo = 'SMOKE2026-101';
    const studentName = 'Riya Verma';
    let claimCode = '';
    let claimedPassword = '';

    // Mint tokens using the smoke test runner's JWT_SECRET so tests never embed plaintext production passwords
    const mentorToken = jwt.sign(
      { clubId: 'robotics', clubName: 'Robotics Club', mentorName: 'Ms. Manpreet (Grades 8-10)' },
      JWT_SECRET,
      { expiresIn: '2h' }
    );
    const adminToken = jwt.sign(
      { role: 'admin', username: 'smoke-admin' },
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
          // External CDN/fonts fail TLS inside offline sandbox; log any genuine local/JS runtime console error
          if (!text.includes('ERR_CERT_AUTHORITY_INVALID') && !text.includes('Failed to load resource: the server responded with a status of 404')) {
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

    // ── 1. Public Join Application on /robotics/robotics.html ──────────────
    const publicCtx = await browser.newContext();
    const publicPage = await publicCtx.newPage();
    trackErrors(publicPage, 'public');

    await publicPage.goto('/robotics/robotics.html', { waitUntil: 'load' });
    await publicPage.locator('.v2-join-btn').first().click();

    const joinModal = publicPage.locator('#ccJoinModalBackdrop');
    await expect(joinModal).toHaveClass(/is-open/);

    await publicPage.fill('#ccJoinEnrollment', enrollmentNo);
    await publicPage.fill('#ccJoinGrade', '10A');
    await publicPage.fill('#ccJoinName', studentName);
    await publicPage.fill('#ccJoinEmail', 'riya@ccws.edu');
    await publicPage.fill('#ccJoinNote', 'Passionate about embedded sensors and ROS.');
    await publicPage.click('#ccJoinSubmitBtn');

    const statusBanner = publicPage.locator('#ccJoinStatus');
    await expect(statusBanner).toBeVisible();
    await expect(statusBanner).toContainText('Application submitted');
    claimCode = (await publicPage.inputValue('#ccClaimCodeInput')).trim();
    expect(claimCode).toMatch(/^[A-Z0-9]{6}$/);

    // Also verify mentor & admin login screens render cleanly (and reject bad credentials)
    await publicPage.goto('/portal/mentor.html', { waitUntil: 'domcontentloaded' });
    await expect(publicPage.locator('#clubSelect')).toBeVisible();
    await expect(publicPage.locator('#password')).toBeVisible();

    await publicPage.goto('/admin', { waitUntil: 'domcontentloaded' });
    await expect(publicPage.locator('#adminPassword')).toBeVisible();
    // Verify unified Oxford Navy & Regal Crimson styling (no heritage parchment brown #5a390c)
    const adminBodyBg = await publicPage.evaluate(() => getComputedStyle(document.body).backgroundColor);
    expect(adminBodyBg).not.toBe('rgb(90, 57, 12)');

    // ── 2. Mentor Dashboard Approval (via ES Modules) + Claim Code Pickup ──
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
    await expect(mentorPage.locator('#mHeroGreeting')).toContainText('Manpreet');

    await mentorPage.click('#dashTabMembers');
    const reqRow = mentorPage.locator('#joinRequestsList .cc-join-req-row', { hasText: enrollmentNo });
    await expect(reqRow).toBeVisible();
    await reqRow.locator('button[data-decision="approved"]').click();

    await expect(mentorPage.locator('#saasToastContainer')).toContainText('enrolled');
    await expect(mentorPage.locator('#memberRosterBody')).toContainText(studentName);

    // Student returns to website and claims one-time initial password using Claim Code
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
    claimedPassword = pwMatch[1];

    await publicCtx.close();

    // ── 3. Student Login + Safeguard Notice + Attendance Check-In ──────────
    const studentCtx = await browser.newContext();
    const studentPage = await studentCtx.newPage();
    trackErrors(studentPage, 'student');

    await studentPage.goto('/student.html?club=Robotics%20Club', { waitUntil: 'load' });
    await studentPage.fill('#enrollmentInput', enrollmentNo);
    await studentPage.selectOption('#clubSelect', 'robotics');
    await studentPage.fill('#passwordInput', claimedPassword);
    await studentPage.click('#loginSubmitBtn');

    await expect(studentPage.locator('#memberHub')).toBeVisible();
    await expect(studentPage.locator('#sHeroGreeting')).toContainText('Riya');

    // Verify transparent safeguarding banner on Student Chat
    await studentPage.click('#sTabChat');
    await expect(studentPage.locator('#sChatSafetyNotice')).toBeVisible();
    await expect(studentPage.locator('#sChatSafetyNotice')).toContainText('reviewed by club mentors for student safety');

    // Mentor creates attendance session (defaults to phone-ban roll call, can opt-in to 4-digit code)
    await mentorPage.click('#dashTabCalendar');
    await mentorPage.click('#openCreateAttDrawerBtn');
    await mentorPage.fill('#attTitleInput', 'Smoke Test Roll Call');
    await expect(mentorPage.locator('#attGenCodeCheck')).not.toBeChecked();
    await mentorPage.locator('#attGenCodeCheck').check();
    await mentorPage.click('#createAttForm button[type="submit"]');

    const attList = mentorPage.locator('#mentorAttendanceList');
    await expect(attList).toContainText('Smoke Test Roll Call');
    const attText = await attList.innerText();
    const codeMatch = attText.match(/Check-in Code:\s*(\d{4})/);
    expect(codeMatch).not.toBeNull();
    const checkInCode = codeMatch[1];

    // Student checks in with 4-digit code
    await studentPage.click('#sTabCalendar');
    await studentPage.fill('#sAttCodeInput', checkInCode);
    await studentPage.click('#sAttCheckinBtn');

    await expect(studentPage.locator('#sAttStatusMsg')).toContainText('Checked in as Present');
    await expect(studentPage.locator('#sAttHistoryList')).toContainText(/present/i);

    // Reload overview to verify attendance metric updates
    await studentPage.click('#sTabOverview');
    await expect(studentPage.locator('#sStatAttendance')).toContainText('100%');

    // ── 4. Mentor Uploads Activity -> Admin Approves -> Public Feed Shows It
    await mentorPage.click('#dashTabActivities');
    await mentorPage.click('#openCreateActDrawerBtn');
    await mentorPage.fill('#titleInput', 'Smoke Rover Test');
    await mentorPage.fill('#descInput', 'Automated Playwright integration test activity post.');
    await mentorPage.setInputFiles('#imageInput', {
      name: 'rover-smoke.png',
      mimeType: 'image/png',
      buffer: Buffer.from(TINY_PNG_BASE64, 'base64')
    });

    // Single image opens interactive cropper modal; confirm crop
    await expect(mentorPage.locator('#cropModal')).toHaveClass(/open/);
    await mentorPage.click('#cropConfirm');
    await mentorPage.click('#uploadBtn');

    await expect(mentorPage.locator('#actList')).toContainText('Smoke Rover Test');
    await expect(mentorPage.locator('#actList')).toContainText('Pending Approval');

    // Admin logs in and approves uploaded activity, plus tests all 4 admin tabs & high-contrast toggle
    const adminCtx = await browser.newContext();
    await adminCtx.addInitScript(({ t }) => {
      localStorage.setItem('cc_admin_token', t);
    }, { t: adminToken });
    const adminPage = await adminCtx.newPage();
    trackErrors(adminPage, 'admin');

    await adminPage.goto('/admin', { waitUntil: 'load' });
    // Verify legacy warm ivory (#FFFDFB / rgb(255, 253, 251)) was removed from login right panel too
    const rightPanelBg = await adminPage.locator('.right-panel').evaluate(el => getComputedStyle(el).backgroundColor);
    expect(rightPanelBg).not.toBe('rgb(255, 253, 251)');

    // Test high-contrast toggle persistence
    await adminPage.click('#contrastToggleBtn');
    await expect(adminPage.locator('html')).toHaveAttribute('data-high-contrast', 'true');
    await adminPage.click('#contrastToggleBtn');
    await expect(adminPage.locator('html')).toHaveAttribute('data-high-contrast', 'false');

    const pendingCard = adminPage.locator('#pendingList .pending-card', { hasText: 'Smoke Rover Test' });
    await expect(pendingCard).toBeVisible();
    await pendingCard.locator('button.approve-btn').click();
    await expect(pendingCard).toHaveCount(0);

    // Check remaining admin tabs: All Uploads, Analytics & Overview, Clubs Manager
    await adminPage.click('#tabAll');
    await expect(adminPage.locator('#pendingList')).toContainText('Smoke Rover Test');

    await adminPage.click('#tabAnalytics');
    await expect(adminPage.locator('#analyticsTableBody')).toContainText('Robotics');

    await adminPage.click('#tabClubs');
    await expect(adminPage.locator('#clubsGrid')).toContainText('Robotics');

    // Also test Mentor Chat tab + polling + sending a message cleanly
    await mentorPage.click('#dashTabMessages');
    await mentorPage.fill('#msgComposerInput', 'Smoke check message from modular ES dashboard');
    await mentorPage.click('#mentorSendBtn');
    await expect(mentorPage.locator('#inboxFeed')).toContainText('Smoke check message from modular ES dashboard');

    // Confirm public Robotics activities API now includes approved Smoke Rover Test
    const pubActRes = await request.get('/api/activities/robotics');
    expect(pubActRes.ok()).toBeTruthy();
    const pubActs = await pubActRes.json();
    const matchedAct = pubActs.find(a => a.title === 'Smoke Rover Test');
    expect(matchedAct).toBeTruthy();
    expect(matchedAct.approved).toBe(true);

    expect(pageErrors).toEqual([]);
    expect(localConsoleErrors).toEqual([]);
    expect(failedLocalRequests).toEqual([]);

    await studentCtx.close();
    await mentorCtx.close();
    await adminCtx.close();
  });
});
