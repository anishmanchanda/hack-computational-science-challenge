# Close This Road

<!-- figures:start -->
**Close one direction of Fabianinkatu and the model saves 90.3 trip-minutes in an hour.** Close both and average time rises 0.92%.

That one-way closure (9 → 11) was the only gain among 364 baseline tests on a simplified Helsinki map. It saved 0.61 seconds per trip on average (0.22%). Of 8,844 simulated trips, 3,886 got faster, 2,077 got slower and 2,881 stayed within 0.1%.

- Neither NYC (84 baseline tests) nor Sioux Falls (114) had a helpful single closure. Sioux Falls also had no gains across 3,553 same-kind pairs.
- The Python and TypeScript solutions differed by at most 5.04e-07 percentage points when rounded to three significant figures across 1,959 shared cases.
- **Observed I-94 counts.** The quietest and busiest three-hour daytime windows in 182 sampled 2017 weekdays started at 10:00 and 15:00. In 2018 the first saw 21.9% fewer vehicles on average and was quieter on 186 of 188 held-out weekdays.
<!-- figures:end -->

[Open the single-file demo](demo/index.html) · [Two-minute captioned walkthrough](demo/walkthrough.mp4) · [Timed narration script](demo/narration.md)

Download the HTML file and open it in a browser, or launch the local site below. The app contains its own fonts, solvers and results. The silent video uses captioned stills of the running app rendered with jsdom and WeasyPrint. It has no voice track.

![One direction closed on the Helsinki map, with the impact on simulated trips](demo/helsinki.png)

## Run it

Needs Node.js 22.18+ (demo) and Python 3.12+ (tests and search). Everything installs inside this folder.

```sh
./run.sh          # demo on http://localhost:8000, or PORT=12540 ./run.sh
./test.sh         # installs what is missing and runs every test
./reproduce.sh    # recomputes every saved result, takes several minutes
```

After the first install, `./run.sh` works offline. Tests use installed Chrome or a Playwright Chromium already in `.cache/browsers`. If neither launches, the script reports that Playwright was skipped and still runs the production build, jsdom interaction tests, type checks, numerical tests and README verification. No browser download from an external CDN is attempted.

The reproduction script starts from checked-in inputs, fits demand, runs both searches, compares solvers and regenerates the findings above. Roadworks computes costs from these results in `web/src/schedule.ts` and observed volumes from the checked-in daily readings in `web/src/counts.ts`. To refresh the single-file app after a build, run `node web/scripts/offline.mjs`. Optional `scripts/record.sh` rebuilds the demo, stills and video with WeasyPrint (including WOFF2 support), Poppler and FFmpeg installed. Set `MEDIA_PYTHON` to the Python executable with WeasyPrint.

## Try this

1. Choose **Try Fabianinkatu**. Compare one direction with **Both directions**. At 1.2× demand the one-way gain also disappears.
2. Choose **Textbook**. Close A → B to bring every trip from 80 to 65 minutes. Drag demand down to 0.5× to reverse the effect.
3. On **NYC**, click a street and choose **Plan work on this whole segment**. Change the shift or duration, then inspect a selected hour on the map.
4. In **Roadworks**, select **I-94 · Observed counts**. Compare weekday and weekend jobs. Download the earlier and later counts for each start.
5. **Findings** links to the full experiments and roads to protect. **Checks** reruns the Sioux Falls search against the Python results.

## A concrete use for traffic counts

A crew considering a three-hour lane inspection between 07:00 and 19:00 on westbound I-94 could screen starts by the number of vehicles passing the site. We used hourly observations from Minnesota station 301 between Minneapolis and St. Paul. We ranked starts using only 2017 data and compared the same two windows on each eligible day in 2018. The inspection is hypothetical. The counts show traffic exposure, without establishing delays avoided or safety benefits.

![I-94 weekday counts and held-out comparison](demo/observed.png)

## Obstacles and lessons

**Light traffic hid the question.** The original NYC scenario used three hourly trips per ordered pair. Average trips took only about 3% longer than empty-road shortest paths. We chose a busy-hour target of 35% extra travel time, where rerouting has room to matter without assuming a network-wide doubling. This is a scenario choice, with no claim of local calibration to measurements. We bisect on the uniform integer demand per pair and compare the adjacent counts. NYC reached 34.6% and Helsinki 35.5%. Neither result predicts current street conditions.

**Map details can reverse a conclusion.** The NYC extract is small and omits outside detours. We added a larger Helsinki extract with 138 junctions versus 39 in NYC. A preliminary search included destination-only roads. We excluded those roads and added residential streets to represent local detours. We reran the search before reporting the Fabianinkatu result. Its small effect survives the independent numerical check. We haven't tested whether it survives different zone placement or measured flows.

**A repair is tied to a place.** The original scheduler could suggest a different block. It now compares only starts on the requested segment. If any trips lose access, the scheduler refuses to rank that job. Otherwise it minimizes the sum of hourly trips times the difference between closed and open mean travel time. Each hour settles independently. There is no queue carryover. The simulated profiles can give ties, so the planner shows equal alternatives. The I-94 example answers a different question using counts alone.

**A pattern is not an explanation.** In [generated sensitivity trials](results/sensitivity.json), 23 of 285 connected cases had a gain at congestion power 4, compared with 5 at power 2. Rings with spokes had the highest share at both powers. Two hypotheses are greater relief at overloaded links and more candidate closures in ring layouts. We did not measure bottleneck relief or control the number of candidates. Repeated seeds also limit generalization. Findings shows the matched comparisons.

## How it works

Each road has a travel time that rises with traffic: `t(v) = t0 · (1 + B · (v / capacity)^p)`.

Traffic settles at **user equilibrium** (Wardrop, 1952): every route in use between two places takes equal time and no unused route is quicker. It is the minimum of the Beckmann function, the sum over roads of `∫ t(x) dx` from 0 to `v`. We compare the resulting travel times because the route flow split need not be unique.

Python adds shortest routes and takes bounded Newton steps across routes. TypeScript uses gradient projection one trip pair at a time. Separate checkers rebuild flows and find shortest times using Floyd–Warshall in Python and Bellman–Ford in the browser. The saved searches reject a maximum remaining route saving above 0.00001 time units. A closure must preserve all trips and cut the mean by more than 0.01% to count as a gain. We test each direction and each two-way segment. Sioux Falls pairs combine two directions or two whole roads, without mixing kinds. The lower bound on average time uses marginal costs `t + v · t′`.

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

- This is a simplified benchmark model, not advice about today's streets.
- The simulated number of trips is fixed within each hour. In reality people change when, how and whether they travel.
- Traffic is steady within an hour. We omit queue spillback, signals and crashes.
- Pairs of closures were searched only at published traffic. Three or more were not searched.
- The share of generated towns with a helpful closure describes our generator, not real cities.
- Our copy of the Sioux Falls data does not name its time unit, so the app says "units".

## Publish

`.github/workflows/pages.yml` builds the static site and deploys it to GitHub Pages on a push to `main`. In the repository settings, set Pages to use GitHub Actions. No public URL is available in this local build.

## Credits and AI use

[React](https://react.dev), [Vite](https://vite.dev), [Vitest](https://vitest.dev), [Fontsource](https://fontsource.org), [NumPy](https://numpy.org) (BSD), [pytest](https://pytest.org) (MIT), [TypeScript](https://www.typescriptlang.org) and [Playwright](https://playwright.dev) (Apache 2.0). [jsdom](https://github.com/jsdom/jsdom) and [Testing Library](https://testing-library.com) run the browser-free interface tests. React, Vite, Vitest, jsdom and Testing Library are MIT. The Overpass typeface is under the SIL Open Font License.

Braess's paradox, user equilibrium and these solving methods are published work. We do not claim them.

[WeasyPrint](https://weasyprint.org/) (BSD-3-Clause), [Poppler](https://poppler.freedesktop.org/) (GPL) and [FFmpeg](https://ffmpeg.org/) (LGPL/GPL with libx264) produced the optional media. [OSMnx](https://osmnx.readthedocs.io/) (MIT) created the source street graph.

Claude wrote most of the initial code, tests and documentation. OpenAI Codex continued that project for this fix round, adding the NYC and Helsinki analyses, experiments, scheduling, count comparison, tests, demo material and documentation. No AI model runs in the app. See [REUSED.md](REUSED.md).
