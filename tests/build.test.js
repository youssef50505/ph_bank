"use strict";

const test = require("node:test");
const assert = require("node:assert");
const { execFileSync } = require("node:child_process");
const fs = require("node:fs");
const path = require("node:path");

const ROOT = path.join(__dirname, "..");
const DIST = path.join(ROOT, "dist");
const EMOJI = /[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B00}-\u{2BFF}\u{231A}-\u{23FF}\u{FE0F}\u{20E3}]/u;

function build() {
  execFileSync(process.execPath, ["build.mjs"], { cwd: ROOT, stdio: "pipe" });
  return fs.readFileSync(path.join(DIST, "index.html"), "utf8");
}

const html = build();
const source = fs.readFileSync(path.join(ROOT, "index.html"), "utf8");

test("every question survives the build", () => {
  assert.strictEqual((html.match(/class="question-card"/g) || []).length, 71);
  assert.strictEqual((html.match(/class="answer-text"/g) || []).length, 71);
  assert.strictEqual((html.match(/class="translation-text"/g) || []).length, 46);
  assert.strictEqual((html.match(/class="question-number"/g) || []).length, 71);
});

test("the two chapters and their headings are still there", () => {
  assert.ok(html.includes("Static Electricity"));
  assert.ok(html.includes("Dynamic Electricity"));
  assert.strictEqual((html.match(/<h2>/g) || []).length, 2);
  assert.ok(html.includes("<h1>Physics Question Bank</h1>"));
});

test("the page still asks for nothing outside itself", () => {
  const remote = html.match(/(?:src|href)="https?:\/\/[^"]+"/g);
  assert.strictEqual(remote, null, `remote assets: ${remote}`);
  assert.strictEqual((html.match(/<script/g) || []).length, 0);
});

test("the interface carries no emoji", () => {
  const hits = source.match(EMOJI);
  assert.strictEqual(hits, null, `index.html contains ${hits && [...new Set(hits)].join(" ")}`);
  assert.strictEqual(html.match(EMOJI), null);
});

test("the build minifies the page without dropping content", () => {
  assert.ok(html.length < source.length * 0.8, "the page is barely minified");
  assert.ok(!html.includes("<!--"));
  assert.ok(html.split("\n").length < source.split("\n").length);
  assert.ok(html.startsWith("<!doctype html>"));
});

test("the Arabic translations are intact after minification", () => {
  assert.ok(html.includes("الكهربية"));
  assert.ok(html.includes("الترجمة:"));
  // A sample of the last chapter, so the tail of the file is not truncated.
  assert.ok(html.trim().endsWith("</html>"));
});
