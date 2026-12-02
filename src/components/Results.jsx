import { useEffect, useRef, useState } from "react";
import * as Tabs from "@radix-ui/react-tabs";
import {
  ChartBar,
  ListChecks,
  CheckCircle,
  XCircle,
  BookOpen,
  X,
} from "@phosphor-icons/react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  LabelList,
} from "recharts";
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
} from "./ui/chart.tsx";
import { Button } from "./ui/button.jsx";
import { InlineMarkdown } from "./Question.jsx";
import { explanationBlocks } from "../lib/explanation.ts";
import {
  scoreAttempt,
  sessionQuestions,
  analyzeAttempt,
  isCorrectAnswer,
  formatTime,
} from "../lib/exam.js";
import { DOMAIN_BY_ID } from "../data/domains.js";

export const dateLabel = (time) =>
  new Intl.DateTimeFormat("zh-Hant", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Taipei",
  }).format(time);
const chartConfig = {
  wrong: { label: "錯題數", color: "var(--app-danger)" },
  errorRate: { label: "錯誤率", color: "var(--app-accent)" },
};
function StatsTable({ stats, topic = false }) {
  return (
    <div className="result-table-scroll">
      <table className="result-table">
        <caption className="sr-only">
          {topic ? "Topic 錯誤率與樣本題數" : "四大領域錯題數"}
        </caption>
        <thead>
          <tr>
            <th>{topic ? "Topic" : "領域"}</th>
            <th>錯題 / 題數</th>
            <th>錯誤率</th>
          </tr>
        </thead>
        <tbody>
          {stats.map((s) => (
            <tr key={s.key}>
              <td>{s.label}</td>
              <td>
                {s.wrong} / {s.total}
              </td>
              <td>{s.total ? `${s.errorRate}%` : "未出題"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
function StatTooltip({ value, item, rate = false }) {
  return (
    <div className="stat-tooltip">
      <strong>{item.payload.label}</strong>
      <span>
        {rate ? `${value}%` : `${value} 題答錯`} · {item.payload.wrong} /{" "}
        {item.payload.total} 題
      </span>
      <small>其中 {item.payload.unanswered} 題未作答</small>
    </div>
  );
}
function Analysis({ attempt }) {
  const domains = analyzeAttempt(attempt, "domain"),
    topics = analyzeAttempt(attempt, "topic");
  const mostWrong = Math.max(...domains.map((d) => d.wrong));
  const worstDomains = domains
    .filter((d) => d.wrong === mostWrong)
    .map((d) => d.label)
    .join("、");
  const highestRate = topics[0]?.errorRate ?? 0;
  const worstTopics = topics
    .filter((t) => t.errorRate === highestRate)
    .map((t) => t.label)
    .join("、");
  return (
    <>
      <div className="result-insight">
        <ChartBar size={28} />
        <div>
          <h2>
            {mostWrong
              ? `優先複習：${worstDomains}`
              : "這次全部答對，繼續保持。"}
          </h2>
          <p>
            {mostWrong
              ? `此領域${domains.filter((d) => d.wrong === mostWrong).length > 1 ? "各有" : "有"} ${mostWrong} 題答錯。Topic 錯誤率最高：${worstTopics}（${highestRate}%）。`
              : "逐題 Review 可查看所有選項與解析。"}
          </p>
        </div>
      </div>
      <div className="result-charts">
        <section className="result-chart-card">
          <span className="rail-eyebrow">BY DOMAIN</span>
          <h2>四個部分，哪個錯最多？</h2>
          <p>比較這次考試的錯題數。</p>
          <ChartContainer
            config={chartConfig}
            className="domain-chart"
            aria-label="四大領域錯題數柱狀圖"
          >
            <BarChart
              accessibilityLayer
              data={domains}
              margin={{ top: 24, right: 12, left: -20, bottom: 0 }}
            >
              <CartesianGrid vertical={false} stroke="var(--app-line)" />
              <XAxis
                dataKey="shortLabel"
                tickLine={false}
                axisLine={false}
                interval={0}
                tickMargin={12}
              />
              <YAxis allowDecimals={false} tickLine={false} axisLine={false} />
              <ChartTooltip
                cursor={false}
                content={
                  <ChartTooltipContent
                    hideLabel
                    formatter={(value, _name, item) => (
                      <StatTooltip value={value} item={item} />
                    )}
                  />
                }
              />
              <Bar
                dataKey="wrong"
                fill="var(--color-wrong)"
                radius={[4, 4, 0, 0]}
                maxBarSize={50}
                isAnimationActive={false}
              >
                <LabelList dataKey="wrong" position="top" />
              </Bar>
            </BarChart>
          </ChartContainer>
          <StatsTable stats={domains} />
        </section>
        <section className="result-chart-card">
          <span className="rail-eyebrow">BY TOPIC</span>
          <h2>哪個 Topic 最容易錯？</h2>
          <p>按錯誤率排序，配合題數一起判斷。</p>
          <ChartContainer
            config={chartConfig}
            className="topic-chart"
            style={{ height: Math.max(260, topics.length * 42 + 40) }}
            aria-label="Topic 錯誤率橫向柱狀圖"
          >
            <BarChart
              accessibilityLayer
              data={topics}
              layout="vertical"
              margin={{ top: 8, right: 42, left: 0, bottom: 0 }}
            >
              <CartesianGrid horizontal={false} stroke="var(--app-line)" />
              <XAxis
                type="number"
                domain={[0, 100]}
                tickFormatter={(v) => `${v}%`}
                tickLine={false}
                axisLine={false}
              />
              <YAxis
                type="category"
                dataKey="label"
                width={130}
                interval={0}
                tickLine={false}
                axisLine={false}
              />
              <ChartTooltip
                cursor={false}
                content={
                  <ChartTooltipContent
                    hideLabel
                    formatter={(value, _name, item) => (
                      <StatTooltip value={value} item={item} rate />
                    )}
                  />
                }
              />
              <Bar
                dataKey="errorRate"
                fill="var(--color-errorRate)"
                radius={[0, 4, 4, 0]}
                barSize={16}
                isAnimationActive={false}
              >
                <LabelList
                  dataKey="errorRate"
                  position="right"
                  formatter={(v) => `${v}%`}
                />
              </Bar>
            </BarChart>
          </ChartContainer>
          <StatsTable stats={topics} topic />
        </section>
      </div>
      <p className="analysis-note">
        分析包括全部 65 題（含 15 題 pilot）；未作答按答錯計算。Domain
        沿用題庫分類，Topic
        由題目與解答內容推定，非官方逐題標籤。少量題目的錯誤率容易波動。
      </p>
    </>
  );
}
function LinkedExplanation({ text }) {
  const pattern = /\[([^\]]+)\]\((https?:\/\/[^)]+)\)|(https?:\/\/[^\s<)]+)/g;
  const parts = [];
  let offset = 0;
  for (const match of text.matchAll(pattern)) {
    parts.push(
      <InlineMarkdown
        key={`text-${offset}`}
        text={text.slice(offset, match.index)}
      />,
    );
    const href = match[2] || match[3];
    parts.push(
      <a key={match.index} href={href} target="_blank" rel="noreferrer">
        {match[1] || href}
      </a>,
    );
    offset = match.index + match[0].length;
  }
  parts.push(<InlineMarkdown key="tail" text={text.slice(offset)} />);
  return parts;
}
function Explanation({ text }) {
  const blocks = explanationBlocks(text);
  return (
    <div className="review-explanation-body">
      {blocks.length ? (
        blocks.map((b, i) =>
          b.type === "heading" ? (
            <h4 key={i}>{b.text.replace(/[:：]$/, "")}</h4>
          ) : (
            <p
              key={i}
              className={b.type === "bullet" ? "explanation-bullet" : ""}
            >
              <LinkedExplanation text={b.text} />
            </p>
          ),
        )
      ) : (
        <p>此題未提供解析。</p>
      )}
    </div>
  );
}
function ReviewCard({ q, index, attempt }) {
  const selected = attempt.answers[q.id] ?? [],
    correct = isCorrectAnswer(selected, q.answer);
  return (
    <article className="review-card">
      <header className="review-card-heading">
        <div>
          <span className="rail-eyebrow">
            QUESTION {String(index + 1).padStart(2, "0")} · 題庫 #{q.id}
          </span>
          <p>
            {DOMAIN_BY_ID[q.domain].labelZh} · {attempt.tags[q.id].topic} ·{" "}
            {q.scored ? "計分題" : "Pilot 題"}
          </p>
        </div>
        <span className={`review-badge ${correct ? "is-correct" : "is-wrong"}`}>
          {correct ? <CheckCircle size={16} /> : <XCircle size={16} />}
          {correct ? "答對" : selected.length ? "答錯" : "未作答"}
        </span>
      </header>
      <h3 className="review-stem">
        <InlineMarkdown text={q.stem} />
      </h3>
      <div className="review-answer-summary">
        <span>
          你的答案{" "}
          <strong>{selected.length ? selected.join("、") : "未作答"}</strong>
        </span>
        <span>
          正確答案 <strong>{q.answer.join("、")}</strong>
        </span>
      </div>
      <section className="review-correct-options">
        <h4>
          <CheckCircle size={18} />
          正確答案
        </h4>
        {q.answer.map((letter) => (
          <div className="review-option" key={letter}>
            <span className="choice-letter">{letter}</span>
            <p>
              <InlineMarkdown text={q.options[letter]} />
            </p>
            {selected.includes(letter) && (
              <span className="review-choice-tag">你的選擇</span>
            )}
          </div>
        ))}
      </section>
      <section className="review-other-options">
        <h4>其他選項</h4>
        {Object.entries(q.options)
          .filter(([letter]) => !q.answer.includes(letter))
          .map(([letter, text]) => (
            <div
              key={letter}
              className={`review-option ${selected.includes(letter) ? "wrong-choice" : ""}`}
            >
              <span className="choice-letter">{letter}</span>
              <p>
                <InlineMarkdown text={text} />
              </p>
              {selected.includes(letter) && (
                <span className="review-choice-tag">你的選擇 · 答錯</span>
              )}
            </div>
          ))}
      </section>
      <details className="review-explanation" open>
        <summary>
          <BookOpen size={18} />
          答案解析<span>展開 / 收起</span>
        </summary>
        <Explanation text={q.explanation} />
      </details>
    </article>
  );
}
export function Results({ attempt, onHome }) {
  const headingRef = useRef(null);
  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: "instant" });
    headingRef.current?.focus({ preventScroll: true });
  }, []);
  const [tab, setTab] = useState("analysis"),
    [filter, setFilter] = useState("all"),
    [search, setSearch] = useState("");
  const searchRef = useRef(null);
  const s = scoreAttempt(attempt);
  const items = sessionQuestions(attempt)
    .map((q, index) => ({ q, index }))
    .filter(({ q }) => {
      const correct = isCorrectAnswer(attempt.answers[q.id], q.answer);
      return (
        (filter === "all" ||
          (filter === "correct"
            ? correct
            : filter === "wrong"
              ? !correct
              : !attempt.answers[q.id]?.length)) &&
        `${q.stem} ${attempt.tags[q.id].topic} ${q.id}`
          .toLowerCase()
          .includes(search.toLowerCase().trim())
      );
    });
  return (
    <main className="results-page">
      <Button variant="ghost" onClick={onHome}>
        ← 返回考試記錄
      </Button>
      <section className="results-hero">
        <div>
          <span className="rail-eyebrow">ASSESSMENT COMPLETE</span>
          <h1 ref={headingRef} tabIndex={-1}>
            交卷完成，開始回顧。
          </h1>
          <p>
            {dateLabel(attempt.submittedAt)} · 用時{" "}
            {formatTime(
              Math.floor((attempt.submittedAt - attempt.startedAt) / 1000),
            )}
          </p>
          {attempt.reason === "timeout" && (
            <p role="status">考試時間已到，系統已自動交卷。</p>
          )}
        </div>
        <div className="results-score">
          <span>整體正確率</span>
          <strong>
            {s.percent}
            <small>%</small>
          </strong>
          <p>
            {s.correct} / {s.total} 題答對
          </p>
        </div>
      </section>
      <div className="results-stats">
        <span>
          答對 <strong>{s.correct}</strong>
        </span>
        <span>
          答錯 <strong>{s.wrong}</strong>（包括未答 {s.unanswered}）
        </span>
        <span>
          50 題計分題正確率 <strong>{s.scoredPercent}%</strong>
        </span>
      </div>
      <p className="analysis-note">
        顯示原始正確率，非 AWS 官方換算分數。15 題 pilot
        只作學習分析，不納入計分題正確率。
      </p>
      <Tabs.Root value={tab} onValueChange={setTab} className="result-tabs">
        <Tabs.List className="result-tab-list" aria-label="考試結果">
          <Tabs.Trigger value="analysis">
            <ChartBar size={18} />
            表現分析
          </Tabs.Trigger>
          <Tabs.Trigger value="review">
            <ListChecks size={18} />
            逐題 Review（{s.total}）
          </Tabs.Trigger>
        </Tabs.List>
        <Tabs.Content value="analysis">
          <Analysis attempt={attempt} />
        </Tabs.Content>
        <Tabs.Content value="review">
          <div className="review-toolbar">
            <div className="review-filters">
              {[
                ["all", `全部 ${s.total}`],
                ["wrong", `答錯 ${s.wrong}`],
                ["correct", `答對 ${s.correct}`],
                ["unanswered", `未作答 ${s.unanswered}`],
              ].map(([value, label]) => (
                <Button
                  key={value}
                  variant={filter === value ? "primary" : "outline"}
                  size="sm"
                  aria-pressed={filter === value}
                  onClick={() => setFilter(value)}
                >
                  {label}
                </Button>
              ))}
            </div>
            <div className="review-search">
              <input
                ref={searchRef}
                aria-label="搜尋題目、Topic 或題號"
                placeholder="搜尋題目、Topic 或題號"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
              {search && (
                <button
                  className="icon-button"
                  aria-label="清除搜尋"
                  onClick={() => {
                    setSearch("");
                    searchRef.current?.focus();
                  }}
                >
                  <X size={16} />
                </button>
              )}
            </div>
          </div>
          <p className="review-count">
            顯示 {items.length} / {s.total} 題
          </p>
          {!items.length && (
            <div className="history-empty">
              沒有符合條件的題目。請清除搜尋或調整篩選。
            </div>
          )}
          <div className="review-list">
            {items.map(({ q, index }) => (
              <ReviewCard key={q.id} q={q} index={index} attempt={attempt} />
            ))}
          </div>
        </Tabs.Content>
      </Tabs.Root>
    </main>
  );
}
