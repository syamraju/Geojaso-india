import { Router } from "express";
import { db } from "../db.js";
import { ok, fail, noContent } from "../lib/response.js";
import { authenticate, requirePermission } from "../lib/auth.js";
import { audit } from "../lib/audit.js";
import { uuid, now, parseJson } from "../lib/util.js";

const router = Router();
router.use(authenticate);

function toRole(r) {
  const ids = parseJson(r.permissionIds, []);
  let permissions;
  if (r.name === "SUPER_ADMIN") {
    permissions = db.prepare(`SELECT * FROM permissions`).all();
  } else if (ids.length) {
    const ph = ids.map(() => "?").join(",");
    permissions = db.prepare(`SELECT * FROM permissions WHERE id IN (${ph})`).all(...ids);
  } else {
    permissions = [];
  }
  const userCount = db.prepare(`SELECT COUNT(*) c FROM users WHERE role = ?`).get(r.name).c;
  return {
    id: r.id, name: r.name, description: r.description, permissions,
    userCount, isSystem: !!r.isSystem, createdAt: r.createdAt,
  };
}

router.get("/", requirePermission("USERS:VIEW"), (req, res) => {
  return ok(res, db.prepare(`SELECT * FROM roles`).all().map(toRole));
});

router.get("/:id", requirePermission("USERS:VIEW"), (req, res) => {
  const r = db.prepare(`SELECT * FROM roles WHERE id = ?`).get(req.params.id);
  if (!r) return fail(res, "Role not found.", 404);
  return ok(res, toRole(r));
});

router.post("/", requirePermission("USERS:CREATE"), (req, res) => {
  const b = req.body ?? {};
  if (!b.name) return fail(res, "Role name is required.", 400);
  if (db.prepare(`SELECT 1 FROM roles WHERE name = ?`).get(b.name)) return fail(res, "Role name already exists.", 409);
  const id = uuid();
  db.prepare(`INSERT INTO roles (id, name, description, permissionIds, isSystem, createdAt) VALUES (?,?,?,?,?,?)`)
    .run(id, b.name, b.description ?? "", JSON.stringify(b.permissionIds ?? []), 0, now());
  audit({ action: "CREATE", entityType: "ROLE", entityId: id, module: "USERS", performedBy: req.user.username, ipAddress: req.ip });
  return ok(res, toRole(db.prepare(`SELECT * FROM roles WHERE id = ?`).get(id)), 201);
});

router.put("/:id", requirePermission("USERS:UPDATE"), (req, res) => {
  const r = db.prepare(`SELECT * FROM roles WHERE id = ?`).get(req.params.id);
  if (!r) return fail(res, "Role not found.", 404);
  if (r.isSystem && req.body?.name && req.body.name !== r.name) return fail(res, "System role names cannot be changed.", 400);
  const b = req.body ?? {};
  db.prepare(`UPDATE roles SET name=?, description=?, permissionIds=? WHERE id=?`).run(
    b.name ?? r.name, b.description ?? r.description, JSON.stringify(b.permissionIds ?? parseJson(r.permissionIds, [])), req.params.id
  );
  audit({ action: "UPDATE", entityType: "ROLE", entityId: req.params.id, module: "USERS", performedBy: req.user.username, ipAddress: req.ip });
  return ok(res, toRole(db.prepare(`SELECT * FROM roles WHERE id = ?`).get(req.params.id)));
});

router.delete("/:id", requirePermission("USERS:DELETE"), (req, res) => {
  const r = db.prepare(`SELECT * FROM roles WHERE id = ?`).get(req.params.id);
  if (!r) return fail(res, "Role not found.", 404);
  if (r.isSystem) return fail(res, "System roles cannot be deleted.", 400);
  if (db.prepare(`SELECT COUNT(*) c FROM users WHERE role = ?`).get(r.name).c > 0) return fail(res, "Cannot delete a role that still has users.", 400);
  db.prepare(`DELETE FROM roles WHERE id = ?`).run(req.params.id);
  audit({ action: "DELETE", entityType: "ROLE", entityId: req.params.id, module: "USERS", performedBy: req.user.username, ipAddress: req.ip });
  return noContent(res);
});

export default router;
