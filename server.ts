import { validAttempt } from "./src/lib/storage.js";
import { sessionQuestions, isCorrectAnswer } from "./src/lib/exam.js";
import { mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { join } from "node:path";
import { Database } from "bun:sqlite";

const projectRoot = fileURLToPath(new URL(".", import.meta.url));
const dataDirectory = join(projectRoot, Bun.env.EXAM_DATA_DIR ?? "data");
const databasePath = join(dataDirectory, "progress.sqlite");

mkdirSync(dataDirectory, { recursive: true });

const database = new Database(databasePath, { create: true });
database.run("PRAGMA journal_mode = WAL;");
database.run(`
  CREATE TABLE IF NOT EXISTS question_mistakes (
    question_id INTEGER PRIMARY KEY,
    incorrect_count INTEGER NOT NULL DEFAULT 0,
    updated_at TEXT NOT NULL
  )
`);

database.run(`CREATE TABLE IF NOT EXISTS exam_attempts (
  id TEXT PRIMARY KEY,
  submitted_at INTEGER NOT NULL,
  payload TEXT NOT NULL
)`);

// A retried submission uses the same ID: history and mistake counts commit once.
const persistAttempt = database.transaction((attempt) => {
  const result = database
    .query(
      "INSERT OR IGNORE INTO exam_attempts (id, submitted_at, payload) VALUES (?, ?, ?)",
    )
    .run(attempt.id, attempt.submittedAt, JSON.stringify(attempt));
  if (result.changes) {
    const increment =
      database.query(`INSERT INTO question_mistakes (question_id, incorrect_count, updated_at)
      VALUES (?, 1, ?) ON CONFLICT(question_id) DO UPDATE SET
      incorrect_count = incorrect_count + 1, updated_at = excluded.updated_at`);
    for (const q of sessionQuestions(attempt)) {
      if (!isCorrectAnswer(attempt.answers[q.id], q.answer))
        increment.run(q.id, new Date(attempt.submittedAt).toISOString());
    }
  }
});
async function recordAttempt(request) {
  let attempt;
  try {
    attempt = await request.json();
  } catch {
    return json({ error: "Invalid JSON" }, 400);
  }
  if (!validAttempt(attempt))
    return json({ error: "Invalid exam attempt" }, 400);
  persistAttempt(attempt);
  return json({ id: attempt.id });
}

function getMistakeCounts() {
  const rows = database
    .query(
      "SELECT question_id AS questionId, incorrect_count AS count FROM question_mistakes ORDER BY question_id",
    )
    .all();

  return Object.fromEntries(
    rows.map((row) => [String(row.questionId), Number(row.count)]),
  );
}

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Cache-Control": "no-store",
      "Content-Type": "application/json; charset=utf-8",
    },
  });
}

async function recordMistake(request) {
  let body;
  try {
    body = await request.json();
  } catch {
    return json({ error: "Request body must be valid JSON." }, 400);
  }

  const questionId = Number(body?.questionId);
  if (!Number.isInteger(questionId) || questionId <= 0) {
    return json({ error: "questionId must be a positive integer." }, 400);
  }

  const now = new Date().toISOString();
  database
    .query(
      `
      INSERT INTO question_mistakes (question_id, incorrect_count, updated_at)
      VALUES (?, 1, ?)
      ON CONFLICT(question_id) DO UPDATE SET
        incorrect_count = incorrect_count + 1,
        updated_at = excluded.updated_at
    `,
    )
    .run(questionId, now);

  const row = database
    .query(
      "SELECT incorrect_count AS count FROM question_mistakes WHERE question_id = ?",
    )
    .get(questionId);

  return json({ questionId, count: Number(row?.count ?? 0) });
}

const indexFile = Bun.file(join(projectRoot, "index.html"));
const port = Number(Bun.env.PORT ?? 3000);

const server = Bun.serve({
  port,
  async fetch(request) {
    const url = new URL(request.url);

    if (url.pathname === "/api/attempts" && request.method === "GET") {
      const rows = database
        .query("SELECT payload FROM exam_attempts ORDER BY submitted_at DESC")
        .all();
      return json({ attempts: rows.map((row) => JSON.parse(row.payload)) });
    }
    if (url.pathname === "/api/attempts" && request.method === "POST")
      return recordAttempt(request);

    if (url.pathname === "/api/mistakes" && request.method === "GET") {
      return json({ mistakes: getMistakeCounts() });
    }

    if (url.pathname === "/api/mistakes" && request.method === "POST") {
      return recordMistake(request);
    }

    if (
      (url.pathname === "/" || url.pathname === "/index.html") &&
      request.method === "GET"
    ) {
      return new Response(indexFile, {
        headers: { "Cache-Control": "no-store" },
      });
    }

    return new Response("Not found", { status: 404 });
  },
});

console.log(`AWS SAA-C03 practice server running at ${server.url}`);
