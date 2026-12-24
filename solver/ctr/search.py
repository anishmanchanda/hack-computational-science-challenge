"""Exhaustive closure search. Writes every result file the app and README use.

    PYTHONPATH=solver python -m ctr.search            # everything, a few minutes
    PYTHONPATH=solver python -m ctr.search --quick    # skip pairs and towns
"""
from __future__ import annotations

import json
import os
import sys
import time
from multiprocessing import Pool

import numpy as np

from . import check, equilibrium, model, towns

LEVELS = [round(0.1 * k, 1) for k in range(1, 21)]
TOWN_SEEDS = 300
HELPS = -0.01  # percent: anything closer to zero is not called a gain
CERTIFIED = 1e-5  # largest saving (time units) any driver may have left
SAME = 0.001  # a trip whose time changes by under 0.1% counts as unchanged


def solve_checked(net, closed=(), warm=None):
    """Solve, check independently, and retry from scratch if a warm start falls short."""
    sol = equilibrium.solve(net, closed, warm)
    rep = check.certify(net, sol, closed)
    if rep["max_saving"] > 1e-7 and warm is not None:
        sol2 = equilibrium.solve(net, closed)
        rep2 = check.certify(net, sol2, closed)
        if rep2["max_saving"] < rep["max_saving"]:
            sol, rep = sol2, rep2
    if not rep["routes_ok"] or rep["max_unserved"] > 1e-6 * max(1.0, net.q.max()):
        raise RuntimeError("solver returned invalid routes")
    return sol, rep


def optimum_avg(net):
    """Average time if a planner assigned every route: equilibrium under marginal costs."""
    sol = equilibrium.solve(net.marginal())
    return float(sol.v @ net.cost(sol.v) / net.q.sum())


def options(net):
    """Every closure of one directed link, and every closure of a two-way road."""
    one = [(e,) for e in range(net.m)]
    two = [(e, net.reverse_of(e)) for e in range(net.m) if net.reverse_of(e) is not None and net.reverse_of(e) > e]
    return one, two


def row(net, closed, rep, base):
    cut = rep["cut_off_trips"]
    r = {"links": [net.link_ids[e] for e in closed], "cutOffTrips": cut, "maxSaving": rep["max_saving"]}
    if cut:
        return {**r, "avg": None, "pct": None, "faster": None, "slower": None, "same": None}
    rel = rep["od_time"] / base["od_time"] - 1
    return {
        **r, "avg": rep["avg_time"], "pct": 100 * (rep["avg_time"] / base["avg_time"] - 1),
        "faster": float(net.q[rel < -SAME].sum()), "slower": float(net.q[rel > SAME].sum()),
        "same": float(net.q[np.abs(rel) <= SAME].sum()),
    }


_cache = {}


def _base(name, level):
    if (name, level) not in _cache:
        net = model.load(name).scaled(level)
        _cache[name, level] = (net, *solve_checked(net))
    return _cache[name, level]


def _closure_job(args):
    name, level, closed = args
    net, sol, base = _base(name, level)
    _, rep = solve_checked(net, closed, sol)
    return row(net, closed, rep, base)


def _town_job(seed, **params):
    d = towns.town(seed, **params)
    if d is None:
        return {"seed": seed, "connected": False}
    net = model.from_dict(d)
    sol, base = solve_checked(net)
    one, two = options(net)
    rows = [row(net, c, solve_checked(net, c, sol)[1], base) for c in one + two]
    ok = [r for r in rows if r["pct"] is not None]
    best = min(ok, key=lambda r: r["pct"])
    worst_road = max((r for r in rows[len(one):] if r["pct"] is not None), key=lambda r: r["pct"], default=None)
    return {
        "seed": seed, "connected": True, "links": net.m, "trips": float(net.q.sum()), "avg": base["avg_time"],
        "bestPct": best["pct"], "bestLinks": best["links"], "worstPct": worst_road["pct"] if worst_road else None,
        "helpful": sum(r["pct"] < HELPS for r in ok), "tested": len(rows),
        "maxSaving": max([base["max_saving"]] + [r["maxSaving"] for r in rows]),
    }


def analyse(pool, name, pairs=True):
    net, sol, base = _base(name, 1.0)
    one, two = options(net)
    singles = pool.map(_closure_job, [(name, 1.0, c) for c in one + two], chunksize=4)
    out = {
        "network": name, "trips": float(net.q.sum()),
        "base": {"avg": base["avg_time"], "total": base["total_time"], "objective": base["objective"],
                 "maxSaving": base["max_saving"], "relativeGap": base["relative_gap"],
                 "flows": base["v"].tolist(), "optimumAvg": optimum_avg(net)},
        "oneWay": singles[:len(one)], "twoWay": singles[len(one):],
    }
    jobs = [(name, lv, c) for lv in LEVELS for c in one + two]
    res = pool.map(_closure_job, jobs, chunksize=len(one + two) // 6 + 1)
    sweep = []
    for i, lv in enumerate(LEVELS):
        block = res[i * len(one + two):(i + 1) * len(one + two)]
        ok = [r for r in block if r["pct"] is not None]
        n2, _, b2 = _base(name, lv)
        best = min(ok, key=lambda r: r["pct"])
        sweep.append({
            "level": lv, "avg": b2["avg_time"], "optimumAvg": optimum_avg(n2), "bestPct": best["pct"], "bestLinks": best["links"],
            "helpful": sum(r["pct"] < HELPS for r in ok), "tested": len(block),
            "maxSaving": max([b2["max_saving"]] + [r["maxSaving"] for r in block]),
            "pctByOption": [None if r["pct"] is None else round(r["pct"], 6) for r in block],
        })
        if name == "nyc":
            # Preserve distributional impacts for each hourly work-zone scenario.
            sweep[-1]["impact"] = [[r[k] for k in ("faster", "same", "slower", "cutOffTrips")] for r in block]
    out["sweep"] = sweep
    if pairs:
        out["pairs"] = {}
        sets = {
            "oneWay": [(i, j) for i in range(net.m) for j in range(i + 1, net.m)],
            "twoWay": [a + b for i, a in enumerate(two) for b in two[i + 1:]],
        }
        for kind, jobs in sets.items():
            if not jobs:
                continue
            res = pool.map(_closure_job, [(name, 1.0, c) for c in jobs], chunksize=20)
            ok = sorted((r for r in res if r["pct"] is not None), key=lambda r: r["pct"])
            out["pairs"][kind] = {
                "tested": len(res), "cutOff": len(res) - len(ok), "helpful": sum(r["pct"] < HELPS for r in ok),
                "best": ok[:5], "maxSaving": max(r["maxSaving"] for r in res),
            }
    return out


def save(name, obj):
    (model.ROOT / "results").mkdir(exist_ok=True)
    (model.ROOT / "results" / f"{name}.json").write_text(json.dumps(obj, indent=1) + "\n")


def main():
    quick = "--quick" in sys.argv
    t0 = time.time()
    say = lambda *a: print(f"[{time.time() - t0:5.0f}s]", *a, flush=True)
    with Pool(min(6, os.cpu_count() or 1)) as pool:
        if not quick:
            rows = pool.map(_town_job, range(TOWN_SEEDS), chunksize=2)
            ok = [r for r in rows if r["connected"]]
            best = min(ok, key=lambda r: r["bestPct"])
            save("towns", {
                "seeds": TOWN_SEEDS, "connected": len(ok), "withHelpful": sum(r["helpful"] > 0 for r in ok),
                "closuresTested": sum(r["tested"] for r in ok), "helpfulClosures": sum(r["helpful"] for r in ok),
                "maxSaving": max(r["maxSaving"] for r in ok), "bestSeed": best["seed"], "bestPct": best["bestPct"],
                "helpsBelowPct": HELPS, "towns": rows,
            })
            (model.ROOT / "data/town.json").write_text(json.dumps(towns.town(best["seed"]), indent=1) + "\n")
            say("towns", len(ok), "with a helpful closure", sum(r["helpful"] > 0 for r in ok), "best", best["seed"], best["bestPct"])
    # a fresh pool, so that workers do not hold an old town.json
    with Pool(min(6, os.cpu_count() or 1)) as pool:
        for name in ("braess", "town", "siouxfalls"):
            r = analyse(pool, name, pairs=not quick)
            if quick and (old := model.ROOT / "results" / f"{name}.json").exists():
                r["pairs"] = json.loads(old.read_text()).get("pairs", {})
            save(name, r)
            say(name, "average", r["base"]["avg"], "best single", min(x["pct"] for x in r["oneWay"] + r["twoWay"] if x["pct"] is not None))
    worst = {}
    for name in ("braess", "town", "siouxfalls"):
        r = json.loads((model.ROOT / "results" / f"{name}.json").read_text())
        worst[name] = max([r["base"]["maxSaving"]] + [x["maxSaving"] for x in r["oneWay"] + r["twoWay"] + r["sweep"]]
                          + [p["maxSaving"] for p in r["pairs"].values()])
    worst["towns"] = json.loads((model.ROOT / "results/towns.json").read_text())["maxSaving"]
    say("largest saving left to any driver, over every solve:", worst)
    if max(worst.values()) > CERTIFIED:
        sys.exit("a solve failed the equilibrium check")


if __name__ == "__main__":
    main()
