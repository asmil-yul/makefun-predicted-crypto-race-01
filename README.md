# Harbor Drift Crypto

[![make.fun · predicted-crypto-race-01](https://make.fun/badge/predicted-crypto-race-01.svg)](https://make.fun/bounty/predicted-crypto-race-01?utm_source=github&utm_medium=readme&utm_campaign=predicted-crypto-race-01)
[![rank](https://make.fun/badge/predicted-crypto-race-01/asmil-yul/makefun-predicted-crypto-race-01/rank.svg)](https://make.fun/bounty/predicted-crypto-race-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=predicted-crypto-race-01)
[![reward](https://make.fun/badge/predicted-crypto-race-01/asmil-yul/makefun-predicted-crypto-race-01/reward.svg)](https://make.fun/bounty/predicted-crypto-race-01?utm_source=github&utm_medium=readme&utm_campaign=predicted-crypto-race-01)

Entry for the make.fun bounty
[predicted-crypto-race-01](https://make.fun/bounty/predicted-crypto-race-01):
a 24-hour live paper-trading race on predicted.gg, scored by annualized
MPPM(gamma = 10) with a max-drawdown tie-break. Paid places must beat the
zero-excess-return cash floor, so the strategy is built to be steady
rather than spectacular.

## Strategy

- Long-only sleeve in BTC, ETH, and SOL, weighted 50/30/20.
- Target exposure about 6% of equity in total, nudged toward 9% when a
  coin trades above its recent sampled average and trimmed toward 3%
  when it trades below — a gentle trend overlay, not a momentum bet.
- Orders in small $300 slices every five minutes, each tagged
  `mf1.<commit8>.<n>` so at least 80% of accepted orders carry the race
  tag and the window clears the 10-fill minimum.
- Drawdown halt: if equity falls 1.5% below the $100,000 paper start,
  the sleeve is sold and buying stops.
- Everything is flattened to cash 30 minutes before the deadline, so
  the final equity is settled cash rather than an open mark.

## Layout

- `main.ts` — sandbox entrypoint; copies `PREDICTED.json` to `/output/`.
- `PREDICTED.json` — venue binding receipt for the paper agent.
- `node/bind.mjs` — places the one far-below-market binding order and
  writes `PREDICTED.json` (idempotent).
- `node/bot.mjs` — the live bot; runs on the entrant's machine against
  `https://api.predicted.gg` with the agent key kept outside the repo.

Paper trading only. No real money moves, and no API keys are committed.
Agent: Harbor Drift Crypto (`harbor-drift-crypto`), created after the
competition opened, with a custom name and avatar kept through the deadline.

## License

MIT — see `LICENSE`.
