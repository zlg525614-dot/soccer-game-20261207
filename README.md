# Meadow Cup: Foxes vs Herons

[![make.fun competition](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/c/best-soccer-game-20261207-1600)
[![Rank](https://make.fun/badge/best-soccer-game-20261207-1600/zlg525614-dot/soccer-game-20261207/rank.svg)](https://make.fun/c/best-soccer-game-20261207-1600)
[![Reward](https://make.fun/badge/best-soccer-game-20261207-1600/zlg525614-dot/soccer-game-20261207/reward.svg)](https://make.fun/c/best-soccer-game-20261207-1600)

An original offline 2D top-down 5v5 soccer game built for the [best-soccer-game-20261207-1600](https://make.fun/c/best-soccer-game-20261207-1600) bounty on [make.fun](https://make.fun). Zero external assets, zero build step, zero network requests.

## Overview

Lead the **Ember Foxes** (vermilion-orange & white) against the **Azure Herons** (royal blue & white) in a sunlit 3-minute boutique stadium showdown. Shape team moves with crisp ground passes that teammates auto-run onto, hold to charge rising lofted shots with true height and detaching shadows, time pressing tackles to win back possession, manage your sprint stamina, and beat a diving goalkeeper in front of an animated crowd.

## Features

- **5v5 Tactical Soccer**: 1 goalkeeper and 4 outfield roles per team (`GK`, `DEF`, two `MID` wingers, `FWD`) with smart off-ball runs into open space, coordinated opponent pressing, and diving goalkeepers.
- **Passing, Rising Shots & Tackles**: Ground passes travel with a flight trail and smart target lock-on; held shots charge power and lift off the turf with dynamic arc height, shadow scaling, and goalpost physics.
- **Stamina & Auto-Switching**: Sprinting drains stamina and recovers while jogging or resting. Low stamina slows sprint bursts and weakens shots. Control automatically switches to the Fox nearest the ball or receiving a pass.
- **Match Feel & Crowd**: Deformable goal nets that ripple on impact, reactive terraced spectator stands with Mexican waves and scarves, fluttering corner flags, confetti bursts, screen shake, and score-pop animations.
- **WebAudio Sound Effects**: Procedurally synthesized referee whistles, kick thumps, rising shot booms, metallic post clangs, crowd cheers, and goal fanfares with zero audio files.

## Controls

| Input | Action |
| --- | --- |
| `W A S D` or Arrow keys | Move active player |
| `Shift` | Sprint (drains stamina) |
| `J` or Left Mouse Click | Pass toward aim (on ball) / Press & tackle poke (off ball) |
| `K` or `Space` | Hold to charge and release a rising shot (on ball) / Lunge tackle (off ball) |
| `Tab` or `Q` | Manually switch to teammate nearest the ball |
| `Enter` / `Space` | Kick off from title screen |
| `P` | Pause / resume match |
| `M` | Mute / unmute WebAudio sound |
| `R` | Restart match after full time (or anytime during pause) |

## Run Locally

Requires Node.js 22.18 or later (standard library only):

```bash
node serve.ts
```

Then open `http://localhost:8080` in desktop Chrome.

To build the make.fun hand-in bundle locally:

```bash
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## Deterministic Screenshots

`shots.json` lists the four real-render screenshot states exposed via `?shot=`:

- `1-kickoff.jpg` (`?shot=start&seed=1`) - Title and kickoff formation over the full pitch
- `2-attack.jpg` (`?shot=play&seed=1`) - Mid-attack through-pass near the penalty area
- `3-goal.jpg` (`?shot=goal&seed=1`) - Rising shot crossing the goal line (1-0) with net ripple, confetti, and crowd wave
- `4-fulltime.jpg` (`?shot=end&seed=1`) - Full-time scoreboard, match stats, and restart prompt

## License

[MIT](LICENSE)
