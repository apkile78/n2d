# N2D — Medieval Sandbox

A browser-based, single-player medieval sandbox with a consistent pixel-art presentation. The setting is fictional but historically grounded: no magic, monsters, or fantasy elements.

## Technology

- TypeScript
- Phaser 3
- Vite
- Client-side only; no game server or backend

## Run locally

```bash
npm install
npm run dev
```

Open the local URL printed by Vite.

## Current prototype

- Pixel-art title screen
- Seeded procedural landmass and terrain
- Grassland, forests, hills, mountains, shores, ocean, and seeded rivers
- Player movement with WASD or arrow keys
- Camera follow and pixel-crisp rendering
- ESC returns to the title screen

The world generator is an early foundation, not the finished world simulation. Continents, rivers, biomes, settlements, roads, factions, and streaming chunks will be developed in later milestones.

## Project principles

- Every visual element belongs to the same pixel-art style.
- New world seeds produce reproducible geography.
- The game runs entirely in the browser and stores no required server-side state.
- Build real, expandable gameplay systems rather than static mockups.