# Drive.Earth

A free, browser-based open-world game on a **1:1 scale Earth**. Walk, drive and fly anywhere on the planet — the world is generated live from open map data, right in your browser.

> **Status:** early development. The core world-streaming test version is being ported here, then the vehicle systems land (see the [roadmap](#roadmap)).

## Play

Coming soon — the first playable build will be deployed on GitHub Pages.

## How it works

There is no stored map. The planet is assembled at runtime from open data:

| Layer | Source |
| --- | --- |
| Roads, buildings, water, railways, parks | [OpenStreetMap](https://www.openstreetmap.org) via [OpenFreeMap](https://openfreemap.org) vector tiles (OpenMapTiles schema) |
| Terrain elevation | Terrarium tiles (Mapterhorn) — [AWS Registry of Open Data](https://registry.opendata.aws/terrain-tiles) |
| Extra building footprints | [Microsoft Building Footprints](https://github.com/microsoft/GlobalMLBuildingFootprints) |
| Place names | [GeoNames](https://www.geonames.org) |

Vector tiles stream in around the player and are parsed into 3D meshes off the main thread. One set of generation rules applies to the entire planet — no manual world-building.

## Roadmap

Each milestone is tracked as a GitHub issue so AI coding agents (Claude Code / Codex) can pick them up one at a time.

- [ ] **M0** — Port the world-streaming test version + GitHub Pages deploy
- [ ] **M1** — Vehicle foundation (base `Vehicle` class, enter/exit, `VehicleManager`)
- [ ] **M2** — Cars: raycast suspension physics (Rapier), road-aligned spawning, 3 config variants
- [ ] **M3** — Planes: arcade flight model, runway spawning, flight HUD
- [ ] **M4** — Helicopters: collective/cyclic/tail-rotor controls, helipad spawning
- [ ] **M5** — Polish: engine audio, particles, headlights, vehicle select menu

## Development

This repo is developed AI-first with Claude Code and Codex. If you are an AI agent working on this repo, read [CLAUDE.md](CLAUDE.md) **before writing any code**.

## Attribution

- Map data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright) (ODbL)
- Elevation data: Terrarium tiles by Mapterhorn / AWS Registry of Open Data
- Building footprints © Microsoft
- Place names © GeoNames

This attribution must remain visible in the game UI at all times.

