import { mkdir, readFile, rm, writeFile } from "node:fs/promises";

const projectRoot = new URL("..", import.meta.url);
const tempDir = new URL(".build/", projectRoot);

await rm(tempDir, { recursive: true, force: true });
await mkdir(tempDir, { recursive: true });

const result = await Bun.build({
  entrypoints: [new URL("../src/main.jsx", import.meta.url).pathname],
  outdir: tempDir.pathname,
  target: "browser",
  format: "iife",
  minify: true,
  sourcemap: "none",
  naming: {
    entry: "[name]-[hash].js",
    chunk: "chunk-[name]-[hash].js",
    asset: "asset-[name]-[hash].[ext]",
  },
});

if (!result.success) {
  console.error(result.logs);
  process.exit(1);
}

const outputContents = await Promise.all(
  result.outputs.map(async (output) => ({
    output,
    contents: await readFile(output.path, "utf8"),
  })),
);
const javascriptBundle = outputContents.find(({ contents }) => contents.startsWith("(()=>") || contents.startsWith("(function"));
const stylesheetBundle = outputContents.find(({ contents }) => contents.includes("--app-canvas"));

if (!javascriptBundle) throw new Error("Bundled JavaScript output was not generated.");

const javascript = javascriptBundle.contents;
const stylesheet = stylesheetBundle?.contents ?? "";

const standaloneDocument = `<!doctype html>
<html lang="zh-Hant" data-mode="light" data-theme="shadcn">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
    <meta name="description" content="AWS SAA-C03 65 題 responsive 線上練習答題 app" />
    <title>AWS SAA-C03 Practice Assessment — Cloudprep</title>
    <style>${stylesheet.replace(/<\/style/gi, "<\\/style")}</style>
  </head>
  <body>
    <div id="root"></div>
    <noscript>請啟用 JavaScript 以使用答題介面。</noscript>
    <script>${javascript.replace(/<\/script/gi, "<\\/script")}</script>
  </body>
</html>
`;

await writeFile(new URL("../index.html", import.meta.url), standaloneDocument);
await rm(tempDir, { recursive: true, force: true });

console.log("Built standalone index.html");
