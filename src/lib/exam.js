import { QUESTION_BANK } from "../data/questions.js";
import { EXAM_DOMAINS } from "../data/domains.js";
export const SESSION_SIZE = 65;
export const SCORED_QUESTIONS = 50;
const SCORED_DOMAIN_TARGETS = Object.fromEntries(
  EXAM_DOMAINS.map((d) => [d.id, d.scoredTarget]),
);
const PILOT_DOMAIN_TARGETS = Object.fromEntries(
  EXAM_DOMAINS.map((d) => [d.id, d.pilotTarget]),
);
function shuffle(items) {
  const shuffled = [...items];
  for (let index = shuffled.length - 1; index > 0; index -= 1) {
    const target = Math.floor(Math.random() * (index + 1));
    [shuffled[index], shuffled[target]] = [shuffled[target], shuffled[index]];
  }
  return shuffled;
}

function countQuestionsByDomain(questions, scoredOnly = false) {
  const counts = Object.fromEntries(
    EXAM_DOMAINS.map((domain) => [domain.id, 0]),
  );
  for (const question of questions) {
    if (scoredOnly && !question.scored) continue;
    if (counts[question.domain] !== undefined) counts[question.domain] += 1;
  }
  return counts;
}

function matchesScoredDomainMix(questions) {
  const counts = countQuestionsByDomain(questions, true);
  return EXAM_DOMAINS.every(
    (domain) => counts[domain.id] === SCORED_DOMAIN_TARGETS[domain.id],
  );
}

function selectDomainQuestions(
  questionBank,
  targetCounts,
  usedIds = new Set(),
) {
  const selected = [];
  for (const domain of EXAM_DOMAINS) {
    const candidates = shuffle(
      questionBank.filter(
        (question) =>
          question.domain === domain.id && !usedIds.has(question.id),
      ),
    );
    const target = targetCounts[domain.id] ?? 0;
    if (candidates.length < target) {
      throw new Error(
        `Not enough questions tagged Domain ${domain.id} to create a session.`,
      );
    }
    selected.push(...candidates.slice(0, target));
    candidates.slice(0, target).forEach((question) => usedIds.add(question.id));
  }
  return selected;
}

export function createSessionQuestions(questionBank) {
  const usedIds = new Set();
  const scored = selectDomainQuestions(
    questionBank,
    SCORED_DOMAIN_TARGETS,
    usedIds,
  ).map((question) => ({
    ...question,
    scored: true,
  }));
  if (!scored.some((question) => question.answer.length > 1)) {
    const replacement = questionBank.find(
      (question) => question.answer.length > 1 && !usedIds.has(question.id),
    );
    const replaceIndex = replacement
      ? scored.findIndex((question) => question.domain === replacement.domain)
      : -1;
    if (replacement && replaceIndex >= 0) {
      usedIds.delete(scored[replaceIndex].id);
      scored[replaceIndex] = { ...replacement, scored: true };
      usedIds.add(replacement.id);
    }
  }
  const pilot = selectDomainQuestions(
    questionBank,
    PILOT_DOMAIN_TARGETS,
    usedIds,
  ).map((question) => ({ ...question, scored: false }));
  return shuffle([...scored, ...pilot]);
}

export function restoreSessionQuestions(questionBank, stored) {
  if (
    !stored ||
    stored.sessionQuestionIds.length !== SESSION_SIZE ||
    new Set(stored.sessionQuestionIds).size !== SESSION_SIZE ||
    stored.scoredQuestionIds.length !== SCORED_QUESTIONS
  )
    return null;
  const questionById = new Map(
    questionBank.map((question) => [question.id, question]),
  );
  const scoredIds = new Set(stored.scoredQuestionIds);
  const restored = stored.sessionQuestionIds
    .map((id) => questionById.get(id))
    .filter(Boolean)
    .map((question) => ({ ...question, scored: scoredIds.has(question.id) }));
  return restored.length === SESSION_SIZE &&
    restored.filter((question) => question.scored).length ===
      SCORED_QUESTIONS &&
    matchesScoredDomainMix(restored)
    ? restored
    : null;
}

export function formatTime(totalSeconds) {
  const safeSeconds = Math.max(0, totalSeconds);
  const hours = Math.floor(safeSeconds / 3600);
  const minutes = Math.floor((safeSeconds % 3600) / 60);
  const seconds = safeSeconds % 60;
  return [hours, minutes, seconds]
    .map((part) => String(part).padStart(2, "0"))
    .join(":");
}

export function normalizeAnswer(value) {
  return [
    ...new Set(
      (Array.isArray(value) ? value : [value]).filter(Boolean).map(String),
    ),
  ].sort();
}

export function isCorrectAnswer(selected, expected) {
  const actual = normalizeAnswer(selected);
  const answer = normalizeAnswer(expected);
  return (
    actual.length === answer.length &&
    actual.every((item, index) => item === answer[index])
  );
}

// Topic tags are inferred from the stem and correct solution. Domains retain the
// project's maintained D1–D4 classifications. Persist tags with each attempt.
const topicRules = [
  [
    "IAM 與帳戶治理",
    /\bIAM\b|identity center|service control polic|\bSCPs?\b|AWS Organizations|assume.?role/i,
  ],
  [
    "加密與安全防護",
    /\bKMS\b|key management|\bWAF\b|Shield|GuardDuty|Macie|Secrets Manager|Certificate Manager/i,
  ],
  ["S3 與物件儲存", /\bS3\b|Glacier|object storage/i],
  ["RDS 與 Aurora", /\bRDS\b|Aurora|relational database/i],
  ["DynamoDB", /DynamoDB|\bDAX\b/i],
  [
    "EC2 與運算",
    /\bEC2\b|Auto Scaling|spot instance|reserved instance|savings plans/i,
  ],
  [
    "VPC 與網絡",
    /\bVPC\b|Direct Connect|\bVPN\b|NAT gateway|Transit Gateway|PrivateLink/i,
  ],
  ["CloudFront 與 DNS", /CloudFront|Route 53|Global Accelerator/i],
  ["Lambda 與 Serverless", /Lambda|API Gateway|Step Functions/i],
  ["訊息與事件", /\bSQS\b|\bSNS\b|EventBridge|Amazon MQ/i],
  ["檔案與區塊儲存", /\bEFS\b|\bEBS\b|\bFSx\b|Storage Gateway/i],
  ["容器", /\bECS\b|\bEKS\b|Fargate|Kubernetes/i],
  [
    "資料分析與串流",
    /Kinesis|Redshift|Athena|\bEMR\b|AWS Glue|Lake Formation|OpenSearch|QuickSight/i,
  ],
  [
    "遷移與資料傳輸",
    /Snowball|DataSync|Database Migration|\bDMS\b|Application Migration|Transfer Family/i,
  ],
  [
    "監控與管理",
    /CloudWatch|CloudTrail|AWS Config|Systems Manager|CloudFormation|Trusted Advisor/i,
  ],
  ["成本管理", /Cost Explorer|AWS Budgets|Cost and Usage Report|billing/i],
];
export const questionById = new Map(QUESTION_BANK.map((q) => [q.id, q]));
export function topicFor(q) {
  const solution = q.answer.map((key) => q.options[key]).join(" ");
  let topic = "其他架構情境",
    highest = 0;
  for (const [label, rule] of topicRules) {
    const count = (text) =>
      [...text.matchAll(new RegExp(rule.source, "gi"))].length;
    const relevance = count(q.stem) * 2 + count(solution) * 3;
    if (relevance > highest) {
      topic = label;
      highest = relevance;
    }
  }
  return topic;
}
export function newSession(timerMode = "standard", now = Date.now()) {
  const questions = createSessionQuestions(QUESTION_BANK);
  const duration = (timerMode === "extended" ? 160 : 130) * 60000;
  return {
    id: crypto.randomUUID(),
    currentIndex: 0,
    sessionQuestionIds: questions.map((q) => q.id),
    scoredQuestionIds: questions.filter((q) => q.scored).map((q) => q.id),
    answers: {},
    marked: [],
    timerMode,
    startedAt: now,
    deadline: now + duration,
  };
}
export function sessionQuestions(session) {
  const scored = new Set(session.scoredQuestionIds);
  return session.sessionQuestionIds.map((id) => ({
    ...questionById.get(id),
    scored: scored.has(id),
  }));
}
export function finishSession(session, reason = "manual", now = Date.now()) {
  return {
    ...session,
    answers: structuredClone(session.answers),
    marked: [...session.marked],
    submittedAt: Math.min(now, session.deadline),
    reason,
    tags: Object.fromEntries(
      sessionQuestions(session).map((q) => [
        q.id,
        { domain: q.domain, topic: topicFor(q) },
      ]),
    ),
  };
}
export function scoreAttempt(attempt) {
  const questions = sessionQuestions(attempt);
  const correct = questions.filter((q) =>
    isCorrectAnswer(attempt.answers[q.id], q.answer),
  ).length;
  const scoredCorrect = questions.filter(
    (q) => q.scored && isCorrectAnswer(attempt.answers[q.id], q.answer),
  ).length;
  const unanswered = questions.filter(
    (q) => !attempt.answers[q.id]?.length,
  ).length;
  return {
    correct,
    scoredCorrect,
    unanswered,
    wrong: questions.length - correct,
    total: questions.length,
    percent: Math.round((correct / questions.length) * 100),
    scoredPercent: Math.round(
      (scoredCorrect / attempt.scoredQuestionIds.length) * 100,
    ),
  };
}
export function analyzeAttempt(attempt, kind) {
  const groups =
    kind === "domain"
      ? new Map(
          EXAM_DOMAINS.map((d) => [
            d.id,
            {
              key: d.id,
              label: d.labelZh,
              shortLabel: d.shortLabel,
              total: 0,
              wrong: 0,
              unanswered: 0,
            },
          ]),
        )
      : new Map();
  for (const q of sessionQuestions(attempt)) {
    const tag = attempt.tags?.[q.id] ?? {
      domain: q.domain,
      topic: topicFor(q),
    };
    const key = tag[kind];
    if (!groups.has(key))
      groups.set(key, { key, label: key, total: 0, wrong: 0, unanswered: 0 });
    const g = groups.get(key);
    g.total++;
    if (!isCorrectAnswer(attempt.answers[q.id], q.answer)) g.wrong++;
    if (!attempt.answers[q.id]?.length) g.unanswered++;
  }
  const stats = [...groups.values()].map((g) => ({
    ...g,
    errorRate: g.total ? Math.round((g.wrong / g.total) * 100) : 0,
  }));
  return kind === "topic"
    ? stats.sort(
        (a, b) =>
          b.errorRate - a.errorRate || b.wrong - a.wrong || b.total - a.total,
      )
    : stats;
}
