<div align="center">

<img src="assets/banner.svg" alt="NEXUS — AI command center" width="100%">

**A command centre for models, projects and the machine they run on — cinematic on the surface, honest underneath.**

[![CI](https://github.com/Sleigh-stack/Nexus/actions/workflows/ci.yml/badge.svg)](https://github.com/Sleigh-stack/Nexus/actions/workflows/ci.yml)
[![License](https://img.shields.io/badge/license-not%20selected-6b7280.svg)](#license)
[![React](https://img.shields.io/badge/React-19-61dafb?logo=react&logoColor=white)](https://react.dev)
[![TypeScript](https://img.shields.io/badge/TypeScript-6-3178c6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Vite](https://img.shields.io/badge/Vite-8-646cff?logo=vite&logoColor=white)](https://vite.dev)
[![Three.js](https://img.shields.io/badge/three.js-R3F%209-000000?logo=three.js&logoColor=white)](https://threejs.org)
[![Tailwind](https://img.shields.io/badge/Tailwind-v4-38bdf8?logo=tailwindcss&logoColor=white)](https://tailwindcss.com)

</div>

---

## Overview

NEXUS is an AI workspace with a deliberately industrial interface: a shader-driven core that reacts to
application state, a camera-language navigation model, and a HUD built from telemetry rather than
decoration. Under the surface it is a real client — a streaming chat relay, a project scanner and a build
runner, all proxied through the dev server so that **API keys never reach the browser**.

The design brief was simple and strict: *make it look like the bridge of something expensive, but make every
number on screen come from somewhere.*

> **IMPORTANT**
> The relay endpoints live in `vite.config.ts` and run in the dev/preview server. They are a development
> facility, not a production backend — deploying NEXUS as a static bundle gives you the interface and the
> demo provider, not the relay.

---

## Table of contents

- [Features](#features)
- [Screenshots](#screenshots)
- [Architecture](#architecture)
- [Getting started](#getting-started)
- [Configuration](#configuration)
- [Usage](#usage)
- [AI provider model](#ai-provider-model)
- [Project structure](#project-structure)
- [Dependencies](#dependencies)
- [Contributing](#contributing)
- [Roadmap](#roadmap)
- [License](#license)

---

## Features

**The core**

- `NexusCore` — a multi-layer computational object: an fBm-displaced shader sphere over a bright inner
  heart, an enclosing wireframe cage, counter-rotating orbital rings with streaming motes, and a halo
  particle field.
- The machine reads application state — `IDLE → ONLINE → THINKING → PROCESSING → RESPONDING → FAULT` — and
  every transition changes rotation speed, field velocity, frame tint and glow colour.
- Pointer parallax drifts the camera and the particle field; all rigs respect reduced motion.

**The workspace**

- Cinematic boot sequence, skippable and remembered.
- Art-directed dashboard: an edge-to-edge hero, a hairline instrument band of real readouts
  (`CORE / QUERIES / UPTIME / FPS / NET / CORES`), live store activity and a single restrained accent.
- Camera-language navigation: each view enters from its own direction and depth.
- AI console transmissions: `REQUEST RECEIVED → ANALYZING → streaming response`.
- Analytics with `recharts`, markdown-transformed AI responses, command palette, hotkeys and toasts.
- A sound bus that emits lifecycle events and is a silent no-op by default — the experience is complete
  with audio off.

**The real data**

| Endpoint | Purpose |
|---|---|
| `/api/ai/ping` | Relay availability probe |
| `/api/ai/chat` | Streams chat completions; the key never leaves the server |
| `/api/ai/test` | Connection and latency test |
| `/api/workspace/overview` | Real project scan: files, languages, package, git, health |
| `/api/workspace/structure` | Capped project tree |
| `/api/workspace/build` | Runs the project build, streams output, reports the result |

---

## Screenshots

<div align="center">
<img src="assets/screenshots/dashboard.png" alt="NEXUS dashboard — the shader core in IDLE state with the instrument band and navigation" width="100%">
<sub>The dashboard: the NEXUS core, wired to live application state, with pointer parallax and the telemetry band beneath.</sub>
</div>

---

## Architecture

```mermaid
flowchart LR
  subgraph Client["Browser — React 19"]
    Shell["Shell<br/>Sidebar · TopBar · CommandPalette"]
    Views["Views<br/>Dashboard · Projects · System · Analytics · Settings"]
    Console["AI Console<br/>streaming renderer"]
    Core["NexusCore<br/>shader sphere + rings + particles"]
    Store[("Zustand store<br/>versioned persistence")]
    Sound["lib/sound.ts<br/>lifecycle event bus"]
  end

  subgraph AI["Provider abstraction — src/ai"]
    ClientAI["client.ts<br/>route resolution"]
    Prov["providers.ts<br/>streaming + demo"]
    Types["types.ts<br/>typed errors"]
    Config["config.ts<br/>env + persistence"]
  end

  subgraph Server["Dev/preview server — vite.config.ts"]
    Relay["/api/ai/*<br/>holds the key"]
    Workspace["/api/workspace/*<br/>scan · structure · build"]
  end

  Shell --> Views
  Views --> Store
  Views --> Core
  Console --> ClientAI
  Core --> Store
  Store --> Sound
  ClientAI --> Prov
  ClientAI --> Config
  Prov --> Types
  ClientAI -->|relay| Relay
  ClientAI -->|direct| External["OpenAI-compatible endpoint"]
  ClientAI -->|offline| Prov
  Views --> Workspace
```

**Route resolution order:** the client tries the server relay first (key on the server), then a
user-configured direct key from local storage, then the labelled demo provider. Every failure is typed —
`timeout`, `rate_limit`, `invalid_model`, `provider_unavailable`, `network`, `malformed_response`,
`empty_response`, `auth`, `aborted` — so the UI can explain what actually happened.

---

## Getting started

### Requirements

| Requirement | Version |
|---|---|
| Node.js | 20 LTS or newer |
| npm | 10 or newer |
| GPU | Hardware acceleration recommended for the WebGL core (falls back gracefully) |

### Install and run

```bash
git clone https://github.com/Sleigh-stack/Nexus.git
cd Nexus
npm ci
cp .env.example .env       # optional: configure the relay
npm run dev                # dev server + the NEXUS API layer
```

### Verify

```bash
npm run build      # tsc -b && vite build → dist/
npm run lint       # oxlint
npm run preview    # serve the production build
```

---

## Configuration

Copy `.env.example` to `.env`. The relay reads these **server-side only**:

| Variable | Default in example | Meaning |
|---|---|---|
| `NEXUS_AI_PROVIDER` | `openrouter` | `openai`, `openrouter` or `local` |
| `NEXUS_AI_BASE_URL` | `https://openrouter.ai/api/v1` | Any OpenAI-compatible chat completions endpoint |
| `NEXUS_AI_API_KEY` | *(empty)* | Held by the relay; never serialised into the client |
| `NEXUS_AI_MODEL` | `deepseek/deepseek-chat` | Default model for the relay |

> **CAUTION**
> `VITE_NEXUS_AI_*` variables are compiled into the browser bundle. A key placed there is public the moment
> you deploy. Use them only for the `demo` provider or a local endpoint you control.

Without any configuration NEXUS starts in demo mode: replies are clearly labelled as simulated, and the
interface, workspace scan and system views all work normally.

---

## Usage

| Keys | Action |
|---|---|
| `Ctrl` / `⌘` + `K` | Command palette |
| `G` then `D` `P` `S` `A` | Jump to dashboard, projects, system, analytics |
| `Esc` | Close overlay / collapse console |

A short tour:

1. Watch the boot sequence, then land on the dashboard and note the instrument band: those values come from
   the store and a live sampling loop, not from placeholders.
2. Open **Projects** — the workspace endpoints scan the actual repository you are running.
3. Run a build from **System** and watch the streamed output.
4. Ask the console a question in demo mode, then configure the relay and ask again: the same UI renders
   either path, and the demo provider never pretends to be live.

---

## AI provider model

```
src/ai/
├── types.ts       # provider interface, config, typed errors
├── providers.ts   # streaming implementation (browser + Node) and the demo provider
├── client.ts      # relay → direct → demo resolution
└── config.ts      # persisted config with env fallbacks
```

- **relay** — the server owns the key; this is the supported path.
- **direct** — a key the user supplies and stores locally; clearly labelled in settings.
- **demo** — no network at all; replies are marked as simulated.

---

## Project structure

```
Nexus/
├── assets/
│   ├── banner.svg
│   └── screenshots/
├── public/
│   ├── favicon.svg
│   └── icons.svg
├── src/
│   ├── ai/                 # provider abstraction, relay client, config
│   ├── components/
│   │   ├── three/          # NexusCore, NeuralCore, ParticleField, SystemVisualization
│   │   ├── ui/             # buttons, cards, dialog, tabs, tooltip, motion primitives
│   │   └── *.tsx           # dashboard, projects, system, analytics, console, shell
│   ├── hooks/              # hotkeys, system snapshot
│   ├── lib/                # workspace client, metrics, telemetry, sound, utils
│   ├── store/              # versioned Zustand store with migration
│   ├── types/
│   ├── App.tsx
│   ├── index.css           # Tailwind v4 tokens
│   └── main.tsx
├── .env.example
├── .oxlintrc.json
├── package.json
├── tailwind.config.ts
├── tsconfig.json
└── vite.config.ts          # app config + the NEXUS API layer
```

---

## Dependencies

**Runtime** — `react` 19, `react-dom` 19, `three` + `@react-three/fiber` + `@react-three/drei`,
`framer-motion` 13, `zustand` 5, `recharts` 3, `react-markdown` + `remark-gfm` + `rehype-highlight`,
Radix UI primitives (dialog, dropdown, scroll area, switch, tabs, tooltip), `lucide-react`, `clsx`,
`tailwind-merge`, `@fontsource` Space Grotesk and JetBrains Mono.

**Build** — `vite` 8, `typescript` 6, `tailwindcss` 4 (`@tailwindcss/postcss`), `oxlint`.

---

## Contributing

Read [`CONTRIBUTING.md`](CONTRIBUTING.md). The two rules that matter most: `npm run build` and
`npm run lint` must pass, and any new 3D rig needs a reduced-motion guard.

> **WARNING**
> The interface is dense on purpose. Adding a card is easy; adding a *readout* requires a real data source.
> Do not invent metrics — an empty slot is better than a fabricated number.

---

## Roadmap

- [ ] Persistent workspace index with incremental rescans
- [ ] Multi-provider comparison view (same prompt, several models, side by side)
- [ ] Command palette actions for build, test and scan
- [ ] Optional packaged Node server so the relay can ship beyond the dev server
- [ ] Session export as a transcript with timing metadata

---

## License

No license has been selected for this repository, so all rights are reserved. Open an issue if you need a
specific license for reuse.

---

<div align="center">
<sub>Interface by hand. Numbers from real sources. Keys stay on the server.</sub>
</div>
