import { test, expect } from "@playwright/test";
import { QUESTION_BANK } from "../../src/data/questions.js";
const KEY = "aws-c03-exams-v2";
const byId = new Map(QUESTION_BANK.map((q) => [q.id, q]));
test("exam delays all feedback until submit, then charts, review and persistent history", async ({
  page,
}, info) => {
  test.setTimeout(120000);
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: "先完成考試，再找到複習重點。" }),
  ).toBeVisible();
  await expect(page.getByText("正在載入歷次考試記錄…")).toHaveCount(0);
  const historyCount = await page.locator(".history-table tbody tr").count();
  await page.screenshot({
    path: `test-results/home-${info.project.name}.png`,
    fullPage: true,
  });
  await page.getByRole("button", { name: "開始模擬考試" }).click();
  let session = await page.evaluate(
    (key) => JSON.parse(localStorage.getItem(key)).draft,
    KEY,
  );
  for (let index = 0; index < 65; index++) {
    const q = byId.get(session.sessionQuestionIds[index]);
    const choices =
      index % 2 === 0
        ? q.answer
        : [Object.keys(q.options).find((k) => !q.answer.includes(k))];
    for (const letter of choices)
      await page
        .locator(".shadcn-choice-item")
        .filter({
          has: page.locator(".choice-letter", {
            hasText: new RegExp(`^${letter}$`),
          }),
        })
        .click();
    await expect(
      page.locator(".shadcn-choice-item[data-state=checked]"),
    ).toHaveCount(choices.length);
    await expect(
      page.locator(".feedback-card, .review-card, [data-slot=chart]"),
    ).toHaveCount(0);
    await expect(
      page.getByRole("button", { name: "Check answer" }),
    ).toHaveCount(0);
    if (index === 0) {
      await page
        .getByRole("button", { name: "標記待檢查", exact: true })
        .click();
      await page.screenshot({
        path: `test-results/exam-${info.project.name}.png`,
        fullPage: true,
      });
      await page
        .getByRole("button", { name: "儲存並離開", exact: true })
        .click();
      await page
        .getByRole("dialog")
        .getByRole("button", { name: "儲存並離開", exact: true })
        .click();
      await page.reload();
      await page.getByRole("button", { name: "繼續考試" }).click();
      await expect(
        page.getByRole("button", { name: "已標記待檢查" }),
      ).toBeVisible();
      await expect(
        page.locator(".shadcn-choice-item[data-state=checked]"),
      ).toHaveCount(choices.length);
      await page.getByRole("button", { name: "清除本題答案" }).click();
      await expect(
        page.locator(".shadcn-choice-item[data-state=checked]"),
      ).toHaveCount(0);
      for (const letter of choices)
        await page
          .locator(".shadcn-choice-item")
          .filter({
            has: page.locator(".choice-letter", {
              hasText: new RegExp(`^${letter}$`),
            }),
          })
          .click();
    }
    if (index < 64)
      await page.getByRole("button", { name: "下一題", exact: true }).click();
  }
  await page.getByRole("button", { name: "檢查並交卷" }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "檢查並交卷" })).toBeFocused();
  await page.getByRole("button", { name: "檢查並交卷" }).click();
  await page.getByRole("button", { name: "確認交卷", exact: true }).click();
  await expect(page.locator(".results-score strong")).toHaveText("51%");
  await expect(page.locator("[data-slot=chart]")).toHaveCount(2);
  await expect(page.locator(".recharts-surface")).toHaveCount(2);
  await expect(
    page.locator(".result-chart-card").first().locator("tbody tr"),
  ).toHaveCount(4);
  const titleBox = await page
    .getByRole("heading", { name: "交卷完成，開始回顧。" })
    .boundingBox();
  const headerBox = await page.locator(".topbar").boundingBox();
  expect(titleBox.y).toBeGreaterThanOrEqual(headerBox.y + headerBox.height);
  await page.screenshot({
    path: `test-results/analysis-${info.project.name}.png`,
    fullPage: true,
  });
  await page.getByRole("tab", { name: /逐題 Review/ }).click();
  await expect(page.locator(".review-card")).toHaveCount(65);
  await expect(page.locator(".review-correct-options")).toHaveCount(65);
  await expect(page.locator(".review-other-options")).toHaveCount(65);
  await expect(page.locator(".review-explanation-body")).toHaveCount(65);
  await page
    .locator(".review-card")
    .first()
    .screenshot({ path: `test-results/review-${info.project.name}.png` });
  await page.getByRole("button", { name: "答錯 32", exact: true }).click();
  await expect(page.locator(".review-card")).toHaveCount(32);
  await page.getByRole("button", { name: "答對 33", exact: true }).click();
  await expect(page.locator(".review-card")).toHaveCount(33);
  await page
    .getByRole("textbox", { name: "搜尋題目、Topic 或題號" })
    .fill("no-matching-question-xyz");
  await expect(page.locator(".review-card")).toHaveCount(0);
  await page.getByRole("button", { name: "清除搜尋" }).click();
  await expect(page.locator(".review-card")).toHaveCount(33);
  await page.getByRole("button", { name: "← 返回考試記錄" }).click();
  await page.reload();
  await expect(page.locator(".history-table tbody tr")).toHaveCount(
    historyCount + 1,
  );
  await page
    .locator(".history-table tbody tr")
    .first()
    .getByRole("button")
    .click();
  await expect(page.locator(".results-score strong")).toHaveText("51%");
  // Clear the browser's backup; SQLite still restores the historical attempt.
  const submitted = await page.evaluate(
    (key) => JSON.parse(localStorage.getItem(key)).attempts[0],
    KEY,
  );
  await expect
    .poll(async () =>
      (await (await page.request.get("/api/attempts")).json()).attempts.some(
        (a) => a.id === submitted.id,
      ),
    )
    .toBe(true);
  const mistakesBefore = await (await page.request.get("/api/mistakes")).json();
  await page.request.post("/api/attempts", { data: submitted });
  await page.request.post("/api/attempts", { data: submitted });
  expect(await (await page.request.get("/api/mistakes")).json()).toEqual(
    mistakesBefore,
  );
  const invalid = await page.request.post("/api/attempts", {
    data: { ...submitted, sessionQuestionIds: [999999] },
  });
  expect(invalid.status()).toBe(400);
  await page.evaluate((key) => localStorage.removeItem(key), KEY);
  await page.reload();
  await expect(page.locator(".history-table tbody tr")).toHaveCount(
    historyCount + 1,
  );
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
  expect(errors).toEqual([]);
});
test("skip, map, unanswered submit, timeout and offline persistence", async ({
  page,
}, info) => {
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/");
  await page.getByRole("button", { name: "開始模擬考試" }).click();
  await page.getByRole("button", { name: "下一題", exact: true }).click();
  await expect(page.getByText("第 2 / 65 題", { exact: true })).toBeVisible();
  if (info.project.name === "mobile")
    await page.getByRole("button", { name: "題目", exact: true }).click();
  await page
    .getByRole("button", { name: "第 1 題，未答", exact: true })
    .click();
  await page.getByRole("button", { name: "檢查並交卷" }).click();
  await expect(
    page.getByText(
      "有 65 題未作答或未選齊要求的答案。未答及不完整答案按答錯計算。",
    ),
  ).toBeVisible();
  await page.getByRole("button", { name: "確認交卷", exact: true }).click();
  await expect(page.locator(".results-score strong")).toHaveText("0%");
  await page.getByRole("tab", { name: /逐題 Review/ }).click();
  await expect(page.locator(".review-badge")).toHaveText(
    Array(65).fill("未作答"),
  );
  await page.getByRole("button", { name: "← 返回考試記錄" }).click();
  await page.getByRole("button", { name: "開始模擬考試" }).click();
  await page.evaluate((key) => {
    const state = JSON.parse(localStorage.getItem(key));
    state.draft.startedAt = Date.now() - 7800001;
    state.draft.deadline = Date.now() - 1;
    localStorage.setItem(key, JSON.stringify(state));
  }, KEY);
  await page.reload();
  await expect(page.getByText("考試時間已到，系統已自動交卷。")).toBeVisible();
  await page.getByRole("button", { name: "← 返回考試記錄" }).click();
  await page.route("**/api/attempts", (route) => route.abort());
  await page.getByRole("button", { name: "開始模擬考試" }).click();
  await page.getByRole("button", { name: "檢查並交卷" }).click();
  await page.getByRole("button", { name: "確認交卷", exact: true }).click();
  await expect(
    page.getByText(
      "交卷已完成，但記錄尚未同步到伺服器。本機仍可查看，請恢復連線後重試。",
    ),
  ).toBeVisible();
  await page.reload();
  await expect(page.locator(".history-table tbody tr")).not.toHaveCount(0);
  await page.unroute("**/api/attempts");
  await page.getByRole("button", { name: "重試同步" }).click();
  await expect(page.locator(".exam-storage-alert")).toHaveCount(0);
  await page.emulateMedia({ reducedMotion: "reduce" });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
  expect(errors).toEqual([]);
});
