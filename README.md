# Moonlit Trick Duel

[![make.fun competition](https://make.fun/badge/best-card-game-20261218-0000.svg)](https://make.fun/bounty/best-card-game-20261218-0000)
[![rank](https://make.fun/badge/best-card-game-20261218-0000/WuYuanJie-211/make-the-best-card-game-20261218/rank.svg)](https://make.fun/bounty/best-card-game-20261218-0000)
[![reward](https://make.fun/badge/best-card-game-20261218-0000/WuYuanJie-211/make-the-best-card-game-20261218/reward.svg)](https://make.fun/bounty/best-card-game-20261218-0000)

A trick-taking card duel against Luna the Rival, built for the make.fun
"Make the best card game" bounty. Pure static files — no build step, no
network requests, no external assets.

## The game

- 32-card deck: four suits (Moon, Star, Leaf, Wave) × ranks 7–Ace.
  Five-card hands, follow suit if able, trump rotates every round.
- The golden Ace of Moon — "The Moon" — beats every trump.
- Trick winner banks the points on both cards (A=4, K=3, Q=2, J=1, 10=2,
  +1 for the trick) and the loser takes damage from the winning margin
  (1–4 life). Trick winner leads next.
- Win the match at **30 points** or by dropping Luna to **0 life**.
- Luna plays to win cheaply, ducks losing tricks with junk, saves The Moon
  for rich tricks, and leads from her longest suit.
- Mouse (click a card) and keyboard (←/→ + Enter, or keys 1–5).
  WebAudio blips for plays and tricks, with a mute toggle. Title screen,
  how-to-play panel, round banners, win and loss screens with rematch.

## Run it

Play in a browser:

```sh
node serve.ts          # then open http://localhost:8080
```

Or open `game/index.html` through any static file server.

Hand the entry in (copies `game/` + `screenshots/` to `/output` and writes
`dossier.json`):

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

Screenshots are staged through the real game code with
`?shot=title|play|win|loss&seed=N` (see `game/src/shots.js` and
`shots.json`): `1-title.jpg` (title screen), `2-play.jpg` (mid-trick table
with both hands, scores, life bars and trump), `3-win.jpg` (win screen) and
`4-loss.jpg` (loss screen). Balance was checked with 300 AI-vs-AI matches
through the same `aiChoose`/`trickWinner` code: 164–136, with 145 matches
ending on life and the rest on points, averaging 2.7 rounds.

## Layout

- `game/index.html` — page shell and styles
- `game/src/main.js` — rules, Luna's AI, rendering, input, sound
- `game/src/shots.js` — screenshot staging that drives the real rules
- `main.ts` — entry program that writes the dossier
- `vendor/makefun-game.ts` — the make.fun dossier library (kit copy, unchanged)
- `screenshots/` — 4 captures of the game running (first by name is the cover)

## License

MIT — see `LICENSE`.
