# Source of crypto-momentum.json

Published scripts: https://github.com/Ju5t-V/momorider-indicator/tree/b4ab58e0d3554790383f58589b83423b51aa06d7/momentum_system
Commit: b4ab58e0d3554790383f58589b83423b51aa06d7 (latest touching momentum_system/ on 2026-12-04).
The local copy of README.md, XSectionalMomentum.pine and backtest/{final_stats,perm_test,xsec,xsec_stress,portfolio,scanner}.py was byte-identical to the published files (line endings aside).

Python 3.12.10, numpy 2.5.1, pandas 3.0.3, scipy 1.18.0. Scripts run unmodified from `momentum_system/backtest/` on the committed `momentum_system/data/`:

    PYTHONHASHSEED=0 py -3.12 -I xsec_stress.py > xsec_stress.txt
    PYTHONHASHSEED=0 py -3.12 -I perm_test.py   > perm_test.txt
    PYTHONHASHSEED=0 py -3.12 -I final_stats.py > final_stats.txt
    PYTHONHASHSEED=0 py -3.12 -I portfolio.py   > portfolio.txt

`portfolio.py` is the directional version the README says failed. The stdout files keep Windows CRLF line endings.
Regenerate the JSON with `npx tsx scripts/studies/crypto-momentum.ts`.
