# Fibonacci BOS Fast v2 — local verification and performance report

**Completed 7 November 2026 · XAUUSD · H1 · MetaQuotes-Demo**

## Finding

The supplied v2 source compiles cleanly and runs in MT5. Its faster pivot settings shorten the confirmation requirement, but the tested Fibonacci/stop/filter combination has **not demonstrated a reliable improvement in trading accuracy or profitability**.

With a full-position TP2 exit model, v2 earned **+4.23R over 35 simulated trades in January–June**, then lost **−5.76R over 28 trades in July–October** after recorded spreads and assumed execution costs. The later-period profitable-trade rate was **39.3%** and profit factor **0.62**. Across all ten months, the result was **−1.53R over 63 trades**. R is initial price risk per trade, not an account percentage or cash return.

The appropriate outcome is a technically verified research indicator, **not an optimized trading system**. No indicator parameters were changed after inspecting the performance results.

![Simulation overview](Performance_Overview.png)

## What was verified locally

| Check | Observed result |
|---|---|
| Installation | Confirmed MT5’s actual data folder using File → Open Data Folder and the running terminal connection. Installed under MQL5/Indicators/Fib with its own v2 name. |
| Original protection | Original installed source and EX5 were backed up. The original indicator files were not replaced. |
| Compilation | MetaEditor builds 6296 and subsequently 6304: **0 errors, 0 warnings**. Final EX5 is X64 Regular from build 6304. |
| Source changes in this local continuation | None were needed for compilation. The delivered source matches the handoff v2 source exactly. |
| Account chart | V2 panel, ZigZag, entry zone, target/stop lines and two-decimal prices were observed on XAUUSD H1. The initial monitor correctly remained HISTORY – WAIT NEW BOS. |
| Native visual replay | MT5 build 6304, XAUUSD H1, 1–5 November 2026 end-exclusive, “Every tick based on real ticks”: **1,257,410 ticks, 66 bars, test completed**. |
| Replay behavior | New bullish BOS alerts appeared at 2 November 16:00 and 4 November 08:00. Untouched setups expired. No zone touch or target/stop event occurred in that particular short replay. |
| Native core checks | **23 assertions passed, 0 failures**, in a tester-only MQL5 harness using the production core routines. Tests used synthetic quotes and notification-count wrappers. |
| Independent replay validation | Checked worked level examples, quote sides, entry/exit chronology, pre-entry invalidation, gaps across zones and conservative target fills. Both native visual-replay setup times and all displayed entry/TP/SL prices matched the Python signal translation. |
| Previous handoff checks | The supplied 51-check C++ report remains prior evidence. It was not rerun on Windows; it is not an MT5 compile or backtest log. |

The 23 native checks cover bullish/bearish level symmetry, broker tick rounding, the structural stop, no same-BOS-candle entry, no pre-eligibility entry, no targets before entry, Ask/Bid entry and exit sides, no target on the entry observation, TP milestones, terminal stop and TP3 behavior, spread rejection, pending expiry, gaps across the zone and historical setups staying inactive. The checker deliberately exits after initialization and one tester tick; it is not a historical performance test and refuses to run on an account chart.

Compilation and indicator visual testing are separate checks in MetaTrader’s workflow. The long performance comparison below was a **separate local quote replay**, not an MT5 order-trading backtest. See the official [compilation documentation](https://www.metatrader5.com/en/metaeditor/help/development/compile) and [indicator testing documentation](https://www.mql5.com/en/book/applications/indicators_make/indicators_test).

Popup delivery on a newly formed live setup, audible alerts, push delivery and email delivery were **not verified**. Journal alert output and core event ordering were verified. The indicator contains no order-placement logic; no live or demo orders were submitted by this work.

![Completed MT5 visual test](MT5_H1_Visual_Test.png)

## Data and predetermined comparison

The data source was **MetaQuotes-Demo**, not an independently supplied live broker feed. The analysis used **129,983,906 recorded Bid/Ask records from January–October 2026**. H1 signals had pre-2026 warm-up history; 16,706 H1 bars from 2024 through the start of 6 November were retrieved. M15 and H4 bars were also available, but their trading performance was not tested.

The period split and six settings variants were written down before the performance replay:

- **Earlier/development period:** 1 January–1 July 2026, end-exclusive.
- **Later test period:** 1 July–1 November 2026, end-exclusive.
- **No search or optimization** was conducted. The later period was not used to retune settings. It is now observed data and should not be reused as an untouched test for future tuning.

All records had finite positive Bid and Ask ≥ Bid and nondecreasing timestamps. Every historical M1 bar with tick activity had at least one corresponding recorded quote; **zero M1 or H1 coverage gaps** were found by that test. This establishes interval coverage, not proof that every original market tick is present or that the demo feed is executable elsewhere.

| Month | Quote records | Median spread, price units | 95th-percentile spread | Missing active M1 intervals |
|---|---:|---:|---:|---:|
| 2026-01 | 18,446,803 | 0.16 | 0.23 | 0 |
| 2026-02 | 17,121,862 | 0.12 | 0.21 | 0 |
| 2026-03 | 15,769,883 | 0.17 | 0.25 | 0 |
| 2026-04 | 10,945,070 | 0.17 | 0.25 | 0 |
| 2026-05 | 10,279,114 | 0.17 | 0.25 | 0 |
| 2026-06 | 13,047,453 | 0.15 | 0.23 | 0 |
| 2026-07 | 13,131,847 | 0.25 | 0.45 | 0 |
| 2026-08 | 10,992,856 | 0.30 | 0.55 | 0 |
| 2026-09 | 10,667,469 | 0.33 | 0.52 | 0 |
| 2026-10 | 9,581,549 | 0.36 | 0.55 | 0 |

Spreads widened in the later period. This is an observed feature of this feed; the experiment does not establish it as the sole cause of the weaker results.

## Entry, exit and cost model chosen

The full-position TP2 rule was selected before measuring performance. It gives every settings variant a clear exit without introducing additional choices about partial-exit fractions or trailing stops. For full v2, TP2 is the impulse extreme (Fibonacci 0.000). This is a consistent comparison rule, not a claim that TP2 is the optimal exit.

1. **Signal:** a completed H1 BOS candle under the tested pivot, Fibonacci and filter settings. No entry before the signal becomes available; no additional H1 rejection candle is required after a zone touch.
2. **Entry:** the first valid recorded Ask inside the zone for a buy, or Bid inside the zone for a sell. A quote jumping entirely over the box does not create a fill. No new entries at/after **21:45 UTC**.
3. **Position policy:** at most one simulated position per variant. A newer setup replaces a pending setup; it does not close a position already open. A newer still-valid pending setup may be used after that position exits. This is a research rule: the indicator itself only monitors the latest setup and is not a position manager.
4. **Pending life:** the same 12 eligible-bar expiry for every variant, including original settings. The thirteenth eligible bar expires an untouched setup. Stop-level invalidation before entry is not counted as a losing trade.
5. **Exit:** the whole position exits at TP2 or its original fixed stop. There are no partial exits, trailing stops or breakeven moves. TP1 is informational. If still open, exit at the first quote at/after **21:55 UTC**, to make the test primarily intraday. These time rules belong to the simulation and were not added to the indicator.
6. **Execution:** buys exit against Bid and sells against Ask. Stop gaps use the actual observed executable quote. TP2 execution is capped at the target, without favorable gap credit. There is no target or re-entry on the same quote as entry/exit respectively.
7. **Costs:** historical Bid/Ask spread is included directly. The main scenario adds **US$7 per standard lot round turn** and **0.02 gold-price units of adverse slippage** at entry and stop/time exits. A TP2 limit exit has no extra slippage. The stress case uses $14 and 0.05. These are stated assumptions, not a confirmed live broker tariff.
8. **Sizing/statistics:** results are normalized by initial price risk including assumed entry slippage, in R. Risk is fixed per trade without compounding. No account lot sizes, leverage constraints or account-return percentages are inferred. Quote-marked drawdown includes estimated closing costs and can exceed closed-trade drawdown.

The terminal’s read-only profit calculator returned **US$100 per 1.00 XAUUSD price move for one standard lot**, checked at three price levels. That conversion was used to normalize commission. The sampled 134 historical demo deals had zero recorded commission/fee, which does not establish live costs. [MetaQuotes documents this calculator as an estimate in account currency](https://www.mql5.com/en/docs/python_metatrader5/mt5ordercalcprofit_py).

One v2 position entered on **16 February at 07:03 UTC** had no executable quote at the flatten time and closed on **17 February at 01:00 UTC**. Its simulated result was +0.516R before any funding charge. Historical swap rates were unavailable, so that charge is excluded. Removing this trade leaves the earlier-period mean near **+0.109R**; the negative later-period result is unchanged. No positions or pending setups remained at the end, and none were marked unresolved by the coverage checks.

## Full v2 results

Main assumed-cost scenario:

| Metric | January–June | July–October |
|---|---:|---:|
| Simulated trades | 35 | 28 |
| TP2 exits | 10 | 4 |
| Stop exits | 11 | 14 |
| Time exits | 14 | 10 |
| Profitable-trade rate | 45.7% | 39.3% |
| Mean result per trade | +0.121R | -0.206R |
| Total closed-trade result | +4.23R | -5.76R |
| Profit factor | 1.32 | 0.62 |
| Closed-trade maximum drawdown | 4.67R | 7.52R |
| Longest losing streak | 5 | 6 |
| Quote-marked maximum drawdown | 6.30R | 7.62R |
| Mean holding time | 8.01 hours | 3.53 hours |

**Win rate is the fraction of all closed trades with a positive result, including profitable time exits. It is not TP2 hit rate.** In the later period, TP2 was reached on 4/28 trades (**14.3%**); 14 hit the stop and 10 exited on time. Seven of the time exits were profitable, bringing total profitable trades to 11/28.

The later-period mean’s approximate 95% interval, using 5,000 bootstrap resamples of calendar weeks, is **−0.644R to +0.167R per trade**. The Wilson 95% interval for the profitable-trade rate is **23.6%–57.6%**. Both the loss and the substantial uncertainty matter: this is not evidence of a reliable positive edge. Week resampling is an uncertainty estimate, not a guarantee of independence or future performance.

The worst individual later-period result was **−1.047R** under the main assumptions, illustrating that a quoted stop does not cap a gapped/slipped loss exactly at 1R.

## Separating the settings changes

Every row uses the same corrected quote-entry model, time exits and expiry. Row A does **not** use the original indicator’s flawed historical OHLC target tracking.

- **A:** original depth/backstep 12/3; entry 0.705–0.805; targets 0.500/0.205/−0.265; fixed zone stop of 300 ticks; new ATR quality filters off.
- **B:** A with depth/backstep 4/2 only.
- **C:** B with entry 0.618–0.786 and targets 0.382/0.000/−0.272.
- **D:** C plus the v2 swing/BOS/impulse/RR/spread filters, retaining the legacy zone stop.
- **E:** D plus the v2 structural stop and ATR buffer: the full supplied v2 defaults.
- **F:** E with depth/backstep returned to 12/3, a second way to examine speed while retaining the v2 levels, filters and stop.

| Variant | Jan–Jun trades | Jan–Jun mean | Jul–Oct trades | Jul–Oct mean | Jul–Oct profitable | Jul–Oct PF |
|---|---:|---:|---:|---:|---:|---:|
| A · Original settings | 7 | +1.670R | 2 | -1.018R | 0.0% | 0.00 |
| B · Faster pivots | 28 | -0.001R | 23 | -0.211R | 21.7% | 0.74 |
| C · New Fibonacci | 38 | +0.083R | 27 | -0.314R | 25.9% | 0.58 |
| D · Add filters | 34 | -0.034R | 25 | -0.294R | 28.0% | 0.60 |
| E · Full v2 | 35 | +0.121R | 28 | -0.206R | 39.3% | 0.62 |
| F · v2 with slower pivots | 9 | +0.038R | 4 | +0.197R | 75.0% | 1.79 |

Interpretation:

- Faster pivots produced more accepted setups: **71 with original settings versus 185 after the speed change**, and **173 with full v2**, across the ten months. Full v2 had 96 earlier-period and 77 later-period setups, with 63 simulated entries overall.
- The new Fibonacci bundle increased entry frequency, but **did not improve later-period expectancy** relative to faster pivots with the old ratios (C versus B). This changes the zone and all targets together; it does not isolate each Fibonacci ratio individually.
- Filters made only a small numerical later-period difference under the legacy stop (D versus C). The structural stop improved that comparison further (E versus D), but full v2 still lost in the later period. These are conditional comparisons with changing trade samples, not proof of causation or significance.
- The apparent positive later result for slower-pivot v2 (F) rests on **four trades**. Original settings had only **two later-period trades**. Neither supports choosing a winner or declaring a stable accuracy difference.
- The wide uncertainty ranges, multiple related comparisons and small trade samples prevent a reliable ranking. No parameter recommendation was selected from the best-looking row.

## Sensitivity to assumed costs

| Cost scenario | Jan–Jun mean | Jul–Oct mean | Jul–Oct total |
|---|---:|---:|---:|
| Recorded spread only | +0.124R | -0.201R | -5.63R |
| Spread + $7/lot + $0.02 slippage | +0.121R | -0.206R | -5.76R |
| Spread + $14/lot + $0.05 slippage | +0.117R | -0.211R | -5.91R |

The later-period result is negative even with recorded spread alone. The assumed extra fees/slippage are therefore not the only reason this test loses. Real execution could be worse because latency, available liquidity, rejected orders and broker-specific restrictions are not modeled.

## Will it work on all timeframes?

**The code uses the attached chart’s timeframe and has no H1-only restriction. However, only XAUUSD H1 was verified visually and evaluated for performance here. Other timeframes are not validated as profitable or equally accurate.** A chart must have enough completed bars for pivots and the ATR warm-up.

H1 confirmation is currently obtained by using an **H1 chart**. Putting the indicator on M5 or M15 changes its pivots and BOS confirmation to M5 or M15. It does not independently consult an H1 chart. Retaining H1 confirmation on a lower-timeframe display would require a separate multi-timeframe filter.

With default depth 4 and expiry 12 bars, the approximate trading-time scales are:

| Chart | Right-side pivot confirmation | Untouched setup eligibility |
|---|---|---|
| M1 | 4 subsequent completed minutes | 12 bars, about 12 trading minutes |
| M5 | 20 trading minutes | About 1 trading hour |
| M15 | 1 trading hour | About 3 trading hours |
| M30 | 2 trading hours | About 6 trading hours |
| H1 | 4 trading hours | About 12 trading hours |
| H4 | 16 trading hours | About 48 trading hours |
| D1 | 4 subsequent daily bars | 12 daily bars |

These are pivot-confirmation waits after the pivot bar, not guarantees of how soon a BOS or entry appears. Gaps/weekends change elapsed clock time. Depth 12 → 4 removes eight right-side H1 confirmation bars, but changed swing selection and filters can delay, remove or create different signals. No CPU-speed benchmark or claim that every entry occurs eight hours earlier is made.

Lower timeframes can create more noise and make spreads large relative to setup risk; higher timeframes produce longer-lived swings and stops. ATR scaling does not make one parameter set optimal everywhere. Keep the validated **H1 chart** to preserve the requested confirmation behavior while evaluating further.

## Remaining limitations and next decision

The installed indicator remains visual-only. A zone alert is an observed quote, not proof of a fill. The latest accepted setup replaces the prior monitor, even if a person still holds a position. Reloads, input/timeframe changes and history rebuilds reset monitoring; prior drawings cannot reactivate it. The newest ZigZag leg can change on confirmed same-direction extensions; the optional live leg repaints. It should not be described as wholly non-repainting.

There is no lot-sizing policy, live position manager, partial-exit rule, news/session filter or separate H1 trend filter in the indicator. The test-only intraday cutoff and position-management rules are additional assumptions. The original optional license system remains enabled by default, expiring **31 December 2026 at 23:59 platform/server time**.

For the requested intraday/H1 use, the evidence supports keeping this as a **demo/forward-testing research tool**, not claiming “more accurate” or using the supplied ratios as a validated live setup. A future improvement should define its change in advance, use the intended broker’s costs and quotes, and reserve genuinely new data for evaluation. Changing settings against the now-observed July–October period would consume that test period.

## Delivered evidence and reproducibility

- `Fibonacci_BOS_Fast_v2.mq5` and `.ex5`: unchanged v2 source and clean final binary; installed copy of the final binary matches.
- `Fibonacci_BOS_Fast_v2.log`: full final compilation log; `MT5_Visual_Test.log` and `MT5_Native_Checks.log`: complete MT5 evidence.
- `Performance_Results.json`, `Data_Coverage.json`: all six variants and coverage results.
- The ZIP also contains trade-by-trade results, signal records, the predetermined research plan, read-only collection/replay programs and the guarded native checker. Large raw quote caches remain in the local work folder and are not bundled.

Source SHA-256: `4bdc291bc47d327b206adf06feb9aeb3846077b4040b2d5b13ea4877729e8503`

Final EX5 SHA-256: `cf76bda8a55d1b936635eab45708fd80ae0cfaf5faf776d910ba87310ecd07ec`

The source was not altered between the visual replay and the final recompile. The binary was rebuilt after MetaEditor updated to build 6304; compilation logs and the tested-source identity are retained rather than treating the earlier C++ checks as a native compiler result.
