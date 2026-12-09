#!/usr/bin/env node
// Usage: node scripts/release/build_chart_static.mjs [write|check]
// Transpile `src/chart/core.ts` to ES2019 (types erased, `export` removed) and put it between the `chartCore` markers
// of `src/static/chart.js`: one source for the Vue chart and the framework-free `<ui-chart>` (docs/static-layer.md).
// `check` exits 1 when the region is stale. After `write`, run `just release-static-manifest` (the new hash).
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import ts from "typescript";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const core = resolve(root, "src/chart/core.ts");
const target = resolve(root, "src/static/chart.js");
const region = /(  \/\* BEGIN chartCore[^\n]*\*\/\n)([\s\S]*?)(  \/\* END chartCore \*\/\n)/;

/** The core as it sits in chart.js: ES2019 JavaScript, no `export`, indented by two. */
export function inlined() {
  const out = ts.transpileModule(readFileSync(core, "utf8"), {
    compilerOptions: { target: ts.ScriptTarget.ES2019, module: ts.ModuleKind.ESNext, removeComments: true },
  }).outputText;
  const lines = out
    .split("\n")
    .map((line) => line.replace(/^export /, ""))
    .filter((line) => !/^export \{\s*\};?$/.test(line));
  return lines.map((line) => (line.trim() === "" ? "" : `  ${line}`)).join("\n").replace(/\n{2,}/g, "\n").trimEnd() + "\n";
}

export function render() {
  const text = readFileSync(target, "utf8");
  if (!region.test(text)) throw new Error("chart.js has no chartCore markers");
  return text.replace(region, (_, begin, _body, end) => begin + inlined() + end);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const mode = process.argv[2] ?? "write";
  if (mode === "write") {
    writeFileSync(target, render());
    console.log("wrote src/static/chart.js");
  } else if (mode === "check") {
    if (readFileSync(target, "utf8") !== render()) {
      console.error("chart.js chartCore is stale: run `just release-chart-build`");
      process.exit(1);
    }
    console.log("chart build ok");
  } else {
    console.error("usage: build_chart_static.mjs [write|check]");
    process.exit(2);
  }
}
