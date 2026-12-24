"""Optional import of the OSM extract inside Pyrosm. Requires osmium."""
import hashlib
import json
import math
import sys
from pathlib import Path
from zipfile import ZipFile
from urllib.request import urlopen

import osmium

ROOT = Path(__file__).resolve().parents[1]
FILE = "pyrosm-0.29.1-cp311-cp311-macosx_10_9_x86_64.whl"
SHA = "dd8d63cad1fce0ab7581b844838ab26ac33627c4913db9bbb2dca80af4b74e04"
CLASSES = {"primary": (25, 1200), "secondary": (22, 900), "tertiary": (20, 700), "unclassified": (18, 500), "residential": (18, 500)}


def distance(p, q):
    return math.hypot((p[0]-q[0])*math.cos(math.radians(60.17)), p[1]-q[1])*111195


def extract(pbf):
    coords, graph = {}, {}
    for w in osmium.FileProcessor(str(pbf)).with_locations():
        if not w.is_way():
            continue
        tags = w.tags
        kind = tags.get("highway", "").removesuffix("_link")
        if kind not in CLASSES or any(tags.get(k) in ("no", "private", "bus", "destination", "customers", "delivery", "permit") for k in ("access", "motor_vehicle", "motorcar", "vehicle")):
            continue
        direction = tags.get("oneway", "yes" if tags.get("junction") == "roundabout" else "no")
        last = None
        for n in w.nodes:
            if not n.location.valid():
                last = None
                continue
            i = n.ref
            coords[i] = n.lon, n.lat
            graph.setdefault(i, {})
            if last is not None and last != i:
                info = distance(coords[last], coords[i]), tags.get("name", "Connector"), kind
                if direction != "-1":
                    graph[last][i] = info
                if direction not in ("yes", "1", "true"):
                    graph[i][last] = info
            last = i

    # Remove intermediate shape points. Preserve junctions, length and one-way restrictions.
    incoming = {i: set() for i in graph}
    for i, edges in graph.items():
        for j in edges:
            incoming[j].add(i)
    for i in list(graph):
        neighbours = set(graph[i]) | incoming[i]
        if len(neighbours) != 2:
            continue
        pairs = [(a,b) for a in incoming[i] for b in graph[i] if a != b]
        if not pairs or any(b in graph[a] for a,b in pairs):
            continue
        for a,b in pairs:
            left, right = graph[a][i], graph[i][b]
            info = max((left, right), key=lambda e:e[0])
            graph[a][b] = left[0]+right[0], info[1], info[2]
            incoming[b].add(a)
        for a in incoming[i]:
            del graph[a][i]
        for b in graph.pop(i):
            incoming[b].remove(i)

    def reachable(i, g):
        seen, stack = set(), [i]
        while stack:
            k = stack.pop()
            if k not in seen:
                seen.add(k)
                stack.extend(g[k])
        return seen

    remaining = set(graph)
    core = set()
    while remaining:
        i = min(remaining)
        group = reachable(i, graph) & reachable(i, incoming)
        remaining -= group
        if len(group) > len(core):
            core = group
    ids = {i: k+1 for k,i in enumerate(sorted(core))}
    links = []
    for i in ids:
        for j,(length,name,kind) in graph[i].items():
            if j in core:
                speed, cap = CLASSES[kind]
                links.append(dict(id=len(links)+1, **{"from":ids[i]}, to=ids[j], street=name,
                                  kind=kind, metres=length, capacity=cap, B=0.15, power=4, fft=length*0.06/speed))
    # Spread demand zones over the extent, independent of closure results.
    zones = [min(core, key=lambda i: (coords[i][1],i))]
    while len(zones) < 12:
        zones.append(max(ids, key=lambda i: min(distance(coords[i], coords[j]) for j in zones)))
    return dict(id="helsinki", name="Helsinki, Finland", timeUnit="min", lonLat=True,
                source="© OpenStreetMap contributors, ODbL 1.0. Helsinki sample via Pyrosm 0.29.1. Simulated traffic.",
                nodes=[dict(id=k,osm=str(i),x=coords[i][0],y=coords[i][1]) for i,k in ids.items()],
                links=links,demand=[[ids[i],ids[j],1] for i in zones for j in zones if i!=j])


if __name__ == "__main__":
    cache = ROOT / ".cache"
    cache.mkdir(exist_ok=True)
    wheel = cache / FILE
    if not wheel.exists():
        meta = json.load(urlopen("https://pypi.org/pypi/pyrosm/0.29.1/json"))
        wheel.write_bytes(urlopen(next(x["url"] for x in meta["urls"] if x["filename"] == FILE)).read())
    assert hashlib.sha256(wheel.read_bytes()).hexdigest() == SHA
    path = cache / "hel.pbf"
    path.write_bytes(ZipFile(wheel).read("pyrosm/data/Helsinki.osm.pbf"))
    raw = extract(path)
    print(len(raw["nodes"]),len(raw["links"]),len(raw["demand"]))
    (ROOT/"data/helsinki.json").write_text(json.dumps(raw, indent=1, ensure_ascii=False)+"\n")
