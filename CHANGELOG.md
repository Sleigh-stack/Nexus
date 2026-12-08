# Changelog

All notable changes to NEXUS are documented here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

## [0.1.0] — 2026-08-14

### Added

- `NexusCore`: multi-layer WebGL object (fBm-displaced shader sphere, wireframe cage, counter-rotating
  orbital rings, halo particle field) driven by application state.
- Cinematic boot sequence, skippable and remembered.
- Art-directed dashboard with a live instrument band fed by real store and sampling data.
- Camera-language view transitions across dashboard, projects, system, analytics and settings.
- AI console with streaming responses rendered as markdown.
- Provider abstraction with relay → direct → demo resolution and typed error kinds.
- Server-side AI relay and workspace endpoints: ping, chat, test, scan, structure, build.
- Project intelligence views backed by a real workspace scan.
- Command palette, hotkeys, toasts and a silent lifecycle sound bus.
- Versioned Zustand persistence with migration.
