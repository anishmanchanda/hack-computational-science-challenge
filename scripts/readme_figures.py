"""Writes the findings in README.md from results/*.json. With --check, fails if it is out of date."""
import json
from datetime import date
from statistics import mean
import pathlib
import sys

ROOT = pathlib.Path(__file__).resolve().parents[1]
START, END = "<!-- figures:start -->", "<!-- figures:end -->"
load = lambda n: json.loads((ROOT / "results" / f"{n}.json").read_text())


def block():
    h, ny, sf, cross = map(load, ("helsinki", "nyc", "siouxfalls", "cross_check"))
    data = lambda name: json.loads((ROOT / "data" / f"{name}.json").read_text())
    single = lambda r: r["oneWay"] + r["twoWay"]
    ok = lambda r: [x for x in single(r) if x["pct"] is not None]
    best = min(ok(h), key=lambda r: r["pct"])
    both = next(r for r in h["twoWay"] if best["links"][0] in r["links"])
    link = next(l for l in data("helsinki")["links"] if l["id"] == best["links"][0])
    saving = h["base"]["avg"] - best["avg"]
    counts = data("i94")
    days = lambda year: [d for k,d in counts.items() if k.startswith(year) and date.fromisoformat(k).weekday() < 5]
    train, test = days("2017"), days("2018")
    volume = lambda row, hour: sum(row[hour:hour+3])
    hours = sorted(range(7,17), key=lambda i: mean(volume(row,i) for row in train))
    a,b = hours[0],hours[-1]
    diff = 1 - mean(volume(row,a) for row in test)/mean(volume(row,b) for row in test)
    wins = sum(volume(row,a)<volume(row,b) for row in test)
    checks = cross["networks"].values()
    out = [
        f"**Close one direction of {link['street']} and the model saves {h['trips']*saving:.1f} trip-minutes in an hour.** "
        f"Close both and average time rises {both['pct']:.2f}%.",
        "",
        f"That one-way closure ({link['from']} → {link['to']}) was the only gain among {len(single(h))} baseline tests on a simplified Helsinki map. "
        f"It saved {saving*60:.2f} seconds per trip on average ({-best['pct']:.2f}%). "
        f"Of {h['trips']:,.0f} simulated trips, {best['faster']:,.0f} got faster, {best['slower']:,.0f} got slower and {best['same']:,.0f} stayed within 0.1%.",
        "",
        f"- Neither NYC ({len(single(ny))} baseline tests) nor Sioux Falls ({len(single(sf))}) had a helpful single closure. "
        f"Sioux Falls also had no gains across {sum(x['tested'] for x in sf['pairs'].values()):,} same-kind pairs.",
        f"- The Python and TypeScript solutions differed by at most {max(c['largestPctPointDifference'] for c in checks):.2e} percentage points when rounded to three significant figures across {sum(c['cases'] for c in checks):,} shared cases.",
        f"- **Observed I-94 counts.** The quietest and busiest three-hour daytime windows in {len(train)} sampled 2017 weekdays started at {a:02}:00 and {b:02}:00. "
        f"In 2018 the first saw {diff:.1%} fewer vehicles on average and was quieter on {wins} of {len(test)} held-out weekdays.",
    ]
    assert sum(x["pct"] < -0.01 for x in ok(h)) == 1
    assert not any(x["pct"] < -0.01 for r in (sf,ny) for x in ok(r))
    assert not any(p["helpful"] for p in sf["pairs"].values())
    return "\n".join([START, *out, END])


path = ROOT / "README.md"
text = path.read_text()
new = text[: text.index(START)] + block() + text[text.index(END) + len(END):]
if "--check" in sys.argv:
    if new != text:
        sys.exit("README figures do not match results/: run scripts/readme_figures.py")
    print("README figures match the saved results")
else:
    path.write_text(new)
