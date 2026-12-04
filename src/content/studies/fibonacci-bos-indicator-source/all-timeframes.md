# Fibonacci BOS Fast v2.01 – Tests 1–6 on every timeframe (M1, M5, M15, M30, H1)

*Run 2026-11-10. XAUUSD, MetaQuotes-Demo, real bars and real bid/ask ticks, **1 Jan – 31 Oct 2026 only**. H1 and M15 bars were filtered to `time >= 1767225600` right after loading. No June–December 2025 data was opened. Tests 1–6 used no MT5 interaction. Rules were locked before any result in `work/alltf_plan.json`. Script: `work/alltf_tests.py` (tables: `work/alltf_report.py`, raw results: `work/alltf/results_<TF>.json`).*

*Indicator changes: the rules for changing the indicator were written in `work/alltf_improve_plan.json` before any result was opened, and were applied by `work/alltf_improve.py` (output: `work/alltf_improve/decisions.json`). The indicator source was compiled in MetaEditor. v2.02 was then checked in the MT5 Strategy Tester with a tester-only wrapper (MT5 was closed for about 72 seconds, with your OK). Nothing was installed in the live indicator folder and no order was placed.*

## Plain-English summary

1. **The indicator does what its code says on every timeframe.** All six rule checks pass on 100% of setups on M1, M5, M15, M30 and H1, and level 0 is always the true extreme. The same quirks show up everywhere at similar rates. About 28–31% of BOS signals are "late" (an earlier close had already broken the level). Fib 1.0 is not the true extreme in 2–4% of setups.
2. **The fib levels do not beat chance on any timeframe.** The zone (0.618–0.786) edge over a random walk is between −1.4 and +0.5 points, and every 95% range includes zero. No single level shows a reliable edge either. Two levels (0.5 on M5 and 0.886 on M30) dip below zero on a 95% range, but this is expected by chance across 30 cells.
3. **The v2.01 filters help a little on M1 and hurt on M30 and H1, and none of these results is reliable.** On M1, "both on" is +0.024 R against baseline (95% range −0.011 to +0.063). The 0.5 ATR skip throws away about half of all setups. On M30 and H1 it leaves the rest worse (−0.14 and −0.15 R), but with wide ranges. The anchor change moves only 1–4% of setups, and its effect is within ±0.02 R.
4. **The BOS does not make the fib less accurate.** Zone edges for A, B and C are all near zero on every timeframe. On trades, waiting for the leg to complete (B) is better than trading at the BOS close (A) on M1, M5, M30 and H1. Only M5 (+0.078) and M30 (+0.215) clear zero on a 95% range, and neither survives the multiple-comparison correction. About 75–80% of impulses keep running past A's level 0, so the fib drawn at the BOS close is usually drawn too early.
5. **Trading against the trend has no consistent effect.** Across 25 trend × timeframe cells, none survives the correction. The few 95% "hits" point different ways on different timeframes and in different halves: T4 on M15 is worse counter-trend, T1 on H1 is better counter-trend from only 13 trades, and T3 is mostly worse counter-trend on M5–H1, but no single T3 cell is reliable.
6. **No timeframe and management combination is profitable.** M1 and M5 lose reliably: seven of the eight M1/M5 cells are negative even after the correction (all except M5 with M0) (✔ in Test 6 = reliably below zero). M15, M30 and H1 are about break-even, with ranges spanning roughly ±0.15–0.25 R. On every timeframe and every management version, Jan–Jun was better than Jul–Oct, and Jul–Oct was negative in all 20 cells.
7. **The indicator was improved only where the evidence allowed it (v2.02).** No change to the signal rules passed the bar that was fixed in advance, so signals, levels and defaults are the same as v2.01. Two additions did qualify. The panel now states the test result for the chart's timeframe (M1 and M5: lost after costs; M15, M30 and H1: no proven edge). A new optional input keeps the TP/SL alerts running for a touched setup after a newer BOS replaces it on the chart, which happens to 14–22% of touched setups. A Strategy Tester run on real ticks confirmed that v2.02 with the option off behaves exactly like v2.01, and that the option adds only the intended alerts.

**Bottom line:** the earlier single-timeframe conclusions hold on every timeframe from M1 to H1. The fib zone has no edge over chance. The filters and trend rules do not reliably fix that. The lower timeframes lose money after costs. Nothing in these tests supports a change that would make the indicator more profitable, so v2.02 makes it more honest and more complete instead.

## Indicator changes from these results (v2.02)

A change to what the indicator signals was allowed only if it passed a rule fixed in advance. To pass on a timeframe, a comparison needed all three of:

- a full-period range that excludes zero after the multiple-comparison correction
- the same sign in January–June and in July–October
- at least 30 trades per side in each half

To change a default, it had to pass on at least 3 of the 5 timeframes and be reliably worse on none.

| Rule | What it would change | Result | Decision |
|---|---|---|---|
| R1 | Turn the v2.01 options on by default (anchor, strong-BOS skip, or both) | Passed on 0 of 5 timeframes for each. Both on, against the defaults: M1 +0.024R, M5 +0.010R, M15 −0.066R, M30 −0.139R, H1 −0.154R. | No change |
| C1 | Turn the anchor on as a correctness fix, if fib 1.0 misses the true extreme in at least 5% of setups on 3 timeframes | 1.9%, 2.6%, 2.8%, 4.3% and 3.5% of setups (M1 to H1). No timeframe reaches 5%. | No change. The option stays available. |
| R2 | Add an option to draw the fib on the completed BOS leg (Test 4, B − A) | Passed on 0 of 5 after the correction. M5 (+0.078R) and M30 (+0.215R) clear zero only before it. | No change. Kept as a hypothesis (below). |
| R3 | Add a trend filter (Test 5) | Passed in 0 of 25 definition × timeframe cells. | No change |
| R5 | Show the test result for the chart's timeframe | M1 and M5: mean R below zero on the 95% range for all four managements. M15, M30 and H1: none reliably above or below zero. | **Added** (panel line) |
| C3 | Keep alerts for a touched setup that is replaced, if this happens to at least 10% of touched setups on any timeframe | 21.6%, 21.3%, 17.7%, 17.1% and 13.8% of touched setups (M1 to H1). | **Added** (optional input, off by default) |

**What v2.02 adds**

1. **Test-result line in the panel** (`InpPnlTestNote`, on by default, XAUUSD/GOLD symbols only). M1 and M5 show "2026 test: LOST after costs". M15, M30 and H1 show "2026 test: no proven edge". Other timeframes show that they were not in this run. It is information only and never blocks a signal or an alert.
2. **`InpKeepTouchedAlerts`** (off by default). In v2.01, when a newer BOS replaces a setup that price has already touched, its TP and SL alerts stop at that moment. With the option on, they keep running until the stop or TP3, and each alert names the earlier setup. Up to three earlier setups are tracked. The chart drawing behaves as before.

How far the replaced setups had got when they were replaced, as a share of all touched setups:

| Replaced… | M1 | M5 | M15 | M30 | H1 |
|---|---|---|---|---|---|
| before TP1 | 2.7% | 2.5% | 3.6% | 3.9% | 1.5% |
| after TP1, before TP2 | 7.6% | 9.6% | 5.4% | 7.2% | 4.6% |
| after TP2, before TP3 | 11.3% | 9.2% | 8.7% | 5.9% | 7.7% |
| **Total replaced before SL or TP3** | **21.6%** | **21.3%** | **17.7%** | **17.1%** | **13.8%** |

**Checks on the change**

- **Compiled:** MetaEditor, 0 errors and 0 warnings (`outputs/Fibonacci_BOS_Fast_v2.log`).
- **Signal code untouched:** the diff against v2.01 removes 8 lines. None is in the pivot, BOS, level or quote-rule code. With `InpKeepTouchedAlerts` off, the only visible difference from v2.01 is the panel line and one line in the Experts log at start.
- **Numbers behind the decisions re-checked independently:** Test 6 means recomputed from the trade files are identical, and the ranges agree within 0.02R using separate bootstrap code and another seed. The Test 1 monitor was rerun on all five timeframes and gave identical counts. Test 6 also equals the 9 November run.
- **Code review:** a second agent reviewed the diff independently and found no defects. It confirmed that with `InpKeepTouchedAlerts` off the behaviour equals v2.01, that no level can alert twice, that a setup that was never touched is never tracked, and that no memory is leaked. One tidy-up from the review was applied (tracked copies are dropped when the trial expires). One limit was noted: the panel line matches any symbol whose name contains GOLD, which could include a non-gold symbol with that word in its name.
- **Run in the MT5 Strategy Tester (10 November, 19:01):** XAUUSD M1, January 2026, real ticks (18,446,803 ticks, 28,810 bars, the same bars as the cached data). The production code was called on every tick by a tester-only wrapper that cannot place orders.
  - **Option off equals v2.01:** 1,153 setups, 3,586 state changes and 2,399 alerts are identical, line for line, to the v2.01 tester log of 9 November.
  - **Option on adds only the intended alerts:** the same setups, state changes and alerts, plus 121 alerts for the 95 touched setups that were replaced (52 SL, 43 TP3, 21 TP2, 5 TP1). All 121 match a Python replay of the cached ticks in time, level, setup number and direction.
  - **Panel:** the line "2026 test: LOST after costs" was produced on M1, and the "Tracking N earlier touched setup(s)" row followed the tracked count through all 190 changes. It never appeared with the option off.
  - **Not covered by this run:** the three-setup limit was never reached (at most two were tracked at once), only the M1 panel text was produced, alerts were logged instead of shown as pop-ups, and nothing was looked at on a visual chart.
  - Details: `work/v202_native/reconciliation.json`. MT5 was closed for about 72 seconds and restarted by the script.
- **Not installed:** your charts still run v2.01. The v2.01 files are in `work/backup/`.
- **Pine script:** unchanged, because no default changed.

**Hypothesis for a future locked test (not shipped)**

Drawing the fib when the BOS leg completes, instead of at the BOS close, was better on 4 of 5 timeframes (+0.03R to +0.22R per trade), and 72–77% of impulses run past the level 0 drawn at the BOS close. It did not survive the correction, and this data has now been seen. It needs a new locked test on data from November 2026 onward before it could become an option.

## What changed compared with the earlier results

- **Reproduced exactly where the earlier tests overlapped.** M1 and H1 audit counts, M1 Test 3 (Jan–Jun/Jul–Oct trades and mean R for baseline, anchor and skip), H1 Test 4 differences, and all Test 6 trade counts and mean R for M1–H1 (M0–M3) match the earlier files to the last digit. The zone edges per timeframe also match `timeframe_results.json` (+0.34, −1.04, −1.35, −0.51, +0.51).
- **New: Test 1 on M5, M15 and M30** (only M1 and part of H1 before). No new kind of fault was found, and the rates are similar on every timeframe.
- **New: Test 2 with per-level edges, outcome rates and 95% ranges on every timeframe.** Before, only the pooled edge was reported for M5–M30, with no range.
- **New: Test 3 on M5, M15, M30 and H1.** On M1 the v2.01 options look slightly helpful (Jul–Oct +0.075, 95% range +0.007 to +0.146, as found before). On the other timeframes the sign is not consistent: about zero on M5, and negative on M15, M30 and H1. With the correction for 15 comparisons, the M1 Jul–Oct result is a half-period figure, and the full-period M1 range includes zero. **The v2.01 skip filter is therefore not supported as a general improvement.** Keeping it off on M30 and H1 looks safer, but this is not proven either way.
- **New: Test 4 on M5, M15 and M30.** The earlier M1 result (B−C +0.055, 95% range above zero) still holds at 95%, but does not survive the 10-comparison correction.
- **Test 5:** T5 is now EMA200 on the setup's own timeframe. For M1 this is the same as the earlier M1 EMA200 definition. The earlier "no reliable effect" conclusion holds after the correction for 25 comparisons.
- **Changed scope:** H4 is not in this run (out of scope for M1–H1). Earlier H4 results are unchanged in `Timeframes_and_Profit_Lock_2026-11-09.md`.
- **Method:** every interval is now a weekly block bootstrap (5,000 draws, seed 20261109). Each comparison family also has a Bonferroni-adjusted interval: ✔ marks a result whose adjusted interval excludes zero.

## Tests that could not run, or are too thin to judge

- **All six tests ran on all five timeframes.** Nothing was skipped.
- **Too few trades to judge** (⚠ = fewer than 30 trades or observations; fewer than 5 gets no range):
  - **H1:** Test 3 skip and both (33 trades each). Test 5 counter-trend groups: T1 (13), T2 (4), T3 (9), T4 (1), and T5 (21, with-trend 34). T4 on H1 has no Jul–Oct counter-trend trades at all. All H1 Test 6 cells have 62–63 trades, so their ranges are about ±0.25 R.
  - **M30:** Test 5 T2 counter (27) and T4 counter (19).
  - **H1 Test 2 zone edge:** 269 observations, so the range is about ±9 points and cannot tell a small edge from none.
- **Unresolved setups:** a few setups had no TP or SL hit by the longest tick horizon (M1 36, M5 49, M15 9, M30 1, H1 0 of the Test 1 setups). They are scored as described in the locked rules (open or last quote).
- **Known data gap:** there is a 247-minute M1 gap on 26–27 Feb 2026. It also affects M5 and M30, which are built from M1.
- **Prop simulations** (FTMO and Lucid pass rates in Test 6) are shown for completeness. They depend on the trade sequence and have no ranges.

---

## Test 1 – Signal audit

**Test 1. Shares of setups, % [95% weekly-bootstrap range]**

| Metric | M1 | M5 | M15 | M30 | H1 |
|---|---|---|---|---|---|
| Bars in 2026 sample | 286,442 | 57,298 | 19,104 | 9,555 | 4,781 |
| Setups (v2.00/v2.01 defaults) | 11,457 | 2,261 | 727 | 376 | 172 |
| Python generator = research.generate | yes | yes | yes | yes | yes |
| All six rule checks pass on raw bars | 100.0 [100.0, 100.0] | 100.0 [100.0, 100.0] | 100.0 [100.0, 100.0] | 100.0 [100.0, 100.0] | 100.0 [100.0, 100.0] |
| Level 0 is the true extreme | 100.0 [100.0, 100.0] | 100.0 [100.0, 100.0] | 100.0 [100.0, 100.0] | 100.0 [100.0, 100.0] | 100.0 [100.0, 100.0] |
| BOS late (an earlier close already broke the level) | 28.5 [27.7, 29.3] | 28.0 [26.2, 29.7] | 30.1 [27.2, 32.8] | 31.1 [26.7, 35.5] | 30.2 [24.0, 36.7] |
| BOS late by 4+ bars | 1.8 [1.5, 2.1] | 2.0 [1.4, 2.7] | 1.5 [0.7, 2.4] | 2.9 [1.3, 4.9] | 2.3 [0.5, 4.7] |
| Fib 1.0 (a1) is not the true extreme | 1.9 [1.6, 2.2] | 2.6 [2.1, 3.2] | 2.8 [1.5, 4.0] | 4.3 [2.7, 5.9] | 3.5 [1.2, 6.1] |
| Stop sits inside the true extreme | 1.2 [1.0, 1.4] | 1.8 [1.3, 2.2] | 2.1 [1.1, 3.1] | 3.5 [1.9, 5.0] | 2.9 [0.6, 5.4] |
| BOS close cleared level by ≥ 0.5 ATR | 50.9 [50.0, 51.8] | 48.9 [46.8, 51.0] | 52.7 [49.1, 56.3] | 55.6 [50.6, 60.3] | 57.6 [50.6, 64.6] |
| Indicator monitor: zone touched | 32.4 [29.4, 35.3] | 41.4 [39.4, 43.4] | 38.1 [35.0, 41.3] | 40.4 [35.7, 45.2] | 37.8 [30.9, 44.8] |
| Superseded by the next BOS (any) | 15.3 [14.6, 15.9] | 15.1 [13.8, 16.5] | 12.5 [9.9, 15.2] | 13.8 [10.4, 17.2] | 14.5 [9.8, 19.3] |
| Superseded after the touch | 7.0 [6.3, 7.7] | 8.8 [7.6, 10.0] | 6.7 [5.0, 8.6] | 6.9 [4.5, 9.4] | 5.2 [2.3, 8.4] |
| Median bars swing→BOS | 5 | 5 | 5 | 5 | 5 |
| Median span (ATR) | 3.51 | 3.46 | 3.54 | 3.58 | 3.55 |
| Setups unresolved at the longest horizon | 36 | 49 | 9 | 1 | 0 |

## Test 2 – Fib levels against real future ticks

**Test 2. Outcome rates and edge over a driftless random walk (corrected baseline)**

| Metric | M1 | M5 | M15 | M30 | H1 |
|---|---|---|---|---|---|
| Zone touched (spread filter on), % | 32.9 [29.8, 35.9] | 41.9 [40.0, 43.9] | 38.5 [35.4, 41.7] | 41.2 [36.4, 46.0] | 38.4 [31.2, 45.6] |
| After touch: TP1 before SL, % | 57.7 [55.7, 59.6] | 59.0 [56.1, 62.0] | 62.1 [56.3, 67.9] | 60.0 [52.0, 67.7] | 53.0 [38.8, 66.7] |
| After touch: TP2 before SL, % | 37.5 [35.7, 39.3] | 35.3 [32.4, 38.4] | 37.9 [32.6, 43.4] | 34.2 [27.0, 41.5] | 30.3 [19.4, 41.2] |
| After touch: TP3 before SL, % | 29.6 [27.8, 31.5] | 28.1 [25.6, 30.6] | 30.0 [24.7, 35.4] | 26.5 [18.8, 34.8] | 25.8 [15.0, 36.9] |
| After touch: SL first, % | 62.4 [60.6, 64.1] | 64.0 [61.0, 66.9] | 61.4 [56.0, 66.5] | 65.8 [58.5, 73.0] | 69.7 [58.8, 80.6] |
| Edge vs random walk at 0.382, pts | +0.1 [-1.2, +1.3] | -1.8 [-4.2, +0.5] | +0.2 [-3.3, +3.7] | +1.8 [-3.0, +6.3] | -2.4 [-9.5, +4.3] |
| Edge vs random walk at 0.5, pts | +0.3 [-0.9, +1.4] | -2.4 [-4.4, -0.4] | +0.0 [-4.4, +4.2] | +1.3 [-4.3, +6.8] | -0.9 [-9.3, +7.0] |
| Edge vs random walk at 0.618, pts | +0.2 [-1.0, +1.5] | -1.3 [-3.7, +1.2] | -1.1 [-5.5, +3.2] | -1.5 [-7.3, +4.8] | -1.7 [-11.1, +7.0] |
| Edge vs random walk at 0.705, pts | +0.4 [-0.7, +1.6] | -0.9 [-3.0, +1.4] | -1.9 [-6.4, +2.4] | -0.5 [-6.1, +5.4] | +2.8 [-6.2, +11.6] |
| Edge vs random walk at 0.786, pts | +0.4 [-0.6, +1.4] | -0.9 [-2.8, +0.9] | -1.1 [-5.3, +3.3] | +0.6 [-4.6, +5.9] | +0.6 [-9.3, +10.5] |
| Edge vs random walk at 0.886, pts | +0.4 [-0.4, +1.2] | +0.4 [-1.3, +2.2] | +0.1 [-3.6, +4.0] | -4.6 [-8.9, -0.3] | -0.8 [-7.8, +7.0] |
| **Zone 0.618–0.786 edge, pts** (✔ = survives Bonferroni m=5) | +0.3 [-0.7, +1.5] | -1.0 [-3.0, +1.0] | -1.4 [-5.3, +2.7] | -0.5 [-5.6, +4.9] | +0.5 [-8.4, +9.3] |
| Zone edge Jan–Jun, pts | +0.3 [-1.0, +1.6] | -0.5 [-3.2, +2.3] | +1.4 [-3.8, +6.9] | +1.2 [-5.5, +8.5] | -4.4 [-15.2, +7.4] |
| Zone edge Jul–Oct, pts | +0.4 [-1.3, +2.3] | -1.8 [-4.7, +1.3] | -5.4 [-11.5, +0.6] | -2.4 [-9.8, +5.7] | +5.2 [-9.0, +18.5] |
| Zone observations (n) | 20195 | 4888 | 1130 | 626 | 269 |

Edge = share reaching level 0 before the stop, minus the random-walk share from the actual position at first reach, in percentage points. ⚠ = fewer than 30 observations.

## Test 3 – v2.01 refinements (true-extreme anchor, 0.5 ATR strong-BOS skip)

**Test 3. Locked trade model (first in-zone quote, TP2 or stop), standard costs**

| Metric | M1 | M5 | M15 | M30 | H1 |
|---|---|---|---|---|---|
| Setups: baseline / anchor / skip / both | 11457 / 11457 / 5627 / 5627 | 2261 / 2261 / 1155 / 1155 | 727 / 727 / 344 / 344 | 376 / 376 / 167 / 167 | 172 / 172 / 73 / 73 |
| Setups whose anchor moved | 221 | 59 | 20 | 16 | 6 |
| Baseline: trades, mean R [95%] | 3770: -0.127 [-0.175, -0.081] | 948: -0.176 [-0.253, -0.099] | 280: -0.108 [-0.241, +0.028] | 155: -0.211 [-0.384, -0.029] | 66: -0.318 [-0.590, -0.048] |
| Anchor only: trades, mean R [95%] | 3761: -0.123 [-0.170, -0.078] | 943: -0.167 [-0.242, -0.091] | 279: -0.113 [-0.247, +0.024] | 152: -0.227 [-0.410, -0.041] | 66: -0.317 [-0.589, -0.047] |
| Skip only: trades, mean R [95%] | 1983: -0.105 [-0.164, -0.047] | 524: -0.175 [-0.266, -0.074] | 140: -0.164 [-0.367, +0.035] | 76: -0.349 [-0.567, -0.128] | 33: -0.472 [-0.763, -0.127] |
| Both (v2.01 on): trades, mean R [95%] | 1976: -0.102 [-0.161, -0.044] | 521: -0.167 [-0.259, -0.065] | 139: -0.174 [-0.381, +0.025] | 76: -0.350 [-0.566, -0.130] | 33: -0.472 [-0.763, -0.127] |
| Anchor − baseline, R, all (✔ = Bonferroni m=15) | +0.003 [-0.001, +0.009] | +0.009 [-0.000, +0.020] | -0.005 [-0.017, +0.001] | -0.017 [-0.054, +0.011] | +0.001 [+0.000, +0.002] |
| Anchor − baseline, R, Jan-Jun | +0.001 [-0.003, +0.005] | +0.008 [-0.005, +0.022] | +0.001 [-0.000, +0.002] | -0.007 [-0.060, +0.030] | +0.001 [+0.000, +0.003] |
| Anchor − baseline, R, Jul-Oct | +0.010 [-0.002, +0.027] | +0.012 [+0.001, +0.028] | -0.014 [-0.048, +0.000] | -0.027 [-0.088, +0.001] | +0.000 [+0.000, +0.001] |
| Skip − baseline, R, all (✔ = Bonferroni m=15) | +0.021 [-0.016, +0.060] | +0.002 [-0.062, +0.070] | -0.056 [-0.191, +0.073] | -0.138 [-0.316, +0.018] | -0.154 [-0.440, +0.133] |
| Skip − baseline, R, Jan-Jun | +0.005 [-0.039, +0.049] | -0.024 [-0.101, +0.060] | -0.133 [-0.311, +0.050] | -0.126 [-0.434, +0.092] | -0.101 [-0.521, +0.425] |
| Skip − baseline, R, Jul-Oct | +0.068 [-0.005, +0.141] | +0.043 [-0.063, +0.158] | +0.064 [-0.114, +0.250] | -0.117 [-0.276, +0.055] | -0.141 [-0.594, +0.267] |
| Both − baseline, R, all (✔ = Bonferroni m=15) | +0.024 [-0.011, +0.063] | +0.010 [-0.056, +0.080] | -0.066 [-0.200, +0.064] | -0.139 [-0.316, +0.017] | -0.154 [-0.440, +0.133] |
| Both − baseline, R, Jan-Jun | +0.006 [-0.037, +0.050] | -0.024 [-0.100, +0.059] | -0.133 [-0.312, +0.049] | -0.128 [-0.437, +0.090] | -0.101 [-0.521, +0.425] |
| Both − baseline, R, Jul-Oct | +0.075 [+0.007, +0.146] | +0.064 [-0.049, +0.182] | +0.038 [-0.143, +0.224] | -0.116 [-0.276, +0.056] | -0.141 [-0.594, +0.267] |

Paired differences resample the same calendar weeks for both arms. Skip-only and Both drop every setup whose BOS close cleared the level by ≥ 0.5 ATR, so they have far fewer trades.

## Test 4 – Does the BOS make the fib less accurate?

**Test 4. Variants A/B/C, corrected random-walk edge and locked trade model**

| Metric | M1 | M5 | M15 | M30 | H1 |
|---|---|---|---|---|---|
| Setups A / B / C | 11457 / 11154 / 20567 | 2261 / 2188 / 4091 | 727 / 701 / 1424 | 376 / 359 / 683 | 172 / 165 / 348 |
| Impulse runs past A's level 0 (share of matched A) | 77.1% | 77.3% | 74.0% | 71.8% | 75.2% |
| Median extension past A's level 0 (fib units) | 0.21 | 0.21 | 0.21 | 0.15 | 0.19 |
| A: price beyond level 0 before zone, % | 83.4 [82.7, 84.1] | 82.3 [81.0, 83.7] | 80.7 [78.5, 83.0] | 81.9 [78.3, 85.5] | 83.7 [77.2, 89.7] |
| A fib at BOS close: zone edge, pts | +0.3 [-0.7, +1.5] | -1.0 [-3.0, +1.0] | -1.4 [-5.3, +2.7] | -0.5 [-5.6, +4.9] | +0.5 [-8.4, +9.3] |
| A fib at BOS close: trades, mean R | 3770: -0.127 [-0.175, -0.081] | 948: -0.176 [-0.253, -0.099] | 280: -0.108 [-0.241, +0.028] | 155: -0.211 [-0.384, -0.029] | 66: -0.318 [-0.590, -0.048] |
| B BOS leg, completed: zone edge, pts | -0.3 [-1.1, +0.5] | -0.5 [-2.4, +1.4] | -1.6 [-5.1, +1.8] | +1.8 [-2.1, +5.9] | +2.4 [-5.5, +10.3] |
| B BOS leg, completed: trades, mean R | 4661: -0.101 [-0.138, -0.066] | 1083: -0.098 [-0.177, -0.016] | 344: -0.110 [-0.231, +0.003] | 168: +0.004 [-0.176, +0.190] | 70: -0.232 [-0.496, +0.043] |
| C non-BOS leg, completed: zone edge, pts | +0.6 [-0.1, +1.2] | -0.7 [-1.7, +0.3] | -0.2 [-2.0, +1.7] | +1.5 [-1.6, +4.4] | -0.1 [-3.5, +3.3] |
| C non-BOS leg, completed: trades, mean R | 10166: -0.157 [-0.183, -0.131] | 2435: -0.125 [-0.166, -0.085] | 886: -0.142 [-0.222, -0.066] | 433: -0.073 [-0.193, +0.041] | 217: -0.090 [-0.209, +0.022] |
| B − A, R, all (✔ = Bonferroni m=10) | +0.025 [-0.019, +0.071] | +0.078 [+0.008, +0.146] | -0.002 [-0.143, +0.136] | +0.215 [+0.046, +0.394] | +0.086 [-0.145, +0.337] |
| B − A, R, Jan-Jun | +0.008 [-0.038, +0.053] | +0.103 [+0.006, +0.189] | -0.032 [-0.230, +0.163] | +0.195 [-0.007, +0.402] | +0.019 [-0.302, +0.320] |
| B − A, R, Jul-Oct | +0.075 [-0.019, +0.169] | +0.041 [-0.066, +0.149] | +0.036 [-0.154, +0.221] | +0.229 [-0.052, +0.515] | +0.163 [-0.194, +0.582] |
| B − C, R, all (✔ = Bonferroni m=10) | +0.055 [+0.012, +0.103] | +0.027 [-0.056, +0.117] | +0.032 [-0.092, +0.154] | +0.077 [-0.111, +0.285] | -0.142 [-0.447, +0.170] |
| B − C, R, Jan-Jun | +0.047 [-0.004, +0.103] | +0.055 [-0.051, +0.160] | -0.016 [-0.188, +0.152] | +0.092 [-0.179, +0.398] | -0.057 [-0.496, +0.390] |
| B − C, R, Jul-Oct | +0.081 [-0.006, +0.178] | -0.015 [-0.151, +0.128] | +0.100 [-0.070, +0.272] | +0.082 [-0.193, +0.353] | -0.218 [-0.640, +0.248] |

B better than A ⇒ drawing at the BOS close hurts. B better than C ⇒ requiring a BOS helps.

## Test 5 – Counter-trend trades

**Test 5. Mean R by trend agreement (locked trade model)**

| Metric | M1 | M5 | M15 | M30 | H1 |
|---|---|---|---|---|---|
| T1 H1 structure: with-trend trades, mean R | 1240: -0.127 [-0.193, -0.064] | 322: -0.184 [-0.307, -0.064] | 89: -0.070 [-0.326, +0.160] | 50: -0.375 [-0.650, -0.074] | 28: -0.563 [-0.905, -0.184] ⚠ |
| T1 H1 structure: counter-trend trades, mean R | 1171: -0.176 [-0.262, -0.093] | 299: -0.152 [-0.278, -0.034] | 80: -0.170 [-0.423, +0.078] | 49: -0.147 [-0.456, +0.182] | 13: +0.309 [-0.391, +1.043] ⚠ |
| T1 H1 structure: counter − with, all (✔ = Bonferroni m=25) | -0.049 [-0.137, +0.044] | +0.032 [-0.127, +0.194] | -0.100 [-0.445, +0.250] | +0.228 [-0.179, +0.607] | +0.872 [+0.146, +1.662] |
| T1 H1 structure: counter − with, Jan-Jun | -0.038 [-0.130, +0.051] | +0.132 [-0.074, +0.332] | -0.111 [-0.533, +0.342] | +0.580 [+0.023, +1.108] | +0.435 [-0.670, +1.528] |
| T1 H1 structure: counter − with, Jul-Oct | -0.074 [-0.299, +0.177] | -0.120 [-0.407, +0.160] | -0.099 [-0.614, +0.493] | -0.093 [-0.673, +0.400] | +1.209 [+0.210, +2.415] |
| T2 H1 EMA50: with-trend trades, mean R | 1807: -0.158 [-0.215, -0.104] | 473: -0.173 [-0.286, -0.057] | 159: -0.093 [-0.264, +0.086] | 108: -0.286 [-0.520, -0.027] | 56: -0.366 [-0.653, -0.060] |
| T2 H1 EMA50: counter-trend trades, mean R | 1713: -0.101 [-0.172, -0.032] | 425: -0.163 [-0.278, -0.047] | 98: -0.186 [-0.411, +0.043] | 27: -0.218 [-0.644, +0.190] ⚠ | 4: -0.411 (no interval) ⚠ |
| T2 H1 EMA50: counter − with, all (✔ = Bonferroni m=25) | +0.057 [-0.024, +0.137] | +0.009 [-0.156, +0.168] | -0.094 [-0.358, +0.167] | +0.068 [-0.496, +0.586] | -0.046 (no interval) |
| T2 H1 EMA50: counter − with, Jan-Jun | +0.035 [-0.057, +0.122] | +0.080 [-0.115, +0.280] | -0.203 [-0.560, +0.179] | +0.301 [-0.532, +1.031] | +0.327 (no interval) |
| T2 H1 EMA50: counter − with, Jul-Oct | +0.121 [-0.051, +0.294] | -0.106 [-0.401, +0.148] | +0.069 [-0.294, +0.414] | -0.225 [-0.785, +0.395] | -0.383 (no interval) |
| T3 H1 24h momentum: with-trend trades, mean R | 1968: -0.138 [-0.191, -0.086] | 493: -0.115 [-0.228, +0.009] | 181: -0.028 [-0.190, +0.132] | 118: -0.142 [-0.348, +0.065] | 57: -0.249 [-0.528, +0.052] |
| T3 H1 24h momentum: counter-trend trades, mean R | 1781: -0.114 [-0.188, -0.043] | 451: -0.246 [-0.336, -0.158] | 98: -0.270 [-0.494, -0.037] | 37: -0.431 [-0.754, -0.084] | 9: -0.758 [-1.025, -0.139] ⚠ |
| T3 H1 24h momentum: counter − with, all (✔ = Bonferroni m=25) | +0.023 [-0.059, +0.105] | -0.131 [-0.279, +0.002] | -0.242 [-0.504, +0.036] | -0.289 [-0.707, +0.135] | -0.510 [-0.958, +0.125] |
| T3 H1 24h momentum: counter − with, Jan-Jun | +0.003 [-0.086, +0.088] | -0.153 [-0.317, +0.015] | -0.484 [-0.831, -0.148] | -0.068 [-0.691, +0.560] | -1.043 [-1.504, -0.600] |
| T3 H1 24h momentum: counter − with, Jul-Oct | +0.079 [-0.110, +0.281] | -0.109 [-0.392, +0.131] | +0.129 [-0.255, +0.531] | -0.502 [-0.966, -0.025] | +0.118 (no interval) |
| T4 H1 ADX/DMI: with-trend trades, mean R | 1043: -0.129 [-0.211, -0.047] | 231: -0.102 [-0.271, +0.056] | 72: +0.104 [-0.156, +0.361] | 47: -0.290 [-0.583, +0.061] | 29: -0.307 [-0.707, +0.054] ⚠ |
| T4 H1 ADX/DMI: counter-trend trades, mean R | 947: -0.095 [-0.179, -0.005] | 231: -0.079 [-0.235, +0.085] | 58: -0.321 [-0.612, -0.018] | 19: -0.510 [-0.893, -0.069] ⚠ | 1: -1.079 (no interval) ⚠ |
| T4 H1 ADX/DMI: counter − with, all (✔ = Bonferroni m=25) | +0.034 [-0.079, +0.152] | +0.023 [-0.185, +0.215] | -0.426 [-0.811, -0.046] | -0.219 [-0.785, +0.383] | -0.771 (no interval) |
| T4 H1 ADX/DMI: counter − with, Jan-Jun | -0.047 [-0.180, +0.085] | +0.047 [-0.208, +0.281] | -0.727 [-1.218, -0.270] | -0.085 [-1.041, +0.864] | -0.864 (no interval) |
| T4 H1 ADX/DMI: counter − with, Jul-Oct | +0.263 [+0.077, +0.478] | -0.023 [-0.336, +0.350] | +0.118 [-0.477, +0.768] | -0.415 [-1.019, +0.107] | n/a (0) |
| T5 EMA200 on own TF: with-trend trades, mean R | 2161: -0.131 [-0.185, -0.073] | 533: -0.198 [-0.287, -0.103] | 156: -0.106 [-0.285, +0.084] | 94: -0.279 [-0.516, -0.021] | 34: -0.515 [-0.868, -0.137] |
| T5 EMA200 on own TF: counter-trend trades, mean R | 1109: -0.125 [-0.217, -0.041] | 290: -0.116 [-0.256, +0.033] | 84: -0.217 [-0.451, +0.033] | 38: -0.001 [-0.400, +0.439] | 21: -0.097 [-0.508, +0.308] ⚠ |
| T5 EMA200 on own TF: counter − with, all (✔ = Bonferroni m=25) | +0.006 [-0.098, +0.100] | +0.083 [-0.076, +0.242] | -0.111 [-0.393, +0.177] | +0.277 [-0.243, +0.782] | +0.418 [-0.130, +0.944] |
| T5 EMA200 on own TF: counter − with, Jan-Jun | +0.041 [-0.061, +0.138] | +0.061 [-0.119, +0.246] | -0.261 [-0.630, +0.160] | +0.393 [-0.422, +1.135] | +0.410 [-0.373, +1.222] |
| T5 EMA200 on own TF: counter − with, Jul-Oct | -0.097 [-0.354, +0.114] | +0.121 [-0.174, +0.413] | +0.109 [-0.274, +0.485] | +0.205 [-0.370, +0.831] | +0.389 [-0.287, +1.077] |

T1–T4 use H1 bars closed before the setup is available. T5 was M1 EMA200 on M1 before; here it is EMA200 of each setup's own timeframe.

## Test 6 – Timeframe × management

**Test 6. EA engine on real ticks (one position, flat 21:55), USD 7/lot + 0.02 slippage**

| Metric | M1 | M5 | M15 | M30 | H1 |
|---|---|---|---|---|---|
| M0 TP2 all-out: trades, mean R (✔ = reliably ≠ 0, Bonferroni m=20) | 3375: -0.111 [-0.157, -0.062] ✔ | 843: -0.137 [-0.211, -0.056] | 263: -0.089 [-0.230, +0.060] | 137: -0.029 [-0.204, +0.147] | 62: -0.033 [-0.298, +0.231] |
| M0 TP2 all-out: Jan–Jun / Jul–Oct mean R | -0.100 / -0.139 | -0.101 / -0.192 | -0.030 / -0.178 | +0.162 / -0.259 | +0.109 / -0.206 |
| M0 TP2 all-out: win %, total R | 37.7%, -373.1 | 37.1%, -115.2 | 39.5%, -23.5 | 43.1%, -3.9 | 41.9%, -2.0 |
| M0 TP2 all-out: FTMO 10k 1% pass / Lucid $300 pass | 3% / 1% | 6% / 5% | 10% / 11% | 22% / 11% | 21% / 7% |
| M1 BE ladder: trades, mean R (✔ = Bonferroni m=20) | 3477: -0.099 [-0.137, -0.059] ✔ | 878: -0.134 [-0.193, -0.072] ✔ | 266: -0.029 [-0.155, +0.104] | 139: -0.022 [-0.184, +0.135] | 63: -0.035 [-0.257, +0.192] |
| M1 BE ladder: Jan–Jun / Jul–Oct mean R | -0.088 / -0.127 | -0.119 / -0.158 | +0.003 / -0.078 | +0.096 / -0.169 | +0.128 / -0.239 |
| M1 BE ladder: win %, total R | 24.9%, -342.5 | 21.4%, -117.8 | 26.7%, -7.8 | 30.2%, -3.1 | 33.3%, -2.2 |
| M1 BE ladder: FTMO 10k 1% pass / Lucid $300 pass | 3% / 1% | 2% / 2% | 23% / 16% | 22% / 8% | 17% / 1% |
| M2 lock at TP1: trades, mean R (✔ = Bonferroni m=20) | 3504: -0.093 [-0.126, -0.060] ✔ | 881: -0.087 [-0.135, -0.036] ✔ | 270: -0.032 [-0.124, +0.058] | 140: -0.049 [-0.175, +0.073] | 63: -0.044 [-0.227, +0.139] |
| M2 lock at TP1: Jan–Jun / Jul–Oct mean R | -0.074 / -0.143 | -0.075 / -0.106 | +0.012 / -0.101 | +0.078 / -0.208 | +0.141 / -0.275 |
| M2 lock at TP1: win %, total R | 58.0%, -326.4 | 59.6%, -76.2 | 61.9%, -8.7 | 59.3%, -6.8 | 57.1%, -2.8 |
| M2 lock at TP1: FTMO 10k 1% pass / Lucid $300 pass | 2% / 0% | 2% / 4% | 14% / 12% | 8% / 4% | 9% / 0% |
| M3 lock half: trades, mean R (✔ = Bonferroni m=20) | 3496: -0.100 [-0.135, -0.064] ✔ | 881: -0.126 [-0.174, -0.077] ✔ | 269: -0.055 [-0.167, +0.064] | 140: +0.009 [-0.145, +0.158] | 63: -0.006 [-0.223, +0.214] |
| M3 lock half: Jan–Jun / Jul–Oct mean R | -0.085 / -0.138 | -0.107 / -0.158 | -0.030 / -0.095 | +0.163 / -0.184 | +0.180 / -0.238 |
| M3 lock half: win %, total R | 57.8%, -348.8 | 59.5%, -111.4 | 61.3%, -14.9 | 60.0%, +1.3 | 57.1%, -0.4 |
| M3 lock half: FTMO 10k 1% pass / Lucid $300 pass | 3% / 1% | 1% / 1% | 12% / 10% | 33% / 10% | 27% / 2% |
