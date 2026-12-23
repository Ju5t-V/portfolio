"""Holding QQQ over the same two periods, price only (no dividends, no costs), from the
same minute bars. Each period runs from its first open to its last close, as the strategy's does."""
import sys
import numpy as np
import pandas as pd

bars = pd.read_parquet(sys.argv[1])
day = bars.index.date
close = bars["close"].groupby(day).last()
first = bars["open"].groupby(day).first()
split = pd.Timestamp("2024-01-01").date()

print("period,ret%,sharpe,dd%,days,first,last")
for name, inside in (("train", close.index < split), ("test", close.index >= split)):
    part, base = close[inside], first[inside].iloc[0]
    line = pd.concat([pd.Series([base]), part])
    r = (line / line.shift(1) - 1).iloc[1:]
    dd = (line / line.cummax() - 1).min()
    print(f"{name},{100 * (part.iloc[-1] / base - 1):.2f},{r.mean() / r.std() * np.sqrt(252):.2f},{100 * dd:.2f},{len(part)},{part.index[0]},{part.index[-1]}")
