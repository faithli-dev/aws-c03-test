export type ExplanationBlock = {
  type: "heading" | "text" | "bullet";
  text: string;
};
export function explanationBlocks(text: string): ExplanationBlock[] {
  const normalized = text
    .trim()
    .replace(
      /^Correct Answers?\s*[:：]?\s*[A-F](?:\s*[,，&]\s*[A-F])*[。.:：]?\s*/i,
      "",
    )
    .replace(
      /\s*(Detailed Explanation\s*[:：]?|Explanation\s*[:：]?|Why Other Options (?:Are )?(?:Incorrect|Fail)\s*[:：]?|Why [A-F](?: and [A-F])? is best\s*[:：]?|Reference Links?\s*[:：]?|Takeaway\s*[:：]?)/gi,
      "\n## $1\n",
    )
    .replace(/\s+-\s+(?=[A-Z(\[“"])/g, "\n• ")
    .replace(/\s+(?=Options?\s+[A-F](?:[\s/:]|$))/g, "\n• ")
    .replace(/\s+(\d{1,2})\.\s+(?=[A-Z])/g, "\n• $1. ");
  return normalized
    .split(/\n+/)
    .filter((s) => s.trim())
    .flatMap((line): ExplanationBlock[] => {
      if (
        !line.startsWith("## ") &&
        !line.startsWith("• ") &&
        line.length > 420
      ) {
        const sentences = new Intl.Segmenter("en", {
          granularity: "sentence",
        }).segment(line);
        const paragraphs: ExplanationBlock[] = [];
        let paragraph = "";
        for (const { segment } of sentences) {
          if (paragraph && paragraph.length + segment.length > 420) {
            paragraphs.push({ type: "text", text: paragraph.trim() });
            paragraph = "";
          }
          paragraph += segment;
        }
        if (paragraph.trim())
          paragraphs.push({ type: "text", text: paragraph.trim() });
        return paragraphs;
      }
      return [
        {
          type: line.startsWith("## ")
            ? "heading"
            : line.startsWith("• ")
              ? "bullet"
              : "text",
          text: line.replace(/^(## |• )/, "").trim(),
        },
      ];
    });
}
