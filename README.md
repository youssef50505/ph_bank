<div align="center">

# Physics Question Bank · Grade 11, Second Term

[![CI](https://github.com/youssef50505/ph_bank/actions/workflows/ci.yml/badge.svg)](https://github.com/youssef50505/ph_bank/actions/workflows/ci.yml)

**Seventy-one questions on electricity with the answer under each one, and an Arabic translation beside most of them. One HTML file, no dependencies.**

[![License: MIT](https://img.shields.io/badge/license-MIT-green.svg)](LICENSE)

</div>

## What is this?

A study sheet for the Grade 11 physics curriculum, second term 2026, covering two chapters:

- **Static Electricity** · electric charge, Coulomb's law, electric field, potential, capacitors
- **Dynamic Electricity** · current, resistance, Ohm's law, series and parallel circuits, power

Every question carries its answer, and 46 of them also carry an Arabic translation. There is no JavaScript, no font download and no external request: the page is one file with its CSS inline, so it opens from a USB stick, a phone, or any static host.

## Screenshots

<img src="docs/screenshots/home.png" alt="Physics Question Bank: the Static Electricity chapter with a question, its answer and the Arabic translation" width="860">

*Desktop at 1350x900: the Static Electricity chapter, every answer followed by its Arabic translation.*

<img src="docs/screenshots/mobile.png" alt="The same page on a phone" width="280">

*Mobile at 390x844: the same questions, with no horizontal scrolling.*

## Running it

```bash
npm install     # once, for the build tool only
npm run serve   # builds dist/ and serves it on http://localhost:8080
```

## Production

```bash
npm ci
npm run build          # writes dist/
PORT=8080 npm start    # serves dist/ with gzip, ETag and /healthz
curl -s localhost:8080/healthz   # {"status":"ok","uptime":1}
```

The build minifies the page with html-minifier-terser (inline CSS included) and refuses to ship if the question count is not 71, if any marker class went missing during minification, if the page asks for a remote asset, or if an emoji appears in the interface. The source file is never rewritten.

Current build:

| File | Before | After | Gzip |
|---|---|---|---|
| `index.html` | 63,238 | 41,868 | 6,251 |

That is 34% smaller than the source, and 6.1 KB over the wire.

### Docker

```bash
docker build -t physics-bank .
docker run --rm -p 8080:8080 physics-bank
```

Multi-stage: `node:22-alpine` builds, `nginx:1.27-alpine` serves, with a `HEALTHCHECK` on `/healthz`.

### Settings

| Variable | Default | Use |
|---|---|---|
| `PORT` | `8080` | Listen port (also the nginx port in the image) |
| `HOST` | `0.0.0.0` | Bind address |

Copy `.env.example` to `.env`. It lists variable names only, no values.

## Tests

```bash
npm test
```

12 tests over the build and the server: 71 questions, 71 answers and 46 translations surviving minification, both chapter headings and the title intact, the page loading nothing from outside, no emoji, the built file at least 20% smaller with comments stripped and the Arabic text intact, and a server that answers `/healthz`, gzips the page, revalidates with `If-None-Match`, and rejects unknown paths and non-read methods.

## Structure

```
index.html        the whole page: markup and inline CSS
build.mjs         minify into dist/ with the checks above
server.mjs        production static server with gzip, ETag and /healthz
nginx.conf        nginx config for the image
tests/            build and server tests
docs/screenshots/ the images above
```

## Editing

Edit `index.html` directly, then:

```bash
npm run build
```

A new question is a `.question-card` block with a `.question-header`, an `.answer-section`, and optionally a `.translation-section`. If the number of questions changes, update the check in `build.mjs` (it expects 71).

## License

MIT, see [LICENSE](LICENSE).

Author: Youssef Hassan.
