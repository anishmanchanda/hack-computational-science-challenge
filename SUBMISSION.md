# Submission: Computational Science Challenge 2026

Solo entry by Anish Manchanda. Team name: Close This Road.

## Project Title

Close This Road: testing when closing a road makes traffic faster

## Project Description

**Problem.** Closing a road for works or for a street redesign seems certain to slow traffic. Braess's paradox shows that it can sometimes speed it up. In the textbook network, 4,000 drivers take 80 minutes each with a free shortcut open and 65 minutes with it closed.

**Solution.** Close This Road is a browser app and a Python search. Close a road and it lets traffic settle again, shows the change in average trip time, and counts which trips get faster or slower. It searches closures one by one on benchmark networks, and compares start times for roadworks.

**Scientific principles.** Road travel time rises with traffic (the BPR form). Drivers settle at Wardrop's user equilibrium, found by minimizing the Beckmann function. A separate checker measures how much any driver could still save by switching route.

**Results.** On a simplified Helsinki map with simulated trips, closing one direction of Fabianinkatu was the only gain among 364 baseline closures: 90.3 trip-minutes in an hour, 0.22% on average, with 3,886 trips faster and 2,077 slower. Closing both directions raises average time by 0.92%. The gain is fragile: it does not hold at 1.1 to 1.6 times the simulated demand. NYC (84 closures) and Sioux Falls (114 closures and 3,553 pairs) showed no gain.

**Potential impact.** The method can point to closures and detours worth studying before work is planned. It would need measured demand and local capacities before informing a real decision. Results come from simplified benchmark networks, not current traffic measurements or a real city trial.

## Source Code

https://github.com/anishmanchanda/hack-computational-science-challenge

## Demonstration

- Video: https://github.com/anishmanchanda/hack-computational-science-challenge/blob/main/media/demo.mp4
- Working interactive demo: https://github.com/anishmanchanda/hack-computational-science-challenge (runs locally with ./run.sh; no hosted version)
- Screenshots: `demo/helsinki.png` and `demo/observed.png` in the repository

## Technologies Used

**Languages:** Python, TypeScript, CSS, shell.

**Scientific methods:** user equilibrium (Wardrop), Beckmann minimization, BPR travel-time functions, Newton steps over routes (Python), gradient projection (TypeScript), Floyd–Warshall and Bellman–Ford checks, system-optimum lower bound from marginal costs, exhaustive closure search, demand sweeps, a held-out year comparison for traffic counts.

**Open-source libraries:**

- App: [React and React DOM](https://react.dev) (MIT), [Overpass via Fontsource](https://fontsource.org/fonts/overpass) (SIL OFL 1.1)
- Build: [Vite](https://vite.dev) and [its React plugin](https://github.com/vitejs/vite-plugin-react) (MIT), [TypeScript](https://www.typescriptlang.org) (Apache 2.0), [DefinitelyTyped types](https://github.com/DefinitelyTyped/DefinitelyTyped) (MIT)
- Tests: [Vitest](https://vitest.dev) (MIT), [Playwright](https://playwright.dev) (Apache 2.0), [jsdom](https://github.com/jsdom/jsdom) (MIT), [Testing Library](https://testing-library.com) (MIT), [pytest](https://pytest.org) (MIT)
- Solver: [NumPy](https://numpy.org) (BSD-3-Clause)
- Data extraction: [osmium](https://pypi.org/project/osmium/) (BSD-2-Clause), [h5py](https://www.h5py.org) (BSD-3-Clause), [AequilibraE](https://www.aequilibrae.com) (MIT with a credit clause), [momepy](https://pypi.org/project/momepy/1.0.0/) (BSD-3-Clause), [Pyrosm](https://pypi.org/project/pyrosm/0.29.1/) (MIT), [Greykite](https://pypi.org/project/greykite/1.1.0/) (BSD-2-Clause), [OSMnx](https://osmnx.readthedocs.io/) (MIT, created the source street graph)
- Earlier optional media in `demo/`: [WeasyPrint](https://weasyprint.org/) (BSD-3-Clause), [Poppler](https://poppler.freedesktop.org/) (GPL), [FFmpeg](https://ffmpeg.org/) (LGPL/GPL)

## Challenges and Accomplishments

**Challenges.**
- Light traffic hid the question: the first NYC scenario had trips only about 3% slower than on empty roads. We fitted demand to a stated target of about 35% extra travel time.
- Map choices can reverse a conclusion. We added a larger Helsinki map, removed destination-only roads, added residential streets and reran the search.
- The first roadworks scheduler could suggest a different block from the one needing repair. It now compares start times on the requested segment only.

**Accomplishments.**
- The Sioux Falls objective, 42.31335287107, agrees with the published 42.3133528710744 (units of 100,000; the published value was typed in from an AI assistant's knowledge of the source collection and should be compared with it).
- Python and TypeScript solvers agree across 1,959 shared cases, to about 0.0000005 percentage points at most.
- On I-94 counts, the three-hour daytime window picked from 2017 data had 21.9% fewer vehicles than the busiest one in 2018, and was quieter on 186 of 188 weekdays. The counts do not measure delay.

**What we learned.** A closure result depends on demand, map boundary and road selection, so each result needs those stated beside it.

## Disclosures

**AI use.** The project was built with Claude agents and OpenAI Codex, directed by the entrant. Software agents wrote most of the code, tests, documentation and demo material. The video narration is a synthetic voice (Kokoro or macOS text to speech). No AI model runs in the app.

**Open-source libraries.** Listed with links and licences under Technologies Used.

**Benchmark network data, terms and changes.**
- Textbook Braess network: the standard teaching example.
- Sioux Falls (LeBlanc, Morlok and Pierskalla, 1975): copied from the AequilibraE 2.0.0 package (MIT with a credit clause, https://www.aequilibrae.com), which takes it from https://github.com/bstabler/TransportationNetworks. Check that collection's terms before reuse. Only traffic levels were changed (scaled demand, from 0.1 to 2 times in the sweeps and as the user sets in the app). Places are drawn slightly apart, which affects no result.
- Upper West Side, Manhattan: © OpenStreetMap contributors, ODbL 1.0 (https://www.openstreetmap.org/copyright), via the momepy 1.0.0 example graph. Largest strongly connected part, junctions renumbered and spread for display. Speeds and capacities are assumed. Demand is simulated and scaled.
- Helsinki: © OpenStreetMap contributors, ODbL 1.0, via the Pyrosm 0.29.1 sample. Selected public road classes, shape points collapsed, largest strongly connected part, 12 trip zones. Speeds and capacities are assumed. Demand is simulated and scaled.
- Generated towns: made by this project from fixed random rules; not real places.
- I-94 counts: Metro Interstate Traffic Volume, UCI Machine Learning Repository, CC BY 4.0 (https://doi.org/10.24432/C5X60B), via Greykite 1.1.0. January to September of 2017 and 2018; duplicate weather rows collapsed; days with missing, zero or conflicting counts removed.

**Published work.** Braess's paradox, user equilibrium and the solving method are published work; the project does not claim to have discovered them.

**Earlier code.** No earlier code was used; the project was started new for this hackathon.

**Limits.** Results come from simplified benchmark networks, not current traffic measurements or a real city trial.
