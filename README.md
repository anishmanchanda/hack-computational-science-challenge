# Close This Road

Can closing a road make traffic faster? Close This Road starts with the textbook case where it does, then searches for the same effect on other road networks.

1. **The paradox.** 4,000 drivers have a free shortcut and each trip takes 80 minutes. Close the shortcut and each trip takes 65 minutes. This is Braess's paradox (1968).
2. **The search.** The program closes roads one at a time, lets traffic settle again, and compares average trip time.
3. **The real-map result.** On a simplified Helsinki map with simulated trips, one one-way closure helps, by a small amount.

By [[NAME]], a solo entry to the Computational Science Challenge 2026. [Demo video](media/demo.mp4) · [Live demo]([[DEMO]]) · [Source]([[REPO]]) · [Slides](deck.html)

![One direction closed on the Helsinki map, with the impact on simulated trips](demo/helsinki.png)

## Run it

Needs Node.js 22.18+ for the app, and Python 3.12+ for the tests and search. Everything installs inside this folder.

```sh
./run.sh          # app on http://localhost:8000, or PORT=12540 ./run.sh
./test.sh         # installs what is missing and runs the tests
./reproduce.sh    # recomputes the saved results, takes several minutes
```

The first run installs packages; after that `./run.sh` works offline. A single-file copy of the app is in [demo/index.html](demo/index.html): download it and open it in a browser. The browser tests use an installed Chrome or a Playwright Chromium in `.cache/browsers`. If neither starts, `./test.sh` says they were skipped.

Things to try:

1. On **Textbook**, close A → B. Drag demand down to 0.5× to reverse the effect.
2. Choose **Try Fabianinkatu**, then compare one direction with **Both directions**.
3. On **NYC**, click a street and choose **Plan work on this whole segment**.
4. In **Roadworks**, select **I-94 · Observed counts**.
5. On **Checks**, solve the Sioux Falls closures again in the browser.

## How it works

Each road has a travel time that rises with traffic: `t(v) = t0 · (1 + B · (v / capacity)^p)`.

Traffic settles at **user equilibrium** (Wardrop, 1952): every route in use between two places takes equal time and no unused route is quicker. It is the minimum of the Beckmann function, the sum over roads of `∫ t(x) dx` from 0 to `v`.

- The Python solver adds shortest routes and takes bounded Newton steps across routes. The browser solver, in TypeScript, uses gradient projection one trip pair at a time.
- Separate checkers rebuild flows and find shortest times again, with Floyd–Warshall in Python and Bellman–Ford in the browser. The saved searches reject a remaining route saving above 0.00001 time units.
- A closure counts as a gain only if every trip still has a route and the average falls by more than 0.01%.
- Each direction and each two-way segment is tested. Sioux Falls pairs combine two directions or two whole roads.
- The lower bound on average time uses marginal costs `t + v · t′`.

The Roadworks page compares start times for one job, solving each hour on its own. The I-94 view ranks start times by observed vehicle counts and does not use the equilibrium model.

## Measured results

<!-- figures:start -->
**Close one direction of Fabianinkatu and the model saves 90.3 trip-minutes in an hour.** Close both and average time rises 0.92%.

That one-way closure (9 → 11) was the only gain among 364 baseline tests on a simplified Helsinki map. It saved 0.61 seconds per trip on average (0.22%). Of 8,844 simulated trips, 3,886 got faster, 2,077 got slower and 2,881 stayed within 0.1%.

- Neither NYC (84 baseline tests) nor Sioux Falls (114) had a helpful single closure. Sioux Falls also had no gains across 3,553 same-kind pairs.
- The Python and TypeScript solutions differed by at most 5.04e-07 percentage points when rounded to three significant figures across 1,959 shared cases.
- **Observed I-94 counts.** The quietest and busiest three-hour daytime windows in 182 sampled 2017 weekdays started at 10:00 and 15:00. In 2018 the first saw 21.9% fewer vehicles on average and was quieter on 186 of 188 held-out weekdays.
<!-- figures:end -->

| Result | Reproduce with |
|---|---|
| Textbook: 80 min open, 65 min with the shortcut closed | `./reproduce.sh`, saved in `results/braess.json` |
| Closure searches on Helsinki, NYC and Sioux Falls, and the figures above | `./reproduce.sh`, saved in `results/` |
| README figures match the saved results | `python3 scripts/readme_figures.py --check` |
| Sioux Falls Beckmann objective 42.31335287107 (units of 100,000), against a published 42.3133528710744 | `./reproduce.sh`, `base.objective` in `results/siouxfalls.json` |
| Generated towns: 16 of 288 connected towns had a helpful closure (49 of 21,027 closures) | `./reproduce.sh`, `results/towns.json` |
| Sensitivity trials: a gain in 23 of 285 connected cases at congestion power 4, 5 at power 2 | `./reproduce.sh`, `results/sensitivity.json` |

**How fragile is the Helsinki gain?** In the saved demand sweep (0.1× to 2× in 0.1× steps), closing that direction helps at 0.9× and 1.0×, and very slightly (0.03% or less) at 1.7× to 2.0×. It does not help at 0.1× to 0.8× or at 1.1× to 1.6×. Other zone placements and road capacities have not been tested on this map.

## Obstacles and lessons

- **Light traffic hid the question.** The first NYC scenario had average trips only about 3% longer than on empty roads. We set a busy-hour target of 35% extra travel time and fitted a uniform trip count per pair (NYC reached 34.6%, Helsinki 35.5%). This is a scenario choice, not a calibration to measurements.
- **Map details can reverse a conclusion.** The NYC extract is small and omits outside detours, so we added a Helsinki extract with 138 junctions against NYC's 39. A preliminary search included destination-only roads. We excluded them, added residential streets and reran the search before reporting a result.
- **A repair is tied to a place.** The first scheduler could suggest a different block. It now compares start times on the requested segment only, and refuses to rank a job that cuts trips off.
- **A pattern is not an explanation.** Ring layouts showed gains most often in the sensitivity trials. We did not measure why, and repeated seeds limit how far it generalizes.

## Data

- **Textbook Braess network:** the standard teaching example, `data/braess.json`.
- **Sioux Falls** (LeBlanc, Morlok and Pierskalla, 1975): 24 places, 76 one-way links, 360,600 trips. Copied from the [AequilibraE](https://www.aequilibrae.com) 2.0.0 package on PyPI by `scripts/extract_siouxfalls.py`, which checks the file hash. AequilibraE is MIT licensed and asks that work developed with it refers to it. Its copy comes from the [TransportationNetworks](https://github.com/bstabler/TransportationNetworks) collection; read that collection's terms before reusing the data. We changed only traffic levels, and the app says when. The map draws crowded places slightly apart; this affects no result.
- **Upper West Side, Manhattan.** © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright). The [derived database](data/nyc.json) is available under [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). [momepy 1.0.0](https://pypi.org/project/momepy/1.0.0/) (BSD-3-Clause) ships the OSMnx example graph created on 2022-09-10. `python3 scripts/extract_nyc.py` verifies the wheel hash and extracts the largest strongly connected component using the original from, to and one-way fields. We preserve OSM node IDs, street names and lengths, renumber junctions, and draw straight segments with crowded points moved apart. The extract may be out of date and omits detours outside its boundary.
- **Helsinki.** © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), [derived database](data/helsinki.json) under [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). [Pyrosm 0.29.1](https://pypi.org/project/pyrosm/0.29.1/) ships the Helsinki sample. `scripts/extract_helsinki.py` checks the wheel hash, reads it with [osmium](https://pypi.org/project/osmium/) (BSD-2-Clause), keeps selected public road classes, collapses intermediate shape points and retains the largest strongly connected component. A merged link takes the name and class of the longer constituent at each merge. Starting at the southernmost node we repeatedly pick the farthest node from the existing set until we have 12 zones. Disconnection is relative to those zones.
- **Both maps.** Baseline hourly trips per ordered pair are 6 across all NYC junctions and 67 between Helsinki zones. Assumed speed in km/h and directional hourly capacity are primary 25/1200, secondary 22/900, tertiary 20/700 and residential or unclassified 18/500. BPR uses B = 0.15 and power 4. Sweeps cover 0.1× through 2× in 0.1× steps. After any optional map import, rerun `./reproduce.sh` to fit demand.
- **I-94.** [Metro Interstate Traffic Volume](https://doi.org/10.24432/C5X60B), UCI Machine Learning Repository, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), via [Greykite 1.1.0](https://pypi.org/project/greykite/1.1.0/). `python3 scripts/extract_counts.py` verifies the package and rebuilds [daily readings](data/i94.json). We kept January–September of both years, collapsed duplicate weather records and excluded days with missing, zero or conflicting hourly counts. Filtering may bias the sample. We use the local clock as recorded.
- **Generated towns:** made up by `solver/ctr/towns.py` from fixed random rules. They are not real places. Original seeds are in `results/towns.json`. The one on the map was **chosen because its best closure helps most**.

The published Sioux Falls objective was typed in from the AI assistant's knowledge of the TransportationNetworks collection, as the build could not open that site. Compare it with the source.

## Limits

- This is a simplified benchmark model, not advice about today's streets. Results are not current traffic measurements or a city trial.
- The Helsinki gain is small (0.22%) and depends on the demand level, as described above.
- Trips on the city maps are uniform per pair and capacities are assumed by road class. No local counts or published origin-destination data were used.
- The I-94 counts show how many vehicles would pass the work site. They do not show delay or safety effects, and the inspection is hypothetical.
- The number of trips is fixed within each hour. There is no queue spillback, signals or crashes.
- Pairs of closures were searched only on the textbook network, Sioux Falls and the one generated town in the app, at their normal traffic. Three or more were not searched.
- The share of generated towns with a helpful closure describes our generator, not real cities.
- Our copy of the Sioux Falls data does not name its time unit, so the app says "units".

## What was reused

No earlier code was used; the project was started new for this hackathon. Later work during the hackathon continued the same project (see [REUSED.md](REUSED.md)). Braess's paradox, user equilibrium and the solving methods are published work; the project does not claim to have discovered them. Datasets and their terms are under [Data](#data).

Open-source libraries and tools:

| Used for | Library (licence) |
|---|---|
| App | [React and React DOM](https://react.dev) (MIT), [Overpass via Fontsource](https://fontsource.org/fonts/overpass) (SIL OFL 1.1) |
| Build | [Vite](https://vite.dev) and [its React plugin](https://github.com/vitejs/vite-plugin-react) (MIT), [TypeScript](https://www.typescriptlang.org) (Apache 2.0), [DefinitelyTyped types](https://github.com/DefinitelyTyped/DefinitelyTyped) (MIT) |
| Tests | [Vitest](https://vitest.dev) (MIT), [Playwright](https://playwright.dev) (Apache 2.0), [jsdom](https://github.com/jsdom/jsdom) (MIT), [Testing Library](https://testing-library.com) (MIT), [pytest](https://pytest.org) (MIT) |
| Solver | [NumPy](https://numpy.org) (BSD-3-Clause) |
| Data extraction | [osmium](https://pypi.org/project/osmium/) (BSD-2-Clause), [h5py](https://www.h5py.org) (BSD-3-Clause), [AequilibraE](https://www.aequilibrae.com) (MIT with a credit clause), [momepy](https://pypi.org/project/momepy/1.0.0/) (BSD-3-Clause), [Pyrosm](https://pypi.org/project/pyrosm/0.29.1/) (MIT), [Greykite](https://pypi.org/project/greykite/1.1.0/) (BSD-2-Clause), [OSMnx](https://osmnx.readthedocs.io/) (MIT, created the source street graph) |
| Earlier optional media in `demo/` | [WeasyPrint](https://weasyprint.org/) (BSD-3-Clause), [Poppler](https://poppler.freedesktop.org/) (GPL), [FFmpeg](https://ffmpeg.org/) (LGPL/GPL) |

The full JavaScript dependency tree is in `web/package-lock.json`.

## AI use

This project was built with Claude agents and OpenAI Codex, directed by the entrant. Software agents wrote most of the code, tests, documentation and demo material. Claude wrote most of the initial version. OpenAI Codex added the NYC and Helsinki analyses, experiments, scheduling and count comparison. Claude agents prepared the submission files. The demo video's narration is a synthetic voice (Kokoro or macOS text to speech). No AI model runs in the app.

## Publish

`.github/workflows/pages.yml` builds the static site and deploys it to GitHub Pages on a push to `main`, with Pages set to use GitHub Actions.
