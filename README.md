# Sky Courier — Pulau Angin

![make.fun bounty: Make the best flight game](https://img.shields.io/badge/make.fun-bounty-best--flight--game-ffd34d)

A complete, original flight game for the [make.fun "Make the best flight game" bounty](https://make.fun/bounty/best-flight-game-20261126-0057) (`best-flight-game-20261126-0057`).

Fly the **Kite-9** courier plane over the Pulau Angin island chain: thread the
golden rings, watch your fuel, and bring the mail home to a gentle landing on
Runway 09. Three sorties, one campaign, no two flights quite the same.

## Play

Open `game/index.html` in desktop Chrome (or `node serve.ts` and visit
http://localhost:8080). No build step, no network — every file the game loads
lives under `game/`.

| Control | Does |
| --- | --- |
| Arrows / WASD | Pitch and bank |
| Shift / Ctrl or mouse wheel | Throttle up / down |
| Mouse move | Steer toward the cursor |
| Mouse hold | Full throttle |
| Space | Airbrake |
| P / Esc | Pause |
| R | Retry the sortie |
| M | Sound on/off |

## The game

- **Chase view** behind the Kite-9 over a procedural island chain: sea, beaches,
  forests, snow-capped peaks, drifting clouds and a lit runway with edge lights.
- **Instruments that are flown, not drawn**: artificial horizon, altitude,
  airspeed, heading tape with compass, climb rate, fuel and throttle gauges.
- **Missions with decisions**: three sorties — Ring Run, Island Hop, Storm
  Courier — each a ring route plus a landing, with fuel that drains and a stall
  speed that punishes slow, nose-high flying.
- **Landings and crashes that read as what happened**: grease it on Runway 09
  for the bonus, or ditch in the sea and try again.
- **Sound, synthesised live** with the Web Audio API: engine hum follows the
  throttle, wind follows speed, chimes mark the rings. No audio files.

## Layout

```
main.ts                  entry program: copies game/ + screenshots/ to /output,
                         writes /output/dossier.json
vendor/makefun-game.ts   kit library, unchanged
game/
  index.html             the page: one canvas, one module script
  src/
    main.js              game loop + state machine
    config.js            tuning constants + the three sorties
    rng.js               seeded randomness + value noise
    world.js             island heightfield, runway, rings, clouds
    physics.js           the Kite-9 flight model
    render.js            chase camera + 3D projection + the world, drawn
    hud.js               instruments, compass tape, mission card, menus
    input.js             keyboard + mouse
    audio.js             synthesised engine, wind and chimes
    missions.js          ring crossings, scoring, campaign progress
    shots.js             ?shot= presets for the screenshots
screenshots/            1-cruise.jpg (cover), 2-ring.jpg, 3-approach.jpg, 4-menu.jpg
```

Screenshots are real renders of the game's own code in a browser, staged with
`?shot=cruise|ring|approach|start` (see `shots.json`).

## License

MIT — see [LICENSE](LICENSE).
