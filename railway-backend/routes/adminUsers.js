// ?????????????????????????????????????????????????????????????????????????????
// routes/adminUsers.js
//
// GET    /api/admin/users          - list users (filtered, role-scoped)
// POST   /api/admin/users          - create user
// PUT    /api/admin/users/:id      - update user
// DELETE /api/admin/users/:id      - delete user
//
// Access: ward_admin and above (authenticate + requireRole("ward_admin"))
// Role-based scope enforcement is done inside each handler.
// ?????????????????????????????????????????????????????????????????????????????
const express = require("express");
const bcrypt  = require("bcryptjs");
const pool    = require("../db");
const { authenticate, requireRole, manageableRoles } = require("../middleware/auth");
const { validatePassword } = require("./auth");
const { logActivity } = require("./adminAuditLogs");

const router = express.Router();

// Location columns each admin role uses. Scope checks elsewhere (user list, billing, insights, search,
// reports) filter on the admin's city_id / nigam_id / zone_id only when it is set - an admin saved without
// it would silently see the next level up. So the column a role is scoped by is mandatory, and the
// finer-grained columns (which do not apply to that role) are always stored empty.
//   need*  : mandatory for the role        keep* : column is meaningful for the role
const ROLE_GEO = {
  city_admin:  { label: "City Admin",  needCity: true,                                keepNigam: false, keepZone: false, keepWard: false },
  nigam_admin: { label: "Nigam Admin", needCity: true, needNigam: true,               keepNigam: true,  keepZone: false, keepWard: false },
  zone_admin:  { label: "Zone Admin",  needCity: true, needNigam: true, needZone: true, keepNigam: true, keepZone: true, keepWard: false },
};
// Returns an error message when a required location is missing, else null.
function roleGeoError(rule, city, nigam, zone) {
  if (rule.needCity  && !city)  return `A ${rule.label} must be assigned to a city.`;
  if (rule.needNigam && !nigam) return `A ${rule.label} must be assigned to a nigam.`;
  if (rule.needZone  && !zone)  return `A ${rule.label} must be assigned to a zone.`;
  return null;
}

async function repairUsersRoleConstraint() {
  // Best-effort self-heal for older DBs where role CHECK excludes zone_admin.
  const stmts = [
    "ALTER TABLE users DROP CHECK chk_users_role",
    "ALTER TABLE users DROP CONSTRAINT chk_users_role",
    "ALTER TABLE users DROP CHECK users_role_check",
    "ALTER TABLE users DROP CONSTRAINT users_role_check",
    "ALTER TABLE users ADD CONSTRAINT chk_users_role CHECK (role IN ('citizen','ward_admin','zone_admin','nigam_admin','city_admin','super_admin'))",
  ];
  for (const s of stmts) {
    try { await pool.query(s); } catch { }
  }
}

async function insertAdminUser({
  name, mobile, email, hash, address, role,
  resolvedCityId, resolvedNigamId, resolvedZoneId, resolvedWardId, is_active,
}) {
  const { rows } = await pool.query(
    `INSERT INTO users
       (name, mobile, email, password_hash, address, role, city_id, nigam_id, zone_id, ward_id, is_active)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)
     RETURNING id`,
    [
      name.trim(),
      mobile.trim(),
      email?.trim() || null,
      hash,
      address?.trim() || null,
      role,
      resolvedCityId  ? +resolvedCityId  : null,
      resolvedNigamId ? +resolvedNigamId : null,
      resolvedZoneId  ? +resolvedZoneId  : null,
      resolvedWardId  ? +resolvedWardId  : null,
      is_active !== false,
    ]
  );

  const { rows: [user] } = await pool.query(
    `${USER_SELECT} WHERE u.id = $1`, [rows[0].id]
  );
  return user;
}

// All routes require a valid JWT from a staff account (ward_admin or above)
router.use(authenticate, requireRole("ward_admin"));

// ?? Shared SELECT with geo joins ??????????????????????????????????????????????
const USER_SELECT = `
  SELECT
    u.id,
    u.name,
    u.mobile,
    u.email,
    u.address,
    u.role,
    u.city_id,   c.name   AS city_name,
    u.nigam_id,  n.name   AS nigam_name,
    u.zone_id,   z.name   AS zone_name,
    u.ward_id,   w.ward_number,
    u.is_active,
    u.created_at,
    u.updated_at
  FROM users u
  LEFT JOIN cities c ON c.id = u.city_id
  LEFT JOIN nigams n ON n.id = u.nigam_id
  LEFT JOIN zones  z ON z.id = u.zone_id
  LEFT JOIN wards  w ON w.id = u.ward_id
`;

// ?? GET /api/admin/users ??????????????????????????????????????????????????????
// Query params:
//   role    - filter by role (citizen|ward_admin|nigam_admin|city_admin|super_admin)
//   cityId  - filter by city
//   nigamId - filter by nigam
//   wardId  - filter by ward
//   q       - search by name, mobile or email (ILIKE)
// ?????????????????????????????????????????????????????????????????????????????
router.get("/", async (req, res) => {
  const caller   = req.user;
  const allowed  = manageableRoles(caller.role);
  const { role, cityId, nigamId, zoneId, wardId, q } = req.query;

  // Validate requested role is within caller's allowed set
  if (role && !allowed.includes(role)) {
    return res.status(403).json({ error: "You cannot view users with that role." });
  }

  const params = [];
  const where  = [];

  // Scope: only roles the caller can manage
  if (role) {
    params.push(role);
    where.push(`u.role = $${params.length}`);
  } else {
    params.push(allowed);
    where.push(`u.role = ANY($${params.length}::text[])`);
  }

  // Vet / Shop applicants are stored in `users` with role='citizen' (that's
  // the only role the public /api/business/register endpoint may create — see
  // routes/business.js). Semantically they are NOT pet-owner citizens: they
  // already appear in the Listings tab (pending) and the Doctors / Shops
  // tabs (once approved). Exclude anyone with a linked business_applications
  // row from the Citizen list so a vet doesn't show up as a "Citizen".
  // When the caller explicitly asks for a non-citizen role we skip this so
  // it's a no-op for admin lists.
  const listingCitizens = !role || role === "citizen";
  if (listingCitizens) {
    where.push(`NOT EXISTS (
      SELECT 1 FROM business_applications ba WHERE ba.applicant_id = u.id
    )`);
  }

  // Geo scope enforcement (non-super_admin callers are bounded to their geo)
  if (caller.role !== "super_admin") {
    if (caller.city_id) {
      params.push(caller.city_id);
      where.push(`u.city_id = $${params.length}`);
    }
    if (caller.role === "nigam_admin" && caller.nigam_id) {
      params.push(caller.nigam_id);
      where.push(`u.nigam_id = $${params.length}`);
    }
    if (["zone_admin"].includes(caller.role) && caller.zone_id) {
      params.push(caller.zone_id);
      where.push(`u.zone_id = $${params.length}`);
    }
    if (caller.role === "ward_admin" && caller.ward_id) {
      params.push(caller.ward_id);
      where.push(`u.ward_id = $${params.length}`);
    }
  }

  // Optional caller-supplied extra filters
  if (cityId && caller.role === "super_admin") {
    params.push(cityId);
    where.push(`u.city_id = $${params.length}`);
  }
  if (nigamId && ["super_admin","city_admin"].includes(caller.role)) {
    params.push(nigamId);
    where.push(`u.nigam_id = $${params.length}`);
  }
  if (zoneId && ["super_admin","city_admin","nigam_admin"].includes(caller.role)) {
    params.push(zoneId);
    where.push(`u.zone_id = $${params.length}`);
  }
  if (wardId && ["super_admin","city_admin","nigam_admin"].includes(caller.role)) {
    params.push(wardId);
    where.push(`u.ward_id = $${params.length}`);
  }

  // Text search
  if (q && q.trim()) {
    params.push(`%${q.trim()}%`);
    where.push(
      `(u.name ILIKE $${params.length} OR u.mobile ILIKE $${params.length} OR u.email ILIKE $${params.length})`
    );
  }

  const whereSQL = where.length ? `WHERE ${where.join(" AND ")}` : "";

  // ?? Pagination ??????????????????????????????????????????????????????????
  const page     = Math.max(1, parseInt(req.query.page, 10) || 1);
  const pageSize = Math.min(100, Math.max(5, parseInt(req.query.pageSize, 10) || 20));
  const offset   = (page - 1) * pageSize;

  try {
    // Total count for pager
    const countParams = params.slice();
    const { rows: [{ total }] } = await pool.query(
      `SELECT COUNT(*)::int AS total FROM users u ${whereSQL}`,
      countParams
    );

    const listParams = params.slice();
    listParams.push(pageSize);
    listParams.push(offset);
    const { rows } = await pool.query(
      `${USER_SELECT} ${whereSQL} ORDER BY u.created_at DESC LIMIT $${listParams.length - 1} OFFSET $${listParams.length}`,
      listParams
    );
    return res.json({
      rows,
      total:    +total || 0,
      page,
      pageSize,
      hasMore:  offset + rows.length < (+total || 0),
    });
  } catch (err) {
    console.error("GET /admin/users error:", err.message);
    return res.status(500).json({ error: "Failed to fetch users." });
  }
});

// ?? POST /api/admin/users ?????????????????????????????????????????????????????
// Body: { name, mobile, email?, address?, role, cityId?, nigamId?, wardId?, password, is_active? }
// ?????????????????????????????????????????????????????????????????????????????
router.post("/", async (req, res) => {
  const caller = req.user;
  const allowed = manageableRoles(caller.role);

  const {
    name, mobile, email, address, role,
    cityId, nigamId, zoneId, wardId,
    password, is_active = true,
  } = req.body;

  // ?? Validation ??????????????????????????????????????????
  if (!name || !mobile || !role || !password) {
    return res.status(400).json({ error: "name, mobile, role and password are required." });
  }
  if (!/^[6-9]\d{9}$/.test(mobile)) {
    return res.status(400).json({ error: "Invalid mobile number." });
  }
  const pwErr = validatePassword(password);
  if (pwErr) return res.status(400).json({ error: pwErr });
  if (!allowed.includes(role)) {
    return res.status(403).json({ error: `You cannot create a user with role '${role}'.` });
  }

  // ?? Geo scope guard ??????????????????????????????????????
  // If caller is not super_admin, resolve geo from caller's own scope
  const resolvedCityId  = caller.role === "super_admin" ? (cityId  || null) : (caller.city_id  || cityId  || null);
  let   resolvedNigamId = caller.role === "super_admin" ? (nigamId || null) : (caller.nigam_id || nigamId || null);
  let   resolvedZoneId  = caller.role === "super_admin" ? (zoneId  || null) : (caller.zone_id  || zoneId  || null);
  let   resolvedWardId  = ["ward_admin","zone_admin"].includes(caller.role) ? (caller.ward_id || wardId || null) : (wardId || null);

  // City / Nigam / Zone Admins: the location they are scoped by is mandatory; finer levels never apply.
  const geoRule = ROLE_GEO[role];
  if (geoRule) {
    const geoErr = roleGeoError(geoRule, resolvedCityId, resolvedNigamId, resolvedZoneId);
    if (geoErr) return res.status(400).json({ error: geoErr });
    if (!geoRule.keepNigam) resolvedNigamId = null;
    if (!geoRule.keepZone)  resolvedZoneId  = null;
    if (!geoRule.keepWard)  resolvedWardId  = null;
  }

  // For citizens only, if a ward was chosen but no zone, derive zone from ward so
  // zone-scoped citizen reports remain complete. For ward_admin, zone stays optional
  // and is not auto-filled.
  if (role === "citizen" && !resolvedZoneId && resolvedWardId) {
    try {
      const { rows: [w] } = await pool.query("SELECT zone_id FROM wards WHERE id = $1", [+resolvedWardId]);
      if (w && w.zone_id) resolvedZoneId = w.zone_id;
    } catch { /* leave zone_id NULL */ }
  }

  try {
    const hash = await bcrypt.hash(password, 10);
    const user = await insertAdminUser({
      name, mobile, email, hash, address, role,
      resolvedCityId, resolvedNigamId, resolvedZoneId, resolvedWardId, is_active,
    });
    await logActivity(caller.id, "user.created", `Created ${user.role} '${user.name}' (id=${user.id}, mobile=${user.mobile})`, req);
    return res.status(201).json(user);
  } catch (err) {
    const emsg = String(err.message || "");
    if (/chk_users_role|users_role_check/i.test(emsg)) {
      // One-time self-heal + retry for zone_admin create on legacy DB constraints.
      if (role === "zone_admin") {
        try {
          await repairUsersRoleConstraint();
          const hash = await bcrypt.hash(password, 10);
          const user = await insertAdminUser({
            name, mobile, email, hash, address, role,
            resolvedCityId, resolvedNigamId, resolvedZoneId, resolvedWardId, is_active,
          });
          await logActivity(caller.id, "user.created", `Created ${user.role} '${user.name}' (id=${user.id}, mobile=${user.mobile})`, req);
          return res.status(201).json(user);
        } catch { }
      }
      return res.status(400).json({
        error: "Database role constraint is outdated (zone_admin missing). Restart backend to run migrations, then retry.",
      });
    }
    if (err.code === "23505") {
      return res.status(409).json({ error: "Mobile number already registered." });
    }
    if (String(err.code) === "1062") {
      const m = String(err.message || "").toLowerCase();
      if (m.includes("mobile")) return res.status(409).json({ error: "Mobile number already registered." });
      if (m.includes("email"))  return res.status(409).json({ error: "Email already registered." });
      return res.status(409).json({ error: "Duplicate value. Please check mobile/email." });
    }
    if (String(err.code) === "1452") {
      return res.status(400).json({ error: "Invalid city/nigam/zone/ward selection." });
    }
    // Older DBs may not yet include role='zone_admin' in enum/check.
    // Return a clear 400 so admins know this is a schema issue, not bad input.
    if (["1265", "1366", "3819", "23514"].includes(String(err.code))) {
      const m = String(err.message || "").toLowerCase();
      if (m.includes("role") || m.includes("check") || m.includes("enum")) {
        return res.status(400).json({
          error: "Role value rejected by database schema. Please run latest migrations and retry.",
        });
      }
    }
    console.error("POST /admin/users error:", err.message);
    return res.status(500).json({ error: `Failed to create user. ${err.message || ""}`.trim() });
  }
});

// ?? PUT /api/admin/users/:id ??????????????????????????????????????????????????
// Body: { name?, mobile?, email?, address?, role?, cityId?, nigamId?, wardId?, password?, is_active? }
// ?????????????????????????????????????????????????????????????????????????????
router.put("/:id", async (req, res) => {
  const caller  = req.user;
  const allowed = manageableRoles(caller.role);
  const userId  = parseInt(req.params.id, 10);

  if (isNaN(userId)) {
    return res.status(400).json({ error: "Invalid user ID." });
  }

  // Fetch existing user to validate scope
  const { rows: existing } = await pool.query(
    "SELECT id, role, city_id, nigam_id, zone_id, ward_id FROM users WHERE id = $1",
    [userId]
  );
  if (!existing.length) {
    return res.status(404).json({ error: "User not found." });
  }
  const target = existing[0];

  // Ensure caller can manage this user's current role
  if (!allowed.includes(target.role)) {
    return res.status(403).json({ error: "You cannot edit this user." });
  }

  const {
    name, mobile, email, address, role,
    cityId, nigamId, zoneId, wardId,
    password, is_active,
  } = req.body;

  // If role is being changed, ensure caller can assign the new role too
  if (role && !allowed.includes(role)) {
    return res.status(403).json({ error: `You cannot assign role '${role}'.` });
  }

  if (mobile && !/^[6-9]\d{9}$/.test(mobile)) {
    return res.status(400).json({ error: "Invalid mobile number." });
  }

  // City / Nigam / Zone Admin (new or existing): the location they are scoped by is mandatory and
  // finer levels never apply. Enforced only when the request touches role/location, so unrelated
  // updates (e.g. a password reset for a legacy admin that has no location yet) keep working.
  const touchesScope = role !== undefined || cityId !== undefined || nigamId !== undefined
                    || zoneId !== undefined || wardId !== undefined;
  const geoRule = touchesScope ? ROLE_GEO[role ?? target.role] : undefined;
  if (geoRule) {
    const geoErr = roleGeoError(
      geoRule,
      cityId  !== undefined ? cityId  : target.city_id,
      nigamId !== undefined ? nigamId : target.nigam_id,
      zoneId  !== undefined ? zoneId  : target.zone_id,
    );
    if (geoErr) return res.status(400).json({ error: geoErr });
  }
  const clearNigam = !!geoRule && !geoRule.keepNigam;
  const clearZone  = !!geoRule && !geoRule.keepZone;
  const clearWard  = !!geoRule && !geoRule.keepWard;
  if (password) {
    const pwErr = validatePassword(password);
    if (pwErr) return res.status(400).json({ error: pwErr });
  }

  try {
    // Build dynamic SET clause
    const sets   = [];
    const params = [];

    if (name     !== undefined) { params.push(name.trim());          sets.push(`name = $${params.length}`); }
    if (mobile   !== undefined) { params.push(mobile.trim());        sets.push(`mobile = $${params.length}`); }
    if (email    !== undefined) { params.push(email?.trim() || null); sets.push(`email = $${params.length}`); }
    if (address  !== undefined) { params.push(address?.trim()||null); sets.push(`address = $${params.length}`); }
    if (role     !== undefined) { params.push(role);                  sets.push(`role = $${params.length}`); }
    if (cityId   !== undefined) { params.push(cityId  ? +cityId  : null); sets.push(`city_id = $${params.length}`); }
    if (clearNigam)             { sets.push(`nigam_id = NULL`); }                // level does not apply to this role
    else if (nigamId !== undefined) { params.push(nigamId ? +nigamId : null); sets.push(`nigam_id = $${params.length}`); }
    if (clearZone)              { sets.push(`zone_id = NULL`); }
    else if (zoneId !== undefined) { params.push(zoneId  ? +zoneId  : null); sets.push(`zone_id = $${params.length}`); }
    else if ((role ?? target.role) === "citizen" && wardId && !clearWard) {
      // Citizens only: ward changed without a zone -> keep zone_id consistent.
      // For ward_admin, zone remains optional and is not auto-filled.
      try {
        const { rows: [w] } = await pool.query("SELECT zone_id FROM wards WHERE id = $1", [+wardId]);
        if (w && w.zone_id) { params.push(w.zone_id); sets.push(`zone_id = $${params.length}`); }
      } catch { /* leave zone_id untouched */ }
    }
    if (clearWard)              { sets.push(`ward_id = NULL`); }
    else if (wardId !== undefined) { params.push(wardId  ? +wardId  : null); sets.push(`ward_id = $${params.length}`); }
    if (is_active!== undefined) { params.push(is_active !== false);   sets.push(`is_active = $${params.length}`); }
    if (password)               {
      const hash = await bcrypt.hash(password, 10);
      params.push(hash);
      sets.push(`password_hash = $${params.length}`);
    }

    if (sets.length === 0) {
      return res.status(400).json({ error: "No fields to update." });
    }

    // always update updated_at
    sets.push(`updated_at = NOW()`);
    params.push(userId);

    const updateSql = `UPDATE users SET ${sets.join(", ")} WHERE id = $${params.length}`;
    await pool.query(updateSql, params);

    const { rows: [user] } = await pool.query(
      `${USER_SELECT} WHERE u.id = $1`, [userId]
    );
    await logActivity(caller.id, "user.updated", `Updated user '${user.name}' (id=${userId})`, req);
    return res.json(user);
  } catch (err) {
    const emsg = String(err.message || "");
    if (/chk_users_role|users_role_check/i.test(emsg)) {
      const finalRole = role ?? target.role;
      if (finalRole === "zone_admin") {
        try {
          await repairUsersRoleConstraint();
          const sets2   = [];
          const params2 = [];
          if (name     !== undefined) { params2.push(name.trim());           sets2.push(`name = $${params2.length}`); }
          if (mobile   !== undefined) { params2.push(mobile.trim());         sets2.push(`mobile = $${params2.length}`); }
          if (email    !== undefined) { params2.push(email?.trim() || null); sets2.push(`email = $${params2.length}`); }
          if (address  !== undefined) { params2.push(address?.trim()||null); sets2.push(`address = $${params2.length}`); }
          if (role     !== undefined) { params2.push(role);                  sets2.push(`role = $${params2.length}`); }
          if (cityId   !== undefined) { params2.push(cityId  ? +cityId  : null); sets2.push(`city_id = $${params2.length}`); }
          if (clearNigam)             { sets2.push(`nigam_id = NULL`); }
          else if (nigamId !== undefined) { params2.push(nigamId ? +nigamId : null); sets2.push(`nigam_id = $${params2.length}`); }
          if (clearZone)              { sets2.push(`zone_id = NULL`); }
          else if (zoneId !== undefined) { params2.push(zoneId  ? +zoneId  : null); sets2.push(`zone_id = $${params2.length}`); }
          if (clearWard)              { sets2.push(`ward_id = NULL`); }
          else if (wardId !== undefined) { params2.push(wardId  ? +wardId  : null); sets2.push(`ward_id = $${params2.length}`); }
          if (is_active!== undefined) { params2.push(is_active !== false);   sets2.push(`is_active = $${params2.length}`); }
          if (password) {
            const hash = await bcrypt.hash(password, 10);
            params2.push(hash);
            sets2.push(`password_hash = $${params2.length}`);
          }
          sets2.push(`updated_at = NOW()`);
          params2.push(userId);
          await pool.query(`UPDATE users SET ${sets2.join(", ")} WHERE id = $${params2.length}`, params2);

          const { rows: [user] } = await pool.query(`${USER_SELECT} WHERE u.id = $1`, [userId]);
          await logActivity(caller.id, "user.updated", `Updated user '${user.name}' (id=${userId})`, req);
          return res.json(user);
        } catch { }
      }
      return res.status(400).json({
        error: "Database role constraint is outdated (zone_admin missing). Restart backend to run migrations, then retry.",
      });
    }
    if (err.code === "23505") {
      return res.status(409).json({ error: "Mobile number already in use." });
    }
    if (String(err.code) === "1062") {
      const m = String(err.message || "").toLowerCase();
      if (m.includes("mobile")) return res.status(409).json({ error: "Mobile number already in use." });
      if (m.includes("email"))  return res.status(409).json({ error: "Email already in use." });
      return res.status(409).json({ error: "Duplicate value. Please check mobile/email." });
    }
    if (String(err.code) === "1452") {
      return res.status(400).json({ error: "Invalid city/nigam/zone/ward selection." });
    }
    if (["1265", "1366", "3819", "23514"].includes(String(err.code))) {
      const m = String(err.message || "").toLowerCase();
      if (m.includes("role") || m.includes("check") || m.includes("enum")) {
        return res.status(400).json({
          error: "Role value rejected by database schema. Please run latest migrations and retry.",
        });
      }
    }
    console.error("PUT /admin/users/:id error:", err.message);
    return res.status(500).json({ error: `Failed to update user. ${err.message || ""}`.trim() });
  }
});

// ?? DELETE /api/admin/users/:id ???????????????????????????????????????????????
router.delete("/:id", async (req, res) => {
  const caller  = req.user;
  const allowed = manageableRoles(caller.role);
  const userId  = parseInt(req.params.id, 10);

  if (isNaN(userId)) {
    return res.status(400).json({ error: "Invalid user ID." });
  }

  // Prevent self-deletion
  if (userId === caller.id) {
    return res.status(400).json({ error: "You cannot delete your own account." });
  }

  const { rows: existing } = await pool.query(
    "SELECT id, role FROM users WHERE id = $1", [userId]
  );
  if (!existing.length) {
    return res.status(404).json({ error: "User not found." });
  }
  if (!allowed.includes(existing[0].role)) {
    return res.status(403).json({ error: "You cannot delete this user." });
  }

  try {
    await pool.query("DELETE FROM users WHERE id = $1", [userId]);
    await logActivity(caller.id, "user.deleted", `Deleted ${existing[0].role} id=${userId}`, req);
    return res.json({ message: "User deleted successfully.", id: userId });
  } catch (err) {
    console.error("DELETE /admin/users/:id error:", err.message);
    return res.status(500).json({ error: "Failed to delete user." });
  }
});

// ?? POST /api/admin/users/bulk-active ???????????????????????????????????????
// Body: { ids: [int, ...], is_active: boolean }
// Activates or deactivates many users at once. Caller must have permission to
// manage each user's current role, otherwise those IDs are silently skipped
// and counted in the response's `skipped` list.
router.post("/bulk-active", async (req, res) => {
  const caller  = req.user;
  const allowed = manageableRoles(caller.role);
  const { ids, is_active } = req.body || {};
  if (!Array.isArray(ids) || ids.length === 0) {
    return res.status(400).json({ error: "ids must be a non-empty array." });
  }
  if (typeof is_active !== "boolean") {
    return res.status(400).json({ error: "is_active must be true or false." });
  }
  const nums = ids.map(x => parseInt(x, 10)).filter(Number.isInteger);
  if (nums.length === 0) return res.status(400).json({ error: "No valid ids." });

  try {
    // Fetch role of each requested id
    const params = nums.map((_, i) => `$${i + 1}`).join(",");
    const { rows: targets } = await pool.query(
      `SELECT id, role FROM users WHERE id IN (${params})`,
      nums
    );
    const applyIds = [];
    const skipped  = [];
    for (const t of targets) {
      if (t.id === caller.id) { skipped.push(t.id); continue; }
      if (!allowed.includes(t.role)) { skipped.push(t.id); continue; }
      applyIds.push(t.id);
    }
    if (applyIds.length === 0) {
      return res.json({ updated: 0, skipped });
    }
    const applyPlaceholders = applyIds.map((_, i) => `$${i + 2}`).join(",");
    await pool.query(
      `UPDATE users SET is_active = $1, updated_at = NOW() WHERE id IN (${applyPlaceholders})`,
      [is_active, ...applyIds]
    );
    return res.json({ updated: applyIds.length, skipped, is_active });
  } catch (err) {
    console.error("POST /admin/users/bulk-active error:", err.message);
    return res.status(500).json({ error: "Bulk update failed." });
  }
});

// GET /api/admin/users/debug/role-constraint
// Temporary diagnostics endpoint for local validation.
// Returns current users.role column type + CHECK constraints touching role.
// Access: super_admin only (inherits router middleware).
router.get("/debug/role-constraint", requireRole("super_admin"), async (_req, res) => {
  try {
    const columnSql = `
      SELECT COLUMN_NAME, COLUMN_TYPE, IS_NULLABLE, COLUMN_DEFAULT
      FROM information_schema.COLUMNS
      WHERE TABLE_SCHEMA = DATABASE()
        AND TABLE_NAME = 'users'
        AND COLUMN_NAME = 'role'`;

    const checksSql = `
      SELECT
        tc.CONSTRAINT_NAME,
        cc.CHECK_CLAUSE
      FROM information_schema.TABLE_CONSTRAINTS tc
      JOIN information_schema.CHECK_CONSTRAINTS cc
        ON tc.CONSTRAINT_NAME = cc.CONSTRAINT_NAME
       AND tc.CONSTRAINT_SCHEMA = cc.CONSTRAINT_SCHEMA
      WHERE tc.CONSTRAINT_SCHEMA = DATABASE()
        AND tc.TABLE_NAME = 'users'
        AND tc.CONSTRAINT_TYPE = 'CHECK'
        AND (LOWER(cc.CHECK_CLAUSE) LIKE '%role%' OR LOWER(tc.CONSTRAINT_NAME) LIKE '%role%')
      ORDER BY tc.CONSTRAINT_NAME`;

    const [colRes, chkRes] = await Promise.all([
      pool.query(columnSql),
      pool.query(checksSql),
    ]);

    const roleColumn = Array.isArray(colRes) ? (colRes[0] || []) : (colRes.rows || []);
    const checks     = Array.isArray(chkRes) ? (chkRes[0] || []) : (chkRes.rows || []);

    return res.json({
      roleColumn,
      checks,
      expectedRoles: ["citizen", "ward_admin", "zone_admin", "nigam_admin", "city_admin", "super_admin"],
    });
  } catch (err) {
    return res.status(500).json({ error: `Failed to read role constraint metadata: ${err.message}` });
  }
});

module.exports = router;
