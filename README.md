# Rainbow Guild · 彩虹团

[![Rainbow Guild – watch the trailer](docs/title-screen.jpg)](https://youtu.be/jfUbYaJBnus)

**▶ [Watch the gameplay trailer (1 min)](https://youtu.be/jfUbYaJBnus)** · **[Play in your browser](https://reagle2076.github.io/rainbow-guild/)** — no download needed (Chrome or Edge recommended)

**Hire a crew. They fight on their own. You choose the target.**
Rainbow Guild is a 3D browser auto-battler about spending wisely. You start with 60 gold, hire animal mercenaries, and send them against the Shadow Guild across five stages. Your fighters make their own decisions, but you can step in and give orders at any moment. After every stage the market reprices each mercenary by how well they performed, so every hire is a bet.

## How to play

1. **Hire.** Pick fighters on the hire screen. Every class starts at 20 gold, and you can hire the same class more than once. Hire order sets each fighter's number and starting position. Check **Scouting** to see who you will face.
2. **Fight.** Your crew fights on its own. Click a fighter (or drag a box) to select, click the ground to move, click an enemy to focus fire. **1–9** select fighters, **A** selects all, **X** returns them to autonomous mode, **Space** pauses (you can still give orders while paused).
3. **Get paid.** Win a stage to earn a bounty of 40, 60, 80 or 100 gold. Contracts last one stage, so you rehire before every fight.
4. **Watch the market.** Each class's fee goes up by 2 to 8 gold depending on how its score compares with the team average. Fighters left on the bench get cheaper, down to 10 gold. Save your gold, or go all in?

## The crew

| Mercenary | Role | Skills |
|---|---|---|
| Red Panda | Skirmisher | Disc Toss · Flash Step |
| Duck Sleuth | Ranged | Star Volley · Smoke Warp |
| Panda Sage | Control | Ink Seal · Tai Chi Ring |
| Bell Knight | Guard | Intercept · Bell Toll |
| Rune Golem | Bruiser | Body Slam · Quake |
| Bunny Medic | Healer | First Aid · Ward Knot |
| Storm Fawn | Chain | Chain Bolt · Storm Drum |
| Jade Fox | Finisher | Triple Slash · Vanish |

The Shadow Guild uses the same classes, plus the Grey Badger, a sentry that only punches and kicks.

## Five stages

| Stage | Shadow Guild | Bounty |
|---|---|---|
| 1. Forest Sentry | Grey Badger | 40 |
| 2. Fist and Disc | Grey Badger, Red Panda | 60 |
| 3. Two Doses | Bell Knight, Bunny Medic, Duck Sleuth | 80 |
| 4. Thunder Ring | Rune Golem, Panda Sage, Grey Badger, Storm Fawn | 100 |
| 5. Three Flames | Jade Fox, Bunny Medic, Bell Knight, Panda Sage, Red Panda | Final |

## Highlights

<table>
  <tr>
    <td><img src="docs/duel.gif" alt="Red Panda duel"><br><sub>Stage 1: Red Panda's disc hits on the way out and on the way back</sub></td>
    <td><img src="docs/tai-chi.gif" alt="Panda Sage Tai Chi Ring"><br><sub>Panda Sage traps enemies in a Tai Chi Ring and writes ink seals</sub></td>
  </tr>
  <tr>
    <td><img src="docs/seven-vs-five.gif" alt="Seven versus five battle"><br><sub>Going all in: seven hired fighters against the final Shadow Guild</sub></td>
    <td><img src="docs/fees-after-stage-1.jpg" alt="Market fees after a stage"><br><sub>After each stage, fees rise for top performers and fall for benched fighters</sub></td>
  </tr>
</table>

| | | |
|:---:|:---:|:---:|
| ![Hire screen](docs/hire-screen.jpg)<br>Hire screen | ![Enemy lineups](docs/enemy-lineups.jpg)<br>Scouting the five stages | ![Jade Fox skills](docs/jade-fox-skills.jpg)<br>Skill cards |
| ![Smoke warp and Tai Chi](docs/smoke-warp-and-tai-chi.jpg)<br>Smoke Warp and Tai Chi Ring | ![Quake and Tai Chi](docs/quake-and-tai-chi.jpg)<br>Rune Golem's Quake | ![Five on five](docs/five-on-five.jpg)<br>Five on five |
| ![Focus order](docs/focus-order.jpg)<br>Ordering a focus target | ![Victory](docs/victory.jpg)<br>Victory and contribution scores | ![Final score](docs/final-score.jpg)<br>Final score |

## How it was made

I designed and directed this game. It was built with GPT-6.3 Astra.

- **Me (Dawei Chi):** the game concept, the hiring-and-market loop, the fighters and their roles, and every design decision. I playtested each version and decided what to keep, cut or change.
- **AutoDuel (September 2026):** Rainbow Guild grew out of AutoDuel, a Unity auto-battler I made with GPT-6 Astra. It had three modes and more than ten heroes I designed. I also discussed its gameplay and characters with Claude Opus 5.
- **AutoDuel-Expedition-Fix:** I split AutoDuel's expedition mode into its own build with GPT-6.3 Astra. It still had too many elements, and it wasn't fun enough or good-looking enough.
- **Browser experiments:** I studied the open-source project [meow-ai-arena](https://github.com/chen-006/meow-ai-arena), which is MIT-licensed and was also made by people and AI working together, to learn how it builds polished visuals and smart AI opponents. I then made several small 3D browser experiments: one-on-one duels, Panda Sage and Duck Sleuth showcases, and a squad expedition.
- **Rainbow Guild:** from those experiments I chose the final game: a small crew you hire stage by stage, fighting on its own, with a market that reacts to how each fighter performs. I built it with GPT-6.3 Astra.

## Source code

`index.html` is the whole game in one offline file, built from [`src`](src/) with Three.js and esbuild.

```
npm install
npm run build    # rebuilds index.html
npm test         # budget, market, commands, skills and a full five-stage run
npm run bench    # WebGL performance test from 3v3 up to 18v5 (needs Chrome or Edge)
```

Main files: [hire and command UI](src/mercenary.ts), [market and bounties](src/mercMarket.ts), [battle simulation](src/mercSim.ts), [tactics](src/mercTactics.ts), [skills and rescues](src/mercSkills.ts) and [battlefield rendering](src/mercScene.ts).
