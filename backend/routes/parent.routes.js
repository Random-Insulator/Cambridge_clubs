const express = require("express");

function createParentRouter({ db, jwt, getJwtSecret, connectDB, requireAuth }) {
  const router = express.Router();

  // Mentor generates a read-only Parent Magic Link (/parent.html?token=...)
  router.post("/api/mentor/members/:enrollmentNo/parent-link", requireAuth, async (req, res) => {
    try {
      await connectDB();
      const schoolId = req.mentor.schoolId || "ccws";
      const clubId = req.mentor.clubId.toLowerCase();
      const enrollmentNo = String(decodeURIComponent(req.params.enrollmentNo || "")).trim().toUpperCase();
      const member = await db.members.findOne(clubId, enrollmentNo, schoolId);
      if (!member || member.status === "revoked") {
        return res.status(404).json({ error: "Active member not found." });
      }
      const token = jwt.sign(
        { role: "parent_view", schoolId, clubId, enrollmentNo },
        getJwtSecret(),
        { expiresIn: "30d" }
      );
      res.json({
        token,
        url: `/parent.html?token=${encodeURIComponent(token)}`,
        guardianConsent: Boolean(member.guardianConsent)
      });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  // Public Parent Read-Only View (token-verified)
  router.get("/api/public/parent-view", async (req, res) => {
    try {
      const token = String(req.query.token || "").trim();
      if (!token) return res.status(401).json({ error: "Parent access token is required." });
      let payload;
      try {
        payload = jwt.verify(token, getJwtSecret());
      } catch {
        return res.status(401).json({ error: "Invalid or expired parent link." });
      }
      if (payload.role !== "parent_view" || !payload.clubId || !payload.enrollmentNo) {
        return res.status(403).json({ error: "Invalid parent view scope." });
      }

      await connectDB();
      const schoolId = payload.schoolId || "ccws";
      const [cfg, member, club, badges] = await Promise.all([
        db.schoolConfig.get(schoolId),
        db.members.findOne(payload.clubId, payload.enrollmentNo, schoolId),
        db.clubs.findById(payload.clubId, schoolId),
        db.badges.listByClub(payload.clubId, payload.enrollmentNo)
      ]);
      if (!member || member.status === "revoked") {
        return res.status(404).json({ error: "Student record not found." });
      }

      res.json({
        schoolName: cfg.schoolName,
        frameworkLabel: cfg.frameworkLabel || "SEWA",
        clubName: club?.name || payload.clubId,
        student: {
          name: member.name,
          enrollmentNo: member.enrollmentNo,
          grade: member.grade,
          section: member.section,
          house: member.house,
          role: member.role,
          guardianConsent: Boolean(member.guardianConsent),
          portfolioPublic: Boolean(member.portfolioPublic)
        },
        badges: badges || []
      });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  // Parent digitally signs DPDP <18 Guardian Consent
  router.post("/api/public/parent-consent", async (req, res) => {
    try {
      const { token, guardianName, guardianConsent, portfolioPublic } = req.body || {};
      if (!token) return res.status(401).json({ error: "Parent access token is required." });
      let payload;
      try {
        payload = jwt.verify(String(token), getJwtSecret());
      } catch {
        return res.status(401).json({ error: "Invalid or expired parent link." });
      }
      if (payload.role !== "parent_view") return res.status(403).json({ error: "Invalid token role." });

      const cleanGuardian = String(guardianName || "").trim();
      if (Boolean(guardianConsent) && cleanGuardian.length < 2) {
        return res.status(400).json({ error: "Please enter parent/guardian full name to sign consent." });
      }

      await connectDB();
      const schoolId = payload.schoolId || "ccws";
      const updated = await db.members.updateConsent({
        schoolId,
        clubId: payload.clubId,
        enrollmentNo: payload.enrollmentNo,
        guardianConsent: Boolean(guardianConsent),
        portfolioPublic: Boolean(portfolioPublic)
      });
      if (!updated) return res.status(404).json({ error: "Student record not found." });

      await db.logAuditEvent({
        schoolId,
        clubId: payload.clubId,
        actorRole: "parent",
        actorId: cleanGuardian || "parent_magic_link",
        actorLabel: cleanGuardian || "Parent / Guardian",
        action: "member.parent_dpdp_signed",
        targetType: "club_member",
        targetId: payload.enrollmentNo,
        metadata: { guardianConsent: updated.guardianConsent, portfolioPublic: updated.portfolioPublic }
      });

      res.json({
        ok: true,
        guardianConsent: updated.guardianConsent,
        portfolioPublic: updated.portfolioPublic
      });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  return router;
}

module.exports = { createParentRouter };
