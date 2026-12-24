import { Simulation, schedule, names, methods } from "../src/engine.js";
import model from "../src/model.json" with { type: "json" };
import { writeFileSync } from "node:fs";
const results = [],
  summary = [];
const mean = (xs) => xs.reduce((a, b) => a + b, 0) / xs.length;
const fields = [
  "delay",
  "completed",
  "forecastMAE",
  "persistenceMAE",
  "peak",
  "backlog",
  "ambulanceCompleted",
];
for (let scenario = 0; scenario < 4; scenario++) {
  const byMethod = methods.map(() => []);
  for (let seed = 101; seed <= 120; seed++) {
    const events = schedule(seed, scenario, 600);
    for (let m = 0; m < 3; m++) {
      const metrics = new Simulation(events, m, model.table).run();
      byMethod[m].push(metrics);
      results.push({
        scenario: names[scenario],
        seed,
        policy: methods[m],
        ...metrics,
      });
    }
  }
  for (let m = 0; m < 3; m++) {
    const rows = byMethod[m];
    const diff = rows.map((row, i) => row.delay - byMethod[0][i].delay);
    const delta = mean(diff);
    const sd = Math.sqrt(
      diff.reduce((s, v) => s + (v - delta) ** 2, 0) / (diff.length - 1),
    );
    const margin = (2.093 * sd) / Math.sqrt(diff.length);
    const values = Object.fromEntries(
      fields.map((f) => [f, mean(rows.map((x) => x[f]))]),
    );
    summary.push({
      scenario: names[scenario],
      policy: methods[m],
      ...values,
      delta,
      low: delta - margin,
      high: delta + margin,
    });
  }
}
const keys = Object.keys(results[0]);
writeFileSync(
  "experiments/runs.csv",
  [keys, ...results.map((r) => keys.map((k) => r[k]))]
    .map((row) => row.join(","))
    .join("\n") + "\n",
);
writeFileSync(
  "experiments/summary.json",
  JSON.stringify(summary, null, 2) + "\n",
);
console.table(
  summary.map(({ scenario, policy, delay, completed, delta, low, high }) => ({
    scenario,
    policy,
    delay: delay.toFixed(2),
    completed: completed.toFixed(1),
    delta: delta.toFixed(2),
    CI: [low.toFixed(2), high.toFixed(2)].join(" to "),
  })),
);
