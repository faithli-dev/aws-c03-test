import { useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  ArrowLeft,
  ArrowRight,
  Clock,
  CloudArrowUp,
  Flag,
  ListNumbers,
  X,
  Info,
} from "@phosphor-icons/react";
import { Button } from "./components/ui/button.jsx";
import { ExamDialog } from "./components/ui/dialog.jsx";
import { AnswerOptions, InlineMarkdown } from "./components/Question.jsx";
import { Results, dateLabel } from "./components/Results.jsx";
import { EXAM_DOMAINS } from "./data/domains.js";
import { QUESTION_BANK } from "./data/questions.js";
import {
  newSession,
  sessionQuestions,
  finishSession,
  scoreAttempt,
  formatTime,
} from "./lib/exam.js";
import {
  readState,
  writeState,
  mergeAttempts,
  loadRemoteAttempts,
  saveRemoteAttempt,
} from "./lib/storage.js";
import "./styles.css";

function QuestionMap({ draft, onSelect }) {
  const [filter, setFilter] = useState("all");
  const items = draft.sessionQuestionIds
    .map((id, index) => ({ id, index }))
    .filter(
      ({ id }) =>
        filter === "all" ||
        (filter === "marked"
          ? draft.marked.includes(id)
          : !draft.answers[id]?.length),
    );
  return (
    <>
      <div className="rail-heading">
        <div>
          <span className="rail-eyebrow">ASSESSMENT MAP</span>
          <strong>65 題模擬考試</strong>
        </div>
      </div>
      <div className="map-filters">
        {[
          ["all", "全部"],
          ["open", "未答"],
          ["marked", "標記"],
        ].map(([value, label]) => (
          <button
            key={value}
            className={filter === value ? "is-active" : ""}
            aria-pressed={filter === value}
            onClick={() => setFilter(value)}
          >
            {label}
          </button>
        ))}
      </div>
      <div className="exam-question-grid">
        {items.map(({ id, index }) => (
          <button
            key={id}
            className={`map-item ${draft.currentIndex === index ? "is-current" : ""} ${draft.answers[id]?.length ? "is-answered" : ""}`}
            aria-current={draft.currentIndex === index ? "step" : undefined}
            aria-label={`第 ${index + 1} 題，${draft.answers[id]?.length ? "已答" : "未答"}${draft.marked.includes(id) ? "，已標記" : ""}`}
            onClick={() => onSelect(index)}
          >
            {String(index + 1).padStart(2, "0")}
            {draft.marked.includes(id) && <Flag size={10} weight="fill" />}
          </button>
        ))}
      </div>
      {!items.length && <p className="map-note">此篩選沒有題目。</p>}
      <div className="rail-legend">
        <span>
          <i className="legend-dot legend-dot-filled" />
          已答
        </span>
        <span>
          <i className="legend-dot legend-dot-open" />
          未答
        </span>
      </div>
      <p className="map-note">
        可以返回修改答案。
        <br />
        交卷後才顯示成績與解析。
      </p>
    </>
  );
}
function AssessmentApp() {
  const [initial] = useState(() => {
    try {
      return readState(window.localStorage);
    } catch {
      return {
        state: { draft: null, attempts: [] },
        error: "瀏覽器無法使用本機儲存；目前作答只保留在此頁。",
      };
    }
  });
  const [saved, setSaved] = useState(initial.state),
    savedRef = useRef(saved);
  const [storageError, setStorageError] = useState(initial.error);
  const [remoteError, setRemoteError] = useState(null),
    [historyLoading, setHistoryLoading] = useState(
      location.protocol !== "file:",
    );
  const [view, setView] = useState("home"),
    [result, setResult] = useState(null);
  const [timerMode, setTimerMode] = useState("standard"),
    [now, setNow] = useState(Date.now());
  const [submitOpen, setSubmitOpen] = useState(false),
    [exitOpen, setExitOpen] = useState(false),
    [mapOpen, setMapOpen] = useState(false);
  const pageHeadingRef = useRef(null),
    submitRef = useRef(null),
    syncRunning = useRef(false),
    mounted = useRef(true);
  function commit(next) {
    savedRef.current = next;
    setSaved(next);
    try {
      setStorageError(writeState(window.localStorage, next));
    } catch {
      setStorageError("本機儲存失敗；目前作答仍保留在此頁。");
    }
  }
  async function syncHistory() {
    if (syncRunning.current || location.protocol === "file:") return;
    syncRunning.current = true;
    try {
      const remote = await loadRemoteAttempts();
      if (!mounted.current) return;
      commit({
        ...savedRef.current,
        attempts: mergeAttempts(remote, savedRef.current.attempts),
      });
      // Send every unsynced local record; server IDs make retries safe.
      const known = new Set(remote.map((a) => a.id));
      for (const attempt of savedRef.current.attempts)
        if (!known.has(attempt.id)) await saveRemoteAttempt(attempt);
      if (mounted.current) setRemoteError(null);
    } catch {
      if (mounted.current)
        setRemoteError(
          "考試記錄未能同步到伺服器。本機記錄仍可查看，恢復連線後可重試。",
        );
    } finally {
      syncRunning.current = false;
      if (mounted.current) setHistoryLoading(false);
    }
  }
  useEffect(() => {
    mounted.current = true;
    syncHistory();
    const sync = () => syncHistory();
    window.addEventListener("online", sync);
    return () => {
      mounted.current = false;
      window.removeEventListener("online", sync);
    };
  }, []);
  function openResult(attempt) {
    setResult(attempt);
    setView("result");
    window.scrollTo({ top: 0, left: 0, behavior: "instant" });
  }
  function submit(reason = "manual") {
    const current = savedRef.current;
    if (!current.draft) return;
    const attempt = finishSession(current.draft, reason);
    commit({
      draft: null,
      attempts: mergeAttempts(current.attempts, [attempt]),
    });
    setSubmitOpen(false);
    setExitOpen(false);
    setMapOpen(false);
    openResult(attempt);
    // Calling again after a concurrent history fetch sends the newly added record.
    saveRemoteAttempt(attempt)
      .then(() => setRemoteError(null))
      .catch(() =>
        setRemoteError(
          "交卷已完成，但記錄尚未同步到伺服器。本機仍可查看，請恢復連線後重試。",
        ),
      );
  }
  submitRef.current = submit;
  useEffect(() => {
    const tick = () => {
      const time = Date.now();
      setNow(time);
      if (savedRef.current.draft && time >= savedRef.current.draft.deadline)
        submitRef.current("timeout");
    };
    tick();
    const interval = setInterval(tick, 1000);
    window.addEventListener("focus", tick);
    document.addEventListener("visibilitychange", tick);
    return () => {
      clearInterval(interval);
      window.removeEventListener("focus", tick);
      document.removeEventListener("visibilitychange", tick);
    };
  }, []);
  useEffect(() => {
    document.title = `${view === "exam" ? "模擬考試" : view === "result" ? "考試結果" : "考試記錄"} — Cloudprep SAA-C03`;
    requestAnimationFrame(() => {
      window.scrollTo({ top: 0, left: 0, behavior: "instant" });
      pageHeadingRef.current?.focus({ preventScroll: true });
    });
  }, [view, saved.draft?.currentIndex]);
  function updateDraft(update) {
    const current = savedRef.current;
    if (!current.draft) return;
    if (Date.now() >= current.draft.deadline) {
      submit("timeout");
      return;
    }
    commit({ ...current, draft: update(current.draft) });
  }
  const draft = saved.draft;
  const questions = draft ? sessionQuestions(draft) : [];
  const question = draft ? questions[draft.currentIndex] : null;
  const selected = question ? (draft.answers[question.id] ?? []) : [];
  const answeredCount = draft
    ? draft.sessionQuestionIds.filter((id) => draft.answers[id]?.length).length
    : 0;
  const incompleteCount = draft
    ? questions.filter(
        (q) => (draft.answers[q.id]?.length ?? 0) !== q.answer.length,
      ).length
    : 0;
  const secondsLeft = draft
    ? Math.max(0, Math.ceil((draft.deadline - now) / 1000))
    : 0;
  function start() {
    if (savedRef.current.draft) return;
    commit({ ...savedRef.current, draft: newSession(timerMode) });
    setNow(Date.now());
    setView("exam");
  }
  function goToQuestion(index) {
    updateDraft((d) => ({ ...d, currentIndex: index }));
    setMapOpen(false);
    window.scrollTo({ top: 0, left: 0, behavior: "instant" });
  }
  function chooseAnswer(next) {
    updateDraft((d) => ({
      ...d,
      answers: { ...d.answers, [question.id]: next },
    }));
  }
  function goHome() {
    setView("home");
    window.scrollTo({ top: 0, left: 0, behavior: "instant" });
  }
  return (
    <div className="app-root">
      <header className="topbar">
        <button
          className="brand-lockup brand-home"
          aria-label="返回首頁"
          onClick={() => (view === "exam" ? setExitOpen(true) : goHome())}
        >
          <span className="brand-mark">c</span>
          <span className="brand-name">cloudprep</span>
        </button>
        <div className="assessment-title">
          <span>AWS Solutions Architect</span>
          <strong>
            {view === "exam"
              ? "模擬考試"
              : view === "result"
                ? "考試結果"
                : "考試記錄"}
          </strong>
        </div>
        <div className="topbar-actions">
          {view === "exam" && draft ? (
            <>
              <button
                className="mobile-map-trigger"
                aria-expanded={mapOpen}
                aria-controls="mobile-question-map"
                onClick={() => setMapOpen((open) => !open)}
              >
                <ListNumbers size={18} />
                <span>題目</span>
              </button>
              <div
                className={`timer-chip ${secondsLeft < 600 ? "is-warning" : ""}`}
                aria-label="剩餘時間"
              >
                <Clock size={16} />
                <span className="timer-label">{formatTime(secondsLeft)}</span>
              </div>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setExitOpen(true)}
              >
                儲存並離開
              </Button>
            </>
          ) : (
            <span className="topbar-course">SAA-C03</span>
          )}
        </div>
      </header>
      {storageError && (
        <div className="exam-storage-alert" role="alert">
          <Info size={18} />
          <span>{storageError}</span>
        </div>
      )}
      {remoteError && (
        <div className="exam-storage-alert" role="status">
          <Info size={18} />
          <span>{remoteError}</span>
          <Button variant="outline" size="sm" onClick={syncHistory}>
            重試同步
          </Button>
        </div>
      )}
      {view === "home" && (
        <main className="exam-home">
          <section className="home-heading">
            <span className="rail-eyebrow">AWS SAA-C03 MOCK EXAM</span>
            <h1 ref={pageHeadingRef} tabIndex={-1}>
              先完成考試，再找到複習重點。
            </h1>
            <p>交卷後查看成績、四大領域與 Topic 分析，再逐題回顧答案與解釋。</p>
          </section>
          {draft && (
            <section className="resume-exam">
              <div>
                <strong>你有一場未完成的考試</strong>
                <p>
                  已答 {answeredCount} / 65 題 · 剩餘 {formatTime(secondsLeft)}
                  。離開後倒數持續。
                </p>
              </div>
              <Button onClick={() => setView("exam")}>
                繼續考試
                <ArrowRight size={18} />
              </Button>
            </section>
          )}
          <section className="exam-start-card">
            <div>
              <span className="rail-eyebrow">YOUR NEXT ASSESSMENT</span>
              <h2>65 題，完整模擬。</h2>
              <p>
                從 {QUESTION_BANK.length.toLocaleString()} 題題庫抽題。包括 50
                題計分題及 15 題 pilot。
              </p>
              <div className="home-domain-mix">
                {EXAM_DOMAINS.map((d) => (
                  <span key={d.id}>
                    <b>D{d.id}</b>
                    {d.labelZh}
                    <strong>{d.percentage}%</strong>
                  </span>
                ))}
              </div>
            </div>
            <div className="exam-start-actions">
              <fieldset className="home-timer-options" disabled={!!draft}>
                <legend>考試時間</legend>
                {[
                  ["standard", "130 分鐘"],
                  ["extended", "160 分鐘 · ESL"],
                ].map(([value, label]) => (
                  <label key={value}>
                    <input
                      type="radio"
                      name="timer-mode"
                      value={value}
                      checked={timerMode === value}
                      onChange={() => setTimerMode(value)}
                    />
                    {label}
                  </label>
                ))}
              </fieldset>
              <Button size="lg" disabled={!!draft} onClick={start}>
                開始模擬考試
                <ArrowRight size={18} />
              </Button>
              <p>答案自動儲存 · 交卷後才顯示解析</p>
            </div>
          </section>
          <section className="exam-history">
            <div className="history-heading">
              <h2>每次作答，都有記錄。</h2>
              <span>{saved.attempts.length} 次考試</span>
            </div>
            {historyLoading && <p role="status">正在載入歷次考試記錄…</p>}
            {!saved.attempts.length ? (
              <div className="history-empty">
                完成第一場模擬考試後，這裡會顯示日期、正確率及逐題 Review。
              </div>
            ) : (
              <div className="result-table-scroll">
                <table className="result-table history-table">
                  <caption className="sr-only">歷次考試記錄</caption>
                  <thead>
                    <tr>
                      <th>交卷日期</th>
                      <th>正確率</th>
                      <th>答對 / 題數</th>
                      <th>用時</th>
                      <th>結果</th>
                    </tr>
                  </thead>
                  <tbody>
                    {saved.attempts.map((attempt) => {
                      const s = scoreAttempt(attempt);
                      return (
                        <tr key={attempt.id}>
                          <td>
                            {dateLabel(attempt.submittedAt)}
                            <small>
                              {attempt.reason === "timeout"
                                ? "時間到自動交卷"
                                : "手動交卷"}
                            </small>
                          </td>
                          <td>
                            <strong>{s.percent}%</strong>
                          </td>
                          <td>
                            {s.correct} / {s.total}
                          </td>
                          <td>
                            {formatTime(
                              Math.floor(
                                (attempt.submittedAt - attempt.startedAt) /
                                  1000,
                              ),
                            )}
                          </td>
                          <td>
                            <Button
                              variant="outline"
                              size="sm"
                              aria-label={`查看 ${dateLabel(attempt.submittedAt)} 的考試結果`}
                              onClick={() => openResult(attempt)}
                            >
                              查看結果
                              <ArrowRight size={15} />
                            </Button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
            <p className="history-storage-note">
              考試記錄保留於本機瀏覽器，連線時亦同步至此 Bun 伺服器的
              SQLite。直接開啟 HTML 時只使用本機儲存。
            </p>
          </section>
        </main>
      )}
      {view === "result" && result && (
        <Results key={result.id} attempt={result} onHome={goHome} />
      )}
      {view === "exam" && draft && question && (
        <div className="assessment-shell">
          <nav className="question-rail" aria-label="題目導航">
            <QuestionMap draft={draft} onSelect={goToQuestion} />
          </nav>
          <div className="main-column">
            <main className="main-content" id="main-content">
              {mapOpen && (
                <section
                  id="mobile-question-map"
                  className="mobile-question-map"
                >
                  <Button variant="ghost" onClick={() => setMapOpen(false)}>
                    關閉
                    <X size={16} />
                  </Button>
                  <QuestionMap draft={draft} onSelect={goToQuestion} />
                </section>
              )}
              <section className="progress-block" aria-label="作答進度">
                <div className="progress-meta">
                  <div>
                    <span className="progress-kicker">
                      第 {draft.currentIndex + 1} / 65 題
                    </span>
                    <span className="progress-subcopy">
                      已答 {answeredCount} 題 · 已標記 {draft.marked.length} 題
                    </span>
                  </div>
                  <span className="progress-percent">
                    {Math.round((answeredCount / 65) * 100)}% 已作答
                  </span>
                </div>
                <progress
                  className="progress-bar"
                  max={65}
                  value={answeredCount}
                >
                  {answeredCount} / 65
                </progress>
              </section>
              <section
                className="question-section"
                aria-labelledby="question-title"
              >
                <div className="question-topline">
                  <span className="question-index">
                    QUESTION {String(draft.currentIndex + 1).padStart(2, "0")}
                  </span>
                  <span className="question-format">
                    {question.answer.length > 1
                      ? `選擇 ${question.answer.length} 個答案`
                      : "選擇一個答案"}
                  </span>
                </div>
                <h1
                  id="question-title"
                  ref={pageHeadingRef}
                  className="question-title"
                  tabIndex={-1}
                >
                  <span className="question-stem-text">
                    <InlineMarkdown text={question.stem} />
                  </span>
                </h1>
                <div className="exam-question-utilities">
                  <p className="map-note">交卷前可以隨時修改答案。</p>
                  <Button
                    size="sm"
                    variant="outline"
                    aria-pressed={draft.marked.includes(question.id)}
                    onClick={() =>
                      updateDraft((d) => ({
                        ...d,
                        marked: d.marked.includes(question.id)
                          ? d.marked.filter((id) => id !== question.id)
                          : [...d.marked, question.id],
                      }))
                    }
                  >
                    <Flag
                      size={16}
                      weight={
                        draft.marked.includes(question.id) ? "fill" : "regular"
                      }
                    />
                    {draft.marked.includes(question.id)
                      ? "已標記待檢查"
                      : "標記待檢查"}
                  </Button>
                </div>
                <AnswerOptions
                  key={question.id}
                  question={question}
                  selected={selected}
                  onChange={chooseAnswer}
                  disabled={false}
                />
                <Button
                  variant="ghost"
                  size="sm"
                  disabled={!selected.length}
                  onClick={() => chooseAnswer([])}
                >
                  清除本題答案
                </Button>
              </section>
            </main>
            <footer className="action-bar">
              <Button
                variant="ghost"
                size="lg"
                disabled={draft.currentIndex === 0}
                onClick={() => goToQuestion(draft.currentIndex - 1)}
              >
                <ArrowLeft size={18} />
                上一題
              </Button>
              <div className="action-status">
                <CloudArrowUp size={16} />
                <span>
                  {storageError ? "作答保留在此頁" : "答案已自動儲存"}
                </span>
              </div>
              <div className="exam-next-actions">
                <Button variant="outline" onClick={() => setSubmitOpen(true)}>
                  檢查並交卷
                </Button>
                {draft.currentIndex < 64 && (
                  <Button
                    size="lg"
                    onClick={() => goToQuestion(draft.currentIndex + 1)}
                  >
                    下一題
                    <ArrowRight size={18} />
                  </Button>
                )}
              </div>
            </footer>
          </div>
        </div>
      )}
      <ExamDialog
        open={submitOpen}
        onOpenChange={setSubmitOpen}
        title="確認交卷？"
        description="交卷後會顯示成績、分析圖表及所有題目的答案解析。交卷後不能修改答案。"
      >
        <div className="submit-overview">
          <p>
            已答 {answeredCount} / 65 題 · 待檢查 {draft?.marked.length ?? 0} 題
          </p>
          <p>
            {incompleteCount
              ? `有 ${incompleteCount} 題未作答或未選齊要求的答案。未答及不完整答案按答錯計算。`
              : "所有題目已完成作答。"}
          </p>
        </div>
        {draft && (
          <div className="submit-question-list">
            {questions.map(
              (q, index) =>
                (draft.marked.includes(q.id) ||
                  (draft.answers[q.id]?.length ?? 0) !== q.answer.length) && (
                  <button
                    key={q.id}
                    onClick={() => {
                      setSubmitOpen(false);
                      goToQuestion(index);
                    }}
                  >
                    第 {index + 1} 題{" "}
                    {draft.marked.includes(q.id) ? "· 待檢查" : "· 未完成"}
                  </button>
                ),
            )}
          </div>
        )}
        <div className="dialog-actions">
          <Button variant="outline" onClick={() => setSubmitOpen(false)}>
            繼續作答
          </Button>
          <Button onClick={() => submit()}>確認交卷</Button>
        </div>
      </ExamDialog>
      <ExamDialog
        open={exitOpen}
        onOpenChange={setExitOpen}
        title="儲存並返回首頁？"
        description="答案及標記已儲存，可以從首頁繼續這場考試。離開後倒數仍會持續，時間到會自動交卷。"
      >
        <div className="dialog-actions">
          <Button variant="outline" onClick={() => setExitOpen(false)}>
            繼續作答
          </Button>
          <Button
            onClick={() => {
              setExitOpen(false);
              goHome();
            }}
          >
            儲存並離開
          </Button>
        </div>
      </ExamDialog>
    </div>
  );
}
createRoot(document.getElementById("root")).render(<AssessmentApp />);
