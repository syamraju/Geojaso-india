import { db } from "../db.js";
import { uuid, now, parseJson } from "./util.js";

/**
 * Simulated notification dispatch. In production this would call SMS/email/
 * WhatsApp gateways; here we render the matching active template and persist a
 * dispatch record so the flow is observable end-to-end and auditable.
 *
 * Honours the global notification settings toggles (emailEnabled, smsEnabled,
 * and per-event flags) so behaviour matches the Settings UI.
 */
export function dispatchForEvent(eventType, vars = {}, related = {}) {
  const settings = parseJson(db.prepare(`SELECT value FROM settings WHERE key='notifications'`).get()?.value, {});

  const eventToggle = {
    CONSENT_GRANTED: settings.notifyOnConsentChange,
    CONSENT_WITHDRAWN: settings.notifyOnConsentChange,
    CONSENT_EXPIRED: settings.notifyOnConsentChange,
    RIGHTS_REQUEST_RECEIVED: settings.notifyOnRightsRequest,
    RIGHTS_REQUEST_COMPLETED: settings.notifyOnRightsRequest,
    GRIEVANCE_RECEIVED: settings.notifyOnGrievance,
    GRIEVANCE_RESOLVED: settings.notifyOnGrievance,
    BREACH_NOTIFICATION: settings.notifyOnBreach,
  };
  if (eventType in eventToggle && eventToggle[eventType] === false) return [];

  const templates = db.prepare(`SELECT * FROM notification_templates WHERE eventType = ? AND active = 1`).all(eventType);
  const dispatched = [];
  for (const tpl of templates) {
    if (tpl.channel === "EMAIL" && settings.emailEnabled === false) continue;
    if (tpl.channel === "SMS" && settings.smsEnabled === false) continue;
    const body = render(tpl.body, vars);
    const subject = render(tpl.subject, vars);
    const id = uuid();
    db.prepare(`INSERT INTO notification_dispatches (id, eventType, channel, recipient, subject, body, status, relatedEntityType, relatedEntityId, createdAt)
      VALUES (?,?,?,?,?,?,?,?,?,?)`).run(
      id, eventType, tpl.channel, vars.ucic ?? vars.recipient ?? "unknown", subject, body, "SENT",
      related.entityType ?? null, related.entityId ?? null, now()
    );
    dispatched.push({ id, channel: tpl.channel, subject, body });
  }
  return dispatched;
}

/** Replace {var} placeholders with provided values. */
export function render(template, vars = {}) {
  return String(template ?? "").replace(/\{(\w+)\}/g, (_, k) => (vars[k] != null ? String(vars[k]) : `{${k}}`));
}
