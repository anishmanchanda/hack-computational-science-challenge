"""Recheck the new neighbourhood, hourly inputs and factorial design."""
import json
from itertools import product

import pytest

from ctr import experiments, model, search, towns


def result(name):
    return json.loads((model.ROOT / "results" / f"{name}.json").read_text())


def test_neighbourhood_inputs_and_coverage():
    net = model.load("nyc")
    raw = json.loads((model.ROOT / "data/nyc.json").read_text())
    assert len(set(n["osm"] for n in raw["nodes"])) == net.n
    assert len(net.q) == net.n * (net.n - 1) and (net.q == 3).all()
    assert len(set(zip(net.tail, net.head))) == net.m
    assert all(l["metres"] > 0 and l["street"] for l in raw["links"])
    assert not search.solve_checked(net)[1]["cut_off_trips"]
    saved = result("nyc")
    assert [s["level"] for s in saved["sweep"]] == search.LEVELS
    for s in saved["sweep"]:
        assert s["maxSaving"] < search.CERTIFIED
        for impact, pct in zip(s["impact"], s["pctByOption"], strict=True):
            faster, same, slower, cut = impact
            if pct is None:
                assert cut > 0 and faster is None and slower is None and same is None
            else:
                assert cut == 0
                assert faster + same + slower == pytest.approx(net.q.sum() * s["level"])
        assert s["helpful"] == 0


def test_sensitivity_design_and_replay():
    trials = result("sensitivity")
    keys = ("seed", "layout", "side", "load", "power")
    design = set(product(range(300, 316), ("grid", "sparse", "rings"), (3, 4), (0.3, 0.55, 0.8), (2, 4)))
    assert {tuple(r[k] for k in keys) for r in trials} == design
    assert len(trials) == len(design)
    for r in trials:
        if r["connected"]:
            assert r["maxSaving"] < search.CERTIFIED
            assert (r["bestPct"] < search.HELPS) == (r["helpful"] > 0)
            assert r["tested"] * 2 == 3 * r["links"]
    for layout in ("grid", "sparse", "rings"):
        example = next(r for r in trials if r.get("helpful") and r["layout"] == layout)
        rerun = experiments.trial(tuple(example[k] for k in keys))
        assert rerun["helpful"] == example["helpful"]
        assert rerun["bestPct"] == pytest.approx(example["bestPct"], abs=1e-6)
        settings = {k: example[k] for k in keys if k != "power"}
        a, b = (towns.town(**settings, power=p) for p in (2, 4))
        assert a["nodes"] == b["nodes"] and a["demand"] == b["demand"]
        assert all({**link, "power": 4} == other for link, other in zip(a["links"], b["links"], strict=True))
