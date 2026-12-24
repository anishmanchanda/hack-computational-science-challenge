"""Additional neighbourhood and paired generator experiments."""
import os
import sys
from itertools import product
from multiprocessing import Pool

from .search import analyse, save, CERTIFIED, _town_job


def neighbourhood(pool):
    result = analyse(pool, "nyc", pairs=False)
    result["pairs"] = {}
    rows = result["oneWay"] + result["twoWay"]
    if max(r["maxSaving"] for r in [result["base"], *rows, *result["sweep"]]) > CERTIFIED:
        raise ValueError("NYC equilibrium check failed")
    save("nyc", result)
    viable = sorted((r for r in rows if not r["cutOffTrips"]), key=lambda r: r["pct"])
    print("NYC", len(viable), viable[0], viable[-1], flush=True)


def trial(args):
    seed, layout, side, load, power = args
    settings = dict(layout=layout, side=side, load=load, power=power)
    return {**settings, **_town_job(seed, **settings)}


def sensitivity(pool):
    design = product(range(300, 316), ("grid", "sparse", "rings"), (3, 4), (0.3, 0.55, 0.8), (2, 4))
    rows = pool.map(trial, list(design), chunksize=2)
    if max(r.get("maxSaving", 0) for r in rows) > CERTIFIED:
        raise ValueError("Town equilibrium check failed")
    save("sensitivity", rows)
    for key in ("layout", "side", "load", "power"):
        for value in sorted({r[key] for r in rows}):
            group = [r for r in rows if r[key] == value and r["connected"]]
            print(key, value, sum(r["helpful"] > 0 for r in group), "/", len(group))


if __name__ == "__main__":
    with Pool(min(4, os.cpu_count() or 1)) as pool:
        if "--towns-only" not in sys.argv:
            neighbourhood(pool)
        if "--nyc-only" not in sys.argv:
            sensitivity(pool)
