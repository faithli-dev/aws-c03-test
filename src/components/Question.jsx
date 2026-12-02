import { Checkbox } from "./ui/checkbox.jsx";
import { Radio } from "./ui/radio-group.jsx";
import { normalizeAnswer } from "../lib/exam.js";
export function InlineMarkdown({ text, keyPrefix = "inline" }) {
  const parts = String(text ?? "").split(
    /(\[[^\]]+\]\([^\)]+\)|`[^`]+`|\*\*[^*]+\*\*|\*[^*]+\*)/g,
  );

  return parts.map((part, index) => {
    const key = `${keyPrefix}-${index}`;
    if (!part) return null;
    if (part.startsWith("[") && part.includes("](")) {
      const match = part.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
      if (!match) return part;
      const href = match[2].replace(/\s+/g, "");
      return (
        <a key={key} href={href} target="_blank" rel="noreferrer">
          {match[1]}
        </a>
      );
    }
    if (part.startsWith("`") && part.endsWith("`")) {
      return <code key={key}>{part.slice(1, -1)}</code>;
    }
    if (part.startsWith("**") && part.endsWith("**")) {
      return <strong key={key}>{part.slice(2, -2)}</strong>;
    }
    if (part.startsWith("*") && part.endsWith("*")) {
      return <em key={key}>{part.slice(1, -1)}</em>;
    }
    return part;
  });
}

export function AnswerOptions({ question, selected, onChange, disabled }) {
  const optionEntries = Object.entries(question.options);
  const isMulti = question.answer.length > 1;

  if (isMulti) {
    return (
      <Checkbox.Group
        className="answer-group checkbox-answer-group"
        value={selected}
        onValueChange={(value) => onChange(normalizeAnswer(value))}
      >
        <Checkbox.Legend className="sr-only">
          選擇要求數目的答案
        </Checkbox.Legend>
        {optionEntries.map(([key, label]) => (
          <Checkbox.Item
            key={key}
            value={key}
            disabled={disabled}
            label={
              <span className="choice-label">
                <span className="choice-letter">{key}</span>
                <span className="choice-text">
                  <InlineMarkdown text={label} />
                </span>
              </span>
            }
          />
        ))}
      </Checkbox.Group>
    );
  }

  return (
    <Radio.Group
      className="answer-group radio-answer-group"
      appearance="card"
      controlPosition="end"
      value={selected[0] ?? null}
      onValueChange={(value) => onChange(value ? [String(value)] : [])}
    >
      <Radio.Legend className="sr-only">選擇一個答案</Radio.Legend>
      {optionEntries.map(([key, label]) => (
        <Radio.Item
          key={key}
          value={key}
          disabled={disabled}
          label={
            <span className="choice-label">
              <span className="choice-letter">{key}</span>
              <span className="choice-text">
                <InlineMarkdown text={label} />
              </span>
            </span>
          }
        />
      ))}
    </Radio.Group>
  );
}
