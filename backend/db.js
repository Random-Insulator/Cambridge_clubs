"use strict";

const { neon, Pool: NeonPool } = require("@neondatabase/serverless");
const { Pool: PgPool } = require("pg");
const bcrypt = require("bcryptjs");
const fs = require("fs");
const path = require("path");
const { v4: uuidv4 } = require("uuid");

const DATA_DIR = path.join(__dirname, "data");
const SCHEMA_SQL_PATH = path.join(__dirname, "schema.sql");

const PARAKH_COMPETENCIES = [
  "Leadership",
  "Collaboration",
  "Critical Thinking",
  "Communication",
  "Creativity",
  "Environmental Stewardship",
  "Problem Solving",
  "Responsibility"
];

const PEER_NOMINATION_CATEGORIES = [
  "Best Collaborator",
  "Most Helpful Team Member",
  "Creative Problem Solver",
  "Outstanding Leadership"
];

function normalizeCompetencyTags(raw) {
  let list = [];
  if (Array.isArray(raw)) {
    list = raw;
  } else if (typeof raw === "string") {
    const trimmed = raw.trim();
    if (trimmed.startsWith("[")) {
      try { list = JSON.parse(trimmed); } catch { list = []; }
    } else if (trimmed) {
      list = trimmed.split(",");
    }
  }
  const byLower = new Map(PARAKH_COMPETENCIES.map(c => [c.toLowerCase(), c]));
  const seen = new Set();
  const out = [];
  for (const item of (Array.isArray(list) ? list : [])) {
    const key = String(item || "").trim().toLowerCase();
    const canonical = byLower.get(key);
    if (canonical && !seen.has(canonical)) {
      seen.add(canonical);
      out.push(canonical);
    }
  }
  return out;
}

function parseSewaHours(raw) {
  const num = Number(raw);
  if (!Number.isFinite(num) || num <= 0) return 0;
  return Math.round(Math.min(500, num) * 100) / 100;
}

// ─── Unified Postgres Driver (Neon Serverless, Local pg Pool, or Embedded PGlite) ──
let _sql = null;
let _pgPool = null;
let _neonPool = null;
let _pglite = null;
let _pgReady = false;
let _pgSchemaInitialized = false;
let _connectPromise = null;
let _seedPromise = null;
let _seeded = false;
let _mode = "unconfigured";
let _lastError = "";

function getPostgresUrl() {
  return process.env.LOCAL_DATABASE_URL
    || process.env.DATABASE_URL
    || process.env.POSTGRES_URL
    || process.env.NEON_DATABASE_URL
    || "";
}

function isLocalPostgresConfig(url) {
  if (process.env.LOCAL_DATABASE_URL) return true;
  if (!url && (process.env.PGHOST || process.env.PGDATABASE)) return true;
  if (!url) return false;
  return /^postgres(?:ql)?:\/\/[^/]*?(localhost|127\.0\.0\.1|0\.0\.0\.0|::1)(?:[:/]|$)/i.test(url);
}

function buildParameterizedSql(strings, values) {
  let query = strings[0];
  for (let i = 0; i < values.length; i++) {
    query += "$" + (i + 1) + strings[i + 1];
  }
  return query;
}

function createPgClientTag(queryable) {
  return async function sqlTag(strings, ...values) {
    const query = buildParameterizedSql(strings, values);
    const result = await queryable.query(query, values);
    return result.rows || [];
  };
}

function createPgliteTag(pgInstance) {
  const fn = async function sqlTag(strings, ...values) {
    const query = buildParameterizedSql(strings, values);
    const result = await pgInstance.query(query, values);
    return result.rows || [];
  };
  fn.unsafe = async (rawSql) => pgInstance.exec(rawSql);
  return fn;
}

function getSql() {
  if (!_sql) throw new Error("Postgres connection not initialized");
  return _sql;
}

function splitSqlStatements(sqlText) {
  const cleaned = String(sqlText || "")
    .replace(/--[^\n\r]*/g, "");
  const statements = [];
  let current = "";
  let inSingle = false;
  let inDouble = false;
  let inDollar = false;

  for (let i = 0; i < cleaned.length; i++) {
    const ch = cleaned[i];
    const next = cleaned[i + 1];
    if (!inSingle && !inDouble && ch === "$" && next === "$") {
      current += "$$";
      inDollar = !inDollar;
      i++;
      continue;
    }
    if (!inDollar && ch === "'" && !inDouble) {
      if (inSingle && next === "'") {
        current += "''";
        i++;
        continue;
      }
      inSingle = !inSingle;
    } else if (!inDollar && ch === '"' && !inSingle) {
      inDouble = !inDouble;
    }
    if (ch === ";" && !inSingle && !inDouble && !inDollar) {
      const trimmed = current.trim();
      if (trimmed) statements.push(trimmed);
      current = "";
    } else {
      current += ch;
    }
  }
  const tail = current.trim();
  if (tail) statements.push(tail);
  return statements;
}

async function ensurePostgresSchema() {
  if (_pgSchemaInitialized) return;
  const schemaSql = fs.readFileSync(SCHEMA_SQL_PATH, "utf8");

  if (_mode === "pg-postgres" && _pgPool) {
    await _pgPool.query(schemaSql);
  } else if (_mode === "pglite-postgres" && _pglite) {
    await _pglite.exec(schemaSql);
  } else if (_sql) {
    const statements = splitSqlStatements(schemaSql);
    for (const stmt of statements) {
      if (typeof _sql.unsafe === "function") {
        await _sql.unsafe(stmt);
      } else {
        await _sql.query(stmt, []);
      }
    }

  }

  const { runMigrations } = require("./migrate");
  await runMigrations(getSql());

  _pgSchemaInitialized = true;
}

async function withTransaction(fn) {
  if (!_pgReady) throw new Error("Postgres connection not initialized");

  if (_mode === "pglite-postgres" && _pglite) {
    return _pglite.transaction(async tx => fn(createPgliteTag(tx)));
  }

  if (_mode === "pg-postgres" && _pgPool) {
    const client = await _pgPool.connect();
    try {
      await client.query("BEGIN");
      const txSql = createPgClientTag(client);
      const result = await fn(txSql);
      await client.query("COMMIT");
      return result;
    } catch (err) {
      try { await client.query("ROLLBACK"); } catch {}
      throw err;
    } finally {
      client.release();
    }
  }

  if (_mode === "neon-postgres" && _neonPool) {
    const client = await _neonPool.connect();
    try {
      await client.query("BEGIN");
      const txSql = createPgClientTag(client);
      const result = await fn(txSql);
      await client.query("COMMIT");
      return result;
    } catch (err) {
      try { await client.query("ROLLBACK"); } catch {}
      throw err;
    } finally {
      client.release();
    }
  }

  return fn(getSql());
}

function generateReadableStudentPassword(clubId) {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let suffix = "";
  for (let i = 0; i < 4; i++) suffix += chars[Math.floor(Math.random() * chars.length)];
  return (clubId || "CCW").slice(0, 3).toUpperCase() + "-" + suffix;
}

async function seedIfEmpty(resolveClubMeta) {
  if (_seeded) return;
  if (_seedPromise) return _seedPromise;

  _seedPromise = (async () => {
    const sql = getSql();
    const now = new Date().toISOString();

    // 1. Seed clubs + mentors into PostgreSQL `clubs` table if empty
    const mentorsPath = path.join(DATA_DIR, "mentors.json");
    const mentorsList = fs.existsSync(mentorsPath)
      ? JSON.parse(fs.readFileSync(mentorsPath, "utf8"))
      : [];
    const mentorMap = new Map(mentorsList.map(m => [String(m.clubId || "").toLowerCase(), m]));

    const clubCountRows = await sql`SELECT COUNT(*)::int AS cnt FROM clubs WHERE school_id = 'ccws'`;
    if ((clubCountRows[0]?.cnt || 0) === 0) {
      const clubsPath = path.join(DATA_DIR, "clubs.json");
      const rawClubs = fs.existsSync(clubsPath) ? JSON.parse(fs.readFileSync(clubsPath, "utf8")) : [];
      const clubsMap = new Map(rawClubs.map((c, idx) => [String(c.clubId || "").toLowerCase(), { ...c, order: c.order ?? (idx + 1) }]));
      const unionIds = Array.from(new Set([...clubsMap.keys(), ...mentorMap.keys()].filter(Boolean)));

      for (let i = 0; i < unionIds.length; i++) {
        const cid = unionIds[i];
        const c = clubsMap.get(cid) || {};
        const m = mentorMap.get(cid) || {};
        const clubColor = c.color || "#1B2A3A";
        const isInDirectory = clubsMap.has(cid);
        await sql`
          INSERT INTO clubs (
            school_id, club_id, name, formatted_name, category, desc_text, color, bg, border,
            img, link, join_link, mentor_name, password_hash, timings, grades, day, sort_order, active
          ) VALUES (
            'ccws', ${cid}, ${String(c.name || m.name || cid)}, ${String(c.formattedName || c.name || m.name || cid)},
            ${String(c.category || "General")}, ${String(c.desc || "")}, ${clubColor},
            ${String(c.bg || `${clubColor}1a`)}, ${String(c.border || `${clubColor}33`)},
            ${String(c.img || "images/favicon.jpg")}, ${String(c.link || `club.html?club=${cid}`)},
            ${String(c.joinLink || "")}, ${String(c.mentorName || m.mentorName || "")},
            ${String(m.passwordHash || "")}, ${String(c.timings || "")}, ${String(c.grades || "")},
            ${String(c.day || "")}, ${Number(c.order ?? (i + 1))}, ${isInDirectory}
          )
          ON CONFLICT (school_id, club_id) DO NOTHING
        `;
      }
    }

    // 1b. Seed school_config for 'ccws' (venues, active_term, and initial admin passwordHash)
    const scRows = await sql`SELECT school_id, admin_password_hash FROM school_config WHERE school_id = 'ccws' LIMIT 1`;
    if (!scRows[0]) {
      const adminPath = path.join(DATA_DIR, "admin.json");
      const adminData = fs.existsSync(adminPath) ? JSON.parse(fs.readFileSync(adminPath, "utf8")) : {};
      const defaultVenues = ["Auditorium", "Robotics Lab", "Science Lab", "Computer Lab", "AV Room", "Sports Ground", "Library Hall"];
      await sql`
        INSERT INTO school_config (school_id, school_name, active_term, venues, admin_password_hash)
        VALUES ('ccws', 'Cambridge Court World School', '2026-27-T1', ${JSON.stringify(defaultVenues)}::jsonb, ${String(adminData.passwordHash || "")})
        ON CONFLICT (school_id) DO NOTHING
      `;
    } else if (!scRows[0].admin_password_hash) {
      const adminPath = path.join(DATA_DIR, "admin.json");
      const adminData = fs.existsSync(adminPath) ? JSON.parse(fs.readFileSync(adminPath, "utf8")) : {};
      if (adminData.passwordHash) {
        await sql`UPDATE school_config SET admin_password_hash = ${String(adminData.passwordHash)} WHERE school_id = 'ccws'`;
      }
    }

    // 2. Seed initial activities from activities.json if activities table is empty
    const actCountRows = await sql`SELECT COUNT(*)::int AS cnt FROM activities`;
    if ((actCountRows[0]?.cnt || 0) === 0) {
      const actPath = path.join(DATA_DIR, "activities.json");
      if (fs.existsSync(actPath)) {
        const localActs = JSON.parse(fs.readFileSync(actPath, "utf8"));
        if (Array.isArray(localActs) && localActs.length) {
          for (const act of localActs) {
            const id = String(act.id || uuidv4());
            const cid = String(act.clubId || "").toLowerCase();
            if (!cid) continue;
            await sql`
              INSERT INTO activities (id, school_id, club_id, data, competency_tags, sewa_hours)
              VALUES (
                ${id}, 'ccws', ${cid}, ${JSON.stringify(act)}::jsonb,
                ${JSON.stringify(Array.isArray(act.competencyTags) ? act.competencyTags : [])}::jsonb,
                ${Number(act.sewaHours || 0)}
              )
              ON CONFLICT (id) DO NOTHING
            `;
          }
        }
      }
    }


    // 3. Seed sample_members.json, pinned group welcome messages, and starter tasks per club
    const samplePath = path.join(DATA_DIR, "sample_members.json");
    if (!fs.existsSync(samplePath)) {
      _seeded = true;
      return;
    }
    const sample = JSON.parse(fs.readFileSync(samplePath, "utf8"));
    const allClubIds = Array.from(new Set((sample.members || []).map(m => m.clubId.toLowerCase())));

    for (const cid of allClubIds) {
      const existingCount = await members.countByClub(cid);
      if (existingCount === 0) {
        const clubMembers = (sample.members || []).filter(m => m.clubId.toLowerCase() === cid);
        if (clubMembers.length) {
          const defaultHouses = ["Amber", "Emerald", "Ruby", "Sapphire"];
          const docs = clubMembers.map((m, idx) => {
            const pwd = m.password || generateReadableStudentPassword(cid);
            return {
              clubId: cid,
              enrollmentNo: m.enrollmentNo.toUpperCase(),
              name: m.name || "",
              grade: m.grade || "",
              section: m.section || "",
              passwordHash: bcrypt.hashSync(pwd, 10),
              role: m.role || "member",
              house: m.house || defaultHouses[idx % defaultHouses.length],
              status: "active",
              addedBy: "seed",
              addedAt: now
            };
          });
          await members.insertMany(docs);
        }
      }

      const mFallback = mentorMap.get(cid);
      const meta = resolveClubMeta
        ? resolveClubMeta(cid)
        : { name: mFallback?.name || cid, mentorName: mFallback?.mentorName || "Club Mentor" };

      if ((await messages.countByClub(cid)) === 0) {
        await messages.create({
          clubId: cid,
          channel: "group",
          threadEnrollmentNo: "",
          senderRole: "mentor",
          senderId: "MENTOR",
          senderName: meta.mentorName || mFallback?.mentorName || "Club Mentor",
          senderBadge: "Mentor",
          body: `Welcome to the ${meta.name} Club group space! Check the Tasks tab for upcoming prep items and feel free to ask questions here or message me directly.`,
          pinned: true,
          createdAt: now
        });
      }

      if ((await tasks.countByClub(cid)) === 0) {
        await tasks.create({
          clubId: cid,
          title: `Prepare ideas for next ${meta.name} session`,
          description: "Bring notes or project updates to Monday/Tuesday club hour (2:00 – 2:50 PM).",
          assignedTo: "all",
          assignedToName: "All Members",
          dueDate: new Date(Date.now() + 5 * 86400000).toISOString().split("T")[0],
          priority: "normal",
          status: "todo",
          completedBy: [],
          createdByLabel: meta.mentorName || mFallback?.mentorName || "Mentor",
          createdAt: now
        });
      }
    }

    _seeded = true;
    // Migrate legacy JSONB attendance sessions into normalized relational tables if needed
    const backfillSql = getSql();
    const legacyRows = await backfillSql`
      SELECT l.* FROM club_attendance_sessions l
      LEFT JOIN attendance_sessions a ON a.id = l.id
      WHERE a.id IS NULL
    `;
    for (const lr of legacyRows) {
      const recs = parseJsonArray(lr.records_json);
      const hasCode = Boolean(lr.check_in_code);
      await backfillSql`
        INSERT INTO attendance_sessions (
          id, school_id, club_id, title, session_date, start_time, allow_self_checkin,
          check_in_code, code_expires_at, submitted, created_by, created_at
        ) VALUES (
          ${lr.id}, ${lr.school_id || "ccws"}, ${lr.club_id}, ${lr.title}, ${lr.session_date},
          ${lr.start_time || ""}, ${hasCode}, ${lr.check_in_code || ""}, ${lr.code_expires_at || ""},
          ${recs.length > 0}, ${lr.created_by || "Mentor"}, ${lr.created_at}
        ) ON CONFLICT (id) DO NOTHING
      `;
      for (const r of recs) {
        if (!r || !r.enrollmentNo) continue;
        const st = ["unmarked", "present", "absent", "excused", "late"].includes(r.status) ? r.status : "present";
        await backfillSql`
          INSERT INTO attendance_records (
            id, school_id, session_id, club_id, enrollment_no, status, source, marked_by, marked_at
          ) VALUES (
            ${uuidv4()}, ${lr.school_id || "ccws"}, ${lr.id}, ${lr.club_id}, ${r.enrollmentNo},
            ${st}, ${r.markedBy === "self-checkin" ? "student_self_checkin" : "mentor_roll_call"},
            ${r.markedBy || ""}, ${r.checkedInAt || lr.created_at}
          ) ON CONFLICT (session_id, enrollment_no) DO NOTHING
        `;
      }
    }

    console.log("✅ Seeded activities, mentors, and sample student members (where empty)");
  })().catch(err => {
    console.warn("Seed warning:", err.message);
  }).finally(() => {
    _seedPromise = null;
  });

  return _seedPromise;
}

async function connect(resolveClubMeta) {
  if (_pgReady && _sql) {
    await seedIfEmpty(resolveClubMeta);
    return;
  }
  if (_connectPromise) return _connectPromise;

  _connectPromise = (async () => {
    const pgUrl = getPostgresUrl();

    if (pgUrl && !isLocalPostgresConfig(pgUrl)) {
      try {
        _sql = neon(pgUrl);
        _neonPool = new NeonPool({ connectionString: pgUrl });
        _mode = "neon-postgres";
        await ensurePostgresSchema();
        _pgReady = true;
        _lastError = "";
        console.log("✅ Connected to Neon Postgres");
        await seedIfEmpty(resolveClubMeta);
        return;
      } catch (err) {
        _pgReady = false;
        _lastError = err.message || "Neon Postgres connection failed";
        console.error("Neon Postgres connection error:", err.message);
        throw new Error(`Database unavailable: could not connect to Postgres (${_lastError}).`);
      }
    }


    if (pgUrl || process.env.PGHOST || process.env.PGDATABASE) {
      try {
        _pgPool = new PgPool(pgUrl ? { connectionString: pgUrl } : undefined);
        await _pgPool.query("SELECT 1");
        _sql = createPgClientTag(_pgPool);
        _mode = "pg-postgres";
        await ensurePostgresSchema();
        _pgReady = true;
        _lastError = "";
        console.log("✅ Connected to local PostgreSQL (pg Pool)");
        await seedIfEmpty(resolveClubMeta);
        return;
      } catch (err) {
        if (process.env.LOCAL_DATABASE_URL || process.env.PGHOST) {
          _pgReady = false;
          _lastError = err.message || "Local PostgreSQL connection failed";
          throw new Error(`Database unavailable: could not connect to local Postgres (${_lastError}).`);
        }
        console.warn("Local pg Pool unavailable, trying embedded PGlite:", err.message);
      }
    }


    if (process.env.VERCEL) {
      _lastError = "DATABASE_URL / POSTGRES_URL is not configured";
      throw new Error(`Database unavailable: ${_lastError}.`);
    }

    try {
      const { PGlite } = require("@electric-sql/pglite");
      if (!_pglite) {
        const dataDir = process.env.PGLITE_DATA_DIR || undefined;
        _pglite = dataDir ? new PGlite(dataDir) : new PGlite();
      }
      _sql = createPgliteTag(_pglite);
      _mode = "pglite-postgres";
      await ensurePostgresSchema();
      _pgReady = true;
      _lastError = "";
      console.log("✅ Connected to embedded PGlite PostgreSQL");
      await seedIfEmpty(resolveClubMeta);
    } catch (err) {
      _pgReady = false;
      _lastError = err.message || "Embedded PGlite connection failed";
      console.error("PGlite error:", err.message);
      throw new Error(`Database unavailable: could not connect to Postgres (${_lastError}).`);
    }
  })();

  try {
    await _connectPromise;
  } finally {
    _connectPromise = null;
  }
}

function isReady() {
  return _pgReady && Boolean(_sql);
}

function getStatus() {
  const ready = isReady();
  return {
    ok: ready,
    readyState: ready ? 1 : 0,
    mode: _mode,
    error: ready ? null : (_lastError || "Database unavailable")
  };
}

// ─── Row Mappers ─────────────────────────────────────────────────────────────
function parseJsonArray(val) {
  if (Array.isArray(val)) return val;
  if (typeof val !== "string" || !val.trim()) return [];
  try {
    const parsed = JSON.parse(val);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function mapMemberRow(r) {
  if (!r) return null;
  return {
    _id: r.id,
    schoolId: r.school_id || "ccws",
    clubId: r.club_id,
    enrollmentNo: r.enrollment_no,
    name: r.name || "",
    grade: r.grade || "",
    section: r.section || "",
    passwordHash: r.password_hash,
    role: r.role || "member",
    status: r.status || "active",
    house: r.house || "",
    bio: r.bio || "",
    guardianConsent: Boolean(r.guardian_consent),
    portfolioPublic: Boolean(r.portfolio_public),
    addedBy: r.added_by || "seed",
    addedAt: r.added_at,
    lastLoginAt: r.last_login_at
  };
}

function mapTaskRow(r) {
  if (!r) return null;
  return {
    _id: r.id,
    schoolId: r.school_id || "ccws",
    clubId: r.club_id,
    title: r.title,
    description: r.description || "",
    assignedTo: r.assigned_to || "all",
    assignedToName: r.assigned_to_name || "All Members",
    dueDate: r.due_date || "",
    priority: r.priority || "normal",
    status: r.status || "todo",
    completedBy: Array.isArray(r.completed_by) ? r.completed_by : parseJsonArray(r.completed_by),
    competencyTags: Array.isArray(r.competency_tags) ? r.competency_tags : parseJsonArray(r.competency_tags),
    sewaHours: Number(r.sewa_hours || 0),
    createdByLabel: r.created_by_label || "Mentor",
    createdAt: r.created_at
  };
}

function mapMessageRow(r) {
  if (!r) return null;
  return {
    _id: r.id,
    schoolId: r.school_id || "ccws",
    clubId: r.club_id,
    channel: r.channel || "group",
    threadEnrollmentNo: r.thread_enrollment_no || "",
    senderRole: r.sender_role,
    senderId: r.sender_id,
    senderName: r.sender_name,
    senderBadge: r.sender_badge || "Member",
    recipientId: r.recipient_id || "",
    recipientName: r.recipient_name || "",
    body: r.body || "",
    attachment: r.attachment || undefined,
    pinned: Boolean(r.pinned),
    reported: Boolean(r.reported),
    reportCount: Number(r.report_count || 0),
    createdAt: r.created_at
  };
}

function mapPollRow(r) {
  if (!r) return null;
  return {
    _id: r.id,
    schoolId: r.school_id || "ccws",
    clubId: r.club_id,
    question: r.question,
    options: Array.isArray(r.options) ? r.options : parseJsonArray(r.options),
    createdBy: r.created_by || "Mentor",
    closed: Boolean(r.closed),
    createdAt: r.created_at
  };
}

function mapAttendanceRow(r, records = [], corrections = []) {
  if (!r) return null;
  return {
    _id: r.id,
    schoolId: r.school_id || "ccws",
    clubId: r.club_id,
    title: r.title,
    description: r.description || "",
    location: r.location || "",
    sessionDate: r.session_date,
    startTime: r.start_time || "",
    allowSelfCheckin: Boolean(r.allow_self_checkin),
    checkInCode: r.check_in_code || "",
    codeExpiresAt: r.code_expires_at || "",
    submitted: Boolean(r.submitted),
    submittedAt: r.submitted_at || "",
    submittedBy: r.submitted_by || "",
    locked: Boolean(r.locked),
    records: Array.isArray(records) ? records : parseJsonArray(r.records_json),
    corrections: Array.isArray(corrections) ? corrections : [],
    createdBy: r.created_by || "",
    createdAt: r.created_at
  };
}

function mapBookingRow(r) {
  if (!r) return null;
  const rName = r.resource_name || r.facility_name || "";
  return {
    _id: r.id,
    schoolId: r.school_id || "ccws",
    clubId: r.club_id,
    resourceName: rName,
    facilityName: r.facility_name || rName,
    facilityType: r.facility_type || "room",
    bookingDate: r.booking_date,
    startTime: r.start_time,
    endTime: r.end_time,
    purpose: r.purpose || "",
    expectedHeadcount: Number(r.expected_headcount || 0),
    status: r.status || "pending",
    adminNote: r.admin_note || "",
    bookedBy: r.booked_by || "",
    approvedBy: r.approved_by || "",
    reviewedBy: r.reviewed_by || "",
    reviewedAt: r.reviewed_at || "",
    createdAt: r.created_at
  };
}

function mapJoinRequestRow(r) {
  if (!r) return null;
  return {
    _id: r.id,
    schoolId: r.school_id || "ccws",
    clubId: r.club_id,
    enrollmentNo: r.enrollment_no,
    studentName: r.student_name,
    gradeSection: r.grade_section || "",
    email: r.email || "",
    interestNote: r.interest_note || "",
    status: r.status || "pending",
    claimCode: r.claim_code || "",
    initialPassword: r.initial_password || "",
    claimedAt: r.claimed_at || "",
    reviewedBy: r.reviewed_by || "",
    reviewedAt: r.reviewed_at || "",
    createdAt: r.created_at
  };
}

function mapResourceRow(r) {
  if (!r) return null;
  return {
    _id: r.id,
    schoolId: r.school_id || "ccws",
    clubId: r.club_id,
    title: r.title,
    description: r.description || "",
    category: r.category || "Guide",
    kind: r.kind || "link",
    url: r.url || "",
    fileId: r.file_id || "",
    fileName: r.file_name || "",
    mimeType: r.mime_type || "",
    size: Number(r.size || 0),
    createdBy: r.created_by || "",
    createdAt: r.created_at
  };
}

function mapEventRow(r) {
  if (!r) return null;
  return {
    _id: r.id,
    schoolId: r.school_id || "ccws",
    clubId: r.club_id,
    title: r.title,
    description: r.description || "",
    eventDate: r.event_date,
    startTime: r.start_time || "",
    location: r.location || "",
    rsvps: parseJsonArray(r.rsvps_json),
    competencyTags: Array.isArray(r.competency_tags) ? r.competency_tags : parseJsonArray(r.competency_tags),
    sewaHours: Number(r.sewa_hours || 0),
    createdBy: r.created_by || "",
    createdAt: r.created_at
  };
}

function mapBadgeRow(r) {
  if (!r) return null;
  return {
    _id: r.id,
    schoolId: r.school_id || "ccws",
    clubId: r.club_id,
    enrollmentNo: r.enrollment_no,
    studentName: r.student_name || "",
    title: r.title,
    icon: r.icon || "award",
    note: r.note || "",
    competencyTags: Array.isArray(r.competency_tags) ? r.competency_tags : parseJsonArray(r.competency_tags),
    sewaHours: Number(r.sewa_hours || 0),
    awardedBy: r.awarded_by || "",
    awardedAt: r.awarded_at
  };
}

function mapClubFileRow(r) {
  if (!r) return null;
  return {
    _id: r.id,
    schoolId: r.school_id || "ccws",
    clubId: r.club_id,
    storageProvider: r.storage_provider || "cloudinary",
    storageKey: r.storage_key || "",
    url: r.url,
    fileName: r.file_name,
    mimeType: r.mime_type || "application/octet-stream",
    sizeBytes: Number(r.size_bytes || 0),
    entityType: r.entity_type || "chat",
    entityId: r.entity_id || "",
    uploadedByRole: r.uploaded_by_role || "mentor",
    uploadedById: r.uploaded_by_id || "",
    createdAt: r.created_at
  };
}

function mapAuditRow(r) {
  if (!r) return null;
  return {
    _id: r.id,
    seq: Number(r.seq || 0),
    schoolId: r.school_id || "ccws",
    clubId: r.club_id || "",
    actorRole: r.actor_role,
    actorId: r.actor_id,
    actorLabel: r.actor_label || "",
    action: r.action,
    targetType: r.target_type || "",
    targetId: r.target_id || "",
    details: r.details || {},
    ipAddress: r.ip_address || "",
    createdAt: r.created_at ? new Date(r.created_at).toISOString() : ""
  };
}

// ─── Immutable Audit Log Helper ──────────────────────────────────────────────
async function logAuditEvent({
  schoolId = "ccws",
  clubId = "",
  actorRole,
  actorId,
  actorLabel = "",
  action,
  targetType = "",
  targetId = "",
  metadata = {},
  details,
  ipAddress = "",
  txSql = null
}) {
  try {
    if (!txSql && !isReady()) return null;
    const sql = txSql || getSql();
    const id = uuidv4();
    const payload = details !== undefined ? details : (metadata || {});
    const rows = await sql`
      INSERT INTO audit_logs (
        id, school_id, club_id, actor_role, actor_id, actor_label, action, target_type, target_id, details, ip_address
      ) VALUES (
        ${id}, ${schoolId || "ccws"}, ${String(clubId || "").toLowerCase()},
        ${String(actorRole || "system")}, ${String(actorId || "system")}, ${String(actorLabel || actorId || "")},
        ${String(action || "unknown")}, ${String(targetType || "")}, ${String(targetId || "")},
        ${JSON.stringify(payload)}::jsonb, ${String(ipAddress || "")}
      )
      RETURNING *
    `;
    return mapAuditRow(rows[0]);
  } catch (err) {
    console.warn("Audit log write warning:", err.message);
    return null;
  }
}

const auditLogs = {
  async list({ schoolId = "ccws", clubId = "", action = "", actorRole = "", page = 1, limit = 25 } = {}) {
    const sql = getSql();
    const cleanLimit = Math.max(1, Math.min(100, Number(limit) || 25));
    const cleanPage = Math.max(1, Number(page) || 1);
    const offset = (cleanPage - 1) * cleanLimit;
    const cid = clubId ? String(clubId).toLowerCase() : null;
    const act = action ? String(action) : null;
    const role = actorRole ? String(actorRole) : null;

    const countRows = await sql`
      SELECT COUNT(*)::int AS cnt
      FROM audit_logs
      WHERE school_id = ${schoolId}
        AND (${cid}::text IS NULL OR club_id = ${cid})
        AND (${act}::text IS NULL OR action = ${act})
        AND (${role}::text IS NULL OR actor_role = ${role})
    `;
    const total = countRows[0]?.cnt || 0;

    const rows = await sql`
      SELECT *
      FROM audit_logs
      WHERE school_id = ${schoolId}
        AND (${cid}::text IS NULL OR club_id = ${cid})
        AND (${act}::text IS NULL OR action = ${act})
        AND (${role}::text IS NULL OR actor_role = ${role})
      ORDER BY created_at DESC, seq DESC
      LIMIT ${cleanLimit} OFFSET ${offset}
    `;

    return {
      logs: rows.map(mapAuditRow),
      pagination: {
        page: cleanPage,
        limit: cleanLimit,
        total,
        totalPages: Math.max(1, Math.ceil(total / cleanLimit))
      }
    }
;
  }
};

// ─── Repositories (Single Unified PostgreSQL SQL Implementation) ─────────────
const activities = {
  async findPending(schoolId = "ccws") {
    const sql = getSql();
    const rows = await sql`
      SELECT data FROM activities
      WHERE school_id = ${schoolId}
        AND (
          COALESCE((data->>'approved')::boolean, false) = false
          OR COALESCE((data->>'deleteRequested')::boolean, false) = true
        )
      ORDER BY created_seq DESC
    `;
    return rows.map(r => r.data);
  },

  async findByClub(normalizedId, showAll, schoolId = "ccws") {
    const sql = getSql();
    const rows = showAll
      ? await sql`
          SELECT data, competency_tags, sewa_hours FROM activities
          WHERE school_id = ${schoolId} AND LOWER(club_id) = ${normalizedId}
          ORDER BY created_seq DESC
        `
      : await sql`
          SELECT data, competency_tags, sewa_hours FROM activities
          WHERE school_id = ${schoolId}
            AND LOWER(club_id) = ${normalizedId}
            AND COALESCE((data->>'approved')::boolean, false) = true
          ORDER BY created_seq DESC
        `;
    return rows.map(r => ({
      ...r.data,
      competencyTags: Array.isArray(r.competency_tags) ? r.competency_tags : (r.data?.competencyTags || parseJsonArray(r.competency_tags)),
      sewaHours: Number(r.sewa_hours ?? r.data?.sewaHours ?? 0)
    }));
  },

  async updateEntityMeta(id, clubId, { competencyTags, sewaHours }) {
    const sql = getSql();
    const cleanTags = normalizeCompetencyTags(competencyTags);
    const cleanSewa = parseSewaHours(sewaHours);
    const rows = await sql`
      UPDATE activities
      SET competency_tags = ${JSON.stringify(cleanTags)}::jsonb,
          sewa_hours = ${cleanSewa},
          data = data || ${JSON.stringify({ competencyTags: cleanTags, sewaHours: cleanSewa })}::jsonb
      WHERE id = ${id} AND LOWER(club_id) = LOWER(${clubId})
      RETURNING data, competency_tags, sewa_hours
    `;
    if (!rows.length) return null;
    return {
      ...rows[0].data,
      competencyTags: cleanTags,
      sewaHours: cleanSewa
    };
  },

  async create(obj) {
    const sql = getSql();
    const id = obj.id || uuidv4();
    const clubId = (obj.clubId || "").toLowerCase();
    const schoolId = obj.schoolId || "ccws";
    await sql`
      INSERT INTO activities (id, school_id, club_id, data, competency_tags, sewa_hours)
      VALUES (
        ${id}, ${schoolId}, ${clubId}, ${JSON.stringify(obj)}::jsonb,
        ${JSON.stringify(Array.isArray(obj.competencyTags) ? obj.competencyTags : [])}::jsonb,
        ${Number(obj.sewaHours || 0)}
      )
      ON CONFLICT (id) DO UPDATE SET
        data = EXCLUDED.data,
        competency_tags = EXCLUDED.competency_tags,
        sewa_hours = EXCLUDED.sewa_hours
    `;
    return obj;
  },

  async approveById(id, now, schoolId = "ccws") {
    const sql = getSql();
    const rows = await sql`
      UPDATE activities
      SET data = data || ${JSON.stringify({ approved: true, approvedAt: now })}::jsonb
      WHERE id = ${id} AND school_id = ${schoolId}
      RETURNING data
    `;
    return rows[0] ? rows[0].data : null;
  },

  async deleteById(id, schoolId = "ccws") {
    const sql = getSql();
    const rows = await sql`DELETE FROM activities WHERE id = ${id} AND school_id = ${schoolId} RETURNING data`;
    return rows[0] ? rows[0].data : null;
  },

  async cancelDeleteById(id) {
    const sql = getSql();
    await sql`
      UPDATE activities
      SET data = (data - 'deleteRequestedAt') || '{"deleteRequested": false}'::jsonb
      WHERE id = ${id}
    `;
  },

  async requestDeleteById(id, now) {
    const sql = getSql();
    const rows = await sql`
      UPDATE activities
      SET data = data || ${JSON.stringify({ deleteRequested: true, deleteRequestedAt: now })}::jsonb
      WHERE id = ${id}
      RETURNING data
    `;
    return rows[0] ? rows[0].data : null;
  }
};

const DEFAULT_VENUES = ["Auditorium", "Robotics Lab", "Science Lab", "Computer Lab", "AV Room", "Sports Ground", "Library Hall"];

const schoolConfig = {
  _mapRow(r, fallbackId = "ccws") {
    if (!r) {
      return {
        schoolId: fallbackId,
        schoolName: "Cambridge Court World School",
        shortName: "CCWS",
        tagline: "Co-Curricular Excellence · NEP 2020 & PARAKH Portal",
        logoUrl: "/images/favicon.jpg",
        crestUrl: "/images/ccws_badge.png",
        primaryColor: "#1B2A3A",
        accentColor: "#8B1D2C",
        goldColor: "#D4AF37",
        customDomain: "",
        activeTerm: "2026-27-T1",
        venues: [...DEFAULT_VENUES],
        updatedAt: new Date().toISOString()
      };
    }
    const venues = Array.isArray(r.venues) && r.venues.length ? r.venues : [...DEFAULT_VENUES];
    return {
      schoolId: r.school_id || fallbackId,
      schoolName: r.school_name || "Cambridge Court World School",
      shortName: r.short_name || "CCWS",
      tagline: r.tagline || "Co-Curricular Excellence · NEP 2020 & PARAKH Portal",
      logoUrl: r.logo_url || "/images/favicon.jpg",
      crestUrl: r.crest_url || "/images/ccws_badge.png",
      primaryColor: r.primary_color || "#1B2A3A",
      accentColor: r.accent_color || "#8B1D2C",
      goldColor: r.gold_color || "#D4AF37",
      customDomain: r.custom_domain || "",
      peerChatEnabled: r.peer_chat_enabled !== false,
      frameworkLabel: r.framework_label || "SEWA",
      activeTerm: r.active_term || "2026-27-T1",
      venues,
      updatedAt: r.updated_at ? new Date(r.updated_at).toISOString() : ""
    };
  },

  async get(schoolId = "ccws") {
    const sql = getSql();
    const rows = await sql`
      SELECT school_id, school_name, short_name, tagline, logo_url, crest_url,
             primary_color, accent_color, gold_color, custom_domain,
             peer_chat_enabled, framework_label, active_term, venues, updated_at
      FROM school_config WHERE school_id = ${schoolId} LIMIT 1
    `;
    return this._mapRow(rows[0], schoolId);
  },

  async findByHost(hostname = "") {
    const cleanHost = String(hostname || "").split(":")[0].trim().toLowerCase();
    if (!cleanHost) return null;
    const sql = getSql();
    const exactRows = await sql`
      SELECT school_id FROM school_config
      WHERE LOWER(custom_domain) = ${cleanHost} AND custom_domain != ''
      LIMIT 1
    `;
    if (exactRows[0]?.school_id) return exactRows[0].school_id;
    const sub = cleanHost.split(".")[0];
    if (sub && sub !== "localhost" && sub !== "127" && sub !== "www") {
      const subRows = await sql`SELECT school_id FROM school_config WHERE LOWER(school_id) = ${sub} LIMIT 1`;
      if (subRows[0]?.school_id) return subRows[0].school_id;
    }
    return null;
  },

  async listSchools() {
    const sql = getSql();
    const rows = await sql`
      SELECT school_id, school_name, short_name, tagline, logo_url, crest_url,
             primary_color, accent_color, gold_color, custom_domain,
             active_term, venues, updated_at
      FROM school_config ORDER BY school_id ASC
    `;
    return rows.map(r => this._mapRow(r, r.school_id));
  },

  async getAdminAuth(schoolId = "ccws") {
    const sql = getSql();
    const rows = await sql`SELECT school_id, admin_password_hash FROM school_config WHERE school_id = ${schoolId} LIMIT 1`;
    return rows[0] ? { schoolId: rows[0].school_id, adminPasswordHash: rows[0].admin_password_hash || "" } : null;
  },

  async update(schoolId = "ccws", {
    schoolName, shortName, tagline, logoUrl, crestUrl,
    primaryColor, accentColor, goldColor, customDomain,
    peerChatEnabled, frameworkLabel,
    activeTerm, venues, adminPasswordHash, actorId = "admin", ipAddress = ""
  } = {}) {
    const sql = getSql();
    const cur = await this.get(schoolId);
    const curAuth = await this.getAdminAuth(schoolId);
    const cleanHex = (v, fb) => /^#[0-9a-f]{3,8}$/i.test(String(v || "").trim()) ? String(v).trim() : fb;

    const nextName = schoolName !== undefined && String(schoolName).trim() ? String(schoolName).trim().slice(0, 140) : cur.schoolName;
    const nextShort = shortName !== undefined && String(shortName).trim() ? String(shortName).trim().slice(0, 24) : cur.shortName;
    const nextTag = tagline !== undefined ? String(tagline).trim().slice(0, 180) : cur.tagline;
    const nextLogo = logoUrl !== undefined && String(logoUrl).trim() ? String(logoUrl).trim().slice(0, 500) : cur.logoUrl;
    const nextCrest = crestUrl !== undefined && String(crestUrl).trim() ? String(crestUrl).trim().slice(0, 500) : cur.crestUrl;
    const nextPrim = primaryColor !== undefined ? cleanHex(primaryColor, cur.primaryColor) : cur.primaryColor;
    const nextAcc = accentColor !== undefined ? cleanHex(accentColor, cur.accentColor) : cur.accentColor;
    const nextGold = goldColor !== undefined ? cleanHex(goldColor, cur.goldColor) : cur.goldColor;
    const nextDomain = customDomain !== undefined ? String(customDomain || "").trim().toLowerCase().slice(0, 120) : cur.customDomain;
    const nextTerm = activeTerm !== undefined && String(activeTerm).trim() ? String(activeTerm).trim().slice(0, 32) : cur.activeTerm;
    const nextVenues = Array.isArray(venues)
      ? Array.from(new Set(venues.map(v => String(v || "").trim()).filter(Boolean))).slice(0, 40)
      : cur.venues;
    if (!nextVenues.length) throw new Error("At least one school venue is required.");
    const nextHash = adminPasswordHash !== undefined ? String(adminPasswordHash) : (curAuth?.adminPasswordHash || "");
    const nextPeerChat = peerChatEnabled !== undefined ? Boolean(peerChatEnabled) : (cur.peerChatEnabled !== false);
    const nextFramework = ["SEWA", "SUPW", "CAS"].includes(String(frameworkLabel || "").toUpperCase())
      ? String(frameworkLabel).toUpperCase()
      : (cur.frameworkLabel || "SEWA");

    await sql`
      INSERT INTO school_config (
        school_id, school_name, short_name, tagline, logo_url, crest_url,
        primary_color, accent_color, gold_color, custom_domain,
        peer_chat_enabled, framework_label, active_term, venues, admin_password_hash, updated_at
      ) VALUES (
        ${schoolId}, ${nextName}, ${nextShort}, ${nextTag}, ${nextLogo}, ${nextCrest},
        ${nextPrim}, ${nextAcc}, ${nextGold}, ${nextDomain},
        ${nextPeerChat}, ${nextFramework}, ${nextTerm}, ${JSON.stringify(nextVenues)}::jsonb, ${nextHash}, NOW()
      )
      ON CONFLICT (school_id) DO UPDATE SET
        school_name = EXCLUDED.school_name,
        short_name = EXCLUDED.short_name,
        tagline = EXCLUDED.tagline,
        logo_url = EXCLUDED.logo_url,
        crest_url = EXCLUDED.crest_url,
        primary_color = EXCLUDED.primary_color,
        accent_color = EXCLUDED.accent_color,
        gold_color = EXCLUDED.gold_color,
        custom_domain = EXCLUDED.custom_domain,
        peer_chat_enabled = EXCLUDED.peer_chat_enabled,
        framework_label = EXCLUDED.framework_label,
        active_term = EXCLUDED.active_term,
        venues = EXCLUDED.venues,
        admin_password_hash = EXCLUDED.admin_password_hash,
        updated_at = NOW()
    `;

    await logAuditEvent({
      schoolId,
      actorRole: "admin",
      actorId,
      action: adminPasswordHash ? "admin.password_changed" : "school.config_updated",
      targetType: "school_config",
      targetId: schoolId,
      metadata: adminPasswordHash ? {} : { schoolName: nextName, activeTerm: nextTerm, venuesCount: nextVenues.length, customDomain: nextDomain },
      ipAddress
    });

    return this.get(schoolId);
  },

  async createTenant({
    schoolId,
    schoolName,
    shortName,
    tagline,
    primaryColor,
    accentColor,
    goldColor,
    customDomain,
    activeTerm = "2026-27-T1",
    venues = DEFAULT_VENUES,
    housesList = null,
    adminPasswordHash,
    actorId = "admin",
    ipAddress = ""
  }) {
    const cleanId = String(schoolId || "").toLowerCase().trim().replace(/[^a-z0-9_-]/g, "");
    if (!cleanId || cleanId.length < 2) throw new Error("Valid school ID slug (2+ chars) is required.");
    const sql = getSql();
    const exists = await sql`SELECT school_id FROM school_config WHERE school_id = ${cleanId} LIMIT 1`;
    if (exists.length) throw new Error(`School "${cleanId}" already exists.`);

    const created = await this.update(cleanId, {
      schoolName: schoolName || cleanId.toUpperCase(),
      shortName: shortName || cleanId.slice(0, 6).toUpperCase(),
      tagline,
      primaryColor,
      accentColor,
      goldColor,
      customDomain,
      activeTerm,
      venues,
      adminPasswordHash,
      actorId,
      ipAddress
    });

    await houses.saveConfig({
      schoolId: cleanId,
      housesList: Array.isArray(housesList) && housesList.length >= 2 ? housesList : DEFAULT_HOUSE_CONFIG.houses,
      pointRules: DEFAULT_HOUSE_CONFIG.pointRules,
      actorId,
      ipAddress
    });

    await logAuditEvent({
      schoolId: cleanId,
      actorRole: "admin",
      actorId,
      action: "school.tenant_provisioned",
      targetType: "school_config",
      targetId: cleanId,
      metadata: { schoolName: created.schoolName, customDomain: created.customDomain },
      ipAddress
    });

    return created;
  }
};

const clubs = {
  _mapRow(r, includeSecret = false) {
    if (!r) return null;
    const obj = {
      schoolId: r.school_id || "ccws",
      clubId: r.club_id,
      name: r.name,
      formattedName: r.formatted_name || r.name,
      category: r.category || "General",
      desc: r.desc_text || "",
      color: r.color || "#1B2A3A",
      bg: r.bg || "rgba(27,42,58,0.1)",
      border: r.border || "rgba(27,42,58,0.2)",
      img: r.img || "images/favicon.jpg",
      link: r.link || `club.html?club=${r.club_id}`,
      joinLink: r.join_link || "",
      mentorName: r.mentor_name || "",
      timings: r.timings || "",
      grades: r.grades || "",
      day: r.day || "",
      order: Number(r.sort_order ?? 99),
      active: r.active !== false
    };
    if (includeSecret) {
      obj.passwordHash = r.password_hash || "";
    }
    return obj;
  },

  async findAll({ schoolId = "ccws", includeInactive = false } = {}) {
    const sql = getSql();
    const rows = includeInactive
      ? await sql`SELECT * FROM clubs WHERE school_id = ${schoolId} ORDER BY sort_order ASC, name ASC`
      : await sql`SELECT * FROM clubs WHERE school_id = ${schoolId} AND active = TRUE ORDER BY sort_order ASC, name ASC`;
    return rows.map(r => this._mapRow(r, false));
  },

  async findById(clubId, schoolId = "ccws") {
    const sql = getSql();
    const cid = String(clubId || "").toLowerCase().trim();
    const rows = await sql`
      SELECT * FROM clubs WHERE school_id = ${schoolId} AND LOWER(club_id) = ${cid} LIMIT 1
    `;
    return rows[0] ? this._mapRow(rows[0], false) : null;
  },

  async getMentorAuth(clubId, schoolId = "ccws") {
    const sql = getSql();
    const cid = String(clubId || "").toLowerCase().trim();
    const rows = await sql`
      SELECT * FROM clubs WHERE school_id = ${schoolId} AND LOWER(club_id) = ${cid} LIMIT 1
    `;
    return rows[0] ? this._mapRow(rows[0], true) : null;
  },

  async create(clubData, schoolId = "ccws") {
    const sql = getSql();
    const cid = String(clubData.clubId || "").toLowerCase().trim();
    const color = clubData.color || "#1B2A3A";
    const cntRows = await sql`SELECT COALESCE(MAX(sort_order), 0)::int AS m FROM clubs WHERE school_id = ${schoolId}`;
    const order = clubData.order !== undefined ? Number(clubData.order) : (Number(cntRows[0]?.m || 0) + 1);
    const rows = await sql`
      INSERT INTO clubs (
        school_id, club_id, name, formatted_name, category, desc_text, color, bg, border,
        img, link, join_link, mentor_name, password_hash, timings, grades, day, sort_order, active
      ) VALUES (
        ${schoolId}, ${cid}, ${String(clubData.name || cid)},
        ${String(clubData.formattedName || clubData.name || cid)},
        ${String(clubData.category || "General")}, ${String(clubData.desc || "")}, ${color},
        ${String(clubData.bg || `${color}1a`)}, ${String(clubData.border || `${color}33`)},
        ${String(clubData.img || "images/favicon.jpg")}, ${String(clubData.link || `club.html?club=${cid}`)},
        ${String(clubData.joinLink || "")}, ${String(clubData.mentorName || "")},
        ${String(clubData.passwordHash || "")}, ${String(clubData.timings || "")},
        ${String(clubData.grades || "")}, ${String(clubData.day || "")}, ${order}, TRUE
      )
      RETURNING *
    `;
    return this._mapRow(rows[0], false);
  },

  async update(clubId, patch, schoolId = "ccws") {
    const sql = getSql();
    const cid = String(clubId || "").toLowerCase().trim();
    const existing = await this.getMentorAuth(cid, schoolId);
    const color = patch.color || existing?.color || "#1B2A3A";
    const nextName = patch.name !== undefined ? String(patch.name).trim() : (existing?.name || cid);
    const rows = await sql`
      INSERT INTO clubs (
        school_id, club_id, name, formatted_name, category, desc_text, color, bg, border,
        img, link, join_link, mentor_name, password_hash, timings, grades, day, sort_order, active, updated_at
      ) VALUES (
        ${schoolId}, ${cid}, ${nextName},
        ${String(patch.formattedName !== undefined ? patch.formattedName : (existing?.formattedName || nextName))},
        ${String(patch.category !== undefined ? patch.category : (existing?.category || "General"))},
        ${String(patch.desc !== undefined ? patch.desc : (existing?.desc || ""))},
        ${color},
        ${String(patch.bg || `${color}1a`)},
        ${String(patch.border || `${color}33`)},
        ${String(patch.img !== undefined ? patch.img : (existing?.img || "images/favicon.jpg"))},
        ${String(patch.link !== undefined ? patch.link : (existing?.link || `club.html?club=${cid}`))},
        ${String(patch.joinLink !== undefined ? patch.joinLink : (existing?.joinLink || ""))},
        ${String(patch.mentorName !== undefined ? patch.mentorName : (existing?.mentorName || ""))},
        ${String(patch.passwordHash || existing?.passwordHash || "")},
        ${String(patch.timings !== undefined ? patch.timings : (existing?.timings || ""))},
        ${String(patch.grades !== undefined ? patch.grades : (existing?.grades || ""))},
        ${String(patch.day !== undefined ? patch.day : (existing?.day || ""))},
        ${Number(patch.order !== undefined ? patch.order : (existing?.order ?? 99))},
        ${patch.active !== undefined ? Boolean(patch.active) : true},
        NOW()
      )
      ON CONFLICT (school_id, club_id) DO UPDATE SET
        name = EXCLUDED.name,
        formatted_name = EXCLUDED.formatted_name,
        category = EXCLUDED.category,
        desc_text = EXCLUDED.desc_text,
        color = EXCLUDED.color,
        bg = EXCLUDED.bg,
        border = EXCLUDED.border,
        img = EXCLUDED.img,
        link = EXCLUDED.link,
        join_link = EXCLUDED.join_link,
        mentor_name = EXCLUDED.mentor_name,
        password_hash = EXCLUDED.password_hash,
        timings = EXCLUDED.timings,
        grades = EXCLUDED.grades,
        day = EXCLUDED.day,
        sort_order = EXCLUDED.sort_order,
        active = EXCLUDED.active,
        updated_at = NOW()
      RETURNING *
    `;
    return this._mapRow(rows[0], false);
  },

  async deleteById(clubId, schoolId = "ccws") {
    const sql = getSql();
    const cid = String(clubId || "").toLowerCase().trim();
    const rows = await sql`
      DELETE FROM clubs WHERE school_id = ${schoolId} AND LOWER(club_id) = ${cid} RETURNING club_id
    `;
    return rows.length > 0;
  }
};

const settings = {
  async findByClub(clubId, schoolId = "ccws") {
    const sql = getSql();
    const rows = await sql`SELECT * FROM club_settings WHERE school_id = ${schoolId} AND club_id = ${clubId}`;
    if (!rows[0]) return null;
    return {
      schoolId: rows[0].school_id || schoolId,
      clubId: rows[0].club_id,
      memberPasswordHash: rows[0].member_password_hash,
      updatedAt: rows[0].updated_at
    };
  },

  async upsertPassword(clubId, hash, updatedAt, schoolId = "ccws") {
    const sql = getSql();
    await sql`
      INSERT INTO club_settings (club_id, school_id, member_password_hash, updated_at)
      VALUES (${clubId}, ${schoolId}, ${hash}, ${updatedAt})
      ON CONFLICT (school_id, club_id) DO UPDATE SET
        member_password_hash = EXCLUDED.member_password_hash,
        updated_at = EXCLUDED.updated_at
    `;
  }
};

const members = {
  async countByClub(clubId, onlyActive = false, schoolId = "ccws") {
    const sql = getSql();
    const rows = onlyActive
      ? await sql`SELECT COUNT(*)::int AS cnt FROM club_members WHERE school_id = ${schoolId} AND club_id = ${clubId} AND status = 'active'`
      : await sql`SELECT COUNT(*)::int AS cnt FROM club_members WHERE school_id = ${schoolId} AND club_id = ${clubId}`;
    return rows[0]?.cnt || 0;
  },

  async insertMany(docs) {
    if (!docs.length) return;
    await withTransaction(async txSql => {
      for (const m of docs) {
        const id = uuidv4();
        await txSql`
          INSERT INTO club_members (
            id, school_id, club_id, enrollment_no, name, grade, section, password_hash, role, house, status, added_by, added_at
          ) VALUES (
            ${id}, ${m.schoolId || "ccws"}, ${m.clubId}, ${m.enrollmentNo}, ${m.name || ""}, ${m.grade || ""}, ${m.section || ""},
            ${m.passwordHash || null}, ${m.role || "member"}, ${m.house || ""}, ${m.status || "active"},
            ${m.addedBy || "seed"}, ${m.addedAt || new Date().toISOString()}
          )
          ON CONFLICT (school_id, club_id, enrollment_no) DO NOTHING
        `;
      }
    });
  },

  async findOne(clubId, enrollmentNo, schoolId = "ccws") {
    const sql = getSql();
    const rows = await sql`
      SELECT * FROM club_members WHERE school_id = ${schoolId} AND club_id = ${clubId} AND enrollment_no = ${enrollmentNo}
    `;
    return mapMemberRow(rows[0]);
  },

  async findByEnrollmentAcrossSchool(enrollmentNo, schoolId = "ccws") {
    const sql = getSql();
    const rows = await sql`
      SELECT * FROM club_members
      WHERE school_id = ${schoolId} AND enrollment_no = ${enrollmentNo}
      ORDER BY added_at ASC
    `;
    return rows.map(mapMemberRow);
  },

  async findActiveByClub(clubId, schoolId = "ccws") {
    const sql = getSql();
    const rows = await sql`SELECT * FROM club_members WHERE school_id = ${schoolId} AND club_id = ${clubId} AND status = 'active'`;
    return rows.map(mapMemberRow);
  },

  async findNonRevokedByClub(clubId, schoolId = "ccws") {
    const sql = getSql();
    const rows = await sql`
      SELECT * FROM club_members
      WHERE school_id = ${schoolId} AND club_id = ${clubId} AND status != 'revoked'
      ORDER BY name ASC, enrollment_no ASC
    `;
    return rows.map(mapMemberRow);
  },

  async findAllWithoutHash(clubId, schoolId = "ccws") {
    const sql = getSql();
    const rows = await sql`
      SELECT id, school_id, club_id, enrollment_no, name, grade, section, role, status, house, bio, guardian_consent, portfolio_public, added_by, added_at, last_login_at
      FROM club_members WHERE school_id = ${schoolId} AND club_id = ${clubId}
    `;
    return rows.map(mapMemberRow);
  },

  async updateConsent({ schoolId = "ccws", clubId, enrollmentNo, guardianConsent, portfolioPublic }) {
    const sql = getSql();
    const existing = await this.findOne(clubId, enrollmentNo, schoolId);
    if (!existing) return null;
    const nextConsent = guardianConsent !== undefined ? Boolean(guardianConsent) : existing.guardianConsent;
    const nextPublic = portfolioPublic !== undefined ? (nextConsent ? Boolean(portfolioPublic) : false) : (nextConsent ? existing.portfolioPublic : false);
    const rows = await sql`
      UPDATE club_members
      SET guardian_consent = ${nextConsent}, portfolio_public = ${nextPublic}
      WHERE school_id = ${schoolId} AND club_id = ${clubId} AND enrollment_no = ${enrollmentNo}
      RETURNING *
    `;
    return mapMemberRow(rows[0]);
  },

  async updateLastLogin(clubId, enrollmentNo, iso, schoolId = "ccws") {
    const sql = getSql();
    await sql`
      UPDATE club_members SET last_login_at = ${iso}
      WHERE school_id = ${schoolId} AND club_id = ${clubId} AND enrollment_no = ${enrollmentNo}
    `;
  },

  async demoteRole(clubId, role, exceptEnrollmentNo = null) {
    const sql = getSql();
    if (exceptEnrollmentNo) {
      await sql`
        UPDATE club_members SET role = 'member'
        WHERE club_id = ${clubId} AND role = ${role} AND enrollment_no != ${exceptEnrollmentNo}
      `;
    } else {
      await sql`
        UPDATE club_members SET role = 'member'
        WHERE club_id = ${clubId} AND role = ${role}
      `;
    }
  },

  async upsertMember({ schoolId = "ccws", clubId, enrollmentNo, name, grade, section, passwordHash, role, house = "", addedBy, addedAt }) {
    return withTransaction(async txSql => {
      const existingRows = await txSql`
        SELECT id FROM club_members WHERE club_id = ${clubId} AND enrollment_no = ${enrollmentNo} LIMIT 1
      `;
      const existed = existingRows.length > 0;

      if (role === "president" || role === "vice_president") {
        await txSql`
          UPDATE club_members SET role = 'member'
          WHERE club_id = ${clubId} AND role = ${role} AND enrollment_no != ${enrollmentNo}
        `;
      }

      const id = uuidv4();
      const rows = await txSql`
        INSERT INTO club_members (
          id, school_id, club_id, enrollment_no, name, grade, section, password_hash, role, house, status, added_by, added_at
        ) VALUES (
          ${id}, ${schoolId}, ${clubId}, ${enrollmentNo}, ${name || ""}, ${grade || ""}, ${section || ""},
          ${passwordHash}, ${role}, ${house || ""}, 'active', ${addedBy || "mentor"}, ${addedAt}
        )
        ON CONFLICT (school_id, club_id, enrollment_no) DO UPDATE SET
          status = 'active',
          role = EXCLUDED.role,
          name = CASE WHEN EXCLUDED.name != '' THEN EXCLUDED.name ELSE club_members.name END,
          grade = CASE WHEN EXCLUDED.grade != '' THEN EXCLUDED.grade ELSE club_members.grade END,
          section = CASE WHEN EXCLUDED.section != '' THEN EXCLUDED.section ELSE club_members.section END,
          house = CASE WHEN EXCLUDED.house != '' THEN EXCLUDED.house ELSE club_members.house END,
          password_hash = EXCLUDED.password_hash
        RETURNING *
      `;
      return { existed, member: mapMemberRow(rows[0]) };
    });
  },

  async resetPassword(clubId, enrollmentNo, passwordHash, schoolId = "ccws") {
    const sql = getSql();
    const rows = await sql`
      UPDATE club_members SET password_hash = ${passwordHash}, status = 'active'
      WHERE school_id = ${schoolId} AND club_id = ${clubId} AND enrollment_no = ${enrollmentNo}
      RETURNING *
    `;
    return mapMemberRow(rows[0]);
  },

  async updatePassword(clubId, enrollmentNo, passwordHash, schoolId = "ccws") {
    const sql = getSql();
    const rows = await sql`
      UPDATE club_members SET password_hash = ${passwordHash}
      WHERE school_id = ${schoolId} AND club_id = ${clubId} AND enrollment_no = ${enrollmentNo}
      RETURNING *
    `;
    return mapMemberRow(rows[0]);
  },

  async updateRole(clubId, enrollmentNo, role, schoolId = "ccws") {
    return withTransaction(async txSql => {
      if (role === "president" || role === "vice_president") {
        await txSql`
          UPDATE club_members SET role = 'member'
          WHERE school_id = ${schoolId} AND club_id = ${clubId} AND role = ${role} AND enrollment_no != ${enrollmentNo}
        `;
      }
      const rows = await txSql`
        UPDATE club_members SET role = ${role}, status = 'active'
        WHERE school_id = ${schoolId} AND club_id = ${clubId} AND enrollment_no = ${enrollmentNo}
        RETURNING *
      `;
      return mapMemberRow(rows[0]);
    });
  },

  async updateHouse(clubId, enrollmentNo, house, schoolId = "ccws") {
    const sql = getSql();
    const cleanHouse = String(house || "").trim().slice(0, 32);
    const rows = await sql`
      UPDATE club_members SET house = ${cleanHouse}
      WHERE school_id = ${schoolId} AND club_id = ${clubId} AND enrollment_no = ${enrollmentNo}
      RETURNING *
    `;
    return mapMemberRow(rows[0]);
  },

  async bulkImport({
    schoolId = "ccws",
    defaultClubId = "",
    rows = [],
    addedBy = "coordinator",
    resetExisting = false,
    resolveClubMetaFn = null
  }) {
    const housesCfg = await houses.getConfig(schoolId);
    const houseNames = (housesCfg.houses || []).map(h => h.name).filter(Boolean);
    const now = new Date().toISOString();
    const credentials = [];
    const errors = [];
    let importedCount = 0;
    let updatedCount = 0;
    let skippedCount = 0;

    return withTransaction(async txSql => {
      for (let i = 0; i < rows.length; i++) {
        const raw = rows[i] || {};
        const cid = String(raw.clubId || defaultClubId || "").toLowerCase().trim();
        const enrollmentNo = String(raw.enrollmentNo || raw.enrollment_no || raw.id || "")
          .trim()
          .toUpperCase()
          .replace(/[^A-Z0-9\-\/]/g, "");
        const name = String(raw.name || raw.studentName || raw.student_name || "").trim().slice(0, 120);
        const grade = String(raw.grade || "").trim().slice(0, 16);
        const section = String(raw.section || "").trim().toUpperCase().slice(0, 12);
        const rawRole = String(raw.role || "member").toLowerCase().trim();
        const role = ["president", "vice_president", "member"].includes(rawRole) ? rawRole : "member";

        if (!cid) {
          skippedCount++;
          errors.push({ row: i + 1, enrollmentNo, reason: "Missing clubId" });
          continue;
        }
        if (!enrollmentNo || enrollmentNo.length < 3 || !name) {
          skippedCount++;
          errors.push({ row: i + 1, enrollmentNo, reason: "Valid enrollment number (min 3 chars) and student name required" });
          continue;
        }

        let resolvedHouse = "";
        if (raw.house) {
          const rClean = String(raw.house).trim().toLowerCase();
          const matched = houseNames.find(h => h.toLowerCase() === rClean);
          resolvedHouse = matched || String(raw.house).trim().slice(0, 32);
        } else if (houseNames.length) {
          resolvedHouse = houseNames[i % houseNames.length];
        }

        if (role === "president" || role === "vice_president") {
          await txSql`
            UPDATE club_members SET role = 'member'
            WHERE school_id = ${schoolId} AND club_id = ${cid} AND role = ${role} AND enrollment_no != ${enrollmentNo}
          `;
        }

        const existingRows = await txSql`
          SELECT id, status, last_login_at, password_hash FROM club_members
          WHERE school_id = ${schoolId} AND club_id = ${cid} AND enrollment_no = ${enrollmentNo} LIMIT 1
        `;
        const existed = existingRows.length > 0;
        const shouldIssuePassword = !existed || resetExisting || !existingRows[0]?.last_login_at;
        const plainPassword = shouldIssuePassword ? generateReadableStudentPassword(cid) : "";
        const pwdHash = shouldIssuePassword ? bcrypt.hashSync(plainPassword, 10) : existingRows[0].password_hash;

        await txSql`
          INSERT INTO club_members (
            id, school_id, club_id, enrollment_no, name, grade, section, password_hash, role, house, status, added_by, added_at
          ) VALUES (
            ${uuidv4()}, ${schoolId}, ${cid}, ${enrollmentNo}, ${name}, ${grade}, ${section},
            ${pwdHash}, ${role}, ${resolvedHouse}, 'active', ${addedBy}, ${now}
          )
          ON CONFLICT (school_id, club_id, enrollment_no) DO UPDATE SET
            status = 'active',
            name = CASE WHEN EXCLUDED.name != '' THEN EXCLUDED.name ELSE club_members.name END,
            grade = CASE WHEN EXCLUDED.grade != '' THEN EXCLUDED.grade ELSE club_members.grade END,
            section = CASE WHEN EXCLUDED.section != '' THEN EXCLUDED.section ELSE club_members.section END,
            house = CASE WHEN EXCLUDED.house != '' THEN EXCLUDED.house ELSE club_members.house END,
            role = CASE WHEN EXCLUDED.role != 'member' THEN EXCLUDED.role ELSE club_members.role END,
            password_hash = EXCLUDED.password_hash
        `;

        if (existed) updatedCount++;
        else importedCount++;

        const meta = resolveClubMetaFn ? resolveClubMetaFn(cid) : { name: cid };
        credentials.push({
          enrollmentNo,
          name,
          grade,
          section,
          house: resolvedHouse,
          role,
          clubId: cid,
          clubName: meta.name || cid,
          password: plainPassword || "(existing account — unchanged)",
          alreadyActivated: Boolean(existed && existingRows[0]?.last_login_at && !resetExisting)
        });
      }

      return { importedCount, updatedCount, skippedCount, credentials, errors };
    });
  },

  async issuePendingCredentialSlips({ schoolId = "ccws", clubId, resolveClubMetaFn = null }) {
    const sql = getSql();
    const cid = String(clubId || "").toLowerCase().trim();
    const rows = await sql`
      SELECT * FROM club_members
      WHERE school_id = ${schoolId} AND club_id = ${cid} AND status = 'active' AND (last_login_at IS NULL OR last_login_at = '')
      ORDER BY grade ASC, section ASC, name ASC
    `;
    const meta = resolveClubMetaFn ? resolveClubMetaFn(cid) : { name: cid };
    const slips = [];
    for (const r of rows) {
      const pwd = generateReadableStudentPassword(cid);
      const hash = bcrypt.hashSync(pwd, 10);
      await sql`UPDATE club_members SET password_hash = ${hash} WHERE id = ${r.id}`;
      slips.push({
        enrollmentNo: r.enrollment_no,
        name: r.name || r.enrollment_no,
        grade: r.grade || "",
        section: r.section || "",
        house: r.house || "",
        role: r.role || "member",
        clubId: cid,
        clubName: meta.name || cid,
        password: pwd,
        alreadyActivated: false
      });
    }
    return slips;
  },

  async deleteOne(clubId, enrollmentNo, schoolId = "ccws") {
    const sql = getSql();
    const rows = await sql`
      DELETE FROM club_members WHERE school_id = ${schoolId} AND club_id = ${clubId} AND enrollment_no = ${enrollmentNo} RETURNING id
    `;
    return rows.length > 0;
  }
};

const tasks = {
  async countByClub(clubId) {
    const sql = getSql();
    const rows = await sql`SELECT COUNT(*)::int AS cnt FROM club_tasks WHERE club_id = ${clubId}`;
    return rows[0]?.cnt || 0;
  },

  async findForParticipant(clubId, kind, enrollmentNo) {
    const sql = getSql();
    const rows = kind === "mentor"
      ? await sql`SELECT * FROM club_tasks WHERE club_id = ${clubId} ORDER BY created_at DESC`
      : await sql`
          SELECT * FROM club_tasks
          WHERE club_id = ${clubId} AND (assigned_to = 'all' OR assigned_to = ${enrollmentNo})
          ORDER BY created_at DESC
        `;
    return rows.map(mapTaskRow);
  },

  async create(obj) {
    const sql = getSql();
    const id = uuidv4();
    const rows = await sql`
      INSERT INTO club_tasks (
        id, school_id, club_id, title, description, assigned_to, assigned_to_name, due_date, priority, status, completed_by, competency_tags, sewa_hours, created_by_label, created_at
      ) VALUES (
        ${id}, ${obj.schoolId || "ccws"}, ${obj.clubId}, ${obj.title}, ${obj.description || ""}, ${obj.assignedTo || "all"},
        ${obj.assignedToName || "All Members"}, ${obj.dueDate || ""}, ${obj.priority || "normal"},
        ${obj.status || "todo"}, ${JSON.stringify(obj.completedBy || [])}::jsonb,
        ${JSON.stringify(obj.competencyTags || [])}::jsonb, ${Number(obj.sewaHours || 0)},
        ${obj.createdByLabel || "Mentor"}, ${obj.createdAt}
      )
      RETURNING *
    `;
    return mapTaskRow(rows[0]);
  },

  async findOneByIdAndClub(id, clubId) {
    const sql = getSql();
    const rows = await sql`SELECT * FROM club_tasks WHERE id = ${id} AND club_id = ${clubId}`;
    return mapTaskRow(rows[0]);
  },

  async updateProgress(id, clubId, { status, completedBy }) {
    const sql = getSql();
    const rows = await sql`
      UPDATE club_tasks
      SET status = ${status}, completed_by = ${JSON.stringify(completedBy || [])}::jsonb
      WHERE id = ${id} AND club_id = ${clubId}
      RETURNING *
    `;
    return mapTaskRow(rows[0]);
  },

  async updateEntityMeta(id, clubId, { competencyTags, sewaHours }) {
    const sql = getSql();
    const cleanTags = normalizeCompetencyTags(competencyTags);
    const cleanSewa = parseSewaHours(sewaHours);
    const rows = await sql`
      UPDATE club_tasks
      SET competency_tags = ${JSON.stringify(cleanTags)}::jsonb, sewa_hours = ${cleanSewa}
      WHERE id = ${id} AND club_id = ${clubId}
      RETURNING *
    `;
    return mapTaskRow(rows[0]);
  },

  async deleteOne(id, clubId) {
    const sql = getSql();
    const rows = await sql`DELETE FROM club_tasks WHERE id = ${id} AND club_id = ${clubId} RETURNING id`;
    return rows.length > 0;
  }
};

const messages = {
  async countByClub(clubId) {
    const sql = getSql();
    const rows = await sql`SELECT COUNT(*)::int AS cnt FROM club_messages WHERE club_id = ${clubId}`;
    return rows[0]?.cnt || 0;
  },

  async findByChannelDesc(clubId, channel) {
    const sql = getSql();
    const rows = await sql`
      SELECT * FROM club_messages WHERE club_id = ${clubId} AND channel = ${channel} ORDER BY created_at DESC
    `;
    return rows.map(mapMessageRow);
  },

  async findThreadMessages(clubId, channel, threadEnrollmentNo, limit = 150) {
    const sql = getSql();
    let rows;
    if (channel === "group") {
      rows = await sql`
        SELECT * FROM club_messages WHERE club_id = ${clubId} AND channel = 'group'
        ORDER BY created_at ASC LIMIT ${limit}
      `;
    } else if (threadEnrollmentNo) {
      rows = await sql`
        SELECT * FROM club_messages
        WHERE club_id = ${clubId} AND channel = ${channel} AND thread_enrollment_no = ${threadEnrollmentNo}
        ORDER BY created_at ASC LIMIT ${limit}
      `;
    } else {
      rows = await sql`
        SELECT * FROM club_messages
        WHERE club_id = ${clubId} AND channel = ${channel}
        ORDER BY created_at ASC LIMIT ${limit}
      `;
    }
    return rows.map(mapMessageRow);
  },

  async create(obj) {
    const sql = getSql();
    const id = uuidv4();
    const attJson = obj.attachment ? JSON.stringify(obj.attachment) : null;
    const rows = await sql`
      INSERT INTO club_messages (
        id, school_id, club_id, channel, thread_enrollment_no, sender_role, sender_id, sender_name, sender_badge,
        recipient_id, recipient_name, body, attachment, pinned, created_at
      ) VALUES (
        ${id}, ${obj.schoolId || "ccws"}, ${obj.clubId}, ${obj.channel || "group"}, ${obj.threadEnrollmentNo || ""},
        ${obj.senderRole}, ${obj.senderId}, ${obj.senderName}, ${obj.senderBadge || "Member"},
        ${obj.recipientId || ""}, ${obj.recipientName || ""}, ${obj.body || ""},
        ${attJson}::jsonb, ${Boolean(obj.pinned)}, ${obj.createdAt}
      )
      RETURNING *
    `;
    return mapMessageRow(rows[0]);
  },

  async togglePin(id, clubId, schoolId = "ccws") {
    const sql = getSql();
    const rows = await sql`
      UPDATE club_messages SET pinned = NOT pinned
      WHERE id = ${id} AND club_id = ${clubId} AND school_id = ${schoolId} AND channel = 'group'
      RETURNING *
    `;
    return mapMessageRow(rows[0]);
  },

  async deleteOne(id, clubId, schoolId = "ccws") {
    const sql = getSql();
    const rows = await sql`
      DELETE FROM club_messages WHERE id = ${id} AND club_id = ${clubId} AND school_id = ${schoolId} RETURNING id
    `;
    return rows.length > 0;
  },

  async findById(id, clubId) {
    const sql = getSql();
    const rows = clubId
      ? await sql`SELECT * FROM club_messages WHERE id = ${id} AND club_id = ${clubId} LIMIT 1`
      : await sql`SELECT * FROM club_messages WHERE id = ${id} LIMIT 1`;
    return mapMessageRow(rows[0]);
  },

  async reportMessage({
    schoolId = "ccws",
    clubId,
    messageId,
    reportedByRole = "student",
    reportedById,
    reportedByName = "",
    reason = ""
  }) {
    return withTransaction(async (txSql) => {
      const msgRows = await txSql`
        SELECT * FROM club_messages WHERE id = ${messageId} AND club_id = ${clubId} LIMIT 1
      `;
      if (!msgRows.length) return null;
      const nowIso = new Date().toISOString();
      const id = uuidv4();
      const cleanReason = String(reason || "Reported for mentor/admin safeguarding review").trim().slice(0, 400);

      const repRows = await txSql`
        INSERT INTO message_reports (
          id, school_id, club_id, message_id, reported_by_role, reported_by_id, reported_by_name, reason, status, created_at
        ) VALUES (
          ${id}, ${schoolId}, ${clubId}, ${messageId}, ${reportedByRole}, ${reportedById}, ${reportedByName}, ${cleanReason}, 'open', ${nowIso}
        )
        ON CONFLICT (message_id, reported_by_id)
        DO UPDATE SET reason = EXCLUDED.reason, status = 'open', created_at = EXCLUDED.created_at
        RETURNING *
      `;

      const countRows = await txSql`
        SELECT COUNT(*)::int AS cnt FROM message_reports WHERE message_id = ${messageId}
      `;
      const cnt = countRows[0]?.cnt || 1;
      const updMsg = await txSql`
        UPDATE club_messages SET reported = TRUE, report_count = ${cnt}
        WHERE id = ${messageId}
        RETURNING *
      `;

      await logAuditEvent({
        schoolId,
        clubId,
        actorRole: reportedByRole,
        actorId: reportedById,
        actorLabel: reportedByName || reportedById,
        action: "message.reported",
        targetType: "club_message",
        targetId: messageId,
        details: { reportId: repRows[0]?.id, reason: cleanReason, channel: msgRows[0].channel },
        txSql
      });

      return {
        report: repRows[0],
        message: mapMessageRow(updMsg[0])
      };
    });
  },

  async listReported({ schoolId = "ccws", clubId = "", status = "" } = {}) {
    const sql = getSql();
    const cid = clubId ? String(clubId).toLowerCase() : null;
    const st = status ? String(status).toLowerCase() : null;
    const rows = await sql`
      SELECT
        mr.*,
        m.channel AS msg_channel,
        m.thread_enrollment_no AS msg_thread,
        m.sender_role AS msg_sender_role,
        m.sender_id AS msg_sender_id,
        m.sender_name AS msg_sender_name,
        m.sender_badge AS msg_sender_badge,
        m.recipient_id AS msg_recipient_id,
        m.recipient_name AS msg_recipient_name,
        m.body AS msg_body,
        m.attachment AS msg_attachment,
        m.created_at AS msg_created_at
      FROM message_reports mr
      JOIN club_messages m ON m.id = mr.message_id
      WHERE mr.school_id = ${schoolId}
        AND (${cid}::text IS NULL OR mr.club_id = ${cid})
        AND (${st}::text IS NULL OR mr.status = ${st})
      ORDER BY CASE WHEN mr.status = 'open' THEN 0 ELSE 1 END, mr.created_at DESC
      LIMIT 200
    `;
    return rows.map(r => ({
      _id: r.id,
      reportId: r.id,
      schoolId: r.school_id || "ccws",
      clubId: r.club_id,
      messageId: r.message_id,
      channel: r.msg_channel || "peer",
      threadEnrollmentNo: r.msg_thread || "",
      senderRole: r.msg_sender_role,
      senderId: r.msg_sender_id,
      senderName: r.msg_sender_name,
      senderBadge: r.msg_sender_badge || "Member",
      recipientId: r.msg_recipient_id || "",
      recipientName: r.msg_recipient_name || "",
      messageBody: r.msg_body || "",
      attachment: r.msg_attachment || undefined,
      messageCreatedAt: r.msg_created_at,
      reportedByRole: r.reported_by_role,
      reportedById: r.reported_by_id,
      reportedByName: r.reported_by_name || r.reported_by_id,
      reason: r.reason || "",
      status: r.status || "open",
      reviewedBy: r.reviewed_by || "",
      reviewedAt: r.reviewed_at || "",
      createdAt: r.created_at
    }));
  },

  async resolveReport(reportId, { clubId = "", status = "reviewed", reviewedBy = "Admin", actorRole = "admin", deleteMessage = false, schoolId = "ccws" } = {}) {
    return withTransaction(async (txSql) => {
      const rows = clubId
        ? await txSql`SELECT * FROM message_reports WHERE id = ${reportId} AND club_id = ${clubId} LIMIT 1`
        : await txSql`SELECT * FROM message_reports WHERE id = ${reportId} LIMIT 1`;
      if (!rows.length) return null;
      const rep = rows[0];
      const nowIso = new Date().toISOString();
      const nextStatus = deleteMessage ? "deleted" : (["reviewed", "dismissed", "open"].includes(status) ? status : "reviewed");

      await txSql`
        UPDATE message_reports SET status = ${nextStatus}, reviewed_by = ${reviewedBy}, reviewed_at = ${nowIso}
        WHERE id = ${reportId}
      `;

      if (deleteMessage) {
        await txSql`DELETE FROM club_messages WHERE id = ${rep.message_id}`;
      } else if (nextStatus === "dismissed") {
        const openLeft = await txSql`
          SELECT COUNT(*)::int AS cnt FROM message_reports WHERE message_id = ${rep.message_id} AND status = 'open'
        `;
        if ((openLeft[0]?.cnt || 0) === 0) {
          await txSql`UPDATE club_messages SET reported = FALSE WHERE id = ${rep.message_id}`;
        }
      }

      await logAuditEvent({
        schoolId: rep.school_id || schoolId,
        clubId: rep.club_id,
        actorRole,
        actorId: reviewedBy,
        action: deleteMessage ? "message.report_deleted" : `message.report_${nextStatus}`,
        targetType: "message_report",
        targetId: reportId,
        details: { messageId: rep.message_id, deletedMessage: Boolean(deleteMessage) },
        txSql
      });

      return { _id: reportId, status: nextStatus, deletedMessage: Boolean(deleteMessage) };
    });
  },

  async findGroupAttachments(clubId) {
    const sql = getSql();
    const rows = await sql`
      SELECT * FROM club_messages
      WHERE club_id = ${clubId} AND channel = 'group' AND attachment IS NOT NULL
      ORDER BY created_at DESC
      LIMIT 120
    `;
    return rows.map(mapMessageRow).filter(m => m && m.attachment && (m.attachment.url || m.attachment.name));
  }
};

const polls = {
  async findByClub(clubId) {
    const sql = getSql();
    const rows = await sql`SELECT * FROM club_polls WHERE club_id = ${clubId} ORDER BY created_at DESC`;
    return rows.map(mapPollRow);
  },

  async create(obj) {
    const sql = getSql();
    const id = uuidv4();
    const rows = await sql`
      INSERT INTO club_polls (id, school_id, club_id, question, options, created_by, closed, created_at)
      VALUES (
        ${id}, ${obj.schoolId || "ccws"}, ${obj.clubId}, ${obj.question}, ${JSON.stringify(obj.options || [])}::jsonb,
        ${obj.createdBy || "Mentor"}, ${Boolean(obj.closed)}, ${obj.createdAt}
      )
      RETURNING *
    `;
    return mapPollRow(rows[0]);
  },

  async vote(id, clubId, enrollmentNo, optionId) {
    const sql = getSql();
    const rows = await sql`SELECT * FROM club_polls WHERE id = ${id} AND club_id = ${clubId}`;
    const poll = mapPollRow(rows[0]);
    if (!poll) return { status: "not_found" };
    let found = false;
    const nextOpts = (poll.options || []).map(opt => {
      const votes = (opt.votes || []).filter(v => v !== enrollmentNo);
      if (opt.id === optionId) {
        votes.push(enrollmentNo);
        found = true;
      }
      return { ...opt, votes };
    });
    if (!found) return { status: "invalid_option" };
    await sql`
      UPDATE club_polls SET options = ${JSON.stringify(nextOpts)}::jsonb
      WHERE id = ${id} AND club_id = ${clubId}
    `;
    return { status: "ok" };
  },

  async deleteOne(id, clubId) {
    const sql = getSql();
    const rows = await sql`DELETE FROM club_polls WHERE id = ${id} AND club_id = ${clubId} RETURNING id`;
    return rows.length > 0;
  }
};

// Metadata registry for Cloudinary/external objects + legacy binary fallback
const clubFiles = {
  async createMetadata({
    id,
    schoolId = "ccws",
    clubId,
    storageProvider = "cloudinary",
    storageKey = "",
    url,
    fileName,
    mimeType = "application/octet-stream",
    sizeBytes = 0,
    entityType = "chat",
    entityId = "",
    uploadedByRole = "mentor",
    uploadedById = "",
    createdAt
  }) {
    const sql = getSql();
    const fileId = id || uuidv4();
    const rows = await sql`
      INSERT INTO club_files (
        id, school_id, club_id, storage_provider, storage_key, url, file_name, mime_type, size_bytes,
        entity_type, entity_id, uploaded_by_role, uploaded_by_id, created_at
      ) VALUES (
        ${fileId}, ${schoolId}, ${clubId}, ${storageProvider}, ${storageKey}, ${url}, ${fileName},
        ${mimeType}, ${Math.max(0, Number(sizeBytes || 0))}, ${entityType}, ${entityId},
        ${uploadedByRole}, ${uploadedById}, ${createdAt || new Date().toISOString()}
      )
      RETURNING *
    `;
    return mapClubFileRow(rows[0]);
  },

  async findById(id) {
    const sql = getSql();
    const rows = await sql`SELECT * FROM club_files WHERE id = ${id} LIMIT 1`;
    return mapClubFileRow(rows[0]);
  }
};

const chatFiles = {
  async create({ schoolId = "ccws", clubId, name, mimeType, size, dataBuffer, createdAt }) {
    const sql = getSql();
    const id = uuidv4();
    const b64 = Buffer.from(dataBuffer || []).toString("base64");
    await sql`
      INSERT INTO club_chat_files (id, school_id, club_id, name, mime_type, size, data_base64, created_at)
      VALUES (${id}, ${schoolId}, ${clubId}, ${name}, ${mimeType}, ${size}, ${b64}, ${createdAt})
    `;
    return { _id: id, name, mimeType, size };
  },

  async findById(id) {
    const sql = getSql();
    const rows = await sql`SELECT * FROM club_chat_files WHERE id = ${id}`;
    const r = rows[0];
    if (!r) return null;
    return {
      _id: r.id,
      name: r.name,
      mimeType: r.mime_type || "application/octet-stream",
      size: r.size || 0,
      data: Buffer.from(r.data_base64 || "", "base64")
    };
  }
};

const attendance = {
  async _hydrateSessions(sessionRows, clubId, sqlClient = null) {
    if (!sessionRows.length) return [];
    const sql = sqlClient || getSql();
    const ids = sessionRows.map(s => s.id);
    const [recRows, corrRows, memberRows] = await Promise.all([
      sql`SELECT * FROM attendance_records WHERE session_id = ANY(${ids})`,
      sql`SELECT * FROM attendance_corrections WHERE session_id = ANY(${ids}) ORDER BY corrected_at DESC`,
      sql`SELECT enrollment_no, name FROM club_members WHERE club_id = ${clubId}`
    ]);
    const nameMap = new Map(memberRows.map(m => [m.enrollment_no, m.name || ""]));
    const recBySession = new Map();
    const corrBySession = new Map();

    recRows.forEach(r => {
      if (!recBySession.has(r.session_id)) recBySession.set(r.session_id, []);
      recBySession.get(r.session_id).push({
        enrollmentNo: r.enrollment_no,
        studentName: nameMap.get(r.enrollment_no) || r.enrollment_no,
        status: r.status || "unmarked",
        source: r.source || "mentor_roll_call",
        markedBy: r.marked_by || "",
        markedAt: r.marked_at || "",
        checkedInAt: r.marked_at || ""
      });
    });

    corrRows.forEach(c => {
      if (!corrBySession.has(c.session_id)) corrBySession.set(c.session_id, []);
      corrBySession.get(c.session_id).push({
        _id: c.id,
        enrollmentNo: c.enrollment_no,
        studentName: nameMap.get(c.enrollment_no) || c.enrollment_no,
        previousStatus: c.previous_status,
        newStatus: c.new_status,
        reason: c.reason,
        correctedByRole: c.corrected_by_role,
        correctedBy: c.corrected_by,
        correctedAt: c.corrected_at
      });
    });

    return sessionRows.map(s =>
      mapAttendanceRow(s, recBySession.get(s.id) || [], corrBySession.get(s.id) || [])
    );
  },

  async listByClub(clubId) {
    const sql = getSql();
    const rows = await sql`
      SELECT * FROM attendance_sessions
      WHERE club_id = ${clubId}
      ORDER BY session_date DESC, created_at DESC
    `;
    return this._hydrateSessions(rows, clubId, sql);
  },

  async findById(id, clubId) {
    const sql = getSql();
    const rows = await sql`
      SELECT * FROM attendance_sessions
      WHERE id = ${id} AND club_id = ${clubId}
      LIMIT 1
    `;
    const list = await this._hydrateSessions(rows, clubId, sql);
    return list[0] || null;
  },

  async create(obj) {
    const id = uuidv4();
    const schoolId = obj.schoolId || "ccws";
    const createdAt = obj.createdAt || new Date().toISOString();
    const allowSelf = Boolean(obj.allowSelfCheckin);

    return withTransaction(async (txSql) => {
      const sRows = await txSql`
        INSERT INTO attendance_sessions (
          id, school_id, club_id, title, description, location, session_date, start_time,
          allow_self_checkin, check_in_code, code_expires_at, submitted, created_by, created_at
        ) VALUES (
          ${id}, ${schoolId}, ${obj.clubId}, ${obj.title}, ${obj.description || ""}, ${obj.location || ""},
          ${obj.sessionDate}, ${obj.startTime || ""}, ${allowSelf},
          ${allowSelf ? (obj.checkInCode || "") : ""}, ${allowSelf ? (obj.codeExpiresAt || "") : ""},
          FALSE, ${obj.createdBy || "Mentor"}, ${createdAt}
        )
        RETURNING *
      `;

      const activeMembers = await txSql`
        SELECT enrollment_no FROM club_members
        WHERE club_id = ${obj.clubId} AND status <> 'revoked'
      `;
      const initialRecsMap = new Map((obj.records || []).map(r => [r.enrollmentNo, r]));
      for (const m of activeMembers) {
        const pre = initialRecsMap.get(m.enrollment_no);
        const st = pre && ["unmarked", "present", "absent", "excused", "late"].includes(pre.status) ? pre.status : "unmarked";
        await txSql`
          INSERT INTO attendance_records (
            id, school_id, session_id, club_id, enrollment_no, status, source, marked_by, marked_at
          ) VALUES (
            ${uuidv4()}, ${schoolId}, ${id}, ${obj.clubId}, ${m.enrollment_no},
            ${st}, ${pre?.source || "mentor_roll_call"}, ${pre?.markedBy || ""}, ${pre?.markedAt || createdAt}
          )
          ON CONFLICT (session_id, enrollment_no) DO NOTHING
        `;
      }

      const list = await this._hydrateSessions(sRows, obj.clubId, txSql);
      return list[0];
    });
  },

  async updateRecords(id, clubId, records) {
    return withTransaction(async (txSql) => {
      const sRows = await txSql`
        SELECT * FROM attendance_sessions WHERE id = ${id} AND club_id = ${clubId} LIMIT 1
      `;
      if (!sRows.length) return null;
      const sess = sRows[0];
      const nowIso = new Date().toISOString();

      for (const r of (records || [])) {
        if (!r || !r.enrollmentNo) continue;
        const st = ["unmarked", "present", "absent", "excused", "late"].includes(r.status) ? r.status : "unmarked";
        const src = r.source || (r.markedBy === "self-checkin" ? "student_self_checkin" : "mentor_roll_call");
        const mkBy = st === "unmarked" ? "" : (r.markedBy || "Mentor");
        const mkAt = r.checkedInAt || r.markedAt || nowIso;
        await txSql`
          INSERT INTO attendance_records (
            id, school_id, session_id, club_id, enrollment_no, status, source, marked_by, marked_at
          ) VALUES (
            ${uuidv4()}, ${sess.school_id || "ccws"}, ${id}, ${clubId}, ${r.enrollmentNo},
            ${st}, ${src}, ${mkBy}, ${mkAt}
          )
          ON CONFLICT (session_id, enrollment_no)
          DO UPDATE SET
            status = EXCLUDED.status,
            source = EXCLUDED.source,
            marked_by = EXCLUDED.marked_by,
            marked_at = EXCLUDED.marked_at
        `;
      }

      const list = await this._hydrateSessions(sRows, clubId, txSql);
      return list[0];
    });
  },

  async submitRollCall(id, clubId, {
    records = [],
    isCorrection = false,
    correctionReason = "",
    actorId = "Mentor",
    actorName = "Mentor",
    actorRole = "mentor",
    schoolId = "ccws",
    ipAddress = ""
  } = {}) {
    return withTransaction(async (txSql) => {
      const sRows = await txSql`
        SELECT * FROM attendance_sessions WHERE id = ${id} AND club_id = ${clubId} LIMIT 1
      `;
      if (!sRows.length) return { notFound: true };
      const sess = sRows[0];
      const wasSubmitted = Boolean(sess.submitted);
      const effectiveCorrection = wasSubmitted || Boolean(isCorrection);

      const [existingRows, activeMembers] = await Promise.all([
        txSql`SELECT * FROM attendance_records WHERE session_id = ${id}`,
        txSql`SELECT enrollment_no, name FROM club_members WHERE club_id = ${clubId} AND status <> 'revoked'`
      ]);

      const memberNameMap = new Map(activeMembers.map(m => [m.enrollment_no, m.name || m.enrollment_no]));
      const prevStatusMap = new Map(existingRows.map(r => [r.enrollment_no, r.status || "unmarked"]));
      const targetMap = new Map();

      // Seed active members and existing session records
      activeMembers.forEach(m => targetMap.set(m.enrollment_no, prevStatusMap.get(m.enrollment_no) || "unmarked"));
      existingRows.forEach(r => targetMap.set(r.enrollment_no, r.status || "unmarked"));

      const validFinalStatuses = new Set(["present", "absent", "excused", "late"]);
      const incomingValid = new Set(["unmarked", "present", "absent", "excused", "late"]);

      for (const item of (records || [])) {
        const enr = String(item?.enrollmentNo || "").trim().toUpperCase();
        const st = String(item?.status || "").trim().toLowerCase();
        if (!enr || !incomingValid.has(st)) continue;
        targetMap.set(enr, st);
      }

      const unmarkedStudents = [];
      for (const [enr, st] of targetMap.entries()) {
        if (!validFinalStatuses.has(st)) {
          unmarkedStudents.push({ enrollmentNo: enr, name: memberNameMap.get(enr) || enr });
        }
      }
      if (unmarkedStudents.length > 0) {
        return { error: "unmarked_remaining", unmarkedStudents };
      }

      const cleanReason = String(correctionReason || "").trim().slice(0, 500);
      if (effectiveCorrection && !cleanReason) {
        return { error: "correction_reason_required" };
      }

      const nowIso = new Date().toISOString();
      const diffs = [];

      for (const [enr, newStatus] of targetMap.entries()) {
        const prevStatus = prevStatusMap.get(enr) || "unmarked";
        if (effectiveCorrection && prevStatus !== newStatus) {
          diffs.push({ enrollmentNo: enr, previousStatus: prevStatus, newStatus });
          await txSql`
            INSERT INTO attendance_corrections (
              id, school_id, session_id, club_id, enrollment_no, previous_status, new_status,
              reason, corrected_by_role, corrected_by, corrected_at
            ) VALUES (
              ${uuidv4()}, ${sess.school_id || schoolId}, ${id}, ${clubId}, ${enr},
              ${prevStatus}, ${newStatus}, ${cleanReason}, ${actorRole}, ${actorName}, ${nowIso}
            )
          `;
        }

        await txSql`
          INSERT INTO attendance_records (
            id, school_id, session_id, club_id, enrollment_no, status, source, marked_by, marked_at
          ) VALUES (
            ${uuidv4()}, ${sess.school_id || schoolId}, ${id}, ${clubId}, ${enr},
            ${newStatus}, 'mentor_roll_call', ${actorName}, ${nowIso}
          )
          ON CONFLICT (session_id, enrollment_no)
          DO UPDATE SET
            status = EXCLUDED.status,
            source = EXCLUDED.source,
            marked_by = EXCLUDED.marked_by,
            marked_at = EXCLUDED.marked_at
        `;
      }

      const updRows = await txSql`
        UPDATE attendance_sessions
        SET submitted = TRUE,
            submitted_at = CASE WHEN submitted_at = '' THEN ${nowIso} ELSE submitted_at END,
            submitted_by = CASE WHEN submitted_by = '' THEN ${actorName} ELSE submitted_by END
        WHERE id = ${id} AND club_id = ${clubId}
        RETURNING *
      `;

      await logAuditEvent({
        schoolId: sess.school_id || schoolId,
        clubId,
        actorRole,
        actorId,
        actorLabel: actorName,
        action: effectiveCorrection ? "attendance.corrected" : "attendance.submitted",
        targetType: "attendance_session",
        targetId: id,
        ipAddress,
        details: {
          title: sess.title,
          sessionDate: sess.session_date,
          totalMarked: targetMap.size,
          reason: cleanReason || undefined,
          diffs: effectiveCorrection ? diffs : undefined
        },
        txSql
      });

      const list = await this._hydrateSessions(updRows, clubId, txSql);
      return {
        session: list[0],
        diffsCount: diffs.length,
        isCorrection: effectiveCorrection
      };
    });
  },

  async getStatsByClub(clubId) {
    const sql = getSql();
    const [sessRows, recRows] = await Promise.all([
      sql`SELECT id, submitted FROM attendance_sessions WHERE club_id = ${clubId}`,
      sql`SELECT session_id, enrollment_no, status FROM attendance_records WHERE club_id = ${clubId}`
    ]);
    const stats = new Map();
    recRows.forEach(r => {
      const enr = r.enrollment_no;
      if (!stats.has(enr)) {
        stats.set(enr, { present: 0, excused: 0, absent: 0, late: 0, unmarked: 0, recordedTotal: 0, percentage: null });
      }
      const b = stats.get(enr);
      const st = r.status || "unmarked";
      if (st === "present") b.present += 1;
      else if (st === "excused") b.excused += 1;
      else if (st === "absent") b.absent += 1;
      else if (st === "late") b.late += 1;
      else b.unmarked += 1;
      if (st !== "unmarked") b.recordedTotal += 1;
    });
    for (const b of stats.values()) {
      b.percentage = b.recordedTotal > 0
        ? Math.round(((b.present + b.excused) / b.recordedTotal) * 100)
        : null;
    }
    return {
      totalSessions: sessRows.length,
      submittedSessions: sessRows.filter(s => s.submitted).length,
      perStudent: stats
    };
  },

  async deleteOne(id, clubId) {
    const sql = getSql();
    const rows = await sql`
      DELETE FROM attendance_sessions WHERE id = ${id} AND club_id = ${clubId} RETURNING id
    `;
    await sql`DELETE FROM club_attendance_sessions WHERE id = ${id} AND club_id = ${clubId}`;
    return rows.length > 0;
  }
};

const bookings = {
  async listVisible({ schoolId = "ccws", clubId = "", includeAll = false, status = "" } = {}) {
    const sql = getSql();
    const cid = clubId ? String(clubId).toLowerCase() : null;
    const st = status ? String(status).toLowerCase() : null;
    let rows;
    if (includeAll) {
      rows = await sql`
        SELECT * FROM facility_bookings
        WHERE school_id = ${schoolId}
          AND (${st}::text IS NULL OR status = ${st})
          AND (${cid}::text IS NULL OR club_id = ${cid})
        ORDER BY CASE WHEN status = 'pending' THEN 0 ELSE 1 END, booking_date ASC, start_time ASC
      `;
    } else {
      rows = await sql`
        SELECT * FROM facility_bookings
        WHERE school_id = ${schoolId}
          AND (status IN ('approved', 'confirmed') OR club_id = ${cid})
        ORDER BY booking_date ASC, start_time ASC
      `;
    }
    return rows.map(mapBookingRow);
  },

  async findById(id) {
    const sql = getSql();
    const rows = await sql`SELECT * FROM facility_bookings WHERE id = ${id} LIMIT 1`;
    return mapBookingRow(rows[0]);
  },

  async createPendingWithOverlapCheck({
    schoolId = "ccws",
    clubId,
    resourceName,
    facilityType = "room",
    bookingDate,
    startTime,
    endTime,
    purpose = "",
    expectedHeadcount = 0,
    bookedBy = "Mentor"
  }) {
    return withTransaction(async (txSql) => {
      const conflicts = await txSql`
        SELECT * FROM facility_bookings
        WHERE school_id = ${schoolId}
          AND booking_date = ${bookingDate}
          AND status IN ('approved', 'confirmed')
          AND LOWER(COALESCE(NULLIF(resource_name, ''), facility_name)) = LOWER(${resourceName})
          AND start_time < ${endTime}
          AND end_time > ${startTime}
        LIMIT 1
      `;
      if (conflicts.length > 0) {
        return { conflict: mapBookingRow(conflicts[0]) };
      }

      const id = uuidv4();
      const nowIso = new Date().toISOString();
      const rows = await txSql`
        INSERT INTO facility_bookings (
          id, school_id, club_id, facility_name, resource_name, facility_type,
          booking_date, start_time, end_time, purpose, expected_headcount,
          status, booked_by, created_at
        ) VALUES (
          ${id}, ${schoolId}, ${clubId}, ${resourceName}, ${resourceName}, ${facilityType},
          ${bookingDate}, ${startTime}, ${endTime}, ${purpose}, ${Number(expectedHeadcount) || 0},
          'pending', ${bookedBy}, ${nowIso}
        )
        RETURNING *
      `;

      await logAuditEvent({
        schoolId,
        clubId,
        actorRole: "mentor",
        actorId: bookedBy,
        action: "booking.requested",
        targetType: "facility_booking",
        targetId: id,
        details: { resourceName, bookingDate, startTime, endTime, purpose },
        txSql
      });

      return { booking: mapBookingRow(rows[0]) };
    });
  },

  async reviewByAdmin(id, { schoolId = "ccws", status, adminNote = "", reviewedBy = "Admin" }) {
    return withTransaction(async (txSql) => {
      const targetRows = await txSql`SELECT * FROM facility_bookings WHERE id = ${id} LIMIT 1`;
      if (!targetRows.length) return { notFound: true };
      const target = targetRows[0];
      const rName = target.resource_name || target.facility_name;

      if (status === "approved") {
        const conflicts = await txSql`
          SELECT * FROM facility_bookings
          WHERE school_id = ${target.school_id || schoolId}
            AND id <> ${id}
            AND booking_date = ${target.booking_date}
            AND status IN ('approved', 'confirmed')
            AND LOWER(COALESCE(NULLIF(resource_name, ''), facility_name)) = LOWER(${rName})
            AND start_time < ${target.end_time}
            AND end_time > ${target.start_time}
          LIMIT 1
        `;
        if (conflicts.length > 0) {
          return { conflict: mapBookingRow(conflicts[0]) };
        }
      }

      const nowIso = new Date().toISOString();
      const updRows = await txSql`
        UPDATE facility_bookings
        SET status = ${status},
            admin_note = ${adminNote || ""},
            reviewed_by = ${reviewedBy},
            reviewed_at = ${nowIso},
            approved_by = ${status === "approved" ? reviewedBy : ""}
        WHERE id = ${id}
        RETURNING *
      `;

      await logAuditEvent({
        schoolId: target.school_id || schoolId,
        clubId: target.club_id,
        actorRole: "admin",
        actorId: reviewedBy,
        action: `booking.${status}`,
        targetType: "facility_booking",
        targetId: id,
        details: { resourceName: rName, bookingDate: target.booking_date, startTime: target.start_time, endTime: target.end_time, adminNote },
        txSql
      });

      return { booking: mapBookingRow(updRows[0]) };
    });
  },

  async deleteByMentor(id, clubId) {
    const sql = getSql();
    const rows = await sql`
      DELETE FROM facility_bookings WHERE id = ${id} AND club_id = ${clubId} RETURNING *
    `;
    if (!rows.length) return false;
    await logAuditEvent({
      schoolId: rows[0].school_id || "ccws",
      clubId,
      actorRole: "mentor",
      actorId: rows[0].booked_by || "Mentor",
      action: "booking.deleted",
      targetType: "facility_booking",
      targetId: id,
      details: { resourceName: rows[0].resource_name || rows[0].facility_name, bookingDate: rows[0].booking_date }
    });
    return true;
  }
};

const joinRequests = {
  async listByClub(clubId) {
    const sql = getSql();
    const rows = await sql`
      SELECT * FROM club_join_requests
      WHERE club_id = ${clubId}
      ORDER BY created_at DESC
    `;
    return rows.map(mapJoinRequestRow);
  },

  async findById(id, clubId) {
    const sql = getSql();
    const rows = await sql`
      SELECT * FROM club_join_requests WHERE id = ${id} AND club_id = ${clubId} LIMIT 1
    `;
    return mapJoinRequestRow(rows[0]);
  },

  async findPendingByEnrollment(clubId, enrollmentNo) {
    const sql = getSql();
    const rows = await sql`
      SELECT * FROM club_join_requests
      WHERE club_id = ${clubId} AND enrollment_no = ${enrollmentNo} AND status = 'pending'
      LIMIT 1
    `;
    return mapJoinRequestRow(rows[0]);
  },

  async findByEnrollmentAndClaimCode(clubId, enrollmentNo, claimCode) {
    const sql = getSql();
    const rows = await sql`
      SELECT * FROM club_join_requests
      WHERE club_id = ${clubId} AND enrollment_no = ${enrollmentNo} AND claim_code = ${claimCode}
      ORDER BY created_at DESC
      LIMIT 1
    `;
    return mapJoinRequestRow(rows[0]);
  },

  async create(obj) {
    const sql = getSql();
    const id = uuidv4();
    const rows = await sql`
      INSERT INTO club_join_requests (
        id, school_id, club_id, enrollment_no, student_name, grade_section, email, interest_note,
        status, claim_code, initial_password, claimed_at, reviewed_by, reviewed_at, created_at
      ) VALUES (
        ${id}, ${obj.schoolId || "ccws"}, ${obj.clubId}, ${obj.enrollmentNo}, ${obj.studentName},
        ${obj.gradeSection || ""}, ${obj.email || ""}, ${obj.interestNote || ""},
        ${obj.status || "pending"}, ${obj.claimCode || ""}, ${obj.initialPassword || ""},
        ${obj.claimedAt || ""}, ${obj.reviewedBy || ""}, ${obj.reviewedAt || ""}, ${obj.createdAt}
      )
      RETURNING *
    `;
    return mapJoinRequestRow(rows[0]);
  },

  async updateDecision(id, clubId, { status, initialPassword, reviewedBy, reviewedAt }) {
    const sql = getSql();
    const rows = await sql`
      UPDATE club_join_requests
      SET status = ${status},
          initial_password = ${initialPassword || ""},
          reviewed_by = ${reviewedBy || ""},
          reviewed_at = ${reviewedAt || ""}
      WHERE id = ${id} AND club_id = ${clubId}
      RETURNING *
    `;
    return mapJoinRequestRow(rows[0]);
  },

  async approveAndEnroll({
    requestId,
    clubId,
    schoolId = "ccws",
    grade = "",
    section = "",
    passwordHash,
    initialPassword,
    reviewer,
    reviewedById = "MENTOR",
    now,
    ipAddress = ""
  }) {
    return withTransaction(async txSql => {
      const reqRows = await txSql`
        SELECT * FROM club_join_requests WHERE id = ${requestId} AND club_id = ${clubId} AND school_id = ${schoolId} LIMIT 1
      `;
      const reqRow = reqRows[0];
      if (!reqRow) return { errorStatus: 404, error: "Join request not found." };
      if (reqRow.status !== "pending") {
        return { errorStatus: 400, error: `Request already ${reqRow.status}.` };
      }

      const memberId = uuidv4();
      const memberRows = await txSql`
        INSERT INTO club_members (
          id, school_id, club_id, enrollment_no, name, grade, section, password_hash, role, status, added_by, added_at
        ) VALUES (
          ${memberId}, ${schoolId}, ${clubId}, ${reqRow.enrollment_no}, ${reqRow.student_name || ""},
          ${grade}, ${section}, ${passwordHash}, 'member', 'active', 'join_request', ${now}
        )
        ON CONFLICT (school_id, club_id, enrollment_no) DO UPDATE SET
          status = 'active',
          role = 'member',
          name = CASE WHEN EXCLUDED.name != '' THEN EXCLUDED.name ELSE club_members.name END,
          grade = CASE WHEN EXCLUDED.grade != '' THEN EXCLUDED.grade ELSE club_members.grade END,
          section = CASE WHEN EXCLUDED.section != '' THEN EXCLUDED.section ELSE club_members.section END,
          password_hash = EXCLUDED.password_hash
        RETURNING *
      `;

      const updatedReqRows = await txSql`
        UPDATE club_join_requests
        SET status = 'approved',
            initial_password = ${initialPassword || ""},
            reviewed_by = ${reviewer || "Club Mentor"},
            reviewed_at = ${now}
        WHERE id = ${requestId} AND club_id = ${clubId}
        RETURNING *
      `;

      await logAuditEvent({
        txSql,
        schoolId,
        clubId,
        actorRole: "mentor",
        actorId: reviewedById,
        actorLabel: reviewer || "Club Mentor",
        action: "join_request.approved",
        targetType: "club_member",
        targetId: reqRow.enrollment_no,
        metadata: {
          requestId,
          studentName: reqRow.student_name,
          grade,
          section
        },
        ipAddress
      });

      return {
        request: mapJoinRequestRow(updatedReqRows[0]),
        member: mapMemberRow(memberRows[0])
      };
    });
  },

  async markClaimed(id, clubId, claimedAt) {
    const sql = getSql();
    await sql`
      UPDATE club_join_requests
      SET initial_password = '', claimed_at = ${claimedAt}
      WHERE id = ${id} AND club_id = ${clubId}
    `;
  }
};

const resources = {
  async listByClub(clubId) {
    const sql = getSql();
    const rows = await sql`
      SELECT * FROM club_resources WHERE club_id = ${clubId} ORDER BY created_at DESC
    `;
    return rows.map(mapResourceRow);
  },

  async findById(id, clubId) {
    const sql = getSql();
    const rows = await sql`
      SELECT * FROM club_resources WHERE id = ${id} AND club_id = ${clubId} LIMIT 1
    `;
    return mapResourceRow(rows[0]);
  },

  async create(obj) {
    const sql = getSql();
    const id = uuidv4();
    const rows = await sql`
      INSERT INTO club_resources (
        id, school_id, club_id, title, description, category, kind, url, file_id, file_name, mime_type, size, created_by, created_at
      ) VALUES (
        ${id}, ${obj.schoolId || "ccws"}, ${obj.clubId}, ${obj.title}, ${obj.description || ""}, ${obj.category || "Guide"},
        ${obj.kind || "link"}, ${obj.url || ""}, ${obj.fileId || ""}, ${obj.fileName || ""},
        ${obj.mimeType || ""}, ${Number(obj.size || 0)}, ${obj.createdBy || "Mentor"}, ${obj.createdAt}
      )
      RETURNING *
    `;
    return mapResourceRow(rows[0]);
  },

  async deleteOne(id, clubId) {
    const sql = getSql();
    const rows = await sql`DELETE FROM club_resources WHERE id = ${id} AND club_id = ${clubId} RETURNING id`;
    return rows.length > 0;
  }
};

const events = {
  async listByClub(clubId) {
    const sql = getSql();
    const rows = await sql`
      SELECT * FROM club_events WHERE club_id = ${clubId} ORDER BY event_date ASC, created_at DESC
    `;
    return rows.map(mapEventRow);
  },

  async findById(id, clubId) {
    const sql = getSql();
    const rows = await sql`
      SELECT * FROM club_events WHERE id = ${id} AND club_id = ${clubId} LIMIT 1
    `;
    return mapEventRow(rows[0]);
  },

  async create(obj) {
    const sql = getSql();
    const id = uuidv4();
    const rows = await sql`
      INSERT INTO club_events (
        id, school_id, club_id, title, description, event_date, start_time, location, rsvps_json, competency_tags, sewa_hours, created_by, created_at
      ) VALUES (
        ${id}, ${obj.schoolId || "ccws"}, ${obj.clubId}, ${obj.title}, ${obj.description || ""}, ${obj.eventDate},
        ${obj.startTime || ""}, ${obj.location || ""}, ${JSON.stringify(obj.rsvps || [])},
        ${JSON.stringify(obj.competencyTags || [])}::jsonb, ${Number(obj.sewaHours || 0)},
        ${obj.createdBy || "Mentor"}, ${obj.createdAt}
      )
      RETURNING *
    `;
    return mapEventRow(rows[0]);
  },

  async upsertRsvp(id, clubId, { enrollmentNo, studentName, status, updatedAt }) {
    const sql = getSql();
    const rows = await sql`SELECT * FROM club_events WHERE id = ${id} AND club_id = ${clubId} LIMIT 1`;
    const ev = mapEventRow(rows[0]);
    if (!ev) return null;
    const next = (ev.rsvps || []).filter(r => r.enrollmentNo !== enrollmentNo);
    next.push({ enrollmentNo, studentName: studentName || enrollmentNo, status, updatedAt });
    const updated = await sql`
      UPDATE club_events SET rsvps_json = ${JSON.stringify(next)}
      WHERE id = ${id} AND club_id = ${clubId}
      RETURNING *
    `;
    return mapEventRow(updated[0]);
  },

  async deleteOne(id, clubId) {
    const sql = getSql();
    const rows = await sql`DELETE FROM club_events WHERE id = ${id} AND club_id = ${clubId} RETURNING id`;
    return rows.length > 0;
  },

  async updateEntityMeta(id, clubId, { competencyTags, sewaHours }) {
    const sql = getSql();
    const cleanTags = normalizeCompetencyTags(competencyTags);
    const cleanSewa = parseSewaHours(sewaHours);
    const rows = await sql`
      UPDATE club_events
      SET competency_tags = ${JSON.stringify(cleanTags)}::jsonb, sewa_hours = ${cleanSewa}
      WHERE id = ${id} AND club_id = ${clubId}
      RETURNING *
    `;
    return mapEventRow(rows[0]);
  }
};

const badges = {
  async listByClub(clubId, enrollmentNo) {
    const sql = getSql();
    const rows = enrollmentNo
      ? await sql`
          SELECT * FROM club_badges WHERE club_id = ${clubId} AND enrollment_no = ${enrollmentNo}
          ORDER BY awarded_at DESC
        `
      : await sql`
          SELECT * FROM club_badges WHERE club_id = ${clubId}
          ORDER BY awarded_at DESC
        `;
    return rows.map(mapBadgeRow);
  },

  async create(obj) {
    const sql = getSql();
    const id = uuidv4();
    const rows = await sql`
      INSERT INTO club_badges (
        id, school_id, club_id, enrollment_no, student_name, title, icon, note, competency_tags, sewa_hours, awarded_by, awarded_at
      ) VALUES (
        ${id}, ${obj.schoolId || "ccws"}, ${obj.clubId}, ${obj.enrollmentNo}, ${obj.studentName || ""},
        ${obj.title}, ${obj.icon || "award"}, ${obj.note || ""},
        ${JSON.stringify(normalizeCompetencyTags(obj.competencyTags || []))}::jsonb, ${parseSewaHours(obj.sewaHours)},
        ${obj.awardedBy || "Mentor"}, ${obj.awardedAt}
      )
      RETURNING *
    `;
    return mapBadgeRow(rows[0]);
  },

  async updateEntityMeta(id, clubId, { competencyTags, sewaHours }) {
    const sql = getSql();
    const cleanTags = normalizeCompetencyTags(competencyTags);
    const cleanSewa = parseSewaHours(sewaHours);
    const rows = await sql`
      UPDATE club_badges
      SET competency_tags = ${JSON.stringify(cleanTags)}::jsonb, sewa_hours = ${cleanSewa}
      WHERE id = ${id} AND club_id = ${clubId}
      RETURNING *
    `;
    return mapBadgeRow(rows[0]);
  },

  async deleteOne(id, clubId) {
    const sql = getSql();
    const rows = await sql`DELETE FROM club_badges WHERE id = ${id} AND club_id = ${clubId} RETURNING id`;
    return rows.length > 0;
  }
};

// ─── NEP 2020 / PARAKH Reflections, SEWA & Portfolio Aggregation ─────────────
function mapReflectionRow(r) {
  if (!r) return null;
  return {
    _id: r.id,
    schoolId: r.school_id || "ccws",
    clubId: r.club_id,
    enrollmentNo: r.enrollment_no,
    term: r.term || "2026-27-T1",
    selfRating: r.self_rating || 5,
    skillBuilt: r.skill_built || r.strengths_note || "",
    projectContribution: r.project_contribution || r.sewa_reflection || "",
    strengthsNote: r.strengths_note || r.skill_built || "",
    growthGoal: r.growth_goal || "",
    sewaReflection: r.sewa_reflection || r.project_contribution || "",
    competencySelfTags: Array.isArray(r.competency_self_tags) ? r.competency_self_tags : parseJsonArray(r.competency_self_tags),
    peerNominationEnrollmentNo: r.peer_nomination_enrollment_no || "",
    peerNominationCategory: r.peer_nomination_category || "",
    peerNominationReason: r.peer_nomination_reason || "",
    mentorObservation: r.mentor_observation || "",
    peerAppreciation: r.peer_appreciation || "",
    aiHpcRemark: r.ai_hpc_remark || "",
    mentorApprovedRemark: r.mentor_approved_remark || r.ai_hpc_remark || "",
    approvedForHpc: Boolean(r.approved_for_hpc),
    updatedByStudentAt: r.updated_by_student_at || "",
    reviewedByMentor: r.reviewed_by_mentor || "",
    reviewedAt: r.reviewed_at || "",
    createdAt: r.created_at || ""
  };
}

const reflections = {
  async findOne(clubId, enrollmentNo, term = "2026-27-T1", schoolId = "ccws") {
    const sql = getSql();
    const rows = await sql`
      SELECT * FROM student_reflections
      WHERE school_id = ${schoolId} AND club_id = ${clubId} AND enrollment_no = ${enrollmentNo} AND term = ${term}
      LIMIT 1
    `;
    return mapReflectionRow(rows[0]);
  },

  async listByClub(clubId, term = "2026-27-T1", schoolId = "ccws") {
    const sql = getSql();
    const rows = await sql`
      SELECT * FROM student_reflections
      WHERE school_id = ${schoolId} AND club_id = ${clubId} AND term = ${term}
      ORDER BY updated_by_student_at DESC, created_at DESC
    `;
    return rows.map(mapReflectionRow);
  },

  async upsertStudent({
    schoolId = "ccws",
    clubId,
    enrollmentNo,
    term = "2026-27-T1",
    skillBuilt = "",
    projectContribution = "",
    selfRating = 5,
    growthGoal = "",
    competencySelfTags = [],
    peerNominationEnrollmentNo = "",
    peerNominationCategory = "",
    peerNominationReason = ""
  }) {
    return withTransaction(async (txSql) => {
      const nowIso = new Date().toISOString();
      const id = uuidv4();
      const cleanSkill = String(skillBuilt || "").trim().slice(0, 800);
      const cleanProj = String(projectContribution || "").trim().slice(0, 800);
      const cleanGoal = String(growthGoal || "").trim().slice(0, 400);
      const cleanRating = Math.max(1, Math.min(5, Number(selfRating) || 5));
      const cleanTags = normalizeCompetencyTags(competencySelfTags);
      const cleanNomEnr = String(peerNominationEnrollmentNo || "").trim().toUpperCase();
      const cleanNomCat = PEER_NOMINATION_CATEGORIES.includes(peerNominationCategory)
        ? peerNominationCategory
        : (cleanNomEnr ? "Best Collaborator" : "");
      const cleanNomReason = String(peerNominationReason || "").trim().slice(0, 400);

      const rows = await txSql`
        INSERT INTO student_reflections (
          id, school_id, club_id, enrollment_no, term, self_rating,
          strengths_note, growth_goal, sewa_reflection, skill_built, project_contribution,
          peer_nomination_enrollment_no, peer_nomination_category, peer_nomination_reason,
          competency_self_tags, updated_by_student_at, created_at
        ) VALUES (
          ${id}, ${schoolId}, ${clubId}, ${enrollmentNo}, ${term}, ${cleanRating},
          ${cleanSkill}, ${cleanGoal}, ${cleanProj}, ${cleanSkill}, ${cleanProj},
          ${cleanNomEnr}, ${cleanNomCat}, ${cleanNomReason},
          ${JSON.stringify(cleanTags)}::jsonb, ${nowIso}, ${nowIso}
        )
        ON CONFLICT (school_id, club_id, enrollment_no, term) DO UPDATE SET
          self_rating = EXCLUDED.self_rating,
          strengths_note = EXCLUDED.strengths_note,
          growth_goal = CASE WHEN EXCLUDED.growth_goal <> '' THEN EXCLUDED.growth_goal ELSE student_reflections.growth_goal END,
          sewa_reflection = EXCLUDED.sewa_reflection,
          skill_built = EXCLUDED.skill_built,
          project_contribution = EXCLUDED.project_contribution,
          peer_nomination_enrollment_no = EXCLUDED.peer_nomination_enrollment_no,
          peer_nomination_category = EXCLUDED.peer_nomination_category,
          peer_nomination_reason = EXCLUDED.peer_nomination_reason,
          competency_self_tags = EXCLUDED.competency_self_tags,
          updated_by_student_at = EXCLUDED.updated_by_student_at
        RETURNING *
      `;

      await logAuditEvent({
        schoolId,
        clubId,
        actorRole: "student",
        actorId: enrollmentNo,
        action: "reflection.submitted",
        targetType: "student_reflection",
        targetId: rows[0]?.id || id,
        details: { term, nominatedPeer: cleanNomEnr || null, peerCategory: cleanNomCat || null },
        txSql
      });

      return mapReflectionRow(rows[0]);
    });
  },

  async saveMentorHpc({
    schoolId = "ccws",
    clubId,
    enrollmentNo,
    term = "2026-27-T1",
    aiHpcRemark,
    mentorApprovedRemark,
    mentorObservation,
    approved,
    reviewedBy = "Mentor",
    ipAddress = ""
  }) {
    return withTransaction(async (txSql) => {
      const nowIso = new Date().toISOString();
      const existing = await txSql`
        SELECT * FROM student_reflections
        WHERE school_id = ${schoolId} AND club_id = ${clubId} AND enrollment_no = ${enrollmentNo} AND term = ${term}
        LIMIT 1
      `;
      const prev = existing[0] || null;
      const nextAi = aiHpcRemark !== undefined ? String(aiHpcRemark).trim().slice(0, 1200) : (prev?.ai_hpc_remark || "");
      const nextRemark = mentorApprovedRemark !== undefined
        ? String(mentorApprovedRemark).trim().slice(0, 1200)
        : (aiHpcRemark !== undefined && !prev?.mentor_approved_remark ? nextAi : (prev?.mentor_approved_remark || nextAi));
      const nextObs = mentorObservation !== undefined ? String(mentorObservation).trim().slice(0, 800) : (prev?.mentor_observation || "");
      const nextApproved = approved !== undefined ? Boolean(approved) : Boolean(prev?.approved_for_hpc);

      const id = prev?.id || uuidv4();
      const rows = await txSql`
        INSERT INTO student_reflections (
          id, school_id, club_id, enrollment_no, term,
          mentor_observation, ai_hpc_remark, mentor_approved_remark, approved_for_hpc,
          reviewed_by_mentor, reviewed_at, created_at
        ) VALUES (
          ${id}, ${schoolId}, ${clubId}, ${enrollmentNo}, ${term},
          ${nextObs}, ${nextAi}, ${nextRemark}, ${nextApproved},
          ${reviewedBy}, ${nowIso}, ${nowIso}
        )
        ON CONFLICT (school_id, club_id, enrollment_no, term) DO UPDATE SET
          mentor_observation = EXCLUDED.mentor_observation,
          ai_hpc_remark = EXCLUDED.ai_hpc_remark,
          mentor_approved_remark = EXCLUDED.mentor_approved_remark,
          approved_for_hpc = EXCLUDED.approved_for_hpc,
          reviewed_by_mentor = EXCLUDED.reviewed_by_mentor,
          reviewed_at = EXCLUDED.reviewed_at
        RETURNING *
      `;

      await logAuditEvent({
        schoolId,
        clubId,
        actorRole: "mentor",
        actorId: reviewedBy,
        action: nextApproved ? "hpc.approved" : "hpc.draft_saved",
        targetType: "student_reflection",
        targetId: rows[0]?.id || id,
        ipAddress,
        details: { enrollmentNo, term, approved: nextApproved },
        txSql
      });

      return mapReflectionRow(rows[0]);
    });
  }
};

function accumulateCompetencyCounts(tagsList, targetMap) {
  (tagsList || []).forEach(t => {
    const canon = normalizeCompetencyTags([t])[0];
    if (canon) targetMap.set(canon, (targetMap.get(canon) || 0) + 1);
  });
}

async function computeClubStudentTelemetry(clubId, enrollmentNo, term = "2026-27-T1", schoolId = "ccws") {
  const rosterData = await buildClubHpcRoster(clubId, term, schoolId);
  return rosterData.find(r => r.enrollmentNo === enrollmentNo) || null;
}

async function buildClubHpcRoster(clubId, term = "2026-27-T1", schoolId = "ccws") {
  const sql = getSql();
  const [rawMembers, clubTasks, clubEvents, clubBadges, attStats, clubRefs, attSessions] = await Promise.all([
    members.findActiveByClub(clubId),
    tasks.findForParticipant(clubId, "mentor", ""),
    events.listByClub(clubId),
    badges.listByClub(clubId),
    attendance.getStatsByClub(clubId),
    reflections.listByClub(clubId, term, schoolId),
    attendance.listByClub(clubId)
  ]);

  // Peer endorsements received across club reflections for this term
  const endorsementsByEnr = new Map();
  const nameByEnr = new Map(rawMembers.map(m => [m.enrollmentNo, m.name || m.enrollmentNo]));
  clubRefs.forEach(ref => {
    if (!ref.peerNominationEnrollmentNo || ref.peerNominationEnrollmentNo === ref.enrollmentNo) return;
    if (!endorsementsByEnr.has(ref.peerNominationEnrollmentNo)) endorsementsByEnr.set(ref.peerNominationEnrollmentNo, []);
    endorsementsByEnr.get(ref.peerNominationEnrollmentNo).push({
      fromEnrollmentNo: ref.enrollmentNo,
      fromName: nameByEnr.get(ref.enrollmentNo) || ref.enrollmentNo,
      category: ref.peerNominationCategory || "Best Collaborator",
      reason: ref.peerNominationReason || ""
    });
  });

  const refByEnr = new Map(clubRefs.map(r => [r.enrollmentNo, r]));

  return rawMembers.map(m => {
    const enr = m.enrollmentNo;
    const compMap = new Map(PARAKH_COMPETENCIES.map(c => [c, 0]));
    let sewaHours = 0;

    // 1. Completed tasks (individual or group completion entry)
    const completedTasks = [];
    clubTasks.forEach(t => {
      const done = t.assignedTo === enr
        ? t.status === "done"
        : (t.completedBy || []).some(c => c.enrollmentNo === enr);
      if (done) {
        const completionRec = (t.completedBy || []).find(c => c.enrollmentNo === enr);
        completedTasks.push({
          _id: t._id,
          title: t.title,
          competencyTags: t.competencyTags || [],
          sewaHours: Number(t.sewaHours || 0),
          completedAt: completionRec?.completedAt || t.createdAt,
          note: completionRec?.note || ""
        });
        sewaHours += Number(t.sewaHours || 0);
        accumulateCompetencyCounts(t.competencyTags, compMap);
      }
    }
);

    // 2. Earned badges
    const myBadges = clubBadges.filter(b => b.enrollmentNo === enr);
    myBadges.forEach(b => {
      sewaHours += Number(b.sewaHours || 0);
      accumulateCompetencyCounts(b.competencyTags, compMap);
    });

    // 3. Events RSVP'd going
    const attendedEvents = clubEvents.filter(ev =>
      (ev.rsvps || []).some(r => r.enrollmentNo === enr && r.status === "going")
    );
    attendedEvents.forEach(ev => {
      sewaHours += Number(ev.sewaHours || 0);
      accumulateCompetencyCounts(ev.competencyTags, compMap);
    });

    // 4. Attendance sessions present
    let sessionsPresent = 0;
    attSessions.forEach(ss => {
      const rec = (ss.records || []).find(r => r.enrollmentNo === enr);
      if (rec && rec.status === "present") {
        sessionsPresent += 1;
      }
    }
);

    const attStat = attStats.perStudent.get(enr);
    const attendancePct = attStat ? attStat.percentage : null;

    const ref = refByEnr.get(enr) || null;
    if (ref?.competencySelfTags?.length) {
      accumulateCompetencyCounts(ref.competencySelfTags, compMap);
    }

    const endorsements = endorsementsByEnr.get(enr) || [];
    const competencyCounts = Array.from(compMap.entries())
      .map(([competency, count]) => ({ competency, count }))
      .sort((a, b) => b.count - a.count || a.competency.localeCompare(b.competency));

    return {
      enrollmentNo: enr,
      name: m.name || enr,
      grade: m.grade || "",
      section: m.section || "",
      house: m.house || "",
      role: m.role || "member",
      clubId,
      term,
      attendancePct,
      sessionsPresent,
      sessionsMarked: attStat ? attStat.recordedTotal : 0,
      tasksCompleted: completedTasks.length,
      completedTasks,
      badgesCount: myBadges.length,
      badges: myBadges,
      attendedEvents,
      sewaHours: Math.round(sewaHours * 100) / 100,
      competencyCounts,
      topCompetencies: competencyCounts.filter(c => c.count > 0).map(c => `${c.competency} (${c.count})`),
      reflection: ref,
      peerEndorsementsCount: endorsements.length,
      peerEndorsements: endorsements
    };
  });
}

async function buildStudentPortfolio(enrollmentNo, primaryClubId, term = "2026-27-T1", schoolId = "ccws", resolveClubMeta) {
  const sql = getSql();
  const membershipRows = await sql`
    SELECT * FROM club_members
    WHERE school_id = ${schoolId} AND enrollment_no = ${enrollmentNo} AND status <> 'revoked'
    ORDER BY added_at ASC
  `;
  const list = membershipRows.map(mapMemberRow);
  const memberships = list.length ? list : [];

  const clubReports = await Promise.all(memberships.map(async m => {
    const cid = m.clubId;
    const telemetry = await computeClubStudentTelemetry(cid, enrollmentNo, term, schoolId);
    const meta = resolveClubMeta ? resolveClubMeta(cid) : { name: cid, color: "#1B2A3A" };
    const clubActs = await activities.findByClub(cid, false, schoolId);
    return {
      clubId: cid,
      clubName: meta.name || cid,
      color: meta.color || "#1B2A3A",
      mentorName: meta.mentorName || "",
      role: m.role || "member",
      telemetry,
      approvedActivities: clubActs.slice(0, 6)
    };
  }));

  const primaryMember = memberships.find(m => m.clubId === primaryClubId) || memberships[0];
  const aggComp = new Map(PARAKH_COMPETENCIES.map(c => [c, 0]));
  let totalSewaHours = 0;
  let totalTasks = 0;
  let totalBadges = 0;
  let totalEndorsements = 0;
  let totalPresent = 0;
  let totalMarked = 0;
  const allBadges = [];
  const allTasks = [];
  const allEvents = [];
  const allApprovedHpc = [];
  const allReflections = [];
  const allActivities = [];

  clubReports.forEach(cr => {
    const t = cr.telemetry;
    if (!t) return;
    totalSewaHours += Number(t.sewaHours || 0);
    totalTasks += Number(t.tasksCompleted || 0);
    totalBadges += Number(t.badgesCount || 0);
    totalEndorsements += Number(t.peerEndorsementsCount || 0);
    totalPresent += Number(t.sessionsPresent || 0);
    totalMarked += Number(t.sessionsMarked || 0);

    (t.competencyCounts || []).forEach(c => {
      aggComp.set(c.competency, (aggComp.get(c.competency) || 0) + c.count);
    });
    (t.badges || []).forEach(b => allBadges.push({ ...b, clubName: cr.clubName }));
    (t.completedTasks || []).forEach(tk => allTasks.push({ ...tk, clubName: cr.clubName }));
    (t.attendedEvents || []).forEach(ev => allEvents.push({ ...ev, clubName: cr.clubName }));
    if (t.reflection) {
      allReflections.push({ ...t.reflection, clubName: cr.clubName });
      if (t.reflection.approvedForHpc) {
        allApprovedHpc.push({
          clubId: cr.clubId,
          clubName: cr.clubName,
          mentorName: cr.mentorName,
          term: t.reflection.term,
          remark: t.reflection.mentorApprovedRemark || t.reflection.aiHpcRemark,
          reviewedBy: t.reflection.reviewedByMentor,
          reviewedAt: t.reflection.reviewedAt
        });
      }
    }

    (cr.approvedActivities || []).forEach(a => allActivities.push({ ...a, clubName: cr.clubName }));
  });

  const overallAttendancePct = totalMarked > 0 ? Math.round((totalPresent / totalMarked) * 100) : null;
  const maxComp = Math.max(1, ...Array.from(aggComp.values()));
  const competencyBreakdown = PARAKH_COMPETENCIES.map(comp => {
    const count = aggComp.get(comp) || 0;
    return {
      competency: comp,
      count,
      pctOfMax: Math.round((count / maxComp) * 100)
    };
  });

  return {
    profile: {
      enrollmentNo,
      name: primaryMember?.name || enrollmentNo,
      grade: primaryMember?.grade || "",
      section: primaryMember?.section || "",
      house: primaryMember?.house || "",
      primaryClubId,
      primaryClubName: (resolveClubMeta ? resolveClubMeta(primaryClubId)?.name : primaryClubId) || primaryClubId
    },
    memberships: clubReports.map(cr => ({
      clubId: cr.clubId,
      clubName: cr.clubName,
      color: cr.color,
      mentorName: cr.mentorName,
      role: cr.role,
      attendancePct: cr.telemetry?.attendancePct ?? null,
      sewaHours: cr.telemetry?.sewaHours ?? 0
    })),
    summary: {
      attendancePct: overallAttendancePct,
      sessionsAttended: totalPresent,
      tasksCompleted: totalTasks,
      badgesEarned: totalBadges,
      sewaHours: Math.round(totalSewaHours * 100) / 100,
      peerEndorsementsCount: totalEndorsements
    },
    competencyBreakdown,
    badges: allBadges,
    completedTasks: allTasks,
    attendedEvents: allEvents,
    approvedHpcRemarks: allApprovedHpc,
    reflections: allReflections,
    approvedActivities: allActivities.slice(0, 12)
  };
}

async function buildSchoolExportRows(term = "2026-27-T1", schoolId = "ccws", resolveClubMeta) {
  const sql = getSql();
  const clubRows = await sql`
    SELECT DISTINCT club_id FROM club_members WHERE school_id = ${schoolId} AND status <> 'revoked'
    ORDER BY club_id ASC
  `;
  const allRows = [];
  for (const cr of clubRows) {
    const cid = cr.club_id;
    const meta = resolveClubMeta ? resolveClubMeta(cid) : { name: cid };
    const roster = await buildClubHpcRoster(cid, term, schoolId);
    roster.forEach(r => {
      allRows.push({
        enrollment_no: r.enrollmentNo,
        name: r.name,
        grade: r.grade,
        section: r.section,
        house: r.house,
        club_name: meta?.name || cid,
        role: r.role,
        attendance_rate: r.attendancePct !== null && r.attendancePct !== undefined ? `${r.attendancePct}%` : "",
        sewa_hours: r.sewaHours,
        competencies_summary: r.topCompetencies.join("; "),
        peer_endorsements_count: r.peerEndorsementsCount,
        mentor_approved_remark: r.reflection?.approvedForHpc ? (r.reflection.mentorApprovedRemark || r.reflection.aiHpcRemark || "") : ""
      });
    });
  }
  return allRows;
}

// ─── Persistent Serverless Security: auth_security_events + revoked_tokens ───
const security = {
  async checkLoginLockout(attemptKey, targetKey, windowMs = 15 * 60 * 1000, schoolId = "ccws") {
    const sql = getSql();
    const now = Date.now();
    const windowCutoff = new Date(now - windowMs).toISOString();

    // Find most recent reset boundary (global unlock, target unlock, or successful login for this key)
    const boundaryRows = await sql`
      SELECT COALESCE(MAX(created_at), TO_TIMESTAMP(0)) AS boundary
      FROM auth_security_events
      WHERE school_id = ${schoolId}
        AND (
          event_type = 'accounts_unlocked'
          OR (event_type = 'login_success' AND actor_key = ${attemptKey})
          OR (event_type = 'target_unlocked' AND metadata->>'targetKey' = ${targetKey})
        )
    `;
    const boundary = boundaryRows[0]?.boundary || new Date(0);
    const effectiveSince = new Date(Math.max(new Date(boundary).getTime(), new Date(windowCutoff).getTime())).toISOString();

    const failRows = await sql`
      SELECT event_type, metadata, created_at
      FROM auth_security_events
      WHERE school_id = ${schoolId}
        AND actor_key = ${attemptKey}
        AND event_type IN ('login_failed', 'login_lockout')
        AND created_at > ${effectiveSince}::timestamptz
      ORDER BY created_at DESC
    `;

    let failCount = 0;
    let lockUntil = 0;
    for (const r of failRows) {
      if (r.event_type === "login_failed") failCount += 1;
      const metaLock = Number(r.metadata?.lockUntil || 0);
      if (metaLock > lockUntil) lockUntil = metaLock;
    }

    if (lockUntil && now < lockUntil) {
      return {
        isLocked: true,
        minutesLeft: Math.ceil((lockUntil - now) / 60000),
        secondsLeft: Math.ceil((lockUntil - now) / 1000),
        count: failCount
      };
    }

    return { isLocked: false, count: failCount };
  },

  async recordFailedLogin({
    attemptKey,
    targetKey,
    actorRole = "",
    ipAddress = "",
    userAgent = "",
    maxAttempts = 5,
    windowMs = 15 * 60 * 1000,
    lockoutMs = 15 * 60 * 1000,
    schoolId = "ccws"
  }) {
    const sql = getSql();
    const pre = await this.checkLoginLockout(attemptKey, targetKey, windowMs, schoolId);
    const now = Date.now();
    const nextCount = pre.isLocked ? pre.count : (pre.count || 0) + 1;
    const lockUntil = nextCount >= maxAttempts ? now + lockoutMs : 0;

    await sql`
      INSERT INTO auth_security_events (
        id, school_id, event_type, actor_role, actor_key, ip_address, user_agent, succeeded, metadata
      ) VALUES (
        ${uuidv4()}, ${schoolId}, 'login_failed', ${actorRole}, ${attemptKey}, ${ipAddress}, ${userAgent}, FALSE,
        ${JSON.stringify({ targetKey, count: nextCount, lockUntil })}::jsonb
      )
    `;

    if (lockUntil > 0) {
      await sql`
        INSERT INTO auth_security_events (
          id, school_id, event_type, actor_role, actor_key, ip_address, user_agent, succeeded, metadata
        ) VALUES (
          ${uuidv4()}, ${schoolId}, 'login_lockout', ${actorRole}, ${attemptKey}, ${ipAddress}, ${userAgent}, FALSE,
          ${JSON.stringify({ targetKey, count: nextCount, lockUntil })}::jsonb
        )
      `;
    }

    return { count: nextCount, lockUntil, resetTime: now + windowMs };
  },

  async recordSuccessfulLogin({ attemptKey, targetKey, actorRole = "", ipAddress = "", userAgent = "", schoolId = "ccws" }) {
    const sql = getSql();
    await sql`
      INSERT INTO auth_security_events (
        id, school_id, event_type, actor_role, actor_key, ip_address, user_agent, succeeded, metadata
      ) VALUES (
        ${uuidv4()}, ${schoolId}, 'login_success', ${actorRole}, ${attemptKey}, ${ipAddress}, ${userAgent}, TRUE,
        ${JSON.stringify({ targetKey })}::jsonb
      )
    `;
  },

  async unlockAllLogins({ schoolId = "ccws", actorId = "admin", ipAddress = "" } = {}) {
    const sql = getSql();
    await sql`
      INSERT INTO auth_security_events (
        id, school_id, event_type, actor_role, actor_key, ip_address, succeeded, metadata
      ) VALUES (
        ${uuidv4()}, ${schoolId}, 'accounts_unlocked', 'admin', ${actorId}, ${ipAddress}, TRUE, '{}'::jsonb
      )
    `;
    await sql`DELETE FROM login_attempts WHERE school_id = ${schoolId}`;
  },

  async revokeToken({ jti, schoolId = "ccws", subject = "", role = "", reason = "logout", expiresAt }) {
    if (!jti) return false;
    const sql = getSql();
    const expIso = expiresAt ? new Date(expiresAt).toISOString() : new Date(Date.now() + 12 * 3600000).toISOString();
    await sql`
      INSERT INTO revoked_tokens (jti, school_id, subject, role, reason, expires_at)
      VALUES (${jti}, ${schoolId}, ${subject}, ${role}, ${reason}, ${expIso}::timestamptz)
      ON CONFLICT (jti) DO NOTHING
    `;
    return true;
  },

  async isTokenRevoked(jti) {
    if (!jti) return false;
    const sql = getSql();
    const rows = await sql`
      SELECT jti FROM revoked_tokens WHERE jti = ${jti} AND expires_at > NOW() LIMIT 1
    `;
    return rows.length > 0;
  }
};

// Backwards-compatible rateLimits wrapper delegating login lockouts to auth_security_events
const rateLimits = {
  async checkLogin(attemptKey) {
    const targetKey = attemptKey.split(":").slice(1).join(":") || attemptKey;
    return security.checkLoginLockout(attemptKey, targetKey);
  },

  async recordFailedLogin(attemptKey, targetKey, maxAttempts, windowMs, lockoutMs) {
    const ipAddress = attemptKey.split(":")[0] || "unknown";
    const actorRole = targetKey.startsWith("admin") ? "admin" : targetKey.startsWith("mentor:") ? "mentor" : "student";
    return security.recordFailedLogin({
      attemptKey,
      targetKey,
      actorRole,
      ipAddress,
      maxAttempts,
      windowMs,
      lockoutMs
    });
  },

  async clearLogin(attemptKey, targetKey) {
    const ipAddress = attemptKey.split(":")[0] || "unknown";
    const actorRole = targetKey.startsWith("admin") ? "admin" : targetKey.startsWith("mentor:") ? "mentor" : "student";
    return security.recordSuccessfulLogin({ attemptKey, targetKey, actorRole, ipAddress });
  },

  async clearAllLogins() {
    return security.unlockAllLogins({});
  },

  async consumeWindowLimit(rateKey, maxRequests, windowMs) {
    const sql = getSql();
    const now = Date.now();
    const rows = await sql`SELECT * FROM api_rate_limits WHERE rate_key = ${rateKey} LIMIT 1`;
    const r = rows[0];
    if (!r || now - Number(r.window_start || 0) > windowMs) {
      await sql`
        INSERT INTO api_rate_limits (rate_key, school_id, count, window_start)
        VALUES (${rateKey}, 'ccws', 1, ${now})
        ON CONFLICT (rate_key) DO UPDATE SET count = 1, window_start = ${now}
      `;
      return { allowed: true, count: 1, secondsLeft: Math.ceil(windowMs / 1000) };
    }
    const nextCount = Number(r.count || 0) + 1;
    await sql`UPDATE api_rate_limits SET count = ${nextCount} WHERE rate_key = ${rateKey}`;
    const secondsLeft = Math.max(1, Math.ceil((windowMs - (now - Number(r.window_start || 0))) / 1000));
    return { allowed: nextCount <= maxRequests, count: nextCount, secondsLeft };
  }
};

async function getAdminStats(clubIds, schoolId = "ccws") {
  const perClub = {};
  const ensureBucket = cid => {
    const k = String(cid || "").toLowerCase();
    if (!k) return null;
    if (!perClub[k]) {
      perClub[k] = {
        clubId: k,
        activeMembers: 0,
        totalMembers: 0,
        tasksTotal: 0,
        tasksDone: 0,
        attendanceSessions: 0,
        eventsCount: 0,
        pendingJoinRequests: 0,
        pendingActivities: 0,
        approvedActivities: 0,
        resourcesCount: 0,
        badgesCount: 0
      };
    }
    return perClub[k];
  };

  (clubIds || []).forEach(ensureBucket);

  const sql = getSql();
  const [memberRows, taskRows, attRows, eventRows, joinRows, actRows, resRows, badgeRows, bookingRows, reportRows] = await Promise.all([
    sql`SELECT club_id, status FROM club_members WHERE school_id = ${schoolId}`,
    sql`SELECT club_id, status FROM club_tasks WHERE school_id = ${schoolId}`,
    sql`SELECT club_id FROM attendance_sessions WHERE school_id = ${schoolId}`,
    sql`SELECT club_id FROM club_events WHERE school_id = ${schoolId}`,
    sql`SELECT club_id, status FROM club_join_requests WHERE school_id = ${schoolId}`,
    sql`SELECT club_id, data FROM activities WHERE school_id = ${schoolId}`,
    sql`SELECT club_id FROM club_resources WHERE school_id = ${schoolId}`,
    sql`SELECT club_id FROM club_badges WHERE school_id = ${schoolId}`,
    sql`SELECT club_id, status FROM facility_bookings WHERE school_id = ${schoolId}`,
    sql`SELECT club_id, status FROM message_reports WHERE school_id = ${schoolId}`
  ]);

  memberRows.forEach(r => {
    const b = ensureBucket(r.club_id);
    if (!b) return;
    b.totalMembers += 1;
    if (r.status !== "revoked") b.activeMembers += 1;
  });
  taskRows.forEach(r => {
    const b = ensureBucket(r.club_id);
    if (!b) return;
    b.tasksTotal += 1;
    if (r.status === "done") b.tasksDone += 1;
  });
  attRows.forEach(r => { const b = ensureBucket(r.club_id); if (b) b.attendanceSessions += 1; });
  eventRows.forEach(r => { const b = ensureBucket(r.club_id); if (b) b.eventsCount += 1; });
  joinRows.forEach(r => {
    if (r.status !== "pending") return;
    const b = ensureBucket(r.club_id);
    if (b) b.pendingJoinRequests += 1;
  });
  actRows.forEach(r => {
    const d = r.data || {};
    const b = ensureBucket(r.club_id || d.clubId);
    if (!b) return;
    if (d.approved && !d.deleteRequested) b.approvedActivities += 1;
    else if (!d.approved || d.deleteRequested) b.pendingActivities += 1;
  });
  resRows.forEach(r => { const b = ensureBucket(r.club_id); if (b) b.resourcesCount += 1; });
  badgeRows.forEach(r => { const b = ensureBucket(r.club_id); if (b) b.badgesCount += 1; });

  const clubs = Object.values(perClub);
  const pendingBookings = (bookingRows || []).filter(r => r.status === "pending").length;
  const openReports = (reportRows || []).filter(r => r.status === "open").length;
  const totals = clubs.reduce((acc, c) => {
    Object.keys(acc).forEach(k => { if (typeof c[k] === "number") acc[k] += c[k]; });
    return acc;
  }, {
    activeMembers: 0,
    tasksTotal: 0,
    tasksDone: 0,
    attendanceSessions: 0,
    eventsCount: 0,
    pendingJoinRequests: 0,
    pendingActivities: 0,
    approvedActivities: 0,
    resourcesCount: 0,
    badgesCount: 0,
    pendingBookings,
    openReports
  });

  return { totals, clubs };
}

// ─── Inter-House Cup Config & Idempotent Ledger ──────────────────────────────
const DEFAULT_HOUSE_CONFIG = {
  houses: [
    { name: "Amber", color: "#D97706" },
    { name: "Emerald", color: "#16A34A" },
    { name: "Ruby", color: "#8B1D2C" },
    { name: "Sapphire", color: "#2563EB" }
  ],
  pointRules: {
    badgeAward: 15,
    activityApproval: 20,
    competitionWin: 30,
    taskMilestone: 10
  }
};

const houses = {
  async getConfig(schoolId = "ccws") {
    const sql = getSql();
    const rows = await sql`SELECT * FROM house_config WHERE school_id = ${schoolId} LIMIT 1`;
    if (!rows.length) {
      const nowIso = new Date().toISOString();
      await sql`
        INSERT INTO house_config (school_id, houses, point_rules, updated_at)
        VALUES (
          ${schoolId},
          ${JSON.stringify(DEFAULT_HOUSE_CONFIG.houses)}::jsonb,
          ${JSON.stringify(DEFAULT_HOUSE_CONFIG.pointRules)}::jsonb,
          ${nowIso}
        )
        ON CONFLICT (school_id) DO NOTHING
      `;
      return {
        schoolId,
        houses: DEFAULT_HOUSE_CONFIG.houses.map(h => ({ ...h })),
        pointRules: { ...DEFAULT_HOUSE_CONFIG.pointRules },
        updatedAt: nowIso
      };
    }
    const r = rows[0];
    const hList = Array.isArray(r.houses) && r.houses.length ? r.houses : DEFAULT_HOUSE_CONFIG.houses;
    const pr = r.point_rules && typeof r.point_rules === "object" ? { ...DEFAULT_HOUSE_CONFIG.pointRules, ...r.point_rules } : { ...DEFAULT_HOUSE_CONFIG.pointRules };
    return {
      schoolId,
      houses: hList,
      pointRules: pr,
      updatedAt: r.updated_at || ""
    };
  },

  async saveConfig({ schoolId = "ccws", housesList, pointRules, actorId = "admin", ipAddress = "" }) {
    const sql = getSql();
    const existing = await this.getConfig(schoolId);
    const cleanHouses = (Array.isArray(housesList) && housesList.length ? housesList : existing.houses)
      .slice(0, 8)
      .map(h => ({
        name: String(h?.name || "").trim().slice(0, 32),
        color: /^#[0-9a-fA-F]{6}$/.test(String(h?.color || "").trim()) ? String(h.color).trim() : "#1B2A3A"
      }))
      .filter(h => h.name);
    if (!cleanHouses.length) throw new Error("At least one school house is required.");

    const cleanRules = {
      badgeAward: Math.max(0, Math.min(500, Number(pointRules?.badgeAward ?? existing.pointRules.badgeAward) || 0)),
      activityApproval: Math.max(0, Math.min(500, Number(pointRules?.activityApproval ?? existing.pointRules.activityApproval) || 0)),
      competitionWin: Math.max(0, Math.min(500, Number(pointRules?.competitionWin ?? existing.pointRules.competitionWin) || 0)),
      taskMilestone: Math.max(0, Math.min(500, Number(pointRules?.taskMilestone ?? existing.pointRules.taskMilestone) || 0))
    };

    const nowIso = new Date().toISOString();
    await sql`
      INSERT INTO house_config (school_id, houses, point_rules, updated_at)
      VALUES (${schoolId}, ${JSON.stringify(cleanHouses)}::jsonb, ${JSON.stringify(cleanRules)}::jsonb, ${nowIso})
      ON CONFLICT (school_id) DO UPDATE SET
        houses = EXCLUDED.houses,
        point_rules = EXCLUDED.point_rules,
        updated_at = EXCLUDED.updated_at
    `;

    await logAuditEvent({
      schoolId,
      actorRole: "admin",
      actorId,
      action: "house.config_updated",
      targetType: "house_config",
      targetId: schoolId,
      ipAddress,
      details: { houses: cleanHouses, pointRules: cleanRules }
    });

    return { schoolId, houses: cleanHouses, pointRules: cleanRules, updatedAt: nowIso };
  },

  async resolveHouseName(rawHouse, schoolId = "ccws") {
    const target = String(rawHouse || "").trim();
    if (!target) return "";
    const cfg = await this.getConfig(schoolId);
    const match = cfg.houses.find(h => h.name.toLowerCase() === target.toLowerCase());
    return match ? match.name : target;
  },

  async awardPoints({
    schoolId = "ccws",
    house,
    clubId = "",
    enrollmentNo = "",
    studentName = "",
    points,
    sourceType,
    sourceId,
    reason = "",
    awardedByRole = "mentor",
    awardedBy = "",
    ipAddress = "",
    txSql = null
  }) {
    const cleanHouse = await this.resolveHouseName(house, schoolId);
    const pts = Math.round(Number(points));
    if (!cleanHouse) return { error: "House name is required." };
    if (!Number.isFinite(pts) || pts === 0) return { error: "Points must be a non-zero integer." };

    const sql = txSql || getSql();
    const id = uuidv4();
    const cleanSourceType = String(sourceType || "manual").trim().slice(0, 32);
    const cleanSourceId = String(sourceId || id).trim();
    const cleanEnr = String(enrollmentNo || "").trim().toUpperCase();

    const rows = await sql`
      INSERT INTO house_points_ledger (
        id, school_id, house, club_id, enrollment_no, student_name, points,
        source_type, source_id, reason, awarded_by_role, awarded_by
      ) VALUES (
        ${id}, ${schoolId}, ${cleanHouse}, ${String(clubId || "").toLowerCase()},
        ${cleanEnr}, ${String(studentName || "")}, ${pts},
        ${cleanSourceType}, ${cleanSourceId}, ${String(reason || "").slice(0, 300)},
        ${String(awardedByRole || "mentor")}, ${String(awardedBy || "")}
      )
      ON CONFLICT (school_id, source_type, source_id, enrollment_no) DO NOTHING
      RETURNING *
    `;

    if (!rows.length) {
      return { duplicate: true };
    }

    await logAuditEvent({
      schoolId,
      clubId: String(clubId || "").toLowerCase(),
      actorRole: awardedByRole,
      actorId: awardedBy || awardedByRole,
      action: awardedByRole === "admin" ? "house.points_adjusted" : "house.points_awarded",
      targetType: "house_points_ledger",
      targetId: rows[0].id,
      ipAddress,
      details: { house: cleanHouse, points: pts, sourceType: cleanSourceType, sourceId: cleanSourceId, enrollmentNo: cleanEnr, reason },
      txSql
    });

    return { entry: rows[0] };
  },

  async getStandings(schoolId = "ccws") {
    const sql = getSql();
    const [cfg, ledgerRows, memberRows] = await Promise.all([
      this.getConfig(schoolId),
      sql`
        SELECT house, club_id, points
        FROM house_points_ledger
        WHERE school_id = ${schoolId}
      `,
      sql`
        SELECT house, COUNT(DISTINCT enrollment_no)::int AS member_count
        FROM club_members
        WHERE school_id = ${schoolId} AND status <> 'revoked' AND house <> ''
        GROUP BY house
      `
    ]);

    const colorMap = new Map(cfg.houses.map(h => [h.name.toLowerCase(), { name: h.name, color: h.color }]));
    const totalsMap = new Map();
    cfg.houses.forEach(h => {
      totalsMap.set(h.name.toLowerCase(), {
        house: h.name,
        color: h.color,
        points: 0,
        awardsCount: 0,
        memberCount: 0
      });
    });

    memberRows.forEach(r => {
      const k = String(r.house || "").trim().toLowerCase();
      if (!k) return;
      if (!totalsMap.has(k)) {
        totalsMap.set(k, { house: r.house, color: "#1B2A3A", points: 0, awardsCount: 0, memberCount: 0 });
      }
      totalsMap.get(k).memberCount += Number(r.member_count || 0);
    });

    const byClubMap = new Map();
    ledgerRows.forEach(r => {
      const hk = String(r.house || "").trim().toLowerCase();
      const canonical = colorMap.get(hk)?.name || r.house;
      if (!totalsMap.has(hk)) {
        totalsMap.set(hk, { house: canonical, color: colorMap.get(hk)?.color || "#1B2A3A", points: 0, awardsCount: 0, memberCount: 0 });
      }
      const bucket = totalsMap.get(hk);
      bucket.points += Number(r.points || 0);
      bucket.awardsCount += 1;

      const cid = String(r.club_id || "general").toLowerCase();
      const ck = `${cid}::${hk}`;
      if (!byClubMap.has(ck)) {
        byClubMap.set(ck, { clubId: cid, house: canonical, color: bucket.color, points: 0 });
      }
      byClubMap.get(ck).points += Number(r.points || 0);
    });

    const standings = Array.from(totalsMap.values()).sort((a, b) => b.points - a.points || a.house.localeCompare(b.house));
    const byClub = Array.from(byClubMap.values()).sort((a, b) => b.points - a.points);
    const leader = standings[0] || null;

    return {
      schoolId,
      leader: leader ? { house: leader.house, color: leader.color, points: leader.points } : null,
      standings,
      byClub,
      housesConfig: cfg.houses,
      pointRules: cfg.pointRules
    };
  },

  async listLedger({ schoolId = "ccws", limit = 40 } = {}) {
    const sql = getSql();
    const rows = await sql`
      SELECT id, school_id, house, club_id, points, source_type, source_id, reason, awarded_by_role, awarded_by, awarded_at
      FROM house_points_ledger
      WHERE school_id = ${schoolId}
      ORDER BY awarded_at DESC
      LIMIT ${Math.max(1, Math.min(100, Number(limit) || 40))}
    `;
    return rows.map(r => ({
      _id: r.id,
      house: r.house,
      clubId: r.club_id,
      points: Number(r.points || 0),
      sourceType: r.source_type,
      reason: r.reason || "",
      awardedByRole: r.awarded_by_role,
      awardedBy: r.awarded_by,
      awardedAt: r.awarded_at
    }));
  }
};

// ─── Principal's Command Centre, Inspection Dossier & Admin AI Snapshot ──────

async function getCommandCentre({ schoolId = "ccws", term = "2026-27-T1", clubIds = [], resolveClubMeta } = {}) {
  const sql = getSql();
  const [baseStats, houseData, attSessions, attRecords, tasksRows, badgeRows, eventRows, bookingRows, reportRows, actRows, refRows, memberRows] = await Promise.all([
    getAdminStats(clubIds, schoolId),
    houses.getStandings(schoolId),
    sql`SELECT id, club_id, session_date, sewa_hours, submitted FROM attendance_sessions WHERE school_id = ${schoolId}`,
    sql`SELECT club_id, enrollment_no, status FROM attendance_records WHERE school_id = ${schoolId}`,
    sql`SELECT club_id, assigned_to, status, completed_by, competency_tags, sewa_hours FROM club_tasks WHERE school_id = ${schoolId}`,
    sql`SELECT club_id, competency_tags, sewa_hours FROM club_badges WHERE school_id = ${schoolId}`,
    sql`SELECT club_id, competency_tags, sewa_hours, rsvps_json FROM club_events WHERE school_id = ${schoolId}`,
    sql`SELECT club_id, status FROM facility_bookings WHERE school_id = ${schoolId}`,
    sql`SELECT club_id, status FROM message_reports WHERE school_id = ${schoolId}`,
    sql`SELECT club_id, data, competency_tags, sewa_hours FROM activities WHERE school_id = ${schoolId}`,
    sql`SELECT club_id, approved_for_hpc FROM student_reflections WHERE school_id = ${schoolId} AND term = ${term}`,
    sql`SELECT club_id, enrollment_no, status, last_login_at FROM club_members WHERE school_id = ${schoolId}`
  ]);

  const sevenDaysAgoIso = new Date(Date.now() - 7 * 86400000).toISOString().slice(0, 10);
  const compMap = new Map(PARAKH_COMPETENCIES.map(c => [c, 0]));

  const attPresentByClub = new Map();
  const attMarkedByClub = new Map();
  const participatingStudents = new Set();
  attRecords.forEach(r => {
    const cid = String(r.club_id || "").toLowerCase();
    const st = String(r.status || "unmarked");
    if (st !== "unmarked") {
      attMarkedByClub.set(cid, (attMarkedByClub.get(cid) || 0) + 1);
      if (st === "present" || st === "excused") {
        attPresentByClub.set(cid, (attPresentByClub.get(cid) || 0) + 1);
        participatingStudents.add(r.enrollment_no);
      }
    }

  });

  const lastSessByClub = new Map();
  const recentSessClubs = new Set();
  attSessions.forEach(s => {
    const cid = String(s.club_id || "").toLowerCase();
    const d = String(s.session_date || "");
    if (d && d >= sevenDaysAgoIso) recentSessClubs.add(cid);
    if (d && (!lastSessByClub.get(cid) || d > lastSessByClub.get(cid))) {
      lastSessByClub.set(cid, d);
    }
  });

  const sewaByClub = new Map();
  tasksRows.forEach(t => {
    const cid = String(t.club_id || "").toLowerCase();
    const tags = Array.isArray(t.competency_tags) ? t.competency_tags : parseJsonArray(t.competency_tags);
    accumulateCompetencyCounts(tags, compMap);
    const compArr = Array.isArray(t.completed_by) ? t.completed_by : parseJsonArray(t.completed_by);
    compArr.forEach(c => { if (c?.enrollmentNo) participatingStudents.add(c.enrollmentNo); });
    const doneCount = t.assigned_to === "all" ? compArr.length : (t.status === "done" ? 1 : 0);
    sewaByClub.set(cid, (sewaByClub.get(cid) || 0) + doneCount * Number(t.sewa_hours || 0));
  });
  badgeRows.forEach(b => {
    const cid = String(b.club_id || "").toLowerCase();
    const tags = Array.isArray(b.competency_tags) ? b.competency_tags : parseJsonArray(b.competency_tags);
    accumulateCompetencyCounts(tags, compMap);
    sewaByClub.set(cid, (sewaByClub.get(cid) || 0) + Number(b.sewa_hours || 0));
  });
  eventRows.forEach(ev => {
    const cid = String(ev.club_id || "").toLowerCase();
    const tags = Array.isArray(ev.competency_tags) ? ev.competency_tags : parseJsonArray(ev.competency_tags);
    accumulateCompetencyCounts(tags, compMap);
    const goingCount = parseJsonArray(ev.rsvps_json).filter(r => r.status === "going").length;
    sewaByClub.set(cid, (sewaByClub.get(cid) || 0) + goingCount * Number(ev.sewa_hours || 0));
  });
  actRows.forEach(a => {
    const tags = Array.isArray(a.competency_tags) ? a.competency_tags : parseJsonArray(a.competency_tags);
    accumulateCompetencyCounts(tags, compMap);
  });

  const activeEnrollments = new Set();
  memberRows.forEach(m => {
    if (m.status !== "revoked") {
      activeEnrollments.add(m.enrollment_no);
      if (m.last_login_at) participatingStudents.add(m.enrollment_no);
    }
  });

  let totalPresent = 0;
  let totalMarked = 0;
  attPresentByClub.forEach(v => { totalPresent += v; });
  attMarkedByClub.forEach(v => { totalMarked += v; });
  const overallAttendancePct = totalMarked > 0 ? Math.round((totalPresent / totalMarked) * 100) : 0;

  let totalSewaHours = 0;
  sewaByClub.forEach(v => { totalSewaHours += v; });
  totalSewaHours = Math.round(totalSewaHours * 100) / 100;

  const t = baseStats.totals;
  const taskCompletionPct = t.tasksTotal > 0 ? Math.round((t.tasksDone / t.tasksTotal) * 100) : 0;
  const activeParticipationPct = activeEnrollments.size > 0
    ? Math.round((participatingStudents.size / activeEnrollments.size) * 100)
    : 0;
  const hpcApprovedCount = refRows.filter(r => r.approved_for_hpc).length;
  const hpcCompletionPct = activeEnrollments.size > 0
    ? Math.min(100, Math.round((hpcApprovedCount / activeEnrollments.size) * 100))
    : 0;

  const enrichedClubs = baseStats.clubs.map(c => {
    const cid = c.clubId.toLowerCase();
    const meta = resolveClubMeta ? resolveClubMeta(cid) : {};
    const mMarked = attMarkedByClub.get(cid) || 0;
    const mPresent = attPresentByClub.get(cid) || 0;
    const attPct = mMarked > 0 ? Math.round((mPresent / mMarked) * 100) : null;
    return {
      ...c,
      name: meta?.name || cid,
      mentorName: meta?.mentorName || "",
      category: meta?.category || "General",
      color: meta?.color || "#1B2A3A",
      attendancePct: attPct,
      sewaHours: Math.round((sewaByClub.get(cid) || 0) * 100) / 100,
      hasSessionThisWeek: recentSessClubs.has(cid),
      lastSessionDate: lastSessByClub.get(cid) || ""
    };
  });

  const clubsMissingAttendanceThisWeek = enrichedClubs
    .filter(c => !c.hasSessionThisWeek)
    .map(c => ({ clubId: c.clubId, name: c.name }));

  const pendingJoinClubs = enrichedClubs
    .filter(c => c.pendingJoinRequests > 0)
    .map(c => ({ clubId: c.clubId, name: c.name, count: c.pendingJoinRequests }));

  const pendingActivityClubs = enrichedClubs
    .filter(c => c.pendingActivities > 0)
    .map(c => ({ clubId: c.clubId, name: c.name, count: c.pendingActivities }));

  return {
    schoolId,
    term,
    generatedAt: new Date().toISOString(),
    kpis: {
      totalClubs: enrichedClubs.length,
      activeMembers: t.activeMembers,
      activeParticipationPct,
      overallAttendancePct,
      taskCompletionPct,
      totalSewaHours,
      hpcCompletionPct,
      pendingJoinRequests: t.pendingJoinRequests,
      pendingActivities: t.pendingActivities,
      pendingBookings: (bookingRows || []).filter(b => b.status === "pending").length,
      openReports: (reportRows || []).filter(r => r.status === "open").length,
      houseCupLeader: houseData.leader
    },
    alerts: {
      clubsMissingAttendanceThisWeek,
      pendingJoinApplicationsTotal: t.pendingJoinRequests,
      pendingJoinClubs,
      pendingActivityApprovalsTotal: t.pendingActivities,
      pendingActivityClubs,
      pendingBookings: (bookingRows || []).filter(b => b.status === "pending").length,
      openReports: (reportRows || []).filter(r => r.status === "open").length
    },
    competencyDistribution: Array.from(compMap.entries())
      .map(([competency, count]) => ({ competency, count }))
      .sort((a, b) => b.count - a.count),
    houseStandings: houseData.standings,
    totals: t,
    clubs: enrichedClubs
  };
}

async function getInspectionDossier({
  schoolId = "ccws",
  academicYear = "2026-27",
  fromDate = "",
  toDate = "",
  clubIds = [],
  resolveClubMeta
} = {}) {
  const cc = await getCommandCentre({ schoolId, term: `${academicYear}-T1`, clubIds, resolveClubMeta });
  const selectedIds = (Array.isArray(clubIds) && clubIds.length)
    ? new Set(clubIds.map(c => String(c).toLowerCase()))
    : null;

  const targetClubs = cc.clubs.filter(c => !selectedIds || selectedIds.has(c.clubId.toLowerCase()));
  const clubs = [];

  for (const club of targetClubs) {
    const cid = club.clubId.toLowerCase();
    const [sessions, acts, clubBadges, clubTasks] = await Promise.all([
      attendance.listByClub(cid),
      activities.findByClub(cid, false, schoolId),
      badges.listByClub(cid),
      tasks.findForParticipant(cid, "mentor", "")
    ]);

    const inRange = (dtStr) => {
      const d = String(dtStr || "").slice(0, 10);
      if (!d) return !fromDate && !toDate;
      if (fromDate && d < fromDate) return false;
      if (toDate && d > toDate) return false;
      return true;
    };

    const filteredSessions = sessions.filter(s => inRange(s.sessionDate)).map(s => ({
      _id: s._id,
      title: s.title,
      sessionDate: s.sessionDate,
      startTime: s.startTime || "",
      submitted: Boolean(s.submitted),
      presentCount: (s.records || []).filter(r => r.status === "present").length,
      absentCount: (s.records || []).filter(r => r.status === "absent").length,
      excusedCount: (s.records || []).filter(r => r.status === "excused").length,
      totalRecords: (s.records || []).length
    }));

    const filteredActs = acts.filter(a => inRange(a.date)).map(a => ({
      id: a.id,
      title: a.title,
      date: a.date || "",
      tag: a.tag || "Activity",
      img: a.img || "",
      desc: a.desc || "",
      competencyTags: a.competencyTags || [],
      sewaHours: Number(a.sewaHours || 0),
      approvedAt: a.approvedAt || a.uploadedAt || ""
    }));

    const sewaLogs = [];
    clubTasks.forEach(t => {
      if (Number(t.sewaHours || 0) > 0 && inRange(t.createdAt)) {
        const completions = (t.completedBy || []).length || (t.status === "done" ? 1 : 0);
        if (completions > 0) {
          sewaLogs.push({
            kind: "Task",
            title: t.title,
            hoursPerParticipant: Number(t.sewaHours),
            participants: completions,
            totalHours: Math.round(completions * Number(t.sewaHours) * 100) / 100,
            competencyTags: t.competencyTags || []
          });
        }
      }
    }
);
    clubBadges.forEach(b => {
      if (Number(b.sewaHours || 0) > 0 && inRange(b.awardedAt)) {
        sewaLogs.push({
          kind: "Badge",
          title: `${b.title} (${b.studentName || b.enrollmentNo})`,
          hoursPerParticipant: Number(b.sewaHours),
          participants: 1,
          totalHours: Number(b.sewaHours),
          competencyTags: b.competencyTags || []
        });
      }
    }
);

    clubs.push({
      clubId: cid,
      name: club.name,
      mentorName: club.mentorName || "Assigned Faculty Mentor",
      activeMembers: club.activeMembers,
      attendancePct: club.attendancePct,
      totalSewaHours: club.sewaHours,
      sessions: filteredSessions,
      approvedActivities: filteredActs,
      sewaLogs,
      mentorSignOff: {
        mentorName: club.mentorName || "Club Mentor",
        verificationText: `Certified accurate co-curricular attendance, activity photography, and SEWA evidence log for ${club.name} Club (${academicYear}).`
      }
    }
);
  }

  const schoolCfg = await schoolConfig.get(schoolId);
  return {
    schoolName: schoolCfg?.schoolName || "Cambridge Court World School",
    schoolId,
    academicYear,
    fromDate: fromDate || "Term Start",
    toDate: toDate || new Date().toISOString().slice(0, 10),
    generatedAt: new Date().toISOString(),
    kpis: cc.kpis,
    houseStandings: cc.houseStandings,
    competencyDistribution: cc.competencyDistribution,
    clubs
  };
}

module.exports = {
  PARAKH_COMPETENCIES,
  PEER_NOMINATION_CATEGORIES,
  normalizeCompetencyTags,
  parseSewaHours,
  connect,
  isReady,
  getStatus,
  getSql,
  withTransaction,
  logAuditEvent,
  auditLogs,
  security,
  schoolConfig,
  clubs,
  activities,
  settings,
  members,
  tasks,
  messages,
  polls,
  clubFiles,
  chatFiles,
  attendance,
  bookings,
  joinRequests,
  resources,
  events,
  badges,
  reflections,
  houses,
  buildClubHpcRoster,
  computeClubStudentTelemetry,
  buildStudentPortfolio,
  buildSchoolExportRows,
  rateLimits,
  getAdminStats,
  getCommandCentre,
  getInspectionDossier
};
