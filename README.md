# Portfolio · Angel Zapata

Ops Engineering Associate at BBVA Perú and creator of Blake, Flux and Orion Language.

**Live:** https://angelzapata.dev

The portfolio comes in two versions that read the same content:

| Route | What it is |
| --- | --- |
| `/` | **The 3D world**: a night valley you explore with a robot. Each mountain is a project or a chapter of my career, and Orion is the highest peak at the end |
| `/simple` | **The simple site**: the same content as a classic single-page portfolio, quick to scan |

Both are bilingual (English / Spanish). The language follows the browser on the
first visit and is remembered after the visitor switches it. The CV can be
downloaded from either version (`public/cv/`).

## The 3D world

A low-poly valley built with React Three Fiber, where the visitor walks a lit
path between the mountains. It is meant to be explored, not read top to bottom:

- **Zones:** every mountain has a holographic barrier and a terminal with its
  content: experience, education, each project and a working contact form.
  Opening a terminal lights that zone's constellation and its summit lighthouse.
- **Side trails:** gravel trails light up the first time you step on them and lead to:
  - a **data lake** with my numbers
  - an **AI core** that lights up as you visit more zones
  - a **football pitch**
  - a **rover track** with a lap timer
  - a **lookout** over the valley
  - a **commits garden**: a year of my real GitHub contributions as glowing blocks
- **Three explorers:** a robot, a rover and a drone. The drone unlocks when you
  find all 10 data fragments hidden around the valley.
- **Life:** robot NPCs that walk, chat and wave, a fleet of drones, fireflies,
  shooting stars and a day/night toggle.
- **Sound:** sound effects are synthesised in the browser, and the robot guide's
  voice lines are pre-generated clips with subtitles.

**Controls:** WASD or arrows to move, Shift to run, Space to jump, drag to look
around, `E` to open a terminal, `M` for the map. When flying the drone, Space goes up
and Shift goes down. On phones, an on-screen joystick replaces the keyboard.

Quality adapts to the device: post-processing, grass density and the extra
NPCs drop on slower hardware. Without WebGL, `/` offers a link to the simple site.

## The simple site

A single-page React site built around the questions someone asks when deciding
whether to keep reading: what I have built, where I have worked, what I work
with, and how to reach me.

| Section | What it shows | Component |
| --- | --- | --- |
| Home | Intro, current roles, key numbers, journey timeline and flagship projects | `src/components/HeroSection.tsx` |
| Skills | Technical and soft skills | `src/components/Habilities.tsx` |
| Experience | A timeline of parallel tracks plus tabs per role (BBVA and open source) | `src/components/Experience.tsx` |
| Projects | Filterable project cards with previews, a detail view and Product Hunt badges | `src/components/Projects.tsx` |
| Education | Degree and certifications | `src/components/Study.tsx` |
| Contact | Contact form | `src/components/Contact.tsx` |

The contact form (here and in the 3D world) is not a `mailto:` link. It posts to
a small Express server (`server.js`) that sends the message through Nodemailer,
so the address never ships in the client bundle and bots cannot scrape it.

## Featured work

- **[Blake](https://blake.fluxtechsoft.com/)**: a Windows desktop app written in
  Rust that opens, cleans, compares and charts files with millions of rows on
  your own computer, then returns the result as Excel. No telemetry.
- **[Orion Language](https://github.com/angeldevmobile/Orion)**: a programming
  language for backend work, automation and high-performance computing (HPC),
  written in Rust end to end. Three execution backends share one frontend: a
  bytecode VM, a Cranelift JIT and AOT compilation to a native binary. Its
  columnar data engine loads and aggregates 500k CSV rows about 2× faster than
  Python's `csv` module (about 6× with the binary `.odf` format). Ships as a
  single executable with 58 standard library modules, a VS Code extension and a
  browser playground. [Docs and playground](https://docs-orion.onrender.com).
- **[Flux](https://fluxapi.dev/)**: an open-source desktop API client built with
  Tauri and Rust. HTTP, WebSocket, SSE, gRPC and GraphQL in one app, with
  AI-generated tests, in under 30 MB of RAM.
- **[Seam](https://github.com/angeldevmobile/Seam)**: one schema file that
  Python, Node and the browser agree on. Published on crates.io, PyPI and npm.

Orion, Flux and Seam launched on Product Hunt:
[Orion](https://www.producthunt.com/products/orion-language) ·
[Flux](https://www.producthunt.com/products/flux-modern-api-client) ·
[Seam](https://www.producthunt.com/products/seam-4).

## Stack

| Part | Tools |
| --- | --- |
| Site | Vite · React 19 · TypeScript · React Router · Tailwind CSS · Motion |
| 3D world | three.js · React Three Fiber · drei · Rapier physics · ecctrl · postprocessing · zustand · Howler |
| Server | Express · Nodemailer · express-rate-limit |

## Project layout

| Folder | What it holds |
| --- | --- |
| `src/data/` | All the content, in both languages, shared by both versions |
| `src/i18n/` | Interface text and the language switch |
| `src/components/` | The simple site, plus the world's loading screen |
| `src/world/` | The 3D world: scene, explorers, terrain, zones and props |
| `src/world/lib/` | Pure geometry and maths (terrain height, trails, clearings) with no three.js, so physics and rendering agree |
| `scripts/` | Offline scripts that refresh generated data (see below) |
| `server.js` | Serves the build and the contact endpoint |

## Running it locally

Requires Node 22 (pinned in `engines`, which Render also reads).

```bash
npm install
npm run dev          # http://localhost:3000, with the 3D world on
```

`/api` requests from the dev server are proxied to the Express server on port 3001.

The contact form also needs the server. It reads `EMAIL_USER`, `EMAIL_PASS`
and `PORT` from the environment. Locally, copy the template, fill it in, and
start the server with `dotenv` preloaded so it picks up the file:

```bash
cp .env.example .env
node -r dotenv/config server.js    # API on http://localhost:3001
```

`EMAIL_PASS` is an **app password**, not your account password. Gmail and most
providers require one for SMTP and let you revoke it on its own, without
touching the account.

`.env` and `.env.local` are gitignored. Do not commit them.

## Refreshing generated data

Two parts of the world are generated offline and committed, so the site never
calls an outside API at runtime:

```bash
node scripts/fetch-contributions.mjs     # commits garden: reads the public GitHub contributions calendar
node scripts/generate-voice.mjs          # robot guide's voice: only lines that are missing
```

- **Commits garden:** run `fetch-contributions.mjs` before a deploy to bring the
  garden up to date. It needs no token.
- **Voice lines:** `generate-voice.mjs` uses Gemini TTS and reads
  `GEMINI_API_KEY` from `.env.local`.
  - The text of each line lives in `src/world/audio/voiceLines.json`.
  - The clips go to `public/voice/`.
  - Run the script with `--force` to regenerate every line, or with
    `--only=<id>` for a single one.

## Building and deploying

```bash
npm run build        # type-checks, then outputs to build/
node server.js       # serves build/ and exposes POST /api/send-email
```

The same Express process serves the static build and the API, so the deploy is
one service instead of two. It runs on Render as a Node **Web Service**:

- **Build command:** `npm install && npm run build`
- **Start command:** `node server.js`
- **Environment variables:** `EMAIL_USER`, `EMAIL_PASS` and `VITE_WORLD=on`

Render auto-deploys on every push to `main`.

The 3D world is behind a flag. It is always on in `npm run dev`, and in a
production build only when `VITE_WORLD=on` is set. Without the flag, `/` shows
the simple site.

The catch-all route in `server.js` returns `index.html` for any path without a
file extension, so reloading `/simple` works with no extra rewrite rule.

## Editing content

Content lives in `src/data/`, apart from the components, so the simple site
and the 3D world read the same source. Every visible text is written in both
languages as `{ en: "…", es: "…" }`:

| To change | Edit |
| --- | --- |
| A project, its screenshots, links or Product Hunt badge | `src/data/projects.ts` |
| A role, its dates or achievements | `src/data/experience.ts` |
| Skills, soft skills and interests | `src/data/skills.ts` |
| Degree and certifications | `src/data/education.ts` |
| Hero text, journey timeline, key numbers, flagship cards, footer links | `src/data/profile.ts` |
| Buttons, titles and other interface text (both versions) | `src/i18n/ui.ts` |
| Where each mountain stands in the world | `src/world/zones.ts` |

`ui.ts` types the Spanish strings against the English ones, so a missing
translation fails the build.

The projects grid has three columns (`md` = 1, `lg` = 2, `xl` = 3). Keep each
row of `projects` adding up to three so the "All" view has no gaps.

Experience dates use `YYYY-MM` (or just `YYYY` when the month doesn't matter).
Durations such as "1 yr 11 mos" and the timeline bars are computed from them,
so a role with no `end` keeps growing on its own.

Project screenshots go in `src/assets/projects/`. The portfolio's own preview
is `src/assets/web.png`. The downloadable CV is `public/cv/CV_Gabriel_Zapata.pdf`.
