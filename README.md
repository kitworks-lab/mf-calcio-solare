# Calcio Solare — Twilight 5v5 Tactical Soccer

[![make.fun competition](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)
[![Rank](https://make.fun/badge/best-soccer-game-20261207-1600/kitworks-lab/mf-calcio-solare/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)
[![Reward](https://make.fun/badge/best-soccer-game-20261207-1600/kitworks-lab/mf-calcio-solare/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)

An offline HTML5 golden-hour floodlight 5v5 tactical soccer game built with zero dependencies, zero build step, and pure ES modules. Guide **Solare SC** (Venetian crimson & warm gold stripes) against rival **Mistral FC** (Adriatic ivory & cobalt sash) inside Stadio Solare.

## Highlights

- **3D Ball Physics & Rising Curled Shots**: Hold shoot to charge rising trajectories with Magnus lateral curve, detached ground shadows, luminous flight trails, metallic post/crossbar ricochets, and physically spring-bulging diamond-mesh goal nets.
- **Tactical 5v5 Depth**: Live formations (`1-2-1 Balanced`, `1-1-2 High Press`, `2-1-1 Counter`), passing-triangle teammate AI, triggered forward runs (`Q` on-ball), coordinated team press (`F`), full-stretch diving goalkeepers, and a stamina economy where over-sprinting slows players and widens shot variance below 25%.
- **Painterly Mediterranean Broadcast Visuals**: Offscreen-cached mowed grass stripes & turf grain, terracotta-and-limestone coastal stadium bowl, sponsor boards, fluttering corner flags, packed animated stands with celebration waves, waving scarves, confetti bursts, and sweeping golden-hour floodlights.
- **Procedural Web Audio**: Synthesized referee whistles, power-scaled kicks and passes, slide-tackle turf scrapes, crossbar clangs, net swishes, and a reactive stadium crowd with brass goal fanfare.

## Controls

| Action | Input |
| --- | --- |
| Move (8-way) | `WASD` or Arrow Keys |
| Aim Shots & Passes | Mouse Pointer (falls back to movement direction) |
| Shoot (Hold for Rising Power) / Standing Tackle | `LMB`, `Space`, or `J` |
| Slide Tackle (Off-Ball While Sprinting) | `Shift` + `LMB` / `Space` |
| Ground Pass (Tap) / Lofted Through-Ball (Hold) | `RMB`, `E`, or `K` |
| Sprint (Drains Stamina) | `Shift` |
| Team Press (Off-Ball) | `F` or `C` |
| Switch Defender (Off-Ball) / Trigger Forward Run (On-Ball) | `Q` or `Tab` |
| Switch Live Formation | `1` Balanced, `2` High Press, `3` Counter |
| Pause / Mute / Quick Rematch | `P` / `M` / `R` |

## Architecture (`game/`)

- `game/index.html`, `game/styles.css` — 16:9 zero-overflow broadcast shell, compact scoreboard bug, goal celebration ribbon, title & full-time summary cards.
- `game/src/config.js` — Clubs, kits, rosters, pitch dimensions, formations, and physics/stamina tuning.
- `game/src/rng.js` — Seeded Mulberry32 PRNG.
- `game/src/input.js` — Unified keyboard & mouse input controller with charge timers.
- `game/src/ball.js` — 3D ball physics, Magnus curl, bounce, post/crossbar collisions, and goal detection.
- `game/src/players.js` — 5v5 squads, stamina economy, dribbling, tackles, and goalkeeper diving saves.
- `game/src/tactics.js` — Formation anchors, passing triangles, team press, and rival AI decision tree.
- `game/src/match.js` — Match state machine (`title`, `kickoff`, `playing`, `goal`, `halftime`, `fulltime`, `goldenGoal`), clock, and match statistics.
- `game/src/crowd.js` — Stadium spectator generator, celebration wave, waving scarves, and confetti.
- `game/src/camera.js` — Wide broadcast camera framing both goals, goal zoom, and impact shake.
- `game/src/pitch-art.js` — Offscreen-cached mowed turf stadium artwork and spring-mesh `GoalNet`.
- `game/src/renderer.js` — Painterly 2.5D renderer with articulated players, elevated ball trail, nets, and floodlights.
- `game/src/audio.js` — Procedural Web Audio synthesizer.
- `game/src/shots.js` — Deterministic `?shot=cover|rising|goal|fulltime` scene director and playtest debug bridge.
- `game/src/main.js` — Fixed-timestep 60Hz loop and HUD synchronization.

## Local Run & Tests

Serve `game/` with any static HTTP server (for example `npx serve game` or `python3 -m http.server -d game 8080`) and open `http://localhost:8080`.

Run the automated test suite with Node 22+:

```bash
node --test tests/game.test.mjs
```
