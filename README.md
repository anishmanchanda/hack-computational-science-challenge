# Close This Road

**Which road would you close to make everyone's trip faster?** Click a road shut, watch traffic settle, and check the proof that no driver has a better route.

In 1968 Dietrich Braess showed that closing a road can speed up every trip. It is usually shown on one four-node diagram. This project recomputes traffic for every possible closure on a standard research network and on hundreds of generated towns, and asks how often it really happens.

**The answer: rarely.** It is real in the textbook case, absent from the Sioux Falls benchmark in everything we searched, and small and uncommon in generated towns.

<!-- figures:start -->
| Network | Closures tested | That help | Best change in average trip |
|---|---|---|---|
| Textbook network | 5 | 1 | −18.75% |
| Sioux Falls, published traffic | 114 | 0 | +2.81% |
| Sioux Falls, two closures at once | 3,553 | 0 | +5.44% |
| Sioux Falls, 20 traffic levels, 0.1× to 2.0× | 2,280 | 0 | +0.00% |
| 288 generated towns | 21,027 | 49 | −1.73% |

- Textbook network: 80 minutes with the shortcut, 65 without it.
- 16 of 288 generated towns (5.6%) have at least one helpful closure.
- Most damaging whole-road closure in Sioux Falls: 10 ↔ 15, +81.18%.
- Sioux Falls objective: 42.3133528711; published 42.3133528711 (×10⁵).
- Largest saving left to any Sioux Falls driver in any saved case: 9.7e-10 time units.
- Python and TypeScript solvers, 609 shared cases: largest disagreement 5.0e-07 percentage points.
<!-- figures:end -->

`./reproduce.sh` recomputes this block. Minus means faster. A gain under 0.01% is not counted.

## Run it

Needs Node.js 22.18+ (demo) and Python 3.12+ (tests and search). Everything installs inside this folder.

```sh
./run.sh          # demo on http://localhost:8000, or PORT=9000 ./run.sh
./test.sh         # installs what is missing and runs every test
./reproduce.sh    # recomputes every saved result, takes several minutes
```

After the first install, `./run.sh` works offline. The browser tests use Chrome if it is installed, otherwise they download Playwright's Chromium into `.cache/`. If no browser can start, `./test.sh` says that those tests were skipped; the same clicks are also tested without a browser in `web/tests/app.test.tsx`.

## Try this

1. **Textbook.** Click the road from A to B. The average trip goes from 80 to 65 minutes. *Check any trip* shows the sums.
2. Drag the traffic slider to 0.5×. The same closure now makes trips slower.
3. **Sioux Falls.** Every closure is ranked in your browser. None helps. The bottom of the list shows the roads the network can least afford to lose.
4. **Checks.** Press *Solve every closure* to repeat the search in your browser and compare it with the saved Python results.
5. **Your own.** Load any small network in the TNTP text format. Files stay in the browser.

## Why it is useful

- **Before removing or closing a road:** see whether it helps, at which traffic levels, and who pays for an average gain.
- **For roadworks:** find the least harmful closure and how much a quieter period reduces the harm.
- **For resilience:** rank the roads whose loss hurts most.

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
- **Generated towns:** made up by `solver/ctr/towns.py` from fixed random rules. They are not real places. All seeds are in `results/towns.json`. The one on the map was **chosen because its best closure helps most**.

The published Sioux Falls objective was typed in from the AI assistant's knowledge of the TransportationNetworks collection, as the build could not open that site. Compare it with the source.

## Limits

- This is a simplified benchmark model, not advice about today's streets.
- The number of trips is fixed. In reality people change when, how and whether they travel.
- Traffic is steady: no queues spilling back, signals, crashes or time of day.
- Pairs of closures were searched only at published traffic. Three or more were not searched.
- The share of generated towns with a helpful closure describes our generator, not real cities.
- Our copy of the Sioux Falls data does not name its time unit, so the app says "units".

## Publish

`.github/workflows/pages.yml` builds the static site and deploys it to GitHub Pages on a push to `main`. In the repository settings, set Pages to use GitHub Actions. There is no server, login or database.

## Credits and AI use

[React](https://react.dev), [Vite](https://vite.dev), [Vitest](https://vitest.dev), [Fontsource](https://fontsource.org), [NumPy](https://numpy.org) (BSD), [pytest](https://pytest.org) (MIT), [TypeScript](https://www.typescriptlang.org) and [Playwright](https://playwright.dev) (Apache 2.0). [jsdom](https://github.com/jsdom/jsdom) and [Testing Library](https://testing-library.com) run the browser-free interface tests. React, Vite, Vitest, jsdom and Testing Library are MIT. The Overpass typeface is under the SIL Open Font License.

Braess's paradox, user equilibrium and these solving methods are published work. We do not claim them.

Claude, an AI coding agent, wrote most of the code, tests and documentation. No AI model runs in the app, and no earlier code was used.
