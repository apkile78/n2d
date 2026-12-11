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
- Player movement with WASD or arrow keys and terrain blocking
- Real-time melee combat against roaming bandits
- Coins earned from defeated bandits
- Named procedural settlements with villagers and an interaction prompt
- Settlement trading: buy rations and an arming sword
- A repeatable-feeling first quest step: accept a 3-bandit bounty and claim 30 coins
- Rations restore health; the arming sword increases melee damage
- Camera follow and pixel-crisp rendering
- ESC returns to the title screen

The settlement gameplay is an early foundation: shops, inventory, equipment, a single bounty, and basic villagers are implemented; deeper dialogue, more quest types, persistent saves, and faction simulation remain future work. The world generator is not the finished world simulation. Continents, rivers, biomes, settlements, roads, factions, and streaming chunks will be developed in later milestones.

## Project principles

- Every visual element belongs to the same pixel-art style.
- New world seeds produce reproducible geography.
- The game runs entirely in the browser and stores no required server-side state.
- Build real, expandable gameplay systems rather than static mockups.