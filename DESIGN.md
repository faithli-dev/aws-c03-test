---
version: alpha
name: "AWS C03 Practice Assessment"
description: "A calm, high-focus exam cockpit for AWS Solutions Architect practice, shaped by shadcn/ui source-owned primitives and a quiet assessment layout."
colors:
  primary: "#18181B"
  accent: "#6256D9"
  success: "#177245"
  warning: "#9A6700"
  danger: "#B42318"
  canvas: "#FAFAFA"
  surface: "#FFFFFF"
  line: "#E4E4E7"
  muted: "#71717A"
typography:
  sans:
    fontFamily: 'Inter, ui-sans-serif, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif'
    fontSize: "1rem"
    lineHeight: "1.5"
  mono:
    fontFamily: "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace"
rounded:
  DEFAULT: "0.5rem"
  sm: "0.5rem"
  md: "0.75rem"
  lg: "1rem"
spacing:
  content-max: "64rem"
  rail-width: "13.5rem"
  section-gap: "2.5rem"
components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.surface}"
    rounded: "{rounded.DEFAULT}"
    height: "2.75rem"
  button-outline:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.accent}"
    rounded: "{rounded.DEFAULT}"
    height: "2.75rem"
  answer-card:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.primary}"
    rounded: "0.875rem"
    height: "4.5rem"
  dialog:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.primary}"
    rounded: "{rounded.lg}"
  feedback-success:
    backgroundColor: "{colors.success}"
    textColor: "{colors.surface}"
  feedback-warning:
    backgroundColor: "{colors.warning}"
    textColor: "{colors.surface}"
  feedback-danger:
    backgroundColor: "{colors.danger}"
    textColor: "{colors.surface}"
  muted-copy:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.muted}"
  canvas-shell:
    backgroundColor: "{colors.canvas}"
    textColor: "{colors.primary}"
  hairline:
    backgroundColor: "{colors.line}"
    textColor: "{colors.primary}"
---

# AWS C03 Practice Assessment Design System

## Overview

### Creative North Star

This is a quiet exam cockpit: the visual language of a well-lit testing room translated into a web surface. The interface keeps the question in front, treats navigation as a measured instrument, and uses one ink-like active state so the candidate can stay in flow.

### Product context and register

- **Audience and primary job:** AWS Solutions Architect Associate candidates answering a 65-question practice assessment sampled from the complete 1,019-question local bank and reviewing the reasoning behind each answer.
- **Target market(s) and evidence:** Global technical learners; the provided AWS SAA-C03 question bank and Traditional Chinese request are the product evidence. All 1,019 source questions ship inside the standalone artifact; each session selects 50 scored items and 15 unscored pilot items. Question content remains English because the source bank is English. Every question carries a four-domain tag, and the 50 scored items are sampled in the requested 30/26/24/20 domain mix.
- **Locale(s) and language policy:** Traditional Chinese UI chrome with English AWS question content. Accessibility labels follow the UI locale; AWS service names and source explanations are not translated or rewritten.
- **Usage scene:** Desktop-first timed study, with responsive mobile review and touch-sized controls.
- **Register:** Product. Familiarity and focus win over decorative brand expression.
- **Memorable signature:** The question map is a numbered grid: answered questions become neutral ink tiles, the current question has an accent outline, and small flags identify items to revisit. Its state never reveals correctness during the exam.
- **Restraint:** Keep the content canvas white, borders hairline, and shadows almost absent. The question and answer cards carry the page.
- **Anti-references:** Avoid gamified neon, dashboard gradients, dense admin tables, and playful quiz badges that make a certification assessment feel less trustworthy.
- **Token ownership/runtime mapping:** Runtime CSS in `src/styles.css` is the canonical implementation for the shadcn/ui-inspired semantic aliases and source-owned primitives in `src/components/ui`. `DESIGN.md` mirrors the accepted values. Drift is checked through source inspection plus the strict premium audit.

## Colors

The surface is intentionally close to neutral white so the candidate can scan long technical stems without visual fatigue. The zinc-based shadcn tokens (`--background`, `--foreground`, `--primary`, `--muted`, `--border`, and `--ring`) own the light theme. `primary` is the ink used for the main action and active progress. `accent` is reserved for selected/linked states and never carries meaning alone. `success`, `warning`, and `danger` pair color with iconography and text.

The app ships in light mode for the provided assessment reference. The semantic aliases are grouped in `:root` so a future dark theme can remap surfaces without changing component structure.

## Typography

The system stack keeps the standalone file dependency-free and preserves the reference's neutral, highly legible voice. The standalone root type size is 15px so the whole cockpit stays compact without shrinking touch targets. Large question stems use a tight display scale and strong weight; body explanations use a more generous line-height for Markdown. Technical labels, question numbers, timer text, and answer letters use tabular numerals or the mono stack where that improves scanability. UI copy uses sentence case and short verbs.

## Layout

The desktop shell has a 13.5rem question rail, a 4.5rem top bar, and a centered content column capped at 64rem. The main reading measure stays between 42rem and 64rem so long AWS stems wrap without becoming a wall of text. The bottom action bar is sticky to the viewport edge and reserves its own space. At 900px the rail becomes a mobile question-map disclosure; at 560px the top bar, progress meta, and action bar reflow further into compact touch-sized rows.

The question map is navigation, not a second content scroller: desktop uses the page rail, mobile uses an in-flow panel. The body remains document-scrollable so long Markdown explanations and 200% zoom remain reachable.

## Elevation & Depth

Depth comes from tonal separation and hairline borders, not card shadows. The top bar and action bar use an opaque surface so sticky content never creates illegible overlap. The exit confirmation is the only elevated surface, with a restrained shadow and a backdrop.

## Shapes

The standard control radius is the existing CSS `--radius` of 0.5rem. Answer cards reuse the shared `--radius` so large hit areas remain consistent with the existing native input primitives. Question-map dots are circular because the shape encodes progress, not decoration. Dividers are 1px hairlines; no gradient or glass effect is used.

## Components

### Foundational visual states

Interactive controls have a clear hover tint, a 2px focus-visible ring, and a pressed state that changes contrast without moving geometry. Disabled controls keep their footprint and lose pointer affordance. Answer cards use neutral selected/unselected states during the exam. Correctness belongs exclusively to the post-submission review, with text/icon reinforcement. Busy regions reserve their dimensions.

### Buttons and actions

The source-owned shadcn-style `Button` is the canonical action primitive. Solid primary ink is used for `開始模擬考試`, `下一題`, and `確認交卷`; ghost/outline variants handle save, back, and question-map utilities. The timer is informational, not a button. Icons sit after or before a text label; icon-only controls have accessible names.

### Navigation and data display

The question map uses real buttons with `aria-current` on the active question and a visible label for answered/reviewed state. Progress is a native `progress` element with a text equivalent. The bottom bar always keeps Previous, autosave status, and the primary next action in the same order; mobile stacks only when necessary.

### Forms and overlays

Single-choice questions use the source-owned `Radio.Group`; multi-choice uses `Checkbox.Group` in the same answer-card frame. They remain editable and offer an explicit clear action. Radix Dialog owns save/exit and submission confirmation with focus trapping, Escape dismissal and focus restoration. Radix Tabs owns post-submission analysis and all-question review. Correct answers have their own success-tinted section, other choices have individually spaced cards, and explanations have distinct headings and paragraphs. Source wording and reference links are preserved.

### Iconography

Phosphor icons are the icon family, used at 16–20px with regular weight for navigation and fill/duotone only when a status needs extra emphasis. A text label remains beside every important action.

### Motion

Motion is quiet: answer cards and the explanation reveal use 160–220ms ease-out transitions. The question-map panel fades/slides only on mobile. `prefers-reduced-motion: reduce` removes transforms and transitions while keeping state changes immediate.

### Content and data visualization

The UI uses Traditional Chinese for product chrome and English for AWS stems, options and source explanations. Preserve 65 total questions with 50 scored and 15 pilot, 130 minutes standard or 160 minutes in ESL mode. Display raw overall and scored correct percentages after submission; do not infer official scaled scores or pass/fail. Domain tags, pilot status and mistake information are withheld during the exam.

Homepage history and result views extend the same quiet exam cockpit. The homepage has a start card, domain mix, resume banner and chronological records. Result tabs share that reading measure and tokens. shadcn Chart uses `--app-danger` for domain wrong counts and `--app-accent` for topic error rates, with full data tables and sample counts. SVG animation is disabled. The source-owned chart is adapted to the existing plain CSS theme rather than adding a second styling system.

Bun SQLite is the served history store; localStorage preserves drafts, backs up submitted attempts and supports standalone HTML. Persistent errors and retry actions explain sync/storage failure without losing current work.

### Reconcile drift (2026-10-08)

| Rule                                                                        | Evidence                                                                                       | Resolution                                                                         |
| --------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------- |
| Frontmatter ink/accent/canvas/line/muted/radius differed from canonical CSS | Existing `src/styles.css` owns `#18181b`, `#6256d9`, `#fafafa`, `#e4e4e7`, `#71717a`, `0.5rem` | Documented the established runtime values; preserved the visual identity           |
| Immediate answer checking and inline correctness                            | Superseded by the 2026-10-08 user request                                                      | Moved all correctness and explanation to submitted result review                   |
| Dots and scored/pilot hints in the exam rail                                | Requirement to simulate an exam before review                                                  | Adopted numbered neutral map/flags; classification and pilot status move to review |
| Proportional 0–1000 score                                                   | Previous summary guessed an AWS scaled result                                                  | Present raw accuracy percentages with explicit labels                              |

## Do's and Don'ts

- **Do:** let the question stem own the visual hierarchy and keep the progress instrument quiet.
- **Do:** use source-owned shadcn patterns and semantic fieldsets, labels, focus rings, and tokens for interactions and accessibility.
- **Don't:** reveal correctness through color alone; always pair it with an icon and text.
- **Don't:** turn the assessment into a gamified dashboard with gradients, confetti, or dense statistics during the question flow.
