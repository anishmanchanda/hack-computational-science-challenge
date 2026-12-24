"""Road network model. Every link has travel time  t(v) = a + b * v**p.

The BPR form  t = fft * (1 + B * (v / capacity)**power)  is the special case
a = fft, b = fft * B / capacity**power.
"""
from __future__ import annotations

import json
import pathlib
from dataclasses import dataclass

import numpy as np

ROOT = pathlib.Path(__file__).resolve().parents[2]


@dataclass
class Network:
    name: str
    node_ids: list
    link_ids: list
    tail: np.ndarray  # node index
    head: np.ndarray
    a: np.ndarray
    b: np.ndarray
    p: np.ndarray
    od: np.ndarray  # (k, 2) node indices
    q: np.ndarray  # trips
    first_thru: int = 0  # nodes with index below this may not be passed through

    @property
    def m(self):
        return len(self.a)

    @property
    def n(self):
        return len(self.node_ids)

    def cost(self, v):
        return self.a + self.b * v**self.p

    def slope(self, v):
        return self.b * self.p * np.where(self.p > 1, v ** np.maximum(self.p - 1, 0), 1.0)

    def integral(self, v):
        """Beckmann objective: sum over links of the integral of t from 0 to v."""
        return float(np.sum(self.a * v + self.b * v ** (self.p + 1) / (self.p + 1)))

    def scaled(self, factor):
        return Network(**{**self.__dict__, "q": self.q * factor})

    def marginal(self):
        """Same network with marginal social cost d(v t(v))/dv: its equilibrium is the system optimum."""
        return Network(**{**self.__dict__, "b": self.b * (self.p + 1)})

    def reverse_of(self, i):
        for j in range(self.m):
            if self.tail[j] == self.head[i] and self.head[j] == self.tail[i]:
                return j
        return None


def from_dict(d) -> Network:
    ids = [n["id"] for n in d["nodes"]]
    ix = {k: i for i, k in enumerate(ids)}
    ls = d["links"]
    a, b, p = [], [], []
    for l in ls:
        p.append(float(l["power"]))
        if "fft" in l:
            a.append(float(l["fft"]))
            b.append(l["fft"] * l["B"] / l["capacity"] ** l["power"])
        else:
            a.append(float(l["a"]))
            b.append(float(l["b"]))
    dem = [r for r in d["demand"] if r[2] > 0 and r[0] != r[1]]
    return Network(
        d["name"], ids, [l["id"] for l in ls],
        np.array([ix[l["from"]] for l in ls]), np.array([ix[l["to"]] for l in ls]),
        np.array(a), np.array(b), np.array(p),
        np.array([[ix[r[0]], ix[r[1]]] for r in dem]), np.array([float(r[2]) for r in dem]),
        int(d.get("firstThru", 0)),
    )


def load(name) -> Network:
    return from_dict(json.loads((ROOT / "data" / f"{name}.json").read_text()))
