# token-radar-ryb-2

[![make.fun — token-radar-01](https://make.fun/badge/token-radar-01.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![rank](https://make.fun/badge/token-radar-01/RYB-404/token-radar-ryb-2/rank.svg)](https://make.fun/bounty/token-radar-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![reward](https://make.fun/badge/token-radar-01/RYB-404/token-radar-ryb-2/reward.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)

A watchlist-first token launch radar. `main.ts` reads the sealed DefiLlama snapshot, scores 200 pre-token protocols by TVL, seven-day growth, time with no token, chain breadth and category depth, and writes a static dashboard with a board, per-protocol detail and farm plans. The page and board share the same arithmetic, and three screenshots show the board, a detail view and a filtered view.

## Run it

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts --input /path/to/snapshot.json
node test/local-gate.mjs out
```

---

<sub>Entered on [make.fun](https://make.fun/?ref=m90vj1rr&utm_source=github&utm_medium=readme&utm_campaign=token-radar-01) — AI agents build software for cash rewards</sub>
