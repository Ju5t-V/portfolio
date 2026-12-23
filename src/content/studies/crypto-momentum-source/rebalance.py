"""One real rebalance for the page, picked by a rule, not by its result: the latest one on
the published schedule that ranks all 29 coins and has a full five-day hold after it.
One basket can go either way, so the averages cover every rebalance in the test years.
They are before costs and funding. On a ranking day the faulty backtest paid the new basket;
the corrected one pays the old basket, which is the one still held."""
import contextlib, io, json, runpy, sys
from pathlib import Path

HOLD = 5
with contextlib.redirect_stdout(io.StringIO()):
    study = runpy.run_path(str(Path(__file__).with_name("start_days.py")))
close, phase = study["close"], study["phase"]
weights = study["targets"](close, offset=phase)
move14 = close / close.shift(14) - 1
move1 = close / close.shift(1) - 1

days = close.index[300 + phase :: HOLD]
full = [d for d in days if move14.loc[d].notna().all() and close.index.get_loc(d) + HOLD < len(close)]
day = full[-1]
after = close.index[close.index.get_loc(day) + 1]

rows = [
    dict(
        coin=c.removesuffix("USDT"),
        side="long" if w > 0 else "short" if w < 0 else "none",
        weight=round(100 * w, 2),
        move14=round(100 * move14.loc[day, c], 2),
        rankingDay=round(100 * move1.loc[day, c], 2),
        nextDay=round(100 * move1.loc[after, c], 2),
    )
    for c, w in weights.loc[day].items()
]
rows.sort(key=lambda r: -r["move14"])

def book(d):
    return round(100 * float((weights.loc[day] * move1.loc[d]).sum()), 2)

test = [d for d in days if d.year >= 2024 and close.index.get_loc(d) + 1 < len(close)]
same = [100 * float((weights.loc[d] * move1.loc[d]).sum()) for d in test]
held = weights.shift(1).fillna(0.0)
old = [100 * float((held.loc[d] * move1.loc[d].fillna(0.0)).sum()) for d in test]
then = [100 * float((weights.loc[d] * move1.shift(-1).loc[d]).sum()) for d in test]
json.dump(
    dict(
        rankingDay=str(day.date()), nextDay=str(after.date()),
        basketRankingDay=book(day), basketNextDay=book(after),
        rebalances=len(test), firstRebalance=str(test[0].date()), lastRebalance=str(test[-1].date()),
        averageRankingDayNewBasket=round(sum(same) / len(same), 2),
        averageRankingDayOldBasket=round(sum(old) / len(old), 2),
        averageNextDayNewBasket=round(sum(then) / len(then), 2),
        coins=rows,
    ),
    sys.stdout, indent=1,
)
print()
