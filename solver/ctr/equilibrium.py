"""Path-based user equilibrium by column generation and projected Newton steps.

Wardrop's condition: every route in use between two places takes the same time,
and no unused route is quicker. Beckmann showed that this is the minimum of a
convex function of link flow, which is what the Newton steps minimise.
"""
from __future__ import annotations

import heapq
from dataclasses import dataclass

import numpy as np

from .model import Network


@dataclass
class Solution:
    v: np.ndarray  # link flows
    paths: list  # list of tuples of link indices
    path_od: np.ndarray
    f: np.ndarray  # path flows
    cut_off: np.ndarray  # bool per OD: no route exists
    iterations: int
    gap: float  # solver's own largest (used path time - shortest time)


def shortest_tree(net: Network, cost, origin, out):
    dist = [np.inf] * net.n
    pred = [-1] * net.n
    dist[origin] = 0.0
    heap = [(0.0, origin)]
    while heap:
        d, u = heapq.heappop(heap)
        if d > dist[u] or (u < net.first_thru and u != origin):
            continue
        for e, w in out[u]:
            nd = d + cost[e]
            if nd < dist[w]:
                dist[w] = nd
                pred[w] = e
                heapq.heappush(heap, (nd, w))
    return dist, pred


def solve(net: Network, closed=(), warm: Solution | None = None, tol=1e-9, max_iter=400) -> Solution:
    closed = set(closed)
    out = [[] for _ in range(net.n)]
    tail, head = net.tail.tolist(), net.head.tolist()
    for e in range(net.m):
        if e not in closed:
            out[tail[e]].append((e, head[e]))
    by_origin = {}
    for k, (o, d) in enumerate(net.od.tolist()):
        by_origin.setdefault(o, []).append((k, d))

    K = len(net.q)
    cut = np.zeros(K, bool)
    paths, pod, known = [], [], [set() for _ in range(K)]
    flows = []

    def add(k, path, flow=0.0):
        known[k].add(path)
        paths.append(path)
        pod.append(k)
        flows.append(flow)

    if warm is not None:
        for path, k, fl in zip(warm.paths, warm.path_od, warm.f):
            if fl > 0 and not closed.intersection(path):
                add(int(k), path, float(fl))

    def price(v):
        """Shortest route for each trip pair at current times; returns (times, new routes)."""
        cost = net.cost(v).tolist()
        best = np.full(K, np.inf)
        new = []
        for o, dests in by_origin.items():
            dist, pred = shortest_tree(net, cost, o, out)
            for k, d in dests:
                best[k] = dist[d]
                if dist[d] == np.inf:
                    cut[k] = True
                    continue
                path, x = [], d
                while x != o:
                    e = pred[x]
                    path.append(e)
                    x = tail[e]
                new.append((k, tuple(reversed(path))))
        return best, new

    # start: rescale any warm flows to the demand, else everybody on the first route
    v0 = np.zeros(net.m)
    for path, fl in zip(paths, flows):
        v0[list(path)] += fl
    _, new = price(v0)
    have = np.zeros(K)
    for k, fl in zip(pod, flows):
        have[k] += fl
    flows = [fl * net.q[k] / have[k] for k, fl in zip(pod, flows)]
    for k, path in new:
        if have[k] <= 0:
            add(k, path, float(net.q[k]))

    it, gap = 0, np.inf
    stalled = 0
    for it in range(1, max_iter + 1):
        f = np.array(flows)
        od = np.array(pod, int)
        if len(f) == 0:
            return Solution(np.zeros(net.m), [], od, f, cut, it, 0.0)
        A = np.zeros((net.m, len(paths)))
        for j, path in enumerate(paths):
            A[list(path), j] = 1.0
        inner_tol = tol * 0.3
        before, stuck = np.inf, 0
        for _ in range(25):
            f, worst = _newton_step(net, A, f, od, K)
            if worst < inner_tol:
                break
            stuck = stuck + 1 if worst > 0.5 * before else 0
            if stuck >= 3:  # Newton is jammed at a bound
                f, stuck = _shift_sweep(net, A, f, od, K, 0.01 * worst), 0
            before = worst
        v = A @ f
        best, new = price(v)
        c = A.T @ net.cost(v)
        used = f > 0
        last, gap = gap, float(np.max(c[used] - best[od[used]]))
        flows = f.tolist()
        if gap <= tol:
            break
        added = 0
        for k, path in new:
            if path not in known[k]:
                add(k, path)
                added += 1
        stalled = stalled + 1 if (not added and gap >= last * 0.5) else 0
        if stalled >= 6:
            break
    keep = [j for j in range(len(f)) if f[j] > 0]
    return Solution(A @ f, [paths[j] for j in keep], od[keep], f[keep], cut, it, gap)


def _newton_step(net, A, f, od, K):
    """One projected Newton step on the restricted problem. Returns (flows, worst violation before the step)."""
    P = len(f)
    v = np.maximum(A @ f, 0.0)
    c = A.T @ net.cost(v)
    order = np.lexsort((f, od))  # last entry of each block carries the most flow
    base = np.full(K, -1)
    base[od[order]] = order
    b = base[od]
    g = c - c[b]
    nonbase = b != np.arange(P)
    # worst violation: a used route slower than another known one, or an unused route that is quicker
    lo = np.full(K, np.inf)
    np.minimum.at(lo, od, c)
    worst = float(np.max((c - lo[od])[f > 0]))
    free = nonbase & ((f > 0) | (g < 0))
    if not free.any() or worst == 0:
        return f, worst
    F = np.flatnonzero(nonbase & (free | (c - lo[od] < 1e-3 * lo[od])))
    D = A[:, F] - A[:, b[F]]
    H = (D * net.slope(v)[:, None]).T @ D
    H[np.diag_indices_from(H)] += 1e-9 * (np.trace(H) / len(F)) + 1e-14
    step = _bounded_quadratic(H, g[F], -f[F], free[F])

    def rebuild(target):
        """Clip to non-negative flows and put the remainder on the base route."""
        x = f.copy()
        x[F] = np.maximum(target, 0.0)
        tot = np.bincount(od[nonbase], x[nonbase], K)
        q = np.bincount(od, f, K)
        over = tot > q
        if over.any():
            scale = np.where(over, q / np.where(tot > 0, tot, 1), 1.0)
            x[nonbase] *= scale[od[nonbase]]
            tot = np.minimum(tot, q)
        rem = q - tot
        ok = base >= 0
        x[base[ok]] = np.maximum(rem[ok], 0.0)
        return x

    x = rebuild(f[F] + step)
    d = A @ (x - f)
    if float(net.cost(v) @ d) >= 0:  # clipping spoiled the direction: use a plain scaled gradient step
        x = rebuild(f[F] - g[F] / np.diag(H))
        d = A @ (x - f)
        if float(net.cost(v) @ d) >= 0:
            return f, worst
    if float(net.cost(np.maximum(v + d, 0)) @ d) > 0:  # overshoot: exact line search by bisection
        lo_t, hi_t = 0.0, 1.0
        for _ in range(50):
            mid = 0.5 * (lo_t + hi_t)
            if float(net.cost(np.maximum(v + mid * d, 0)) @ d) > 0:
                hi_t = mid
            else:
                lo_t = mid
        if hi_t < 1 - 1e-6:
            x = f + lo_t * (x - f)
    return x, worst


def _shift_sweep(net, A, f, od, K, ignore):
    """For each trip pair in turn, move drivers from its slowest used route to its quickest until
    the two are equal or the slow one is empty. Every move lowers the objective."""
    f = f.copy()
    v = A @ f
    blocks = np.split(np.argsort(od, kind="stable"), np.cumsum(np.bincount(od, minlength=K))[:-1])
    for block in blocks:
        if len(block) < 2:
            continue
        for _ in range(len(block)):
            c = A[:, block].T @ net.cost(v)
            hi = block[np.argmax(np.where(f[block] > 0, c, -np.inf))]
            lo = block[np.argmin(c)]
            if hi == lo or c.max() - c.min() <= ignore:
                break
            d = A[:, lo] - A[:, hi]
            diff = lambda x: float(net.cost(np.maximum(v + x * d, 0)) @ d)
            if diff(0.0) >= 0:
                break
            x_lo, x_hi = 0.0, float(f[hi])
            if diff(x_hi) <= 0:
                x = x_hi
            else:
                for _ in range(45):
                    x = 0.5 * (x_lo + x_hi)
                    if diff(x) > 0:
                        x_hi = x
                    else:
                        x_lo = x
            f[hi] = f[hi] - x if x < f[hi] else 0.0
            f[lo] += x
            v = np.maximum(v + x * d, 0)
    return f


def _bounded_quadratic(H, g, low, free, rounds=40):
    """Minimise g.s + s.H.s/2 with s >= low by block pivoting between free and pinned variables."""
    free = free.copy()
    s = low.copy()
    fewest, patience = len(g) + 1, 6
    for _ in range(rounds):
        pin = ~free
        s = low.copy()
        if free.any():
            rhs = -g[free] - H[np.ix_(free, pin)] @ low[pin]
            s[free] = np.linalg.solve(H[np.ix_(free, free)], rhs)
        y = g + H @ s
        bad = (free & (s < low - 1e-12)) | (pin & (y < -1e-12))
        n = int(bad.sum())
        if n == 0:
            break
        if n < fewest:
            fewest, patience = n, 6
        else:
            patience -= 1
        if patience > 0:
            free ^= bad
        else:  # single pivots guarantee progress when block pivots cycle
            free[np.flatnonzero(bad)[-1]] ^= True
    return s
