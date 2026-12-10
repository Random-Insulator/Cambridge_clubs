# CambridgeClubs (CCWS) — Architecture & API Specification

> **Single Source of Truth** for all upcoming implementation sprints.
> Every new backend route, database migration, and portal UI module MUST preserve existing routes, auth invariants, CSS tokens, and shared components listed in Section 1–4 without regression.

---

## 1. System Topology & Routing

### 1.1 Entrypoints & Static Routing (`vercel.json` & `backend/server.js`)
| Public URL Path | Destination File | Portal Role |
|---|---|---|
| `/` | `/start.html` | Public Kinetic Curtain Launcher |
| `/explore.html` | `/explore.html` | Public Directory & AI Club Finder |
| `/{club}/{club}.html` | Club microsites (`teded`, `robotics`, `cookery`, `drama`, `eco`, `technogrades`, `literary`) | Public Showcase & Join Application Modal |
| `/portal`, `/portal/`, `/login` | `/backend/portal/mentor.html` | Mentor Sign-In |
| `/portal/dashboard.html` | `/backend/portal/dashboard.html` (boots `/portal/modules/mentor-app.js`) | Mentor Workspace |
| `/student.html` | `/student.html` (boots `js/student/student-app.js`) | Student Member Hub |
| `/admin` | `/backend/portal/admin.html` | Principal / Admin Command Centre |
| `/api/(.*)` | `/api/index.js` -> `backend/server.js` | Express REST API (Vercel Serverless) |

### 1.2 Database Driver & Storage
- **Production (`DATABASE_URL` / `POSTGRES_URL` / `NEON_DATABASE_URL`)**: `@neondatabase/serverless` against Neon Postgres.
- **Local Development**: Embedded `@electric-sql/pglite` WASM Postgres (zero external daemon required).
- **Object Storage**: Cloudinary CDN (`resource_type: "auto"`) via memory stream (`multer.memoryStorage()`) as primary storage, recording metadata in `club_files`; `club_chat_files` retained only for offline/unconfigured fallback.
- **Zero-Build Native ES Modules**:
  - Shared frontend helpers: `/js/core/` (`api-client.js`, `auth.js`, `notifications.js`) & `/js/shared/` (`branding.js`, `components.js`, `csv-slips.js`, `house-cup.js`, `portfolio.js`, `theme.js`).
  - Student portal modules: `/js/student/` (`student.js`, `student-chat.js`, `student-tasks.js`, `student-calendar.js`, `student-resources.js`, `student-badges.js`).
  - Mentor portal modules: `/js/mentor/` (`dashboard.js`, `activities.js`, `members.js`, `tasks.js`, `attendance.js`, `resources.js`, `messages.js`, `hpc.js`).
  - Admin portal module: `/js/admin/admin.js`.

---

## 2. Authentication Middleware & JWT Payload Shapes (Strict Invariants)

All JWTs are signed with `JWT_SECRET` using `jsonwebtoken`. Every new endpoint MUST reuse the appropriate middleware without changing existing claim requirements.

| Middleware | Token Type / Claims (`jwt.verify`) | Request Context Attached | Critical Invariant |
|---|---|---|---|
| `requireAuth` (Mentor) | `{ clubId, mentorName, clubName }` (`expiresIn: "8h"`) | `req.mentor` | **Rejects** tokens where `payload.role === "student"` or `payload.role === "admin"` or `!payload.clubId` (403). Keep mentor JWT `role` unset unless `requireAuth` is updated compatibly alongside existing tokens. |
| `requireStudentAuth` | `{ role: "student", clubId, enrollmentNo }` (`expiresIn: "12h"`) | `req.student` | **Requires** `payload.role === "student"`. Re-check `club_members.status !== 'revoked'` when accessing club data. |
| `requireAdmin` | `{ role: "admin", username }` (`expiresIn: "8h"`) | `req.admin` | **Requires** `payload.role === "admin"`. |
| `requireClubParticipant` | Accepts either valid Mentor JWT or active non-revoked Student JWT | `req.participant = { kind: "mentor" \| "student", clubId, enrollmentNo, name, badge }` | Resolves active membership & officer badge (`Mentor`, `President`, `Vice President`, `Member`) live from `club_members`. |

**Planned Security Hardening (additive):**
- Multi-tenant readiness: upcoming tokens may include optional `schoolId` (defaulting to `'ccws'` when absent for backwards compatibility) and `jti` (UUIDv4) checked against `revoked_tokens`.
- Persistent brute-force protection & logout revocation via `login_attempts`, `api_rate_limits`, `auth_security_events`, and `revoked_tokens`.

---

## 3. Existing Working API Routes (Preserve Without Regression)

### Public & Discovery
- `GET /api/health` → `{ ok, readyState, mode, error }`
- `GET /api/clubs` & `GET /api/clubs/:clubId`
- `GET /api/activities/:clubId` (`?all=true` or `?includePending=true`; CDN `Cache-Control` headers)
- `POST /api/chat` (rate-limited via `chatRateLimit` Postgres bucket, Groq LLaMA club buddy)
- `POST /api/clubs/:clubId/join-requests` (returns `201` with 6-char `claimCode`)
- `POST /api/clubs/:clubId/join-requests/status` (verified by `enrollmentNo` + `claimCode`; returns one-time `initialPassword` and clears plaintext copy on first pickup)
- `GET /api/club-space/files/:id` (legacy fallback binary file download)

### Auth & Account Lifecycle
- `POST /api/auth/login` (Mentor sign-in; persistent Postgres lockout)
- `POST /api/admin/login` (Admin sign-in; persistent Postgres lockout)
- `POST /api/student/login` (Student sign-in; persistent Postgres lockout)
- `GET /api/student/me` (`requireStudentAuth`)
- `POST /api/student/change-password` (`requireStudentAuth`)

### Admin (`/api/admin/...`, `requireAdmin`)
- `POST /api/admin/unlock-accounts`
- `GET /api/admin/pending`, `POST /api/admin/approve/:id`, `DELETE /api/admin/reject/:id`, `POST /api/admin/cancel-delete/:id`
- `GET /api/admin/clubs`, `POST /api/admin/clubs`, `PUT /api/admin/clubs/:clubId`, `DELETE /api/admin/clubs/:clubId`
- `GET /api/admin/overview`

### Mentor (`/api/mentor/...` & `/api/upload/...`, `requireAuth`)
- `POST /api/upload/:clubId`, `DELETE /api/activities/:clubId/:id`
- `GET /api/mentor/members`, `POST /api/mentor/member-password`, `POST /api/mentor/members`, `POST /api/mentor/members/:enrollmentNo/reset-password`, `PUT /api/mentor/members/:enrollmentNo/role`, `DELETE /api/mentor/members/:enrollmentNo`
- `GET /api/mentor/join-requests`, `POST /api/mentor/join-requests/:id/decision`
- `POST /api/mentor/tasks`, `DELETE /api/mentor/tasks/:id`
- `POST /api/mentor/polls`, `DELETE /api/mentor/polls/:id`
- `POST /api/mentor/attendance`, `PATCH /api/mentor/attendance/:id`, `DELETE /api/mentor/attendance/:id`
- `POST /api/mentor/resources`, `DELETE /api/mentor/resources/:id`
- `POST /api/mentor/events`, `DELETE /api/mentor/events/:id`
- `POST /api/mentor/badges`, `DELETE /api/mentor/badges/:id`
- `GET /api/mentor/direct-threads`, `GET /api/mentor/peer-threads`, `PATCH /api/mentor/messages/:id/pin`, `DELETE /api/mentor/messages/:id`

### Student & Shared Club Space
- `GET /api/club-space/tasks` (`requireClubParticipant`), `PATCH /api/club-space/tasks/:id` (`requireClubParticipant`)
- `GET /api/club-space/polls` (`requireClubParticipant`), `POST /api/student/polls/:id/vote` (`requireStudentAuth`)
- `GET /api/club-space/attendance` (`requireClubParticipant`), `POST /api/student/attendance/checkin` (`requireStudentAuth`)
- `GET /api/club-space/resources` (`requireClubParticipant`)
- `GET /api/club-space/events` (`requireClubParticipant`), `POST /api/student/events/:id/rsvp` (`requireStudentAuth`)
- `GET /api/club-space/badges` (`requireClubParticipant`)
- `GET /api/student/peers` (`requireStudentAuth`)
- `GET /api/club-space/messages` (`requireClubParticipant`), `POST /api/club-space/messages` (`requireClubParticipant`), `POST /api/club-space/upload` (`requireClubParticipant`)

---

## 4. Design System Tokens & Shared UI Components (No-Regression Contract)

### 4.1 Core Brand & Perceptual Palette (`ccws-theme.css`, `backend/portal/portal-theme.css`)
- **Oxford Navy**: `--ccws-navy: #1b2a3a` (`oklch(0.28 0.04 245)`), `--ccws-navy-deep: #0f1c29` (`#111d29` in login split view), `--ccws-navy-light: #25394e`, `--ccws-navy-tint: #edf1f6`
- **Regal Crimson**: `--ccws-crimson: #8b1d2c` (`oklch(0.41 0.145 14)`), `--ccws-crimson-deep: #68111d`, `--ccws-crimson-light: #a82739` (`--ccws-crimson-hover: #a12334`), `--ccws-crimson-tint: #faecef`
- **Gold & Surfaces**: `--ccws-gold: #d4af37`, `--ccws-gold-pale: #f7eed8`, `--ccws-white: #ffffff`, `--ccws-bg: #f8fafc`, `--ccws-slate: #475569`, `--ccws-tone-subtle: #64748b`
- **Dynamic Per-Club Accent**: `--club-color` set by `window.ccwsApplyClubTheme(clubId)` (e.g., Robotics `#2563eb`, TedEd `#e8504a`, Cookery `#df4615`, Theatre `#d946b0`, Eco `#16a34a`, Science/Technocrates `#0284c7`, Literary `#b45309`).
- **Accessibility**: High Contrast toggle persists `ccws_high_contrast` in `localStorage` and sets `data-high-contrast="true"` on `<html>`.

### 4.2 Shared JS & Motion Primitives (Keep Global APIs Intact)
1. **Parabolic Motion & Join System (`/parabolic-motion.css` + `/page-transitions.js`)**:
   - `--para-spring: cubic-bezier(0.22, 1.28, 0.36, 1)`, `--para-snap: cubic-bezier(0.16, 1, 0.3, 1)`
   - Globals: `window.ccwsNavigateWithWave`, `window.ccwsRefreshParaWaves`, `window.ccwsApplyClubTheme`, `window.ccwsResolveClubColor`, `window.ccwsAnimateCount`, `window.ccwsGetGreeting`, `window.ccwsExtractFirstName`, `window.ccwsOpenJoinModal(clubId, clubName, fallbackFormUrl)` (`#ccJoinModalBackdrop`, `#ccJoinTabApply`, `#ccJoinTabClaim`).
2. **Uniform Club Calendar (`/cc-calendar.js`)**:
   - Globals: `window.CCWSCalendar.{ todayIso, formatDisplayDate, bindDatePicker, openDatePicker, closeDatePicker, renderBoard }`.
   - Modal date picker ID: `#ccDateModalBackdrop` (replaces native `<input type="date">`).
3. **Mentor Workspace Shared Controls (`/backend/portal/dashboard.html` & `mentor-state.js`)**:
   - `enhanceCustomSelect(selectEl, opts)` / `syncCustomSelect(selectEl)` backed by floating `#ccSelectMenu`.
   - `showSaasToast({ title, subtitle, copyText, isError, duration })` rendering inside bottom-left `#saasToastContainer` (never bottom-right, so sticky right-side drawer action buttons are never obstructed).
   - `openConfirmModal({ title, description, confirmLabel, danger })` backed by `#saasConfirmBackdrop`.
   - `bindDashDrawer(drawerId, backdropId, closeBtnIds, onOpen)`.
   - Single-photo interactive canvas cropper (`#cropModal`, `#cropStage`, `#cropCanvas`, `#cropConfirm`) and media lightbox (`#portalLightbox`, `window.openPortalLightbox`).
4. **Student Safeguarding Notice (`student.html`)**:
   - Visible `#sChatSafetyNotice` banner above `#sViewChat` channels disclosing mentor oversight for student safety.

---

## 5. Upcoming Feature REST API Contracts

> Conventions for all upcoming routes:
> - Multi-tenancy: derive `schoolId` from verified JWT `req.mentor?.schoolId || req.student?.schoolId || req.admin?.schoolId || 'ccws'`.
> - All errors return `{ "error": "Human-readable message", "code"?: "MACHINE_CODE" }`.
> - Significant writes append a row to `audit_logs` (`id, school_id, club_id, actor_role, actor_id, actor_label, action, target_type, target_id, details, ip_address, created_at`).

### (a) Mentor-Controlled Attendance & Correction Audit Logs

1. **`GET /api/club-space/attendance`** *(Enhanced existing contract)*
   - **Auth**: `requireClubParticipant`
   - **Response (`200`)**:
     ```json
     {
       "sessions": [
         {
           "_id": "uuid",
           "clubId": "robotics",
           "title": "Build Session #6",
           "sessionDate": "2026-12-04",
           "startTime": "14:00",
           "checkInCode": "4821",
           "codeActive": true,
           "locked": false,
           "sewaHours": 1.5,
           "competencyTags": ["Collaboration", "Digital & Technical Literacy"],
           "records": [
             { "enrollmentNo": "CCWS2026-101", "status": "present", "source": "self_checkin", "markedAt": "2026-12-04T08:40:00Z" }
           ],
           "correctionCount": 1
         }
       ],
       "roster": [{ "enrollmentNo": "CCWS2026-101", "name": "Riya Verma", "role": "member" }],
       "myAttendancePct": 100
     }
     ```
     *Privacy & security invariant*: Omit `checkInCode` completely when `req.participant.kind === 'student'`.

2. **`PATCH /api/mentor/attendance/:id`** *(Enhanced with mandatory correction audit logging)*
   - **Auth**: `requireAuth` (verifies session belongs to `(schoolId, req.mentor.clubId)`)
   - **Request Body**:
     ```json
     {
       "enrollmentNo": "CCWS2026-101",
       "status": "present",
       "reason": "Student forgot device; verified physically in robotics lab."
     }
     ```
     - `status`: `'present' | 'absent' | 'excused' | 'late'`
     - `reason`: optional on first mark (`previousStatus === 'unmarked'`), **required** (non-empty `>= 5` chars) whenever overwriting an existing status (`previousStatus !== 'unmarked'` and `previousStatus !== status`). Return `400` if omitted on a correction.
   - **Response (`200`)**:
     ```json
     {
       "session": { "_id": "uuid", "records": [...] },
       "correction": {
         "_id": "uuid",
         "sessionId": "uuid",
         "enrollmentNo": "CCWS2026-101",
         "previousStatus": "absent",
         "newStatus": "present",
         "reason": "Student forgot device; verified physically in robotics lab.",
         "correctedBy": "Ms. Manpreet (Grades 8-10)",
         "correctedAt": "2026-12-04T09:10:00Z"
       }
     }
     ```

3. **`POST /api/mentor/attendance/:id/bulk`**
   - **Auth**: `requireAuth`
   - **Request Body**:
     ```json
     {
       "updates": [
         { "enrollmentNo": "CCWS2026-101", "status": "present" },
         { "enrollmentNo": "CCWS2026-102", "status": "excused" }
       ],
       "reason": "Batch roll-call reconciliation after showcase"
     }
     ```
   - **Response (`200`)**: `{ "updatedCount": 2, "correctionsLogged": 1, "session": { ... } }`

4. **`GET /api/mentor/attendance/:id/corrections`**
   - **Auth**: `requireAuth`
   - **Response (`200`)**:
     ```json
     {
       "sessionId": "uuid",
       "corrections": [
         {
           "_id": "uuid",
           "enrollmentNo": "CCWS2026-101",
           "studentName": "Riya Verma",
           "previousStatus": "absent",
           "newStatus": "present",
           "reason": "Medical note verified",
           "correctedBy": "Ms. Manpreet",
           "correctedAt": "2026-12-04T09:10:00Z"
         }
       ]
     }
     ```

5. **`GET /api/mentor/audit-logs`**
   - **Auth**: `requireAuth`
   - **Query**: `?action=&limit=50`
   - **Response (`200`)**: `{ "logs": [{ "_id", "action", "actorLabel", "targetType", "targetId", "details", "createdAt" }] }`

---

### (b) Facility / Venue & Equipment Booking with Time-Overlap Detection

1. **`GET /api/facilities`**
   - **Auth**: Public or authenticated
   - **Response (`200`)**:
     ```json
     {
       "facilities": [
         { "id": "atl-robotics-lab", "name": "ATL Robotics Lab", "type": "lab", "capacity": 35 },
         { "id": "main-auditorium", "name": "Main Auditorium", "type": "hall", "capacity": 300 },
         { "id": "stem-seminar-room", "name": "STEM Seminar Room", "type": "room", "capacity": 40 },
         { "id": "culinary-studio", "name": "Culinary Studio", "type": "lab", "capacity": 24 },
         { "id": "black-box-theatre", "name": "Black Box Theatre", "type": "studio", "capacity": 60 },
         { "id": "portable-pa-kit", "name": "Portable PA & Mic Kit #1", "type": "equipment", "capacity": 1 }
       ]
     }
     ```

2. **`GET /api/club-space/facility-bookings`**
   - **Auth**: `requireClubParticipant` (also readable by Admin via `GET /api/admin/facility-bookings` under `requireAdmin`)
   - **Query**: `?facilityName=&date=&fromDate=&toDate=&scope=school|club` (defaults to `school` visibility of busy slots; `purpose` of other clubs may remain brief/redacted or visible for coordination while PII is excluded).
   - **Response (`200`)**:
     ```json
     {
       "bookings": [
         {
           "_id": "uuid",
           "clubId": "robotics",
           "clubName": "Robotics",
           "facilityName": "ATL Robotics Lab",
           "facilityType": "lab",
           "bookingDate": "2026-12-10",
           "startTime": "14:00",
           "endTime": "15:30",
           "purpose": "Line Follower Calibration",
           "expectedHeadcount": 22,
           "status": "confirmed",
           "bookedBy": "Ms. Manpreet"
         }
       ]
     }
     ```

3. **`POST /api/mentor/facility-bookings`**
   - **Auth**: `requireAuth`
   - **Request Body**:
     ```json
     {
       "facilityName": "ATL Robotics Lab",
       "facilityType": "lab",
       "bookingDate": "2026-12-10",
       "startTime": "14:00",
       "endTime": "15:30",
       "purpose": "Line Follower Calibration",
       "expectedHeadcount": 22
     }
     ```
   - **Validation & Overlap Rule**:
     - `bookingDate` must match `YYYY-MM-DD`; `startTime` & `endTime` must match `HH:MM` (`00:00`–`23:59`) with `startTime < endTime`.
     - Overlap condition across ALL clubs within same `school_id`:
       `facility_name = req.facilityName AND booking_date = req.bookingDate AND status IN ('pending', 'confirmed') AND start_time < req.endTime AND end_time > req.startTime`.
     - Execute inside a Postgres transaction / advisory check so back-to-back bookings (`14:00–15:00` and `15:00–16:00`) are allowed (`end_time = next.start_time` is non-overlapping), while any true overlap returns `409 Conflict`:
       ```json
       {
         "error": "ATL Robotics Lab is already reserved from 14:00 to 15:30 by Robotics Club.",
         "code": "FACILITY_OVERLAP",
         "conflict": { "_id": "uuid", "clubId": "robotics", "startTime": "14:00", "endTime": "15:30" }
       }
       ```
   - **Response (`201`)**: `{ "booking": { ... } }`

4. **`PATCH /api/mentor/facility-bookings/:id` & `DELETE /api/mentor/facility-bookings/:id`**
   - **Auth**: `requireAuth` (scoped to `req.mentor.clubId`; `DELETE` sets `status = 'cancelled'` or deletes future booking and logs to `audit_logs`).
   - Admin override: `PATCH /api/admin/facility-bookings/:id` (`requireAdmin`) can confirm/cancel any club booking.

---

### (c) NEP 2020 / PARAKH Competency Tagging, SEWA Hours, 360° Reflections, Groq HPC Remark Generator & CSV Export

Standardized `NEP_COMPETENCIES` enum (`competencyTags` array elements):
`["Critical Thinking", "Creativity & Innovation", "Communication", "Collaboration", "Leadership", "Civic & SEWA Engagement", "Digital & Technical Literacy"]`

1. **`PUT /api/mentor/entities/:kind/:id/competencies`**
   - **Auth**: `requireAuth` (`kind` in `'task' | 'event' | 'activity' | 'badge'`)
   - **Request Body**: `{ "competencyTags": ["Critical Thinking", "Leadership"], "sewaHours": 2.5 }` (`0 <= sewaHours <= 500`)
   - **Response (`200`)**: `{ "kind": "task", "id": "uuid", "competencyTags": [...], "sewaHours": 2.5 }`

2. **`GET /api/club-space/reflections`**
   - **Auth**: `requireClubParticipant` (Query: `?term=2026-27-T1`; students receive only their own rows; mentors receive all club rows joined with active roster stats).
   - **Response (`200`)**:
     ```json
     {
       "term": "2026-27-T1",
       "reflections": [
         {
           "_id": "uuid",
           "enrollmentNo": "CCWS2026-101",
           "studentName": "Riya Verma",
           "selfRating": 5,
           "strengthsNote": "Built ultrasonic obstacle avoider.",
           "growthGoal": "Lead PID tuning workshop next term.",
           "sewaReflection": "Mentored Grade 6 students during showcase.",
           "competencySelfTags": ["Collaboration", "Digital & Technical Literacy"],
           "mentorObservation": "Consistently helps juniors debug circuits.",
           "peerAppreciation": "Clear communicator during build reviews.",
           "aiHpcRemark": "",
           "approvedForHpc": true,
           "sewaHoursTotal": 6.5,
           "attendancePct": 92
         }
       ]
     }
     ```

3. **`PUT /api/student/reflections`**
   - **Auth**: `requireStudentAuth`
   - **Request Body**:
     ```json
     {
       "term": "2026-27-T1",
       "selfRating": 5,
       "strengthsNote": "...",
       "growthGoal": "...",
       "sewaReflection": "...",
       "competencySelfTags": ["Collaboration"]
     }
     ```
   - **Response (`200`)**: `{ "reflection": { ... } }` (upserted cleanly on `(school_id, club_id, enrollment_no, term)`).

4. **`PUT /api/mentor/reflections/:enrollmentNo`**
   - **Auth**: `requireAuth`
   - **Request Body**: `{ "term": "2026-27-T1", "mentorObservation": "...", "peerAppreciation": "...", "aiHpcRemark": "...", "approvedForHpc": true }`
   - **Response (`200`)**: `{ "reflection": { ... } }`

5. **`POST /api/mentor/hpc/generate-remark`**
   - **Auth**: `requireAuth`
   - **Request Body**: `{ "enrollmentNo": "CCWS2026-101", "term": "2026-27-T1", "saveDraft": true }`
   - **Behavior**: Server gathers verified student metrics (attendance %, completed tasks count, badges, top competency tags, SEWA hours, student self-reflection) and calls Groq LLaMA (`llama-3.1-8b-instant`) to draft a 2–3 sentence CBSE/NEP 2020 PARAKH Holistic Progress Card qualitative remark (returning deterministic template fallback if `GROQ_API_KEY` is absent in test/offline mode).
   - **Response (`200`)**:
     ```json
     {
       "enrollmentNo": "CCWS2026-101",
       "term": "2026-27-T1",
       "aiHpcRemark": "Riya demonstrated strong Digital & Technical Literacy and Collaboration...",
       "metricsUsed": { "attendancePct": 92, "sewaHours": 6.5, "badgesCount": 2, "tasksCompleted": 5 }
     }
     ```

6. **`GET /api/mentor/hpc/export.csv`**
   - **Auth**: `requireAuth`
   - **Query**: `?term=2026-27-T1`
   - **Headers**: `Content-Type: text/csv; charset=utf-8`, `Content-Disposition: attachment; filename="ccws-hpc-${clubId}-${term}.csv"`
   - **Columns**: `enrollment_no,student_name,grade,section,house,club_id,term,attendance_pct,tasks_completed,badges_earned,sewa_hours,top_competencies,self_rating,student_reflection,mentor_observation,hpc_remark,hpc_approved`

---

### (d) Student Digital Portfolio Aggregation Endpoint

1. **`GET /api/student/portfolio`**
   - **Auth**: `requireStudentAuth`
   - **Response (`200`)**:
     ```json
     {
       "profile": {
         "enrollmentNo": "CCWS2026-101",
         "name": "Riya Verma",
         "grade": "10",
         "section": "A",
         "role": "vice_president",
         "house": "Sapphire",
         "bio": "Robotics builder & junior mentor.",
         "portfolioPublic": true,
         "clubId": "robotics",
         "clubName": "Robotics"
       },
       "summary": {
         "attendancePct": 95,
         "sessionsAttended": 11,
         "tasksCompleted": 6,
         "badgesEarned": 3,
         "sewaHours": 8.0,
         "housePointsEarned": 45
       },
       "competencyBreakdown": [
         { "competency": "Digital & Technical Literacy", "count": 5 },
         { "competency": "Leadership", "count": 3 }
       ],
       "badges": [{ "_id": "uuid", "title": "Best Project", "note": "...", "competencyTags": [...], "sewaHours": 2, "awardedAt": "..." }],
       "completedTasks": [{ "_id": "uuid", "title": "...", "competencyTags": [...], "sewaHours": 1.5, "completedAt": "...", "note": "..." }],
       "attendedEvents": [{ "_id": "uuid", "title": "...", "eventDate": "...", "sewaHours": 2 }],
       "reflections": [{ "term": "2026-27-T1", "selfRating": 5, "growthGoal": "...", "aiHpcRemark": "...", "approvedForHpc": true }],
       "publicSharePath": "/student.html?portfolio=robotics/CCWS2026-101"
     }
     ```

2. **`PATCH /api/student/portfolio/profile`**
   - **Auth**: `requireStudentAuth`
   - **Request Body**: `{ "bio"?: string, "house"?: string, "portfolioPublic"?: boolean }`
   - **Response (`200`)**: `{ "profile": { "bio", "house", "portfolioPublic" } }`

3. **`GET /api/public/portfolio/:clubId/:enrollmentNo`**
   - **Auth**: Public
   - **Behavior**: Returns `404` unless member exists, `status === 'active'`, and `portfolioPublic === true`. Excludes private chat messages, mentor draft notes unless `approvedForHpc === true`, email, and credentials.
   - **Response (`200`)**: Same verified showcase shape (`profile`, `summary`, `competencyBreakdown`, `badges`, `approvedHpcRemarks`).

---

### (e) Inter-House Cup Ledger & Public Standings Endpoint

Canonical CCWS Houses (default suggestions, normalized case-insensitively): `Amber`, `Emerald`, `Ruby`, `Sapphire`.

1. **`GET /api/houses/standings`**
   - **Auth**: Public
   - **Query**: `?schoolId=ccws&limit=20`
   - **Response (`200`)**:
     ```json
     {
       "schoolId": "ccws",
       "leader": { "house": "Sapphire", "points": 340 },
       "standings": [
         { "house": "Sapphire", "points": 340, "memberCount": 14, "awardsCount": 19 },
         { "house": "Crimson", "points": 295, "memberCount": 12, "awardsCount": 16 }
       ],
       "byClub": [
         { "clubId": "robotics", "house": "Sapphire", "points": 150 }
       ],
       "recentAwards": [
         {
           "_id": "uuid",
           "house": "Sapphire",
           "clubId": "robotics",
           "studentName": "Riya Verma",
           "points": 25,
           "sourceType": "badge",
           "reason": "Best Project — Autonomous Rover",
           "awardedAt": "2026-12-04T09:00:00Z"
         }
       ]
     }
     ```

2. **`GET /api/mentor/house-points` & `POST /api/mentor/house-points`**
   - **Auth**: `requireAuth`
   - **POST Request Body**:
     ```json
     {
       "house": "Sapphire",
       "enrollmentNo": "CCWS2026-101",
       "points": 20,
       "sourceType": "event_win",
       "sourceId": "evt-robowars-2026",
       "reason": "1st Place — Inter-Club RoboWars"
     }
     ```
     - Deduplicated by unique index on `(school_id, source_type, source_id, enrollment_no)`. Duplicate submission returns `409 Conflict` (`{ error: "House points already awarded for this source and student.", code: "DUPLICATE_HOUSE_AWARD" }`).
   - **Response (`201`)**: `{ "entry": { ... } }`

3. **`POST /api/admin/house-points` & `DELETE /api/admin/house-points/:id`**
   - **Auth**: `requireAdmin` (`DELETE` requires non-empty `{ reason }` body for audit log trail).

---

### (f) Principal's Command Centre KPIs, Inspection Dossier & Admin AI Insights

1. **`GET /api/admin/command-centre`**
   - **Auth**: `requireAdmin`
   - **Query**: `?schoolId=ccws&term=2026-27-T1`
   - **Response (`200`)**:
     ```json
     {
       "schoolId": "ccws",
       "generatedAt": "2026-12-04T16:00:00Z",
       "kpis": {
         "totalClubs": 7,
         "activeMembers": 248,
         "overallAttendancePct": 89,
         "totalSewaHours": 412.5,
         "hpcCompletionPct": 74,
         "pendingApprovals": 3,
         "upcomingFacilityBookings": 6,
         "securityLockouts24h": 1,
         "attendanceCorrections7d": 4
       },
       "competencyDistribution": [
         { "competency": "Collaboration", "count": 82 },
         { "competency": "Critical Thinking", "count": 69 }
       ],
       "houseCupLeader": { "house": "Sapphire", "points": 340 },
       "clubs": [
         {
           "clubId": "robotics",
           "name": "Robotics",
           "mentorName": "Ms. Manpreet (Grades 8-10)",
           "activeMembers": 38,
           "attendancePct": 92,
           "sewaHours": 78.0,
           "tasksDone": 14,
           "tasksTotal": 16,
           "approvedActivities": 6,
           "pendingActivities": 1,
           "badgesCount": 9,
           "healthScore": 94
         }
       ]
     }
     ```

2. **`GET /api/admin/inspection-dossier`**
   - **Auth**: `requireAdmin`
   - **Query**: `?schoolId=ccws&term=2026-27-T1`
   - **Response (`200`)**:
     Structured accreditation dossier (`CBSE / NEP 2020 / SEWA` print & JSON export):
     ```json
     {
       "schoolId": "ccws",
       "academicTerm": "2026-27-T1",
       "generatedAt": "2026-12-04T16:00:00Z",
       "executiveSummary": { ... },
       "governanceAndSafeguarding": {
         "peerChatOversightEnabled": true,
         "studentSafeguardingBannerActive": true,
         "rateLimitingActive": true,
         "totalAuditEvents30d": 124,
         "attendanceCorrections30d": 5
       },
       "nepParakhCompliance": {
         "taggedActivitiesCount": 24,
         "taggedTasksCount": 19,
         "reflectionsSubmitted": 142,
         "approvedHpcRemarks": 118,
         "totalSewaHoursVerified": 412.5
       },
       "clubByClubAudit": [ ... ],
       "houseStandings": [ ... ],
       "facilityUtilization": [ ... ],
       "recentAuditLogs": [ ... ]
     }
     ```

3. **`POST /api/admin/ai-insights`**
   - **Auth**: `requireAdmin` (optional `chatRateLimit` reuse or admin bucket)
   - **Request Body**: `{ "term": "2026-27-T1", "focusClubId"?: "robotics", "question"?: "Which clubs need mentor support before term-end HPC deadlines?" }`
   - **Behavior**: Compiles compact school-wide Postgres metrics (`kpis`, per-club engagement outliers, pending queues, SEWA gaps) and prompts Groq LLaMA for executive analysis (deterministic metrics-based summary fallback if `GROQ_API_KEY` is unavailable).
   - **Response (`200`)**:
     ```json
     {
       "summary": "School-wide club participation stands at 89% attendance with 412.5 SEWA hours logged...",
       "highlights": ["Robotics and Eco clubs lead NEP competency coverage."],
       "risks": ["Literary Club has 3 unapproved activity drafts pending review."],
       "recommendations": ["Send reminder for Term 1 360-degree student self-reflections before Dec 15."],
       "metricsSnapshot": { "activeMembers": 248, "overallAttendancePct": 89, "totalSewaHours": 412.5 }
     }
     ```


---

## 11. Multi-Tenant White-Labeling, Onboarding & Editorial UI System (Batches 1–3 + `/unslop`)

### 11.1 Security & Serverless Hardening (Batch 1)
- **Static Isolation:** `backend/*` is blocked from static HTTP serving in `backend/server.js`.
- **Auth & CORS:** Production `JWT_SECRET` guard, CORS allowlist, `runGroqWithBudget` timeout guard, `409` correction-reason guardrail on `PATCH /api/mentor/attendance/:id`, and `0`-activity empty-state fix on `GET /api/activities/:clubId`.
- **Dynamic Club Pages:** `/club.html?club=<slug>` renders any DB-backed club without static HTML folders.

### 11.2 Day-1 School Onboarding (Batch 2)
- **Bulk CSV Import & Printable Credential Slips:** `js/shared/csv-slips.js` + `/admin` bulk roster import.
- **School Config:** Custom House names/colors, campus venues/labs, active academic term, 4-step **School Onboarding Checklist** (`#setupChecklistCard`), and simplified Add Club modal.
- **Self-Service Passwords:** `POST /api/admin/change-password` and `POST /api/mentor/change-password`.

### 11.3 White-Labeling, Multi-Tenancy & Unified Student Login (Batch 3)
- **White-Label Branding:** `school_config` (`short_name`, `tagline`, `logo_url`, `crest_url`, `primary_color`, `accent_color`, `gold_color`, `custom_domain`), exposed via `GET /api/public/school-config` and `PUT /api/admin/school-config`, and applied via `js/shared/branding.js` (`applySchoolBranding()`).
- **Tenant Provisioning & Isolation:** `resolveTenantSchoolId(req)` + `GET/POST /api/admin/schools` (`#tenantProvisionForm`). PostgreSQL constraints on `club_settings` and `club_members` (`uq_club_members_school_club_enr`) are scoped by `school_id`.
- **Unified Multi-Club Student Login:** `clubId` is optional on `POST /api/student/login` (`findByEnrollmentAcrossSchool`); `POST /api/student/switch-club` + `#studentClubSwitcher` allow instant switching across enrolled clubs.

### 11.4 Editorial Paper & Ink UI System (`/unslop`)
- **Tokens & Typography (`ccws-theme.css`, `backend/portal/portal-theme.css`):** Warm paper (`#FAF9F6`), white cards (`#FFFFFF`), ink (`#141414`), `1.5px` ink borders, and local fonts (`Champ`, `Degular`, `Hello Organichand`, `DM Sans`).
- **Public Discovery (`explore.html`, `main.js`):** Sticky editorial masthead, split hero with Mood Picker (`#exploreFilters`) and 3D Featured Club Pass (`#featuredClubPass`), compact `#exploreHouseCup` ticker, and 3-column `#clubsList` grid.
- **Portal Ergonomics:** Sticky `232px` Left Navigation Rail (`.cc-portal-shell` / `.cc-admin-shell`) on desktop (`>= 1024px`) across `dashboard.html`, `student.html`, and `admin.html`, plus styled `openConfirmModal()` dialogs in `js/admin/admin.js`.
- **Motion:** Crisp `160ms` fade transitions (`page-transitions.js`), explicit property transitions on `cubic-bezier(0.22, 1, 0.36, 1)`, and `prefers-reduced-motion: reduce` support.
