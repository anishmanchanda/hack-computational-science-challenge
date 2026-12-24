"""Rebuild the Upper West Side scenario from the OSMnx example distributed on PyPI."""
import hashlib
import io
import json
from pathlib import Path
import sys
from urllib.request import urlopen
from xml.etree import ElementTree
from zipfile import ZipFile

ROOT = Path(__file__).resolve().parents[1]
SHA = "daa81719f89acaefc52b791959f6fb41e646ec57b748c104e71fa23d0d5617be"
WHEEL = "momepy-1.0.0-py3-none-any.whl"
# Scenario parameters, not observed speeds or counts. km/h and vehicles/hour per direction.
STREETS = {"primary": (25, 1200), "secondary": (22, 900), "tertiary": (20, 700), "residential": (18, 500)}


def extract(blob):
    if hashlib.sha256(blob).hexdigest() != SHA:
        raise ValueError("Unexpected momepy wheel")
    doc = ElementTree.fromstring(ZipFile(io.BytesIO(blob)).read("momepy/datasets/nyc_graph.graphml"))
    keys = {k.get("id"): k.get("attr.name") for k in doc.findall("{*}key")}

    def attrs(el):
        return {keys[d.get("key")]: d.text for d in el.findall("{*}data")}

    nodes = {n.get("id"): attrs(n) for n in doc.iterfind(".//{*}node")}
    arcs = []
    for e in doc.iterfind(".//{*}edge"):
        d = attrs(e)
        # GraphML is undirected, but each edge retains its OSMnx direction fields.
        a, b = d["from"], d["to"]
        arcs.append((a, b, d))
        if d["oneway"] == "False":
            arcs.append((b, a, d))

    def reach(n):
        seen = {n}
        while (more := {b for a, b, _ in arcs if a in seen} - seen):
            seen.update(more)
        return seen

    paths = {n: reach(n) for n in nodes}
    core = max(({m for m in paths[n] if n in paths[m]} for n in nodes), key=len)
    ids = {n: i + 1 for i, n in enumerate(sorted(core, key=lambda k: int(nodes[k]["nodeID"])))}
    links = []
    for a, b, d in arcs:
        if a in ids and b in ids:
            speed, cap = STREETS[d["highway"]]
            links.append(dict(id=len(links)+1, **{"from": ids[a]}, to=ids[b], street=d["name"],
                              kind=d["highway"], metres=float(d["length"]), capacity=cap, B=0.15,
                              power=4, fft=float(d["length"]) * 0.06 / speed))
    return dict(id="nyc", name="Upper West Side, NYC", timeUnit="min", lonLat=True,
                source="© OpenStreetMap contributors, ODbL 1.0. OSMnx graph created " +
                       attrs(doc.find("{*}graph"))["created_date"][:10] +
                       ", via momepy 1.0.0. Largest strongly connected component. Simulated traffic.",
                nodes=[dict(id=i, osm=n, x=float(nodes[n]["lon"]), y=float(nodes[n]["lat"])) for n, i in ids.items()],
                links=links, demand=[[a, b, 3] for a in ids.values() for b in ids.values() if a != b])


if __name__ == "__main__":
    if len(sys.argv) > 1:
        blob = Path(sys.argv[1]).read_bytes()
    else:
        meta = json.load(urlopen("https://pypi.org/pypi/momepy/1.0.0/json"))
        blob = urlopen(next(u["url"] for u in meta["urls"] if u["filename"] == WHEEL)).read()
    result = extract(blob)
    (ROOT / "data/nyc.json").write_text(json.dumps(result, indent=1, ensure_ascii=False) + "\n")
    print("Run python -m ctr.calibrate before the search.", result["source"], len(result["nodes"]), len(result["links"]), len(result["demand"]))
