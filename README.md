# N2D — Medieval War Sandbox

A browser-based, single-player medieval campaign sandbox. Its focus is army management, real-time field battles, territorial conflict, and eventually sieges—not walking around town interiors. The setting is fictional but historically grounded, in pixel art.

## Run locally
```bash
npm install
npm run dev
```

## Current war prototype
- Strategic campaign map with named settlements and roads.
- Move an army host with WASD.
- Recruit militia, spearmen, and archers at settlements.
- Manage troop counts and recruitment costs in the army roster (R).
- Hostile army pursues the player; engage at close range with SPACE.
- Real-time field battles with commander movement/melee, friendly and enemy troop AI, ranged archers, casualties, victory rewards, and surviving troops returning to campaign.
- Entirely client-side; no backend.

## Controls
- Campaign: WASD move, R roster, hold 1/2/3 and press E at a settlement to recruit militia/spearmen/archers, SPACE engage a nearby hostile army.
- Battle: WASD move commander, SPACE melee attack. Troops fight automatically.

## Roadmap
1. Campaign war loop and troop recruitment (current foundation).
2. Multiple factions, roaming armies, war declarations, alliances, territory control, and supply.
3. Sieges: besieging armies, garrisons, siege duration, walls, gates, siege equipment, and assault battles.
4. Formations, command orders, morale, cavalry, ranged units, and battlefield terrain.
5. Save/load and richer procedural world generation.

Settlements are strategic map locations. Detailed walkable city scenes are intentionally not a priority.
