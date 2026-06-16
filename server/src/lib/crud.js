import { Router } from "express";
import { db } from "../db.js";
import { ok, fail, page, noContent } from "./response.js";
import { authenticate, requirePermission } from "./auth.js";
import { audit } from "./audit.js";
import { uuid, now, pageParams, paginate, parseJson, stringify, matches } from "./util.js";

/**
 * Generic table-backed CRUD router factory. Used for the straightforward
 * DPDP modules (RoPA, vendors, PbD, research, data-map, assessments) so each
 * gets list/get/create/update/delete with pagination, RBAC, audit, and
 * JSON-field (de)serialization without duplicating boilerplate.
 *
 * opts:
 *   table        — sqlite table name
 *   module       — RBAC module prefix (e.g. "RoPA")
 *   jsonFields   — column names stored as JSON TEXT
 *   searchFields — columns included in ?query= substring search
 *   defaultSort  — column for default ordering
 *   transform    — optional (row) => row for response shaping
 *   beforeCreate — optional (body, req) => extraColumns merged into the insert
 */
export function makeCrudRouter(opts) {
  const {
    table, module, jsonFields = [], searchFields = [], defaultSort = "createdAt",
    columns, transform = (r) => r, beforeCreate, beforeUpdate,
  } = opts;
  const router = Router();
  router.use(authenticate);

  const hydrate = (row) => {
    if (!row) return row;
    const out = { ...row };
    for (const f of jsonFields) out[f] = parseJson(row[f], Array.isArray(opts.jsonDefaults?.[f]) ? [] : (opts.jsonDefaults?.[f] ?? null));
    return transform(out);
  };

  // LIST
  router.get("/", requirePermission(`${module}:VIEW`), (req, res) => {
    const pp = pageParams(req.query);
    let rows = db.prepare(`SELECT * FROM ${table}`).all();
    const q = req.query.query;
    if (q) rows = rows.filter((r) => searchFields.some((f) => matches(r[f], q)));
    // extra equality filters from query (status, category, etc.)
    for (const [k, v] of Object.entries(req.query)) {
      if (["page", "size", "sort", "direction", "query"].includes(k)) continue;
      if (columns.includes(k)) rows = rows.filter((r) => String(r[k]) === String(v));
    }
    const sort = pp.sort ?? defaultSort;
    const { slice, total } = paginate(rows, { ...pp, sort });
    return page(res, slice.map(hydrate), total, pp.pageNum, pp.size);
  });

  // GET ONE
  router.get("/:id", requirePermission(`${module}:VIEW`), (req, res) => {
    const row = db.prepare(`SELECT * FROM ${table} WHERE id = ?`).get(req.params.id);
    if (!row) return fail(res, "Not found.", 404);
    return ok(res, hydrate(row));
  });

  // CREATE
  router.post("/", requirePermission(`${module}:CREATE`), (req, res) => {
    const t = now();
    const body = { ...req.body };
    const extra = beforeCreate ? beforeCreate(body, req) : {};
    const record = { id: uuid(), createdAt: t, updatedAt: t, ...body, ...extra };
    // Only insert columns that have a provided value; omitted NOT-NULL columns
    // fall back to their schema DEFAULT instead of receiving an explicit NULL.
    const values = {};
    const finalCols = [];
    for (const c of columns) {
      let v = record[c];
      if (jsonFields.includes(c)) {
        if (v === undefined) continue;
        v = stringify(v);
      }
      if (v === undefined) continue;
      if (typeof v === "boolean") v = v ? 1 : 0;
      finalCols.push(c);
      values[c] = v;
    }
    const colList = finalCols.join(", ");
    const placeholders = finalCols.map((c) => `@${c}`).join(", ");
    db.prepare(`INSERT INTO ${table} (${colList}) VALUES (${placeholders})`).run(values);
    audit({ action: "CREATE", entityType: module, entityId: values.id, module, performedBy: req.user.username, ipAddress: req.ip });
    return ok(res, hydrate(db.prepare(`SELECT * FROM ${table} WHERE id = ?`).get(values.id)), 201);
  });

  // UPDATE
  router.put("/:id", requirePermission(`${module}:UPDATE`), (req, res) => {
    const existing = db.prepare(`SELECT * FROM ${table} WHERE id = ?`).get(req.params.id);
    if (!existing) return fail(res, "Not found.", 404);
    const body = { ...req.body };
    if (beforeUpdate) Object.assign(body, beforeUpdate(body, existing, req));
    const updates = [];
    const values = { id: req.params.id, updatedAt: now() };
    for (const [k, v] of Object.entries(body)) {
      if (!columns.includes(k) || ["id", "createdAt"].includes(k)) continue;
      let val = v;
      if (jsonFields.includes(k)) val = stringify(v);
      if (typeof val === "boolean") val = val ? 1 : 0;
      updates.push(`${k} = @${k}`);
      values[k] = val === undefined ? null : val;
    }
    updates.push("updatedAt = @updatedAt");
    db.prepare(`UPDATE ${table} SET ${updates.join(", ")} WHERE id = @id`).run(values);
    audit({ action: "UPDATE", entityType: module, entityId: req.params.id, module, performedBy: req.user.username, ipAddress: req.ip });
    return ok(res, hydrate(db.prepare(`SELECT * FROM ${table} WHERE id = ?`).get(req.params.id)));
  });

  // DELETE
  router.delete("/:id", requirePermission(`${module}:DELETE`), (req, res) => {
    const existing = db.prepare(`SELECT * FROM ${table} WHERE id = ?`).get(req.params.id);
    if (!existing) return fail(res, "Not found.", 404);
    db.prepare(`DELETE FROM ${table} WHERE id = ?`).run(req.params.id);
    audit({ action: "DELETE", entityType: module, entityId: req.params.id, module, performedBy: req.user.username, ipAddress: req.ip });
    return noContent(res);
  });

  return router;
}
