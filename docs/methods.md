# Experiment protocol

## Question

Does a decentralized learned signal policy reduce accumulated delay under several demand patterns compared with a tuned coordinated plan? The comparison uses matched requests. This removes variation from drawing different traffic for different controllers.

## Environment and accounting

Nine intersections form a 3 × 3 grid. Twelve one-way routes travel straight through three signals each. Each route has 64 cells of 6 metres. Time advances in one-second steps. A vehicle moves at most one cell each step, provided the destination was free at the start of the step. At a stop line, the approach needs green and enough downstream space. Entry is blocked if more than four of the next ten cells are occupied.

The generator draws one Bernoulli request per lane per second with a seeded random stream. Balanced uses probability 0.114 everywhere. Morning peak uses 0.204 east–west and 0.054 north–south. Tidal reversal alternates probabilities 0.21 and 0.05 every 150 seconds. Emergency adds a priority request at second 25 and every 95 seconds thereafter on rotating routes under morning demand. It replaces an ordinary arrival on that lane and tick if necessary.

Requests that cannot enter queue at the boundary. The primary measure is the sum of on-road stopped vehicles and boundary waits across ticks, divided by all requests generated through the horizon. This measures accumulated wait per request. Trips still in progress contribute partial waits. A final travel time study would have to stop arrivals and drain the network.

The idle CO₂ readout multiplies on-road stopped seconds by an illustrative constant of 0.65 g/s. This is an assumption for exploring sensitivity. It excludes moving vehicles, pending entries, fleet composition and engine stop-start behaviour.

## Signal policies

At 8-second decision boundaries a controller can hold or switch. A switch inserts four all-red seconds within the next interval. The 32-second phase-age cap applies unless priority overrides it. A nearby ambulance requests its axis at the next decision. Priority is shared across controllers. If both axes request priority simultaneously, lane order breaks the tie. Emergency overrides can disrupt coordination.

- Fixed time changes direction every 16 seconds, with identical initial phases.
- Green wave uses the same period with alternating initial phases in a checkerboard pattern.
- Queue pressure measures each approach as the positive part of upstream occupancy minus half the downstream occupancy. Occupancy uses the 11 cells up to the stop line and seven cells starting five cells past it. Pressure is summed across opposite approaches. Switch when the competing axis exceeds the current axis by more than one.
- Q-learning shares one table across all intersections. Two pressure bins and the age bin give 64 reachable states at decision times. The pressure bins are zero, up to two, up to five and above five. Age is 8, 16, 24 or 32 seconds. In an exact tie or an unseen state, pressure control breaks the tie.

Each signal earns three points per stop-line departure and loses one per waiting vehicle-second attributed to its approaches, including pending requests at the first junction. The update uses the previous interval reward and a discount of 0.87. The next-state maximum respects the phase-age limit. Signals update the shared table sequentially, so they are coupled learners. Training uses continuing-task updates with resets at episode boundaries, with the final partial update omitted.

Training cycles through three non-emergency demand patterns for 300 episodes of 480 seconds, seeds 5000–5299. The demand multiplier is uniform from 0.6 to 1.2. Exploration and learning rates decay linearly. Evaluation freezes the table and disables exploration. Emergency priority is a programmed rule.

## Forecast

Online recursive least squares predicts the number waiting 30 seconds ahead using an intercept, current waiting count, unfinished requests and arrivals over the last ten seconds. It receives a training target only after the 30 seconds elapse. Its forgetting factor is 0.997. Forecasts are evaluated against persistence, which carries the present observation forward. The dashboard reports mean absolute error in vehicles.

Across the initial 20 morning-peak seeds under Q-learning, mean forecast MAE was 6.58 vehicles versus 7.49 for persistence. Forecasts are diagnostic and do not drive the signal controller.

## Evaluation design

1. The initial benchmark uses seeds 101–120. Its fixed baseline begins all signals in the same phase. The results motivated a more demanding comparison.
2. The sensitivity study considers 8-, 16-, 24- and 32-second phase intervals, each synchronized or checkerboard staggered. Average delay on seeds 51–60 picks a plan separately for each pattern. All four selected staggered 16-second phases.
3. Test seeds 901–920 measure the selected plan, pressure policy and frozen Q-table. For each seed, subtract fixed-plan delay from learned delay. Report the mean plus or minus 2.093 times the sample standard deviation divided by the square root of 20. This is a paired 95% Student t interval with 19 degrees of freedom.
4. Intervals describe variation across simulated demand seeds for this one trained policy. They do not include retraining variability, model misspecification, multiple-comparison adjustments or external traffic uncertainty.

## Extensions worth investigating

Train five independent policies with separate exploration seeds. Evaluate on unfamiliar block lengths, nonuniform free-flow speeds and turning movements. Report per-direction tail waiting times alongside the network mean. For an emergency study, compare with priority disabled and account for unfinished ambulance trips. A real-city application would also need measured arrivals, validated geometry and separate safety engineering.
