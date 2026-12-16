# CLAUDE.md — AI agent context for Drive.Earth

Read this entire file before writing any code in this repo.

## What this project is

Drive.Earth is a browser-based, 1:1 scale Earth open-world game. The world is NOT stored anywhere — it is generated procedurally at runtime from open map data and streamed around the player. The planet-scale generation pipeline is the core of the project; every feature layers ON TOP of it.

## Stack (assumed — verify, then update this section if it differs)

- Client: three.js (WebGL2), plain JavaScript (ES modules) bundled with Vite, runs in the browser
- Map data: OpenFreeMap vector tiles (OpenMapTiles schema) — roads, buildings, water, railways, parks
- Terrain: Terrarium elevation tiles (AWS Registry of Open Data / Mapterhorn)
- Vehicle physics: Rapier (WASM) — the only pre-approved new dependency
- Hosting: GitHub Pages

If the code already in the repo differs from the above, the code wins: update this section to match reality first, do not guess.

## Architecture rules (non-negotiable)

1. **Never rewrite the world streaming or mesh generation** unless the task explicitly says so. New systems layer on top of the existing pipeline.
2. **Zero per-frame allocations.** Reuse `Vector3`/`Quaternion` scratch objects. No object churn in the render loop.
3. **Never block the main thread.** Tile parsing and mesh building happen off-thread; nothing new may stall streaming.
4. **Everything is data-driven.** Vehicle variants are config objects/files (mass, power, dimensions, grip). Zero hardcoded vehicle stats.
5. **New code lives in its own scoped folder** (e.g. `src/vehicles/`). Modular files, no megafiles.
6. **Ask before adding dependencies.** Rapier is pre-approved; anything else needs a human OK first.
7. **If existing code conflicts with a plan, STOP and ask.** Do not improvise a rewrite.

## Work discipline

Work milestones one at a time — they are tracked as GitHub issues (M0–M5). For each milestone:

1. **Before coding:** explore the repo, report a map of the existing systems (tile loader/streaming, mesh building, player controller, camera, input, main loop), and wait for the go-ahead.
2. **After coding:** report what changed, which files were touched, and how to test it in the browser.

## Attribution (legal requirement)

The world is built from OpenStreetMap data (ODbL). "© OpenStreetMap contributors" must stay visible in the game UI and in the README at all times. Terrarium/Mapterhorn, Microsoft Building Footprints and GeoNames also get credit. Never remove or hide attribution to shrink the HUD.

## Commands

- `npm install` — install dependencies
- `npm run dev` — dev server with hot reload
- `npm run build` — production build to `dist/` (deployed by `.github/workflows/deploy.yml` on push to `main`)
- No test runner yet.

## Code map (M0)

- `src/main.js` — renderer, scene, player controller (walk/fly), main loop.
- `src/geo.js` — Web Mercator helpers; world units are metres from a movable origin.
- `src/world/streamer.js` — decides which z14 tiles to load around the player, owns the worker pool, turns results into meshes.
- `src/world/tile.worker.js` — fetches a tile, builds roads/buildings/water/land as one vertex-coloured mesh buffer set.
- `src/world/mvt.js`, `src/world/earclip.js` — dependency-free vector tile decoder and polygon triangulation (holes ignored for now).
- Not built yet: terrain elevation, Microsoft footprints, GeoNames, origin re-basing for long trips.
