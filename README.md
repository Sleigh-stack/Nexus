# NEXUS — AI Command Center

An industrial, futuristic AI command center — a functional personal AI operating system with a cinematic, film-grade interface.

## Cinematic system

- **Boot sequence** — a short staged system boot on first launch (motes → telemetry → scanline → core activation → NEXUS display → `INITIALIZING → SYNCHRONIZING → ONLINE`). Skippable (click/key) and remembered, so it never replays. Reduced-motion users get a calm quick entrance.
- **NEXUS Core machine** (`NexusCore`) — a multi-layer computational object: fbm-displaced shader sphere over a bright inner energy heart, an enclosing wireframe geometric cage, counter-rotating orbital rings with streaming data motes, and an ambient rotating halo particle field. The whole machine reacts to application state: `IDLE → ONLINE → THINKING → PROCESSING → RESPONDING → FAULT` each shift speeds the rotation, accelerates the field, re-tints the frame, and re-colors the glow. Camera drifts slowly with pointer parallax.
- **Art-directed Dashboard** — edge-to-edge cinematic hero (no card frame), a hairline-divided instrument band of real system readouts (`CORE / QUERIES / UPTIME / FPS / NET / CORES`), real store activity events, and a single restrained accent color instead of a per-card rainbow.
- **Camera-language navigation** — every view enters from its own direction/depth (Dashboard pulls in toward the core, Projects slides laterally, System dives deeper, Analytics rises through data layers, Settings resolves architecturally).
- **Environment** — fixed grid field + vignette + cursor-glow light behind all content; the particle field drifts with pointer parallax.
- **AI Console transmissions** — `REQUEST RECEIVED` → `ANALYZING` → streaming response, with a live shader core in the header.
- **HUD language** — corner brackets, mono telemetry annotations (`CORE STATUS`, `LATENCY`, `UPTIME`, `NODES`), system IDs, status pulses.
- **Motion system** — fast spring interactions, medium card/nav transitions, slow cinematic reveals; `MotionConfig reducedMotion="user"` plus explicit reduced-motion guards in all 3D rigs.
- **Audio-ready** — `src/lib/sound.ts` emits lifecycle events (`boot-start`, `navigate`, `command`, `ai-request`, `ai-token`, `ai-complete`, `ai-error`…) with a silent no-op bus; the experience is complete with audio off.

## Stack

- **Vite 8 + React 19 + TypeScript**
- **Zustand** (state + localStorage persistence, versioned with migration)
- **Tailwind CSS v4** (custom `@utility` design tokens, dark/light themes)
- **Framer Motion** (transitions), **three / R3F** (3D topology), **recharts** (analytics)
- **react-markdown + remark-gfm + rehype-highlight** (AI response rendering)
- **oxlint** (lint)

## Running

```bash
npm install
npm run dev        # dev server (includes the NEXUS server-side API)
npm run build
npm run lint
```

The dev/preview server exposes a **server-side API layer** (see `vite.config.ts`):

| Endpoint | Purpose |
| --- | --- |
| `/api/ai/ping` | Relay availability probe (configured via server env only) |
| `/api/ai/chat` | Streams chat completions — API key never leaves the server |
| `/api/ai/test` | Connection + latency test through the relay |
| `/api/workspace/overview` | Real project scan: files, languages, package, git, health |
| `/api/workspace/structure` | Capped project tree |
| `/api/workspace/build` | Runs `npm run build`, streams output, reports result |

## AI Provider Architecture

`src/ai/` — provider abstraction with four kinds: **demo**, **openai**, **openrouter**, **local** (all OpenAI-compatible).

- `types.ts` — provider interface, config, typed errors (`timeout`, `rate_limit`, `invalid_model`, `provider_unavailable`, `network`, `malformed_response`, `empty_response`, `auth`, `aborted`).
- `providers.ts` — streaming implementation (browser + Node shared), demo provider with labeled simulated replies.
- `client.ts` — route resolution: **relay** (server holds the key) → **direct** (user-configured key in localStorage) → **demo** (no network).
- `config.ts` — config persistence + env fallbacks (`VITE_NEXUS_AI_*`).

### Keys never leak

- Frontend code contains no API keys.
- The **preferred path** is the server relay: set these in the server environment and keys stay server-side:

```bash
NEXUS_AI_PROVIDER=openrouter   # openai | openrouter | local
NEXUS_AI_BASE_URL=https://openrouter.ai/api/v1
NEXUS_AI_API_KEY=sk-...
NEXUS_AI_MODEL=deepseek/deepseek-chat
```

- Users may also configure a provider in **Settings → AI Engine** (base URL + key stored in the browser, never logged or displayed, masked in the UI).

## Features

- **AI Console** (`⌘3`) — streaming chat with markdown, syntax-highlighted copyable code, thinking/streaming states, regenerate, stop, clear, export, conversation history, timestamps, model indicator.
- **Command system** (`⌘K`) — `/ask`, `/analyze`, `/projects`, `/system`, `/activity`, `/analytics`, `/settings`, `/model`, `/clear`, `/help`, plus natural-language routing ("show system status" → System view). Unmatched text goes to the AI core.
- **Workspace intelligence** (Projects) — real scan of the project on disk: file counts, language breakdown, dependencies, package info, git status, recent files, health score, and a real `npm run build` runner with streamed output.
- **Activity engine** — events are generated by real NEXUS actions (AI requests, scans, builds, commands, connection tests, errors) with `timestamp / type / status / description`.
- **Persistence** — theme, settings, AI config, conversations, activity history, system log, active view and developer mode survive reloads (localStorage, versioned + migrated).
- **Real system status** (System view) — browser APIs where they exist (memory, network, cores, GPU renderer, viewport, page-load timings, session uptime, FPS). Metrics without an API are explicitly labeled `SIMULATED` or `UNAVAILABLE` — nothing is fabricated.
- **Model control** (Settings) — provider, base URL, API key (masked), model, temperature, connection test with latency + status (`● CONNECTED` / `✕ FAILED`).
- **Industrial system log** (System view) — `[HH:MM:SS] [LEVEL] [SOURCE] message` console with scanline animation, level filtering, pause, clear.
- **Error handling** — every failure mode renders inline with a technical code and a retry path; the UI never crashes.

## Hotkeys

`⌘1-7` views • `⌘K` palette • `⌘,` settings • `⌘⇧T` theme • `⌘⇧R` AI console
