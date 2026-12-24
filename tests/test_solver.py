import json
import pathlib

import numpy as np
import pytest

from ctr import check, equilibrium, model, search, towns

ROOT = pathlib.Path(__file__).resolve().parents[1]
PUBLISHED_OBJECTIVE = 42.31335287107440  # Sioux Falls, TransportationNetworks collection, in units of 1e5


def run(net, closed=()):
    return search.solve_checked(net, closed)


@pytest.mark.parametrize("level,opened,closed", [(0.5, 40, 55), (0.75, 60, 60), (1, 80, 65), (1.5, 90, 75), (2.25, 90, 90)])
def test_textbook_matches_hand_formula(level, opened, closed):
    net = model.load("braess").scaled(level)
    assert run(net)[1]["avg_time"] == pytest.approx(opened, abs=1e-6)
    assert run(net, (2,))[1]["avg_time"] == pytest.approx(closed, abs=1e-6)


def test_sioux_falls_published_objective_and_check():
    net = model.load("siouxfalls")
    assert (net.n, net.m, net.q.sum()) == (24, 76, 360600)
    _, rep = run(net)
    assert rep["objective"] / 1e5 == pytest.approx(PUBLISHED_OBJECTIVE, rel=1e-10)
    assert rep["max_saving"] < 1e-7


def test_checker_catches_a_non_equilibrium():
    net = model.load("braess")
    fake = equilibrium.Solution(None, [(0, 3), (1, 4)], np.array([0, 0]), np.array([2000.0, 2000.0]), None, 0, 0)
    assert check.certify(net, fake)["max_saving"] == pytest.approx(25)
    broken = equilibrium.Solution(None, [(0, 4)], np.array([0]), np.array([4000.0]), None, 0, 0)
    assert not check.certify(net, broken)["routes_ok"]


def test_cut_off_trips_are_reported():
    _, rep = run(model.load("braess"), (0, 1))
    assert rep["cut_off_trips"] == 4000 and rep["avg_time"] is None


def test_optimum_is_never_worse_than_equilibrium():
    for name in ("braess", "town", "siouxfalls", "nyc", "helsinki"):
        net = model.load(name)
        assert search.optimum_avg(net) <= run(net)[1]["avg_time"] + 1e-9


def test_generated_town_is_reproducible():
    saved = json.loads((ROOT / "data/town.json").read_text())
    seed = json.loads((ROOT / "results/towns.json").read_text())["bestSeed"]
    assert json.loads(json.dumps(towns.town(seed))) == saved


@pytest.mark.parametrize("name", ["braess", "town", "siouxfalls", "nyc", "helsinki"])
def test_saved_single_closures_recompute(name):
    """Every saved single closure at normal demand is solved again from a cold start."""
    saved = json.loads((ROOT / f"results/{name}.json").read_text())
    net = model.load(name)
    _, base = run(net)
    one, two = search.options(net)
    for closed, r in zip(one + two, saved["oneWay"] + saved["twoWay"], strict=True):
        got = search.row(net, closed, run(net, closed)[1], base)
        assert got["links"] == r["links"] and got["cutOffTrips"] == r["cutOffTrips"]
        if r["pct"] is not None:
            assert got["pct"] == pytest.approx(r["pct"], abs=1e-6)
            assert got["faster"] + got["slower"] + got["same"] == pytest.approx(net.q.sum())


def test_every_saved_result_passed_its_check():
    for name in ("braess", "town", "siouxfalls", "nyc", "helsinki"):
        r = json.loads((ROOT / f"results/{name}.json").read_text())
        rows = r["oneWay"] + r["twoWay"] + r["sweep"] + list(r["pairs"].values()) + [r["base"]]
        assert max(x["maxSaving"] for x in rows) < search.CERTIFIED
    assert json.loads((ROOT / "results/towns.json").read_text())["maxSaving"] < search.CERTIFIED
