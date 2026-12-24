// Select a single fixed plan per scenario using independent calibration seeds.
// Compare the chosen plan and both adaptive controllers on a new set of seeds.
import { schedule, Simulation, names } from "../src/engine.js";
import model from "../src/model.json" with { type: "json" };
import { writeFileSync } from "node:fs";
const mean = (values) => values.reduce((a, b) => a + b, 0) / values.length;
const report = [];
for (let scenario = 0; scenario < 4; scenario++) {
  const scores = [];
  for (const period of [8, 16, 24, 32])
    for (const offset of [false, true]) {
      const plan = { period, offset };
      const validation = [];
      for (let seed = 51; seed <= 60; seed++) {
        validation.push(
          new Simulation(schedule(seed, scenario, 600), plan).run().delay,
        );
      }
      scores.push({ plan, validation: mean(validation) });
    }
  scores.sort((a, b) => a.validation - b.validation);
  const chosen = scores[0].plan;
  const trials = [];
  for (let seed = 901; seed <= 920; seed++) {
    const events = schedule(seed, scenario, 600);
    const [fixed, pressure, learned] = [chosen, 1, 2].map(
      (m) => new Simulation(events, m, model.table).run().delay,
    );
    trials.push({ seed, fixed, pressure, learned });
  }
  const means = Object.fromEntries(
    ["fixed", "pressure", "learned"].map((k) => [
      k,
      mean(trials.map((r) => r[k])),
    ]),
  );
  const differences = trials.map((r) => r.learned - r.fixed),
    delta = mean(differences);
  const halfWidth =
    2.093 *
    Math.sqrt(
      differences.reduce((s, d) => s + (d - delta) ** 2, 0) / (20 * 19),
    );
  report.push({
    scenario: names[scenario],
    scores,
    chosen,
    trials,
    means,
    delta,
    halfWidth,
  });
  console.log(names[scenario], chosen, means, delta, halfWidth);
}
writeFileSync(
  "experiments/sensitivity.json",
  JSON.stringify(report, null, 2) + "\n",
);
