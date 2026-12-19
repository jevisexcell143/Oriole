import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { examForStudent, attemptForStudent } from "../server/examPublic.ts";
import type { Exam, OrgSettings } from "../shared/types.ts";

// A school can switch off "Show students whether they passed". These tests cover the rules the server uses to blank the verdict
// (the pieces that decide what is sent), so a student can't read pass/fail from the network even though the screen hides it.

process.env.PGLITE_DIR = "memory://";
delete process.env.DATABASE_URL;

let db: typeof import("../server/db.ts")["db"];
let studentsSeePassFail: typeof import("../server/tenant.ts")["studentsSeePassFail"];

beforeAll(async () => {
  const dbMod = await import("../server/db.ts");
  db = dbMod.db;
  await dbMod.initDb();
  studentsSeePassFail = (await import("../server/tenant.ts")).studentsSeePassFail;
}, 30000);

afterAll(async () => { await db.close(); });

const exam = { id: "e1", title: "Science Midterm", passingScore: 50, lockdown: { sebConfigKeys: ["k"], sebBrowserExamKeys: ["b"] } } as unknown as Exam;

describe("studentsSeePassFail (server/tenant.ts)", () => {
  it("is on by default: no school, no settings row, or the setting never touched", () => {
    expect(studentsSeePassFail(null)).toBe(true);
    expect(studentsSeePassFail(undefined)).toBe(true);
    expect(studentsSeePassFail("a-school-with-no-settings-row")).toBe(true);
  });

  it("is off only for a school that switched it off, and only for that school", () => {
    const base = { name: "x", supportEmail: "", website: "", timezone: "UTC", defaultPassingScore: 50, defaultProctored: false, autoConfirmEnrollment: false };
    const rows = db.data!.settings;
    const before = rows.length;
    rows.push({ id: "school-hides", ...base, showPassFailToStudents: false } as OrgSettings);
    rows.push({ id: "school-shows", ...base, showPassFailToStudents: true } as OrgSettings);
    rows.push({ id: "school-untouched", ...base } as OrgSettings);
    try {
      expect(studentsSeePassFail("school-hides")).toBe(false);
      expect(studentsSeePassFail("school-shows")).toBe(true);
      expect(studentsSeePassFail("school-untouched")).toBe(true);
    } finally {
      rows.splice(before, 3);
    }
  });
});

describe("what a student is sent when the school hides pass/fail", () => {
  it("leaves the pass mark out of the exam, and still removes the Safe Exam Browser keys", () => {
    const out = examForStudent(exam, { hidePassMark: true });
    expect("passingScore" in out).toBe(false);
    expect(JSON.stringify(out)).not.toContain("passingScore");
    expect(out.lockdown.sebConfigKeys).toEqual([]);
    expect(out.title).toBe("Science Midterm");
  });

  it("keeps the pass mark when the school shows pass/fail, and never changes the stored exam", () => {
    expect(examForStudent(exam).passingScore).toBe(50);
    expect(examForStudent(exam, { hidePassMark: false }).passingScore).toBe(50);
    examForStudent(exam, { hidePassMark: true });
    expect(exam.passingScore).toBe(50);
  });

  it("blanks the verdict on the attempt but keeps the score, without touching the stored attempt", () => {
    const attempt = { id: "a1", score: 80, passed: true };
    const hidden = attemptForStudent(attempt, false);
    expect(hidden.passed).toBeNull();
    expect(hidden.score).toBe(80);
    expect(attempt.passed).toBe(true);
    expect(attemptForStudent(attempt, true).passed).toBe(true);
    expect(attemptForStudent({ id: "a2", score: 30, passed: false }, false).passed).toBeNull();
  });
});
