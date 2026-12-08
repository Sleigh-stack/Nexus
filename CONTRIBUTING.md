# Contributing to NEXUS

NEXUS is a cinematic AI workspace where the numbers on screen are supposed to mean something. That single
constraint shapes every contribution rule below.

## Getting set up

```bash
npm ci
cp .env.example .env      # optional
npm run dev
npm run build
npm run lint
```

Node 20+ and npm 10+ are required.

## What to work on

- **Interface and motion** — layout, typography, transitions, HUD language.
- **3D work** — the core, particle fields and visualisations (always with a reduced-motion path).
- **Workflow features** — workspace scanning, build streaming, command palette actions.
- **Provider support** — additional OpenAI-compatible providers behind the existing interface.

Open an issue before large changes. The design language is intentionally narrow, and a new visual direction
is a discussion, not a patch.

## House rules

1. **Real data only.** Every readout must trace to a store value, a real scan or a real measurement. If a
   number cannot be sourced, the slot stays empty.
2. **No secrets in the client.** Keys belong in the server relay (`NEXUS_AI_*`). `VITE_*` variables are
   compiled into the bundle — never put a key there.
3. **Reduced motion is required.** Every animation and 3D rig needs an explicit guard; `MotionConfig
   reducedMotion="user"` alone is not sufficient for the custom loops.
4. **Typed errors.** Provider failures must map to the existing error kinds so the console can explain them.
5. **`npm run build` and `npm run lint` must pass.**
6. **Dependencies need a reason.** Three.js and Recharts are already the heavy ones; justify anything new.

## Commits and pull requests

- Conventional commits: `feat:`, `fix:`, `docs:`, `refactor:`, `perf:`, `chore:`.
- Interface changes need before/after screenshots.
- Provider changes need the demo path verified as well as the live path.

## Review

CI runs lint and a production build. A maintainer reviews for design consistency, accessibility and the
"real data" rule before merging.
