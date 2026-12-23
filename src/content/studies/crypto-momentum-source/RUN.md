# Source of crypto-momentum.json

Published scripts: https://github.com/Ju5t-V/momorider-indicator/tree/b4ab58e0d3554790383f58589b83423b51aa06d7/momentum_system
Commit: b4ab58e0d3554790383f58589b83423b51aa06d7.
Corrected scripts, with the one-line change below: https://github.com/Ju5t-V/momorider-indicator/tree/1e96287e9e5eac2a431b4ad541a6b0793bfebe93/momentum_system
Commit: 1e96287e9e5eac2a431b4ad541a6b0793bfebe93.
The Bybit data they read is local. It is not in that repository.

## Correction, 2026-12-23

`xsec_stress.py`, `perm_test.py` and `final_stats.py` had look-ahead: a basket ranked on day i's close also earned day i's return. The corrected runs change one line in each, inside the daily return loop, so the basket held the day before earns the day's return:

    -            w=tgt[s]
    +            w=Wp[s]

- `xsec_stress.txt`, `perm_test.txt`, `final_stats.txt`: output with that line changed.
- `published/`: output of the unmodified scripts, which the page first showed.
- `portfolio.txt`: the directional version, unmodified. It already waited a day.
- `start_days.py`, `start_days.txt`: a second implementation that shares no code with the scripts. It matches both the published and the corrected headline row (start day +1), then runs all five start days. The 95% range is a block bootstrap: 20-day blocks, 5000 draws, seed 7.

Python 3.12.10, numpy 2.5.1, pandas 3.0.3, scipy 1.18.0:

    PYTHONHASHSEED=0 py -3.12 -I <script>.py > <script>.txt
    py -3.12 -I start_days.py <momentum_system/data> > start_days.txt

`rebalance.py`, `rebalance.json`: one real rebalance and the averages over the test years, for the motion page:

    py -3.12 rebalance.py <momentum_system/data> > rebalance.json

Regenerate the JSON with `npx tsx scripts/studies/crypto-momentum.ts`.
