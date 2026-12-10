const fs = require("fs");
const path = require("path");

const MIGRATIONS_DIR = path.join(__dirname, "migrations");

async function runMigrations(sql) {
  await sql`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      id SERIAL PRIMARY KEY,
      name TEXT UNIQUE NOT NULL,
      applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `;

  if (!fs.existsSync(MIGRATIONS_DIR)) return [];
  const files = fs
    .readdirSync(MIGRATIONS_DIR)
    .filter(f => f.endsWith(".sql"))
    .sort();

  const appliedRows = await sql`SELECT name FROM schema_migrations`;
  const applied = new Set(appliedRows.map(r => r.name));
  const newlyApplied = [];

  for (const file of files) {
    if (applied.has(file)) continue;
    const raw = fs.readFileSync(path.join(MIGRATIONS_DIR, file), "utf8");
    const statements = raw
      .split(/;\s*\n/)
      .map(s => s.trim())
      .filter(s => s && !s.startsWith("--"));

    for (const stmt of statements) {
      if (typeof sql.unsafe === "function") {
        await sql.unsafe(stmt);
      } else {
        await sql.query(stmt, []);
      }
    }
    await sql`INSERT INTO schema_migrations (name) VALUES (${file}) ON CONFLICT (name) DO NOTHING`;
    newlyApplied.push(file);
  }

  return newlyApplied;
}

if (require.main === module) {
  const db = require("./db");
  db.connectDB()
    .then(async () => {
      const applied = await runMigrations(db.getSql());
      console.log("✅ Migrations complete:", applied.length ? applied.join(", ") : "up-to-date");
      process.exit(0);
    })
    .catch(err => {
      console.error("❌ Migration failed:", err);
      process.exit(1);
    });
}

module.exports = { runMigrations };
