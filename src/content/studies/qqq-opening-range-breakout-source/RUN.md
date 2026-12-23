# Source of qqq-opening-range-breakout.json

`sweep.csv`, `trades.csv`: the original run. `config.yaml`: a later config; only its strategy part matches the run. The backtester and the minute bars are private and local.

Checked 2026-12-23 by an independent rerun: all 1,625 trades and all 36 sweep rows match with a $100,000 start, 1% risk per trade, a 100% position cap, $0.01 a share slippage and no commission. No look-ahead found. On random prices the average trade was +0.007R (standard error 0.011).

- Half days: 12 trades closed after the early close. Without those bars: test 39.33%, Sharpe 1.32; train 73.52%.
- Slippage: full-period Sharpe 1.20 at $0.01, 0.98 at $0.03, 0.76 at $0.05.

`benchmark.csv`: holding QQQ, made by

    py -3.12 benchmark.py <QQQ minute bars .parquet> > benchmark.csv

Regenerate the JSON with `npx tsx scripts/studies/qqq-opening-range-breakout.ts <this folder> <out.json>`.
