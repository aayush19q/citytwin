# CityTwin

**When should a city adapt its traffic lights, and when is a coordinated timer enough?**

CityTwin runs four signal controllers on identical trips through a synthetic district. Rotate the 3D model, inspect a junction and replay the same rush hour under each controller. A separate Python adapter runs the JavaScript policies inside Eclipse SUMO.

![Mean waiting time per requested trip. Green wave wins on balanced traffic. Q-learning wins on the morning peak.](docs/results.svg)

## Try the demo

Open **index.html** in a modern browser. The bundled demo works offline. WebGL2 provides the 3D scene, with a 2D fallback. No server, API key or GPU training is required.

1. Keep **Morning peak**, 100% demand and seed 42. Click **Run to end**. In this run Q-learning averages 15.3 seconds of delay per request and green wave averages 35.9.
2. Select **Balanced**, then **Run to end**. Look for the change in ranking. Open **Study results** to compare 20 independent test seeds.
3. Try **Emergency**. Inspect a junction, rewind the timeline and switch controllers. All four simulations advance together. **Export CSV** saves a five-second time series through the displayed second.

## Results

Mean seconds of waiting per requested trip over ten simulated minutes. Lower is better. Each row uses 20 matched demand schedules at 100% demand. Green wave was selected on separate calibration seeds. The interval estimates the paired difference between Q-learning and green wave. Negative values favour Q-learning.

| Demand | Green wave | Queue pressure | Q-learning | 95% CI for difference (s) |
| --- | ---: | ---: | ---: | ---: |
| Balanced | **9.21** | 14.27 | 18.03 | +8.05 to +9.59 |
| Morning peak | 36.21 | 18.39 | **16.58** | −23.13 to −16.11 |
| Tidal reversal | 20.35 | 20.61 | 19.40 | −1.95 to +0.05 |
| Emergency | 45.93 | 19.04 | **18.04** | −31.35 to −24.43 |

In balanced traffic, vehicles can cross the 96 metres between signals in exactly 16 seconds at free-flow speed. Giving neighbouring junctions opposite phases creates a useful green wave. The learned controller has an advantage in the asymmetric morning peak. During tidal reversal, the confidence interval crosses zero. This study leaves that comparison unresolved.

### Reproduce the study

Use Node.js 24 and npm in this folder. The committed policy and results allow immediate use of the demo. The following commands regenerate them.

```sh
npm ci
npm run train
npm test
npm run benchmark
npm run sensitivity
npm run build
npm start
```

Visit [localhost on port 8080](http://127.0.0.1:8080) if using the optional server. Rebuild after editing source files, retraining or refreshing the study data.

| Command | What it does |
| --- | --- |
| `npm run train` | Runs 300 shared-policy Q-learning episodes and writes `src/model.json`. |
| `npm test` | Checks topology, deterministic requests, vehicle conservation, waiting-time accounting, signal conflicts, priority, forecast timing and model immutability. |
| `npm run benchmark` | Runs fixed time, pressure control and Q-learning over 4 patterns × 20 seeds × 3 controllers. Saves 240 rows in `experiments/runs.csv` plus summary statistics. |
| `npm run sensitivity` | Evaluates eight fixed plans per pattern on calibration seeds, then tests three controllers on 20 new seeds. Writes raw paired trials, intervals and the chart. |
| `npm run build` | Bundles Three.js, the interface, policy and study into `index.html`. |

## Architecture

| Component | Responsibility |
| --- | --- |
| [Simulation kernel](src/engine.js) | Seeded demand, one-second vehicle movement, signals, Q updates and recursive least squares forecasting |
| [3D renderer](src/city.js) | Instanced buildings and vehicles, orbit controls, junction picking and fallback map |
| [Dashboard](src/app.js) | Four concurrent simulations, timeline replay, comparison, study results and CSV export |
| [Training](experiments/train.js) | Exploration schedule, episode selection and shared Q-table |
| [Fixed-plan study](experiments/sensitivity.js) | Calibration, fresh paired tests and interval estimation |
| [SUMO adapter](sumo/replay.py) | Generates a road network, routes and sensor observations, then applies actions through TraCI |

## Second simulator

The optional SUMO adapter uses the same arrival generator and JavaScript decision code with a separate microscopic traffic model. See [SUMO setup and results](sumo/README.md) and the [experiment protocol](docs/methods.md).

## Scope

CityTwin uses a fictional road grid, straight routes, a single lane per direction and synthetic arrivals. There are no field measurements, pedestrians or turning phases. The browser visualizes a discrete model. SUMO runs separately. This is an educational research prototype. It has no connection to physical traffic controllers.

Three.js is bundled under its [MIT license](docs/THREE-LICENSE.txt).
