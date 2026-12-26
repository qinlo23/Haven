import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
import type { Settings } from "@haven/config";

const id = () => randomUUID().replaceAll("-", "");
const stamp = (ms = Date.now()) =>
  new Date(ms).toISOString().replace("T", " ").replace("Z", "000");
const policy = "ts-local-v1";
export function openStore({ file, owner }: Pick<Settings, "file" | "owner">) {
  const db = new DatabaseSync(file);
  db.exec(
    "PRAGMA busy_timeout=3000;" +
      readFileSync(new URL("./schema.sql", import.meta.url), "utf8"),
  );
  function transaction<T>(fn: () => T) {
    db.exec("BEGIN IMMEDIATE");
    try {
      const result = fn();
      db.exec("COMMIT");
      return result;
    } catch (error) {
      db.exec("ROLLBACK");
      throw error;
    }
  }
  function audit(event: string) {
    db.prepare(
      "INSERT INTO audit_logs (audit_id,event_type,event_summary,created_at) VALUES(?,?,?,?)",
    ).run(id(), event, "completed", stamp());
  }
  function consentKey() {
    return (
      db
        .prepare(
          "SELECT consent_id FROM consent_records WHERE user_id=? AND policy_version=?",
        )
        .get(owner, policy)?.consent_id ?? null
    );
  }
  function consented() {
    return consentKey() !== null;
  }
  return {
    close: () => db.close(),
    consented,
    consentKey,
    consent() {
      transaction(() => {
        if (consented()) return;
        db.prepare(
          "INSERT INTO consent_records (consent_id,user_id,policy_version,scope,consented_at) VALUES(?,?,?,?,?)",
        ).run(id(), owner, policy, "blood_pressure", stamp());
        audit("consent");
      });
    },
    recent() {
      if (!consented()) throw Error("Consent required");
      return db
        .prepare(
          "SELECT systolic,diastolic,measured_at FROM blood_pressure_records WHERE user_id=? AND measured_at BETWEEN ? AND ? ORDER BY measured_at",
        )
        .all(owner, stamp(Date.now() - 7 * 86400000), stamp()) as {
        systolic: number;
        diastolic: number;
        measured_at: string;
      }[];
    },
    record(s: number, d: number, abnormal: boolean, measured: number) {
      return transaction(() => {
        if (!consented()) throw Error("Consent required");
        if (
          db
            .prepare(
              "SELECT 1 FROM blood_pressure_records WHERE user_id=? AND systolic=? AND diastolic=? AND measured_at BETWEEN ? AND ?",
            )
            .get(owner, s, d, stamp(measured - 60000), stamp(measured + 60000))
        )
          return false;
        db.prepare(
          "INSERT INTO blood_pressure_records (record_id,user_id,systolic,diastolic,measured_at,source,is_abnormal,created_at) VALUES(?,?,?,?,?,?,?,?)",
        ).run(
          id(),
          owner,
          s,
          d,
          stamp(measured),
          "Manual",
          Number(abnormal),
          stamp(),
        );
        audit("record_blood_pressure");
        return true;
      });
    },
    deleteData() {
      transaction(() => {
        for (const table of [
          "health_profiles",
          "disease_records",
          "blood_pressure_records",
          "consent_records",
          "bp_pending_confirmations",
          "onboarding_drafts",
        ]) {
          db.prepare("DELETE FROM " + table + " WHERE user_id=?").run(owner);
        }
        audit("deletion");
      });
    },
  };
}
export type Store = ReturnType<typeof openStore>;
