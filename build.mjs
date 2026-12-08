#!/usr/bin/env node
/**
 * Production build for a single-file page.
 *
 * The CSS is inline, so the build minifies the HTML with html-minifier-terser
 * (including the inline <style>) and writes dist/index.html. It never touches
 * the source.
 */
import { minify } from 'html-minifier-terser';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(ROOT, 'dist');

const EMOJI = /[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B00}-\u{2BFF}\u{231A}-\u{23FF}\u{FE0F}\u{20E3}]/u;
const gzip = (buffer) => zlib.gzipSync(buffer, { level: 9 }).length;

async function build() {
  await fsp.rm(OUT, { recursive: true, force: true });
  await fsp.mkdir(OUT, { recursive: true });

  const source = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');

  const remote = source.match(/(?:src|href)="https?:\/\/[^"]+"/g);
  if (remote) throw new Error(`the page loads remote assets: ${remote.join(', ')}`);
  const emoji = source.match(EMOJI);
  if (emoji) throw new Error(`the interface contains emoji: ${[...new Set(emoji)].join(' ')}`);

  const questions = (source.match(/class="question-card"/g) || []).length;
  if (questions !== 71) throw new Error(`expected 71 questions, found ${questions}`);

  const html = await minify(source, {
    collapseWhitespace: true,
    conservativeCollapse: true,
    removeComments: true,
    minifyCSS: true,
    removeRedundantAttributes: true,
    useShortDoctype: true,
  });

  for (const marker of ['question-card', 'answer-text', 'translation-text']) {
    const before = (source.match(new RegExp(marker, 'g')) || []).length;
    const after = (html.match(new RegExp(marker, 'g')) || []).length;
    if (before !== after) throw new Error(`minification lost ${before - after} "${marker}" blocks`);
  }

  await fsp.writeFile(path.join(OUT, 'index.html'), html);

  const sourceBytes = Buffer.byteLength(source);
  const builtBytes = Buffer.byteLength(html);
  const gz = gzip(fs.readFileSync(path.join(OUT, 'index.html')));
  console.log('file                        source      built      gzip');
  console.log(
    `${'index.html'.padEnd(26)} ${String(sourceBytes).padStart(9)}  ${String(builtBytes).padStart(9)}  ${String(gz).padStart(8)}`
  );
  const saved = Math.round((1 - builtBytes / sourceBytes) * 100);
  console.log(`\ntotal ${sourceBytes} -> ${builtBytes} bytes (${saved}% smaller), ${gz} bytes gzipped`);
  console.log(`${questions} questions, 2 chapters, no external requests`);
  console.log(`build written to ${path.relative(ROOT, OUT)}/`);
}

build().catch((error) => {
  console.error(error.message || error);
  process.exit(1);
});
