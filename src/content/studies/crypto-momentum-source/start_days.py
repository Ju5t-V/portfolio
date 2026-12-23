"""Second implementation of the rule, sharing no code with the published scripts.
A basket ranked on day t's close earns from day t+1. Reads the local Bybit files only."""
import json, sys
from pathlib import Path
import numpy as np
import pandas as pd

DATA = Path(sys.argv[1])

def load():
    close, fund = {}, {}
    for f in sorted(DATA.glob("*_D.json")):
        s = f.name.split("_")[0]
        k = pd.DataFrame(json.loads(f.read_text())).iloc[:, :6].astype(float)
        close[s] = pd.Series(k[4].values, index=pd.to_datetime(k[0], unit="ms").dt.normalize())
        p = DATA / f"{s}_FUND.json"
        if p.exists():
            r = pd.DataFrame(json.loads(p.read_text()))
            day = pd.to_datetime(r["fundingRateTimestamp"].astype("int64"), unit="ms").dt.normalize()
            fund[s] = r["fundingRate"].astype(float).groupby(day.values).sum()
    close = pd.DataFrame(close).sort_index()
    fund = pd.DataFrame(fund).reindex(index=close.index, columns=close.columns).fillna(0.0)
    return close, fund

def targets(close, offset=0, start=300, lookback=14, hold=5, frac=0.25):
    log = np.log(close).diff()
    vol = log.shift(1).rolling(30, min_periods=21).std(ddof=0)
    mom = close / close.shift(lookback) - 1
    w = pd.DataFrame(np.nan, index=close.index, columns=close.columns)
    for t in close.index[start + offset :: hold]:
        ok = mom.loc[t].notna() & (vol.loc[t] > 0)
        rank = mom.loc[t][ok].sort_values(kind="stable")
        if len(rank) < 10:
            continue
        k = max(2, int(len(rank) * frac))
        inv = 1 / vol.loc[t]
        row = pd.Series(0.0, index=close.columns)
        row[rank.index[-k:]] = 0.5 * inv[rank.index[-k:]] / inv[rank.index[-k:]].sum()
        row[rank.index[:k]] = -0.5 * inv[rank.index[:k]] / inv[rank.index[:k]].sum()
        w.loc[t] = row
    return w.ffill().fillna(0.0)

def daily(close, fund, w, lag, cost=0.0025):
    held = w.shift(lag).fillna(0.0)
    ret = close / close.shift(1) - 1
    gross = (held * (ret - fund).where(ret.notna(), 0.0)).sum(axis=1)
    return gross - w.diff().abs().sum(axis=1) * cost / 2

def stats(x):
    eq = (1 + x).cumprod()
    return (100 * x.mean() * 365, x.mean() / x.std(ddof=0) * 365 ** 0.5, 100 * (1 - eq / eq.cummax()).max())

close, fund = load()
ready = ((close / close.shift(14)).notna() & (np.log(close).diff().shift(1).rolling(30).count() > 20)).sum(axis=1).values
first = next(i for i in range(300, len(close)) if ready[i] >= 10)
phase = (first - 300) % 5
print(f"{close.shape[1]} coins, {close.index[0].date()} to {close.index[-1].date()}; published schedule = start day +{phase}")

def test(r):
    return r[r.index >= "2024"]

def fmt(x):
    a = stats(x)
    return f"{a[0]:6.1f}% {a[1]:5.2f} {a[2]:5.1f}%"

for name, coins in (("all coins", None), ("listed before 2022", "2022")):
    c = close if coins is None else close.loc[:, close.apply(pd.Series.first_valid_index) < coins]
    f = fund[c.columns]
    runs = {o: targets(c, offset=o) for o in range(5)}
    print(f"\n{name} ({c.shape[1]}), 25 bp + funding: return, Sharpe, max drawdown")
    print("start day   test, same day (published)   test, next day          train, next day")
    out = {0: [], 1: []}
    for o, w in runs.items():
        for L in (0, 1):
            out[L].append(daily(c, f, w, L))
        print(f"  +{o}{'*' if o == phase else ' '}     {fmt(test(out[0][-1]))}        {fmt(test(out[1][-1]))}    {fmt(out[1][-1][out[1][-1].index < '2024'])}")
    for L, lab in ((0, "same day"), (1, "next day")):
        r = sum(out[L]) / 5
        t = test(r)
        rng = np.random.default_rng(7)
        n, b = len(t), 20
        boot = []
        for _ in range(5000):
            st = rng.integers(0, n - b + 1, n // b + 1)
            x = np.concatenate([t.values[i:i + b] for i in st])[:n]
            boot.append(x.mean() / x.std() * 365 ** 0.5)
        lo, hi = np.percentile(boot, [2.5, 97.5])
        print(f"  a fifth in each, {lab}: train {fmt(r[r.index < '2024'])} | test {fmt(t)}  Sharpe 95% range {lo:.2f} to {hi:.2f}")
        print("     years " + "  ".join(f"{y} {stats(g)[0]:.1f}%" for y, g in r.groupby(r.index.year) if y > 2020))

cut = close.index[1500]
short = close[close.index <= cut]
base = targets(close)
assert targets(short).equals(base[base.index <= cut]), "a target uses later prices"
print("\ntargets do not change when later prices are removed: ok")
