"""Recheck the new neighbourhood, hourly inputs and factorial design."""
import json
from itertools import product

import pytest

from ctr import calibrate, experiments, model, search, towns


def result(name):
    return json.loads((model.ROOT / "results" / f"{name}.json").read_text())


def test_neighbourhood_inputs_and_coverage():
    net = model.load("nyc")
    raw = json.loads((model.ROOT / "data/nyc.json").read_text())
    assert len(set(n["osm"] for n in raw["nodes"])) == net.n
    assert len(net.q) == net.n * (net.n - 1) and (net.q == 6).all()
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


@pytest.mark.parametrize("name", ["nyc", "helsinki"])
def test_congestion_target(name):
    raw = json.loads((model.ROOT / f"data/{name}.json").read_text())
    saved = raw["calibration"]
    assert calibrate.fit(raw)["calibration"] == pytest.approx(saved)
    assert result(name)["base"]["avg"] / saved["free"] == pytest.approx(saved["index"])
    assert abs(saved["index"] - 1.35) < 0.01
    assert all(n == saved["tripsPerPair"] for a, b, n in raw["demand"])


def test_helsinki_gain_reverses_when_closed_both_ways():
    net = model.load("helsinki")
    assert net.n > model.load("nyc").n
    assert len(set(zip(net.tail, net.head))) == net.m
    r = result("helsinki")
    assert all(l["tested"] == len(r["oneWay"]) + len(r["twoWay"]) for l in r["sweep"])
    assert len(r["sweep"]) == len(search.LEVELS)
    gains = [x for x in r["oneWay"] + r["twoWay"] if x["pct"] is not None and x["pct"] < search.HELPS]
    assert len(gains) == 1 and gains[0]["links"] == [23]
    assert gains[0]["slower"] > 0 and gains[0]["faster"] > 0
    assert next(x for x in r["twoWay"] if 23 in x["links"])["pct"] > 0
    assert next(x for x in r["sweep"] if x["level"] == 1.2)["pctByOption"][22] > 0
