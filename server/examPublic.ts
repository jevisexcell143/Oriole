import type { Exam } from "../shared/types.ts";

/**
 * The exam as a STUDENT is allowed to see it. The stored exam also holds the Safe Exam Browser keys: the secrets the server uses
 * to tell a genuine Safe Exam Browser from an ordinary browser. They must never be sent to a student's browser, or a student could
 * read them and fake that check (see server/seb.ts). Everything the exam pages need (whether SEB is required, the launch link, the
 * other lockdown settings) is kept.
 *
 * When the school hides pass/fail from students (`hidePassMark`), the pass mark is left out too: with the pass mark and the score a
 * student can work out the verdict anyway.
 */
export function examForStudent<T extends Exam>(exam: T, opts: { hidePassMark?: boolean } = {}): T {
  const ld = exam.lockdown;
  const safe = ld ? { ...exam, lockdown: { ...ld, sebConfigKeys: [], sebBrowserExamKeys: [] } } : exam;
  if (!opts.hidePassMark) return safe;
  const { passingScore: _passMark, ...rest } = safe;
  return rest as unknown as T;
}

/** An attempt as a student may see it: when the school hides pass/fail, `passed` is blanked (null) so it can't be read from the response. */
export function attemptForStudent<T extends { passed?: boolean | null }>(attempt: T, showPassFail: boolean): T {
  return showPassFail ? attempt : { ...attempt, passed: null };
}
