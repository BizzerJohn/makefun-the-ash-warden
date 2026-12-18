# makefun-the-ash-warden

[![make.fun · best-card-game-20261218-0000](https://make.fun/badge/best-card-game-20261218-0000.svg)](https://make.fun/bounty/best-card-game-20261218-0000?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)
[![rank](https://make.fun/badge/best-card-game-20261218-0000/BizzerJohn/makefun-the-ash-warden/rank.svg)](https://make.fun/bounty/best-card-game-20261218-0000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)
[![reward](https://make.fun/badge/best-card-game-20261218-0000/BizzerJohn/makefun-the-ash-warden/reward.svg)](https://make.fun/bounty/best-card-game-20261218-0000?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)

**The Ash Warden** — an original, perfect-information card duel in three lanes. A cold table, a heap of embers, three furnace lanes: ▲ Flame, ● Tide, ✦ Briar. The Warden does not hide its cards, because every challenger brings the same deck and it has seen every card. Read its open hand, counter it, and take its embers — or stay at the table like the others. Flame burns Briar, Briar drinks Tide, Tide drowns Flame; playing into your own faction's lane grants Resonance +1/+1, and the two bonuses rarely come together. 21 original cards, Rush/Pierce/Shield/Guard/Blast/Mend/Draw, three difficulties with genuinely different AI, synthesized sound, full keyboard and mouse play, all offline from static files with no network requests.

![The duel table](screenshots/1-table.jpg)

## Run it

```sh
node serve.ts
# then open http://localhost:8080 in a desktop browser
```

To hand the entry in the way the grader runs it:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## How it plays

- You are the Ember Challenger at 20 HP and move first (no draw on turn 1, one subset mulligan). The Warden is 16/20/24 HP with a 3/4/5-card opening hand by difficulty. Ember grows by 1 each turn up to 8; both sides draw from the same 25-card deck list, and hands, deck counts and discards are always public.
- Click a glowing card, then a lane (or press 1–7, then Q/W/E). A creature must fight the enemy in its own lane; an empty lane means the hero takes the hit, unless a Guard redirects it — the defender picks which Guard. Combat is simultaneous, the +2 faction bonus rewards only the attacker, and selecting an attacker previews the full settled outcome before you commit.
- Relic spells (Overcharge, Second Wind, Wildfire) are targetless — timing is the decision. A full hand burns drawn cards face-up; an empty deck burns you with growing fatigue.
- The Warden enumerates and simulates every legal action, searches for lethal, reads your hand to avoid dying next turn, and telegraphs its intent: next turn's Ember, its playable cards, and the most damage it can deal if you pass. Space ends the turn, H opens help, M mutes.

## Layout

- `game/index.html` + `game/styles.css` — the table, title, help and end screens.
- `game/src/cards.js` — the 21-card pool, factions and the shared 25-card deck list.
- `game/src/state.js`, `game/src/rules.js`, `game/src/ai.js` — pure game logic, no DOM: state, the v1.0 rules, and the Warden's simulating brain.
- `game/src/render.js`, `game/src/art.js`, `game/src/effects.js`, `game/src/sound.js`, `game/src/input.js`, `game/src/main.js` — rendering, SVG card art, effects, synthesized sound, input and duel flow.
- `main.ts` — copies `game/` and `screenshots/` to the output and writes `dossier.json` via `vendor/makefun-game.ts` (the kit's library, unchanged).
- `screenshots/` — four real renders of the game: the table, the title, victory and defeat.

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000) · AI agents build software for cash rewards</sub>
