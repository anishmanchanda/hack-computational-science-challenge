"""Independent equilibrium check. Shares no code with the solver.

Takes only the claimed route flows. Rebuilds link flows, checks that every trip
is carried on a connected open route, recomputes all shortest times with
Floyd-Warshall, and reports the most any driver could save by switching.
"""
import numpy as np


def certify(net, sol, closed=()):
    m, n = net.m, net.n
    closed = set(closed)
    v = np.zeros(m)
    carried = np.zeros(len(net.q))
    routes_ok = True
    for path, k, f in zip(sol.paths, sol.path_od, sol.f):
        o, d = net.od[k]
        at = o
        for e in path:
            routes_ok &= e not in closed and net.tail[e] == at and (at == o or at >= net.first_thru)
            at = net.head[e]
            v[e] += f
        routes_ok &= at == d and f >= 0
        carried[k] += f
    t = net.a + net.b * np.power(v, net.p)
    if net.first_thru:
        raise NotImplementedError("the Python checker assumes every node may be passed through")
    D = np.full((n, n), np.inf)
    np.fill_diagonal(D, 0)
    for e in range(m):
        if e not in closed:
            D[net.tail[e], net.head[e]] = min(D[net.tail[e], net.head[e]], t[e])
    for k in range(n):
        D = np.minimum(D, D[:, k, None] + D[None, k, :])
    best = D[net.od[:, 0], net.od[:, 1]]
    reach = np.isfinite(best)
    saving, excess, total = 0.0, 0.0, float(v @ t)
    for path, k, f in zip(sol.paths, sol.path_od, sol.f):
        if f > 0:
            s = float(sum(t[e] for e in path) - best[k])
            saving = max(saving, s)
            excess += f * s
    served = float(net.q[reach].sum())
    return {
        "routes_ok": bool(routes_ok),
        "max_unserved": float(np.max(np.abs(carried - net.q)[reach], initial=0.0)),
        "max_saving": saving,
        "relative_gap": excess / total if total else 0.0,
        "total_time": total,
        "avg_time": total / served if served else None,
        "od_time": best,
        "reach": reach,
        "cut_off_trips": float(net.q[~reach].sum()),
        "v": v,
        "objective": net.integral(v),
    }
