import { questionById, restoreSessionQuestions } from "./exam.js";
import { QUESTION_BANK } from "../data/questions.js";
export const STORAGE_KEY = "aws-c03-exams-v2";
const LEGACY_KEY = "aws-c03-practice-progress-v1";
export function validSession(s) {
  return (
    !!s &&
    typeof s.id === "string" &&
    s.id.length > 0 &&
    s.id.length < 100 &&
    Array.isArray(s.sessionQuestionIds) &&
    Array.isArray(s.scoredQuestionIds) &&
    !!restoreSessionQuestions(QUESTION_BANK, s) &&
    ["standard", "extended"].includes(s.timerMode) &&
    Number.isFinite(s.startedAt) &&
    Number.isFinite(s.deadline) &&
    s.deadline > s.startedAt &&
    Number.isInteger(s.currentIndex) &&
    s.currentIndex >= 0 &&
    s.currentIndex < s.sessionQuestionIds.length &&
    Array.isArray(s.marked) &&
    s.marked.every((id) => s.sessionQuestionIds.includes(id)) &&
    !!s.answers &&
    typeof s.answers === "object" &&
    !Array.isArray(s.answers) &&
    Object.entries(s.answers).every(
      ([id, keys]) =>
        s.sessionQuestionIds.includes(Number(id)) &&
        Array.isArray(keys) &&
        new Set(keys).size === keys.length &&
        keys.every(
          (key) =>
            typeof key === "string" &&
            Object.hasOwn(questionById.get(Number(id)).options, key),
        ),
    )
  );
}
export function validAttempt(a) {
  return (
    validSession(a) &&
    Number.isFinite(a.submittedAt) &&
    a.submittedAt >= a.startedAt &&
    a.submittedAt <= a.deadline &&
    ["manual", "timeout"].includes(a.reason) &&
    !!a.tags &&
    a.sessionQuestionIds.every(
      (id) =>
        a.tags[id]?.domain === questionById.get(id).domain &&
        typeof a.tags[id]?.topic === "string" &&
        a.tags[id].topic.length > 0 &&
        a.tags[id].topic.length < 100,
    )
  );
}
export function readState(storage) {
  try {
    const raw = storage.getItem(STORAGE_KEY);
    if (raw) {
      const state = JSON.parse(raw);
      if (
        !state ||
        (state.draft !== null && !validSession(state.draft)) ||
        !Array.isArray(state.attempts) ||
        !state.attempts.every(validAttempt)
      )
        throw new Error("Invalid state");
      return { state, error: null };
    }
    const old = JSON.parse(storage.getItem(LEGACY_KEY) ?? "null");
    if (old && restoreSessionQuestions(QUESTION_BANK, old)) {
      const duration = (old.timerMode === "extended" ? 160 : 130) * 60;
      const remaining = Number.isInteger(old.secondsLeft)
        ? Math.min(duration, Math.max(0, old.secondsLeft))
        : duration;
      const now = Date.now();
      const draft = {
        ...old,
        id: crypto.randomUUID(),
        marked: [],
        startedAt: now - (duration - remaining) * 1000,
        deadline: now + remaining * 1000,
      };
      if (!validSession(draft)) throw new Error("Invalid legacy session");
      return { state: { draft, attempts: [] }, error: null };
    }
    return { state: { draft: null, attempts: [] }, error: null };
  } catch {
    return {
      state: { draft: null, attempts: [] },
      error:
        "無法讀取本機記錄。原有資料仍保留；可嘗試重新整理或檢查瀏覽器儲存設定。",
    };
  }
}
export function writeState(storage, state) {
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(state));
    return null;
  } catch {
    return "本機儲存失敗，目前作答仍保留在此頁。請恢復儲存空間後再重新整理。";
  }
}
export function mergeAttempts(...lists) {
  return [
    ...new Map(
      lists
        .flat()
        .filter(validAttempt)
        .map((a) => [a.id, a]),
    ).values(),
  ].sort((a, b) => b.submittedAt - a.submittedAt);
}
export async function loadRemoteAttempts() {
  if (location.protocol === "file:") return null;
  const response = await fetch("/api/attempts", { cache: "no-store" });
  if (!response.ok) throw new Error("History load failed");
  const { attempts } = await response.json();
  if (!Array.isArray(attempts) || !attempts.every(validAttempt))
    throw new Error("Invalid history");
  return attempts;
}
export async function saveRemoteAttempt(attempt) {
  if (location.protocol === "file:") return;
  const response = await fetch("/api/attempts", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(attempt),
  });
  if (!response.ok) throw new Error("History save failed");
}
