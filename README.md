# Close This Road

**Which road would you close to make trips faster?** Close the textbook shortcut and every trip speeds up. No single closure cleared the benefit threshold in either the Sioux Falls benchmark or our simulated Upper West Side scenario. When repairs are unavoidable, the same search can help compare work windows.

[Open the interactive demo offline](demo/index.html) · [Watch the captioned walkthrough](demo/walkthrough.mp4) · [Local demo after launch](http://localhost:8000/)

For a no-install demo, download the HTML file and open it directly in a modern browser. It contains the app, solvers, fonts and results. Public hosting requires deployment from the owner's account. The walkthrough uses captioned stills rendered from the running app with jsdom and WeasyPrint. The print layout differs slightly from the browser.

![Simulated West 91st Street closure with the average and trip split](demo/detour.png)

![Roadworks scheduler comparing start times and total delay](demo/planner.png)

## What the search found

A single closure removes one directed link or both directions of a two-way segment. The Sioux Falls pair search combined two directed links or two two-way segments at published demand. It omitted mixed pairs. The Sioux Falls sweep includes its baseline, so rows overlap. A closure must preserve every trip and lower the average by more than 0.01% to count. A minus sign means faster.

<!-- figures:start -->
| Network | Closures tested | That help | Best change in average trip |
|---|---|---|---|
| Textbook network | 5 | 1 | −18.75% |
| Upper West Side, simulated baseline | 84 | 0 | +0.13% |
| Sioux Falls, published traffic | 114 | 0 | +2.81% |
| Sioux Falls, same-kind pairs | 3,553 | 0 | +5.44% |
| Sioux Falls, 20 traffic levels, 0.1× to 2.0× | 2,280 | 0 | +0.00% |
| 288 original generated towns | 21,027 | 49 | −1.73% |
| 570 generated sensitivity scenarios | 33,894 | 82 | −1.72% |

- Textbook network: 80 minutes with the shortcut, 65 without it.
- 16 of 288 generated towns (5.6%) have at least one helpful closure.
- Most damaging whole-road closure in Sioux Falls: 10 ↔ 15, +81.18%.
- Sioux Falls objective: 42.3133528711; published 42.3133528711 (×10⁵).
- Largest saving left to any Sioux Falls driver in any saved case: 9.7e-10 time units.
- Python and TypeScript solvers, 864 shared cases: largest disagreement 5.0e-07 percentage points.

Of 64 whole NYC segments, 13 disconnect trips. These segments had the smallest and largest delays among connected cases at baseline.

- West 92nd Street (23 → 24) changed the average by +0.31%. 162 trips slowed down, 6 sped up and 4,278 stayed within 0.1%.
- West 91st Street (35 → 21) changed the average by +22.80%. 3,108 trips slowed down, 624 sped up and 714 stayed within 0.1%.

The follow-up counts scenarios with at least one helpful single closure.

| Generated layout | Power 2 | Power 4 |
|---|---|---|
| Grid | 0/96 | 2/96 |
| Sparse | 0/93 | 3/93 |
| Rings | 5/96 | 18/96 |
<!-- figures:end -->

**What changed the odds in simulation?** In the follow-up we crossed 16 seeds (300–315), a full grid, a grid with gaps and diagonals, and rings with spokes, with 9 or 16 junctions, 30%, 55% or 80% load and BPR power 2 or 4. Load targets the ratio of free-flow vehicle time to capacity-weighted road time before rounding. We retained all attempted settings in [the results](results/sensitivity.json), including disconnected draws excluded from comparisons.

Keeping the layout, speeds, capacities and demand fixed, switching from power 2 to 4 produced a helpful closure where none existed in 21 matched cases. In 3 cases the reverse happened. A steeper curve above capacity makes rerouting off a bottleneck more valuable. Rings also had more opportunities to find a gain. Higher load alone didn’t lead to more gains. These settings reuse seeds and are exploratory. They do not estimate how often this happens in real cities.

## Run it

Needs Node.js 22.18+ (demo) and Python 3.12+ (tests and search). Everything installs inside this folder.

```sh
./run.sh          # demo on http://localhost:8000, or PORT=12540 ./run.sh
./test.sh         # installs what is missing and runs every test
./reproduce.sh    # recomputes every saved result, takes several minutes
```

After the first install, `./run.sh` works offline. Tests use installed Chrome or a Playwright Chromium already in `.cache/browsers`. If neither launches, the script reports that Playwright was skipped and still runs the production build, jsdom interaction tests, type checks, numerical tests and README verification. No browser download from an external CDN is attempted.

The one-command reproduction starts from the checked-in network inputs. It runs the original and follow-up searches, compares independent solvers and updates the figures above. Hourly costs are calculated on demand in `web/src/schedule.ts`. To refresh the single-file app after a build, run `node web/scripts/offline.mjs`. Optional `scripts/record.sh` rebuilds the demo, stills and video with WeasyPrint (including WOFF2 support), Poppler and FFmpeg installed. Set `MEDIA_PYTHON` to the Python executable with WeasyPrint.

## Try this

1. **Textbook.** Click the road from A to B. The average trip goes from 80 to 65 minutes. *Check any trip* shows the sums.
2. Drag the traffic slider to 0.5×. The same closure now makes trips slower.
3. **NYC.** Open Findings and select the West 91st Street result to see the simulated detour. Choose any origin and destination in *Check any trip*.
4. **Roadworks.** Choose a job, shift, duration and simulated day. Compare starts, download the options or click a scheduled hour to rerun it on the map.
5. **Sioux Falls.** The browser ranks all single closures for the selected direction mode. None helps at baseline. The bottom of the list shows the roads the network can least afford to lose.
6. **Checks.** Press *Solve every closure* to repeat the search in your browser and compare it with the saved Python results.
7. **Your own.** Load any small network in the TNTP text format. Files stay in the browser.

## Why it is useful

- **Before removing or closing a road:** see whether it helps, at which traffic levels, and who pays for an average gain.
- **For roadworks:** find the least harmful closure and how much a quieter period reduces the harm.
- **For resilience:** rank the roads whose loss hurts most.

## Challenges and accomplishments

The textbook example gives an immediate win, but the mapped cases produced no helpful single closures. A ranking by average time alone could even favor a closure that strands drivers. The scheduler rejects those candidates and reports who faces a longer trip. It enumerates contiguous hourly windows inside a shift and minimizes the sum over hours of `trips × (closed average − open average)`. The stored percentage changes are rounded to six decimals. Tied windows are shown on the selected road.

For the default simulated commuter day, a three-hour job on West 91st Street (35 → 21) starting at 10:00 adds about 2,735.6 trip-minutes. Starting at 16:00 adds another 7,816.0. These are modeled costs. The two hourly profiles in `web/src/schedule.ts` are explicit assumptions. Each hour scales the whole trip table and solves independently. The scheduler models neither queues across hours nor people cancelling trips.

## How it works

Each road has a travel time that rises with traffic: `t(v) = t0 · (1 + B · (v / capacity)^p)`.

Traffic settles at **user equilibrium** (Wardrop, 1952): every route in use between two places takes equal time and no unused route is quicker. It is the minimum of the Beckmann function, the sum over roads of `∫ t(x) dx` from 0 to `v`. The function is convex, so two correct solvers must agree.

| Part | Method | File |
|---|---|---|
| Python solver | Adds shortest routes as needed; bounded Newton steps on all routes together | `solver/ctr/equilibrium.py` |
| Python checker | Rebuilds flows from routes; Floyd–Warshall shortest times | `solver/ctr/check.py` |
| Browser solver | Gradient projection, one trip pair at a time | `web/src/solver.ts` |
| Browser checker | Walks each route; Bellman–Ford shortest times | `web/src/check.ts` |
| Best possible | Equilibrium under marginal costs `t + v · t'` | `optimum_avg` in `solver/ctr/search.py` |

The checkers share no routing code with the solvers. They report the most any single driver could save by switching. The search fails if that exceeds 0.00001 time units in any saved case.

## Data

- **Textbook Braess network:** the standard teaching example, `data/braess.json`.
- **Sioux Falls** (LeBlanc, Morlok and Pierskalla, 1975): 24 places, 76 one-way links, 360,600 trips. Copied from the [AequilibraE](https://www.aequilibrae.com) 2.0.0 package on PyPI by `scripts/extract_siouxfalls.py`, which checks the file hash. AequilibraE is MIT licensed and asks that work developed with it refers to it. Its copy comes from the [TransportationNetworks](https://github.com/bstabler/TransportationNetworks) collection; read that collection's terms before reusing the data. We changed only traffic levels, and the app says when. The map draws crowded places slightly apart; this affects no result.
- **Upper West Side, Manhattan.** © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright). The [derived database](data/nyc.json) is available under [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). [momepy 1.0.0](https://pypi.org/project/momepy/1.0.0/) (BSD-3-Clause) ships the OSMnx example graph created on 2022-09-10. `python3 scripts/extract_nyc.py` verifies the wheel hash and extracts the largest strongly connected component using the original from, to and one-way fields. We preserve OSM node IDs, street names and lengths, renumber junctions, and draw straight segments with crowded points moved apart. The extract may be out of date and omits detours outside its boundary.
- **NYC assumptions.** Three simulated trips per ordered pair per hour at baseline. Assumed speeds (km/h) and hourly directional capacities are primary 25/1200, secondary 22/900, tertiary 20/700 and residential 18/500. BPR uses B = 0.15 and power 4. [Saved results](results/nyc.json) include each direction and each two-way segment at 0.1× through 2× in 0.1× steps. No traffic measurements were used.
- **Generated towns:** made up by `solver/ctr/towns.py` from fixed random rules. They are not real places. Original seeds are in `results/towns.json`. The one on the map was **chosen because its best closure helps most**.

The published Sioux Falls objective was typed in from the AI assistant's knowledge of the TransportationNetworks collection, as the build could not open that site. Compare it with the source.

## Limits

- This is a simplified benchmark model, not advice about today's streets.
- The number of trips is fixed within each hour. In reality people change when, how and whether they travel.
- Traffic is steady within an hour. We omit queue spillback, signals and crashes.
- Pairs of closures were searched only at published traffic. Three or more were not searched.
- The share of generated towns with a helpful closure describes our generator, not real cities.
- Our copy of the Sioux Falls data does not name its time unit, so the app says "units".

## Publish

`.github/workflows/pages.yml` builds the static site and deploys it to GitHub Pages on a push to `main`. In the repository settings, set Pages to use GitHub Actions. There is no server, login or database.

## Credits and AI use

[React](https://react.dev), [Vite](https://vite.dev), [Vitest](https://vitest.dev), [Fontsource](https://fontsource.org), [NumPy](https://numpy.org) (BSD), [pytest](https://pytest.org) (MIT), [TypeScript](https://www.typescriptlang.org) and [Playwright](https://playwright.dev) (Apache 2.0). [jsdom](https://github.com/jsdom/jsdom) and [Testing Library](https://testing-library.com) run the browser-free interface tests. React, Vite, Vitest, jsdom and Testing Library are MIT. The Overpass typeface is under the SIL Open Font License.

Braess's paradox, user equilibrium and these solving methods are published work. We do not claim them.

[WeasyPrint](https://weasyprint.org/) (BSD-3-Clause), [Poppler](https://poppler.freedesktop.org/) (GPL) and [FFmpeg](https://ffmpeg.org/) (LGPL/GPL with libx264) produced the optional media. [OSMnx](https://osmnx.readthedocs.io/) (MIT) created the source street graph.

Claude wrote most of the initial code, tests and documentation. OpenAI Codex continued that project for this fix round, adding the NYC analysis, experiments, scheduler, tests, demo material and documentation. No AI model runs in the app. See [REUSED.md](REUSED.md).
