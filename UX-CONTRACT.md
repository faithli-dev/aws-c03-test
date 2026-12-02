# UX Contract

## Product context

AWS SAA-C03 candidates complete a timed 65-question mock exam before reviewing any correctness or explanations. The UI is Traditional Chinese; source question content remains English. Dates use `zh-Hant` and `Asia/Taipei`. The baseline is native semantics, keyboard navigation, visible focus and responsive reflow.

The 2026-10-08 user request supersedes the previous immediate `Check answer` workflow. Existing question IDs, English content, maintained D1–D4 classifications, 50 scored / 15 pilot format and domain sampling are retained. Scored targets are 15/13/12/10; pilot targets are 5/4/4/2.

## Canonical UI Map

| Capability                        | Canonical owner                                                      | Contract                                                       |
| --------------------------------- | -------------------------------------------------------------------- | -------------------------------------------------------------- |
| Buttons                           | `src/components/ui/button.jsx` + `src/styles.css`                    | primary / outline / ghost; stable dimensions and focus         |
| Answer selection                  | `src/components/Question.jsx` and native Radio / Checkbox primitives | editable selections, no correctness during exam                |
| Dialog                            | `src/components/ui/dialog.jsx` / Radix Dialog                        | labelled modal, focus containment, Escape and restoration      |
| Result tabs                       | `src/components/Results.jsx` / Radix Tabs                            | arrow keys and associated panels                               |
| Chart                             | `src/components/ui/chart.tsx` / shadcn Chart and Recharts            | domain wrong counts, topic error rates, tooltip and data table |
| Timer / grading / classifications | `src/lib/exam.js`                                                    | absolute deadline, exact answer set, saved topic tags          |
| Draft / attempt storage           | `src/lib/storage.js`                                                 | local backup, legacy migration and attempt validation          |
| History / mistake persistence     | `server.ts` / Bun SQLite                                             | attempt ID deduplication and atomic mistake updates            |
| Tokens / scrollbars               | `src/styles.css`, documented in `DESIGN.md`                          | global baseline, stable gutter, existing light theme           |

## Flow ledger

| Operation              | Trigger                                | Destination / feedback                                                                         | Recovery / focus                                                        |
| ---------------------- | -------------------------------------- | ---------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------- |
| Start                  | Homepage start button                  | new weighted 65-question set and 130/160-minute deadline                                       | start is disabled while a draft exists; question heading receives focus |
| Select / clear answer  | Native radio, checkbox or clear action | selection saved immediately; no answer checking or explanation                                 | selections remain editable, storage failures stay visible               |
| Navigate               | Previous / Next / question map         | preserve answers and flags, focus new question heading                                         | unanswered questions can be skipped                                     |
| Mark for review        | Mark button                            | neutral flag in question map and submission checklist                                          | togglable without grading                                               |
| Save and exit          | Header or brand button                 | confirmation, then homepage resume banner                                                      | ongoing deadline, never turns a draft into a submitted result           |
| Submit                 | Check and submit button                | confirmation with incomplete / marked question links                                           | can return to any listed question or dismiss with Escape                |
| Confirm submit         | Confirmation button                    | immutable attempt, analysis tab, no more answer editing                                        | local save occurs before server request; failed sync can retry          |
| Time expires           | Timer, focus or reopening tick         | auto-submit once with exact deadline timestamp                                                 | includes selected answers; restores expired drafts after reload         |
| Review                 | Result Review tab                      | all 65 stems, correctness, selected answer, correct answers, other options, source explanation | filter all / wrong / correct / unanswered and clearable local search    |
| Open historical result | Homepage record button                 | original attempt's charts and review                                                           | current draft is preserved; return to records button                    |

## During the exam

Show only neutral answered / unanswered / marked states. Hide correctness, explanations, previous mistake counts, topic hints, domain and scored/pilot labels during the exam. These become available only after submission. Radio choices can be replaced or cleared. Checkbox choices remain editable; partially selected or excessive selections count as incorrect on submission. Submission confirmation counts incomplete questions according to the required answer count. All questions can be skipped and revisited.

The progress bar measures answered questions, not current question position. The desktop map and mobile disclosure provide the same navigation. The page owns long question scrolling; sticky header and footer reserve space for keyboard focus.

## Results

Show overall raw correct percentage for all 65 questions and a separate 50-question scored percentage. Do not present a proportional 0–1000 estimate as an official AWS scaled score or assert pass/fail from it.

Both analysis charts cover all 65 questions, including pilot items. Unanswered and partial multi-select answers count as errors. Domain charts retain all four categories. Topic charts sort by error rate, then wrong count, then sample count, and display sample sizes. Topic labels are inferred from stem/solution; domain labels retain the project's maintained classifications. Explain that these are not official per-question tags. Persist classification tags on each submitted attempt so future classifier updates do not silently change prior reports.

Review separates correct answers in a success section, other options in individual cards and selected incorrect options with an explicit text label. Explanations preserve source wording and links while splitting long paragraphs, headings and option reasoning for readability. Explanations are expanded initially and can be collapsed.

## Persistence and resilience

- `aws-c03-exams-v2` contains the active draft and every submitted attempt. The old `aws-c03-practice-progress-v1` draft migrates when no v2 state exists. Legacy reviewed flags do not reveal feedback in the exam. Old records are not deleted by migration.
- Drafts save selections, flags, question order, scored IDs, timer mode, current position, start and deadline. Time continues while returning home, closing the page or leaving it in the background.
- Homepage loads `/api/attempts`, merges by attempt ID and retries locally retained attempts not yet saved on the server. Manual retry and browser `online` events recover failed syncs. Show persistent storage/sync errors alongside available content.
- SQLite `exam_attempts` stores submitted snapshots. An `INSERT OR IGNORE` transaction updates the existing `question_mistakes` counters exactly once per attempt. Retries do not duplicate history or mistake increments. Existing mistake counts are preserved.
- Direct `file://` use remains functional with localStorage; no server API is required.
- Existing corrupt local data is not erased during read. A failed write keeps the in-memory attempt and displays an error. There is no history deletion action in this flow.
- Test server uses `EXAM_DATA_DIR=.test-data`; the default database remains `data/progress.sqlite`.

## Navigation and accessibility

Document titles are `{考試記錄|模擬考試|考試結果} — Cloudprep SAA-C03`. Buttons, native answer inputs, Radix dialogs and tabs own keyboard semantics. Search is synchronous and supports IME input naturally. An empty filter explains how to recover. Narrow viewports use an in-flow question map and horizontally scrollable comparison tables. Charts include accessible Recharts layers and complete numeric tables. Reduced-motion removes animation.

## Verification

Run `bun run test`, `bun run format:check`, `bun run build`, `bun run test:e2e` and the strict frontend premium audit. Browser tests cover desktop/mobile, full 65-question submission, editable answers, no pre-submit feedback, result charts, all-question review, search/filter recovery, flags, Escape/focus restoration, draft persistence, SQLite recovery, invalid submissions, duplicate retries, unanswered exams, expired drafts and offline sync recovery.
