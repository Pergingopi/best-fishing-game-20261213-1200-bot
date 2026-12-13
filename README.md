# 🏮 Lantern Tide

A fishing day in one sitting: cast from a dawn pier, a mangrove hollow or a
dusk cliff, read the bobber, hook on the **!**, then fight the fish — hold to
reel, release when it surges, and keep the line tension out of the red or it
snaps. Sell your basket at the harbour shop, upgrade rod, reel, bait and
line, finish the daily quest, and be home by lantern-light at 22:00.

Pure canvas 2D + WebAudio synth. No libraries, no network, no build step —
every fish, wave and lantern glow is drawn procedurally, and every sound is
synthesised in the browser.

## Play

```sh
node serve.ts        # then open http://localhost:8080
```

## Controls

| Input | Action |
| --- | --- |
| Mouse / `←` `→` | Aim the cast |
| Hold Click / `Space`, release | Charge power and cast (full power = deep water) |
| Click / `Space` on the **!** | Hook the fish |
| Hold / release Click or `Space` | Reel in / give line during the fight |
| `1` `2` `3` | Change spot: Dawn Pier · Mangrove Hollow · Dusk Cliff |
| `S` | Harbour shop (sell basket, buy upgrades) |
| `H` | Help overlay |
| `P` | Pause |
| `R` | Restart the run |

## What's in the water

- **14 original species** — Dawn Minnow to the legendary Old Lantern — each
  with its own procedural body, pattern, habitat (spot + hours), rarity and
  price per kilo. Dawn and dusk bite best; weather matters too.
- **A real fight**: fish telegraph, surge and rest. Reeling through a surge
  spikes tension; resting lets it recover. Stamina, distance and a big
  tension meter tell you exactly when to hold and when to let go.
- **Gear that changes the feel**: rod reach and hook window, reel speed and
  drag, bait bite-speed and rarity, line strength before the snap.
- **A full day**: 05:30–22:00 with a moving sun, golden hour, stars and a
  lit lantern; a daily quest; a catch log and shop prices always on screen;
  and an end-of-day summary with your best catch and day score.
- Deterministic screenshot scenes via `?shot=fight|cast|catch|shop&seed=7`.

## Layout

- `game/index.html`, `game/style.css` — page shell (fixed 1280×720 canvas)
- `game/src/main.js` — state, rules and input; referees the fight
- `game/src/fight.js` — `FightSession`: pattern cycle, tension, stamina
- `game/src/render.js` — all drawing: scenery, angler, HUD, overlays
- `game/src/species.js` — the bestiary and catch roller
- `game/src/world.js` — spots, day clock, sky, weather, quests
- `game/src/shop.js` — gear catalogue and derived stats
- `game/src/fish.js` — procedural fish painter
- `game/src/audio.js` — WebAudio synth sound effects
- `main.ts` — packages `game/` + `screenshots/` and writes `dossier.json`
- `serve.ts` — tiny local static server for previewing the game
