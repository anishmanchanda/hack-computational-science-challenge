"""Writes the results table in README.md from results/*.json. With --check, fails if it is out of date."""
import json
import pathlib
import sys

ROOT = pathlib.Path(__file__).resolve().parents[1]
START, END = "<!-- figures:start -->", "<!-- figures:end -->"
load = lambda n: json.loads((ROOT / "results" / f"{n}.json").read_text())


def block():
    b, s, t, towns, x = load("braess"), load("siouxfalls"), load("town"), load("towns"), load("cross_check")
    pct = lambda v: f"{v:+.2f}%".replace("-", "−")
    single = lambda r: [q for q in r["oneWay"] + r["twoWay"] if q["pct"] is not None]
    helps = lambda rows: sum(q["pct"] < -0.01 for q in rows)
    pairs = s["pairs"].values()
    worst = max((q for q in s["twoWay"] if q["pct"] is not None), key=lambda q: q["pct"])
    road = next(l for l in json.loads((ROOT / "data/siouxfalls.json").read_text())["links"] if l["id"] == worst["links"][0])
    rows = [
        ("Textbook network", len(b["oneWay"] + b["twoWay"]), helps(single(b)), pct(min(q["pct"] for q in single(b)))),
        ("Sioux Falls, published traffic", len(s["oneWay"] + s["twoWay"]), helps(single(s)), pct(min(q["pct"] for q in single(s)))),
        ("Sioux Falls, two closures at once", sum(p["tested"] for p in pairs), sum(p["helpful"] for p in pairs), pct(min(p["best"][0]["pct"] for p in pairs))),
        (f"Sioux Falls, {len(s['sweep'])} traffic levels, {s['sweep'][0]['level']}× to {s['sweep'][-1]['level']}×", sum(l["tested"] for l in s["sweep"]), sum(l["helpful"] for l in s["sweep"]), pct(min(l["bestPct"] for l in s["sweep"]))),
        (f"{towns['connected']} generated towns", towns["closuresTested"], towns["helpfulClosures"], pct(towns["bestPct"])),
    ]
    out = ["| Network | Closures tested | That help | Best change in average trip |", "|---|---|---|---|"]
    out += [f"| {a} | {n:,} | {h} | {p} |" for a, n, h, p in rows]
    gap = max([s["base"]["maxSaving"]] + [q["maxSaving"] for q in s["oneWay"] + s["twoWay"] + s["sweep"]] + [p["maxSaving"] for p in pairs])
    diff = max(n["largestPctPointDifference"] for n in x["networks"].values())
    cases = sum(n["cases"] for n in x["networks"].values())
    out += [
        "",
        f"- Textbook network: {b['base']['avg']:.0f} minutes with the shortcut, {b['oneWay'][2]['avg']:.0f} without it.",
        f"- {towns['withHelpful']} of {towns['connected']} generated towns ({100 * towns['withHelpful'] / towns['connected']:.1f}%) have at least one helpful closure.",
        f"- Most damaging whole-road closure in Sioux Falls: {road['from']} ↔ {road['to']}, {pct(worst['pct'])}.",
        f"- Sioux Falls objective: {s['base']['objective'] / 1e5:.10f}; published 42.3133528711 (×10⁵).",
        f"- Largest saving left to any Sioux Falls driver in any saved case: {gap:.1e} time units.",
        f"- Python and TypeScript solvers, {cases} shared cases: largest disagreement {diff:.1e} percentage points.",
    ]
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
