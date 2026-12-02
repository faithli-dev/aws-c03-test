import { test, expect } from "bun:test";
import { QUESTION_BANK } from "../src/data/questions.js";
import { EXAM_DOMAINS } from "../src/data/domains.js";
import {
  newSession,
  sessionQuestions,
  finishSession,
  scoreAttempt,
  analyzeAttempt,
  isCorrectAnswer,
  topicFor,
} from "../src/lib/exam.js";
import {
  readState,
  writeState,
  validAttempt,
  validSession,
  mergeAttempts,
  STORAGE_KEY,
} from "../src/lib/storage.js";
import { explanationBlocks } from "../src/lib/explanation.ts";
test("65 unique questions preserve the established scored and pilot domain mix", () => {
  const session = newSession();
  const qs = sessionQuestions(session);
  expect(qs).toHaveLength(65);
  expect(new Set(qs.map((q) => q.id)).size).toBe(65);
  expect(qs.filter((q) => q.scored)).toHaveLength(50);
  for (const d of EXAM_DOMAINS) {
    expect(qs.filter((q) => q.scored && q.domain === d.id)).toHaveLength(
      d.scoredTarget,
    );
    expect(qs.filter((q) => !q.scored && q.domain === d.id)).toHaveLength(
      d.pilotTarget,
    );
  }
  expect(validSession(session)).toBe(true);
  expect(session.deadline - session.startedAt).toBe(130 * 60000);
  expect(
    newSession("extended").deadline - newSession("extended").startedAt,
  ).toBeCloseTo(160 * 60000, -2);
});
test("grading requires the entire answer set", () => {
  expect(isCorrectAnswer(["B", "A"], ["A", "B"])).toBe(true);
  expect(isCorrectAnswer(["A"], ["A", "B"])).toBe(false);
  expect(isCorrectAnswer(["A", "B", "C"], ["A", "B"])).toBe(false);
  expect(isCorrectAnswer([], ["A"])).toBe(false);
});
test("reports agree with the submitted answers and include unanswered errors", () => {
  const session = newSession();
  const qs = sessionQuestions(session);
  qs.forEach((q, i) => {
    if (i % 2 === 0) session.answers[q.id] = q.answer;
  });
  const attempt = finishSession(session);
  expect(validAttempt(attempt)).toBe(true);
  const s = scoreAttempt(attempt);
  expect(s.correct).toBe(33);
  expect(s.wrong).toBe(32);
  expect(s.unanswered).toBe(32);
  for (const kind of ["domain", "topic"]) {
    const stats = analyzeAttempt(attempt, kind);
    expect(stats.reduce((n, g) => n + g.total, 0)).toBe(65);
    expect(stats.reduce((n, g) => n + g.wrong, 0)).toBe(32);
    stats.forEach((g) =>
      expect(g.errorRate).toBe(Math.round((g.wrong / g.total) * 100)),
    );
  }
  expect(analyzeAttempt(attempt, "domain")).toHaveLength(4);
  const topics = analyzeAttempt(attempt, "topic");
  expect(
    topics.every((g, i) => i === 0 || g.errorRate <= topics[i - 1].errorRate),
  ).toBe(true);
  const originalTopic = attempt.tags[qs[0].id].topic;
  expect(
    analyzeAttempt(attempt, "topic").some((t) => t.label === originalTopic),
  ).toBe(true);
});
test("the submitted snapshot cannot be changed by later edits", () => {
  const session = newSession();
  const id = session.sessionQuestionIds[0];
  session.answers[id] = ["A"];
  const attempt = finishSession(session);
  session.answers[id].push("B");
  expect(attempt.answers[id]).toEqual(["A"]);
  expect(
    finishSession(session, "timeout", session.deadline + 60000).submittedAt,
  ).toBe(session.deadline);
});
test("history and saved draft survive storage, merge by ID and reject invalid records", () => {
  const draft = newSession();
  const first = finishSession(newSession());
  const second = finishSession(newSession());
  const state = { draft, attempts: [second, first] };
  let raw;
  const storage = {
    setItem: (k, v) => {
      expect(k).toBe(STORAGE_KEY);
      raw = v;
    },
    getItem: () => raw,
  };
  expect(writeState(storage, state)).toBeNull();
  expect(readState(storage).state).toEqual(state);
  expect(mergeAttempts([first], [first, second])).toHaveLength(2);
  expect(validAttempt({ ...first, submittedAt: first.deadline + 1 })).toBe(
    false,
  );
  expect(
    validSession({
      ...draft,
      answers: { [draft.sessionQuestionIds[0]]: ["Z"] },
    }),
  ).toBe(false);
  expect(readState({ getItem: () => "{" }).error).not.toBeNull();
  expect(
    writeState(
      {
        setItem: () => {
          throw Error("QuotaExceeded");
        },
      },
      state,
    ),
  ).not.toBeNull();
});
test("previous progress is migrated while old immediate feedback is discarded", () => {
  const draft = newSession();
  const old = {
    ...draft,
    secondsLeft: 100,
    reviewed: { [draft.sessionQuestionIds[0]]: true },
  };
  const migrated = readState({
    getItem: (key) => (key === STORAGE_KEY ? null : JSON.stringify(old)),
  }).state.draft;
  expect(validSession(migrated)).toBe(true);
  expect(migrated.deadline - migrated.startedAt).toBe(130 * 60000);
});
test("explanations split headings and each option into readable paragraphs", () => {
  const blocks = explanationBlocks(QUESTION_BANK[0].explanation);
  expect(
    blocks.filter((b) => b.type === "bullet" && b.text.startsWith("Option")),
  ).toHaveLength(4);
  expect(
    blocks.some((b) => b.type === "heading" && b.text.startsWith("Detailed")),
  ).toBe(true);
  expect(blocks[0].text).not.toMatch(/^Correct Answer/);
  expect(topicFor(QUESTION_BANK[0])).toBe("S3 與物件儲存");
});

test("parenthetical option references stay within their explanation", () => {
  const blocks = explanationBlocks(
    "Option C is wrong. AWS Config (Option D) is a managed solution.",
  );
  expect(blocks.map((b) => b.text).join(" ")).toContain("(Option D)");
});
