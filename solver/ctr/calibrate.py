"""Choose uniform hourly OD counts to hit a stated travel time index."""
import json

from . import model, search

TARGET = 1.35  # busy-hour scenario assumption, not an observation


def fit(raw):
    net = model.from_dict(raw)
    net.q.fill(1)

    def mean(n):
        _, r = search.solve_checked(net.scaled(n))
        if r["cut_off_trips"] or r["max_saving"] > search.CERTIFIED:
            raise ValueError("unverified calibration")
        return r["avg_time"]

    coefficients = net.b.copy()
    net.b.fill(0)
    free = mean(1)
    net.b[:] = coefficients
    lo, hi = 1, 2
    while mean(hi) / free < TARGET:
        lo, hi = hi, hi * 2
    while hi - lo > 1:
        mid = (lo + hi) // 2
        if mean(mid) / free < TARGET:
            lo = mid
        else:
            hi = mid
    q = min((lo, hi), key=lambda n: abs(mean(n) / free - TARGET))
    raw["calibration"] = dict(target=TARGET, free=free, tripsPerPair=q, index=mean(q)/free)
    raw["demand"] = [[a, b, q] for a, b, _ in raw["demand"]]
    return raw


if __name__ == "__main__":
    for name in ("nyc", "helsinki"):
        path = model.ROOT / f"data/{name}.json"
        raw = fit(json.loads(path.read_text()))
        print(name, raw["calibration"])
        path.write_text(json.dumps(raw, indent=1, ensure_ascii=False) + "\n")
