"""Provenance script: how data/siouxfalls.json was made.

Downloads the AequilibraE wheel from PyPI (MIT licence with a credit clause),
checks its hash, and copies out the Sioux Falls network and trip table.
Not needed to run the demo: the JSON is already in the repository.
Needs h5py:  .venv/bin/python -m pip install h5py  (or uv pip install h5py)
"""
import hashlib, io, json, pathlib, sqlite3, struct, sys, tempfile, urllib.request, zipfile

import h5py
import numpy as np

ROOT = pathlib.Path(__file__).resolve().parents[1]
WHEEL = "aequilibrae-2.0.0-cp311-cp311-win_amd64.whl"


def main():
    meta = json.load(urllib.request.urlopen("https://pypi.org/pypi/aequilibrae/2.0.0/json"))
    url = next(u for u in meta["urls"] if u["filename"] == WHEEL)
    blob = urllib.request.urlopen(url["url"]).read()
    digest = hashlib.sha256(blob).hexdigest()
    if digest != url["digests"]["sha256"]:
        sys.exit("wheel hash does not match PyPI")
    inner = zipfile.ZipFile(io.BytesIO(blob)).read("aequilibrae/reference_files/sioux_falls.zip")
    z = zipfile.ZipFile(io.BytesIO(inner))
    pick = lambda end: z.read(next(n for n in z.namelist() if n.endswith(end)))
    with tempfile.TemporaryDirectory() as tmp:
        db = pathlib.Path(tmp, "p.sqlite")
        db.write_bytes(pick("project_database.sqlite"))
        con = sqlite3.connect(db)
        # SpatiaLite point blob: 43 header bytes, then x and y as doubles
        nodes = [
            {"id": n, "x": round(struct.unpack("<d", g[43:51])[0], 6), "y": round(struct.unpack("<d", g[51:59])[0], 6)}
            for n, g in con.execute("select node_id, geometry from nodes order by node_id")
        ]
        links = [
            {"id": i, "from": a, "to": b, "fft": t, "capacity": c, "B": al, "power": be}
            for i, a, b, t, c, al, be in con.execute(
                "select link_id, a_node, b_node, free_flow_time, capacity_ab, alpha, beta from links order by link_id")
        ]
        con.close()
    m = np.array(h5py.File(io.BytesIO(pick("matrices/demand.omx")))["data"]["matrix"])
    demand = [[i + 1, j + 1, float(m[i, j])] for i in range(24) for j in range(24) if m[i, j] > 0]
    out = {
        "id": "siouxfalls", "name": "Sioux Falls benchmark", "timeUnit": "units", "lonLat": True,
        "source": f"AequilibraE 2.0.0 ({WHEEL}, sha256 {digest}), sioux_falls.zip; "
                  "originally LeBlanc et al. (1975) via the TransportationNetworks collection",
        "nodes": nodes, "links": links, "demand": demand,
    }
    (ROOT / "data/siouxfalls.json").write_text(json.dumps(out, indent=1))
    print(len(nodes), "nodes", len(links), "links", sum(d[2] for d in demand), "trips", digest)


main()
