# AWS SAA-C03 Practice Assessment

Bun + React 模擬考試，使用原有 1,019 題英文題庫與 D1–D4 分類。65 題包含 50 題計分題及 15 題 pilot，計分題按 30/26/24/20% 抽樣。

```sh
bun install
bun run start
```

預設開啟 http://localhost:3000，使用 `PORT=3001 bun run start` 可更改連接埠。`bun run dev` 同樣先建立 standalone HTML 再啟動 Bun server；改動 source 後需要重新 build。

- 首頁開始 130/160 分鐘考試、繼續未完成作答及查看每次交卷記錄。
- 作答時不顯示正誤或解釋，可以跳題、清除、修改答案及標記待檢查。
- 交卷前列出未完成與已標記題目。時間到自動交卷，離開後倒數持續。
- 交卷後以 shadcn Chart / Recharts 分析四大領域錯題數、Topic 錯誤率及樣本題數。
- 逐題 Review 顯示全部題目、你的答案、正確答案、其他選項及分段來源解析，可篩選或搜尋。
- 歷史記錄保存於 `data/progress.sqlite`；本機 localStorage 保留草稿和結果備份。同步失敗可以重試；同一交卷重送不會重複計算錯題。
- `bun run build` 產生可直接開啟的 `index.html`。直接開啟 HTML 時僅使用瀏覽器本機儲存。

結果顯示原始正確率，非 AWS 換算分數。Topic 由內容推定，非官方逐題標籤；未答和不完整多選題按答錯計算。Domain 沿用題庫分類。

## Verification

```sh
bun run test
bun run format:check
bun run build
bunx playwright install chromium
bun run test:e2e
```

E2E tests cover desktop/mobile, full 65-question exam, delayed feedback, charts/review, persistence, idempotent submission, timeout and failed sync recovery. Tests use a separate `.test-data` database. `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH` can point to an installed Chromium executable.

Visual conventions and behavior are documented in `DESIGN.md` and `UX-CONTRACT.md`. Chart attribution is in `THIRD_PARTY_NOTICES.md`.
