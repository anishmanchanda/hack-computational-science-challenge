"""Prepare daily westbound vehicle counts from UCI Metro Interstate Traffic Volume."""
import csv
import hashlib
import io
import json
from collections import defaultdict
from datetime import datetime
from pathlib import Path
from urllib.request import urlopen
from zipfile import ZipFile

ROOT = Path(__file__).resolve().parents[1]
FILE = "greykite-1.1.0-py2.py3-none-any.whl"
SHA = "61bce62c8d39db33d6898a18be3a330be25d78d8e33a6a3aba849def586a1194"


def extract(rows):
    days = defaultdict(lambda: defaultdict(set))
    for row in rows:
        t = datetime.fromisoformat(row["date_time"])
        if t.year in (2017, 2018) and t.month <= 9:
            # Several weather descriptions can accompany the same hourly observation.
            days[t.date().isoformat()][t.hour].add(int(row["traffic_volume"]))
    return {day: [next(iter(hour[h])) for h in range(24)] for day,hour in sorted(days.items())
            if len(hour) == 24 and all(len(v) == 1 and min(v) > 0 for v in hour.values())}


if __name__ == "__main__":
    cache = ROOT / ".cache"
    cache.mkdir(exist_ok=True)
    wheel = cache / FILE
    if not wheel.exists():
        meta = json.load(urlopen("https://pypi.org/pypi/greykite/1.1.0/json"))
        wheel.write_bytes(urlopen(next(x["url"] for x in meta["urls"] if x["filename"] == FILE)).read())
    if hashlib.sha256(wheel.read_bytes()).hexdigest() != SHA:
        raise ValueError("Unexpected Greykite distribution")
    with ZipFile(wheel).open("greykite/data/hourly/hourly_traffic_volume.csv") as raw:
        days = extract(csv.DictReader(io.TextIOWrapper(raw)))
    (ROOT/"data/i94.json").write_text(json.dumps(days, separators=(", ",": ")).replace("], ", "],\n")+"\n")
    print(len(days), "complete days")
