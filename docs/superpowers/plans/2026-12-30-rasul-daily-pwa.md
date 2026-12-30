# «Сегодня» — Минималистичный PWA-трекер на день для Расула (Implementation Plan)

> **Execution mode:** Autonomous end-to-end execution per user brief.

**Goal:** Build and deploy a sleek, distraction-free, iPhone-first Russian daily task PWA («Сегодня») with catchy multi-tone notifications, tactile swipe gestures, offline Service Worker + IndexedDB sync, `.ics` native fallback, and a ready-to-deploy `/push-backend`.

**Architecture:** Static single-page PWA built with Vite + React 19 + TypeScript + Tailwind CSS v4, deployed with relative `./` paths for seamless GitHub Pages hosting. Tasks and settings persist in IndexedDB (shared between the UI and the custom Service Worker `sw.js`) with a synchronous `localStorage` mirror for zero-flicker startup. Background Web Push support lives in `/push-backend` (Cloudflare Worker with Cron Trigger + Web Crypto VAPID, plus a Node.js option).

**Tech Stack:** Vite 6, React 19, TypeScript 5, Tailwind CSS 4, Lucide React (minimal icons), Vitest, pure Node SDF PNG icon generator, native Service Worker + Web Push + IndexedDB, GitHub Actions Pages workflow.

## Global Constraints

- **Zero clutter:** Only «Сегодня». No folders, tags, nested lists, or monthly calendars.
- **Notifications pool:** At least 40–50 Russian templates (we ship 60: 20 `calm`, 20 `humor`, 20 `challenge`) with anti-repeat rotation and `{task}` substitution.
- **SW Notification spec:** `requireInteraction: true`, `vibrate: [200, 100, 200, 100, 300]`, actions `Сделал` (`done`) and `Через 15 мин` (`snooze15`).
- **iOS PWA behavior:** `apple-mobile-web-app-capable`, `black-translucent` status bar, `viewport-fit=cover`, safe-area insets for Dynamic Island & home indicator, 180×180 `apple-touch-icon.png`, 192×192 and 512×512 icons, first-run Safari iOS install & silent-vibration guide, `.ics` 1-tap fallback.
- **GitHub Pages compatibility:** All asset, manifest, icon, and Service Worker URLs work under both `/` and `/<repo>/` base paths.

## Design Plan (Two-Pass Critique)

### Pass 1: Token System & Layout
- **Color Palette (Obsidian & Signal Amber):**
  - `--bg-canvas`: `#08090C` (deep OLED obsidian-graphite)
  - `--bg-surface`: `#12141A` (elevated dock, bottom sheet, banners)
  - `--bg-raised`: `#1B1E27` (active states, chips, inputs)
  - `--border-hairline`: `#20242F` (whisper-thin 1px dividers)
  - `--ink-primary`: `#F4F5F8` (high-contrast crisp white)
  - `--ink-secondary`: `#888E9F` (quiet metadata & timestamps)
  - `--accent`: `#F5B000` (Signal Amber — single juicy accent, >10:1 contrast on `#08090C`)
  - `--danger`: `#E5484D` (destructive swipe action only)
- **Typography:**
  - Unified Cyrillic-first geometric sans: `Golos Text` (400, 500, 600, 700) with `-apple-system, BlinkMacSystemFont, sans-serif` fallback and `tabular-nums` for times and counters.
  - Clear scale: Date title `28px/700`, task title `17px/500`, time badge `13px/600`, hints `13px/400`.
  - No ALL-CAPS tracked eyebrows, no `A · B · C` middle-dot metadata, no `→` arrows on buttons.
- **Layout Concept (One-Handed iPhone Flow):**
  - Left-aligned editorial hierarchy on deep black canvas; borderless hairline-separated rows (intentionally rejecting Apple Reminders' boxed cards and iOS blue circles).
  - Top safe-area header: Today's date + quiet `выполнено из всего` fraction + settings icon button.
  - Signature element: Full-width precision Signal Amber progress track right under the header that fills smoothly with a subtle celebratory state when all tasks are closed.
  - Optional rollover banner if unfinished tasks exist from a previous day (`1-tap Перенести на сегодня`).
  - Scrollable task list: swipe right = complete, swipe left = `+15м` / `+30м` / `Удалить`, tap = inline compact tray (snooze, `.ics` export, focus timer, delete).
  - Fixed bottom quick-add dock above home indicator: single tap input + quick time chips (`+15м`, `+30м`, `+1ч`, `Вечером`, custom `HH:MM`).

```text
+----------------------------------+
| [Dynamic Island safe-area]       |
| 30 декабря               [⚙]    |
| вторник · 2 из 5                 |  <- Pass 2 fix: no middle dot! Separate weekday left, counter right.
| ████████████░░░░░░░░░░░░░░░░░░░░ |
|----------------------------------|
| [Перенести 2 со вчера] [Перенести]|
|----------------------------------|
| ( ) Позвонить тренеру      16:30 |
| -------------------------------- |
| ( ) Оплатить интернет      19:00 |
| -------------------------------- |
| (✓) Купить кофе           готово |
|                                  |
|----------------------------------|
| [ + Что сделать сегодня?   ] [+] |
| [Без времени][+15м][+30м][+1ч]   |
| [Home indicator safe-area]       |
+----------------------------------+
```

### Pass 2: Review Against Brief & Anti-Cliché Check
- Caught middle-dot `вторник · 2 из 5` in ASCII draft → **Changed** to weekday left-aligned under the date and crisp tabular counter `2 / 5` right-aligned above the progress track.
- Ensured we do NOT use identical rounded SaaS cards for every task — tasks live directly on `#08090C` separated by crisp `1px` hairlines so the screen feels calm, tactile, and immediately scannable in 1 second.
- Motion stays disciplined: spring completion strike-through + progress bar fill + haptic tap feedback; zero generic fade-up entrance spam.

## Review Focus (Edge Cases & Failure Modes)

1. **Midnight / multi-day rollover with mixed tasks:** Opening the app 3 days later must archive all previous completed tasks without duplicating them and surface only unfinished previous tasks in the rollover banner; tapping "Перенести на сегодня" updates their `dateKey` to today and clears stale overdue timestamps cleanly.
2. **Notification template anti-repeat & empty/long titles:** Calling the notification generator 25 times in a row in one tone must never emit the exact same template back-to-back and must always interpolate `{task}` (even if the task title contains `$` or special regex replacement characters like `$&`).
3. **ICS export validity for iOS Calendar:** Exporting a task with or without a specific time (and with commas, newlines, or Cyrillic characters) must produce valid RFC 5545 CRLF-delimited `.ics` with proper escaping and a `VALARM` trigger.
4. **GitHub Pages sub-path & offline SW caching:** Loading the built app from `/<repo>/` must resolve `manifest.webmanifest`, icons, hashed Vite assets, and `sw.js` with zero 404s, and SW precaching must handle hashed bundles automatically.
5. **Safari iOS without Notification API / non-standalone mode:** When `Notification` is undefined (iPhone Safari before Add to Home Screen), requesting permissions or clicking "Test notification" must never throw — instead it falls back gracefully to an in-app interactive toast preview + iOS install guide prompt.

---

## Tasks

### Task 1: Project Scaffold, Tooling & Procedural Icons
**Files:** `package.json`, `vite.config.ts`, `tsconfig.json`, `index.html`, `public/manifest.webmanifest`, `public/favicon.svg`, `scripts/generate-icons.mjs`, `public/icons/*.png`
- Initialize Vite + React + TypeScript + Tailwind CSS v4 + Vitest.
- Configure `base: './'` and a custom Vite plugin that emits `dist/precache-manifest.json` so `sw.js` precaches every built asset cleanly.
- Run `scripts/generate-icons.mjs` to produce anti-aliased `apple-touch-icon.png` (180), `icon-192.png`, `icon-512.png`, and `badge-72.png`.

### Task 2: Core Domain Modules & Unit Tests (TDD)
**Files:** `src/types.ts`, `src/lib/date.ts`, `src/lib/notifications.ts`, `src/lib/ics.ts`, `src/lib/rollover.ts`, `src/lib/storage.ts`, `src/lib/haptics.ts`, `src/lib/__tests__/*.test.ts`
- Implement 60 catchy Russian notification templates across 3 tones (`calm`, `humor`, `challenge`) with anti-repeat memory and safe string interpolation.
- Implement day rollover logic (archive completed previous-day tasks, stage unfinished ones for 1-tap carry-over).
- Implement RFC 5545 `.ics` generator with `VALARM` and Cyrillic support.
- Implement IndexedDB + `localStorage` dual persistence shared with `sw.js`.
- Write and run Vitest suites covering all core modules and Review Focus cases.

### Task 3: Minimalist iOS-First UI & Micro-Interactions
**Files:** `src/index.css`, `src/App.tsx`, `src/components/DayHeader.tsx`, `src/components/TaskRow.tsx`, `src/components/QuickAddDock.tsx`, `src/components/RolloverBanner.tsx`, `src/components/SettingsSheet.tsx`, `src/components/IosInstallGuide.tsx`, `src/components/FocusTimerPill.tsx`, `src/components/ToastBanner.tsx`
- Implement dark obsidian + Signal Amber UI, custom swipe gesture handling (pointer/touch with threshold + haptic snap), animated strike-through, inline task action tray (snooze +15/+30, `.ics`, focus timer, delete), settings sheet with tone switcher + instant notification preview, and auto-detected iPhone Safari first-launch guide.

### Task 4: Service Worker & `/push-backend`
**Files:** `public/sw.js`, `src/lib/swClient.ts`, `push-backend/worker.js`, `push-backend/wrangler.toml`, `push-backend/node-sender.mjs`, `push-backend/package.json`, `push-backend/README.md`
- Implement full offline Service Worker with precaching, network-first navigation fallback, `push` handler (`requireInteraction: true`, `vibrate: [200, 100, 200, 100, 300]`, actions `Сделал` & `Через 15 мин`), `notificationclick` IndexedDB mutations + `BroadcastChannel` sync.
- Build `/push-backend` with Cloudflare Worker + Cron Trigger (Web Crypto VAPID) + Node.js alternative + clear 2-step README.

### Task 5: Verification, Visual Inspection & GitHub Pages Automation
**Files:** `.gitignore`, `.github/workflows/deploy.yml`
- Run `npm test`, `npm run typecheck`, `npm run build`.
- Inspect generated PNG icons and live rendered app in headless/browser view (using preview server + browser subagent if helpful) to verify mobile iPhone layout, console cleanliness, manifest, and SW registration.
- Initialize Git, create `.github/workflows/deploy.yml`, make clean commits, and handle GitHub remote/Pages setup (or output exact copy-paste commands if `gh`/remote auth isn't available).
