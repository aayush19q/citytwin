import { Simulation, random, schedule } from "../src/engine.js";
import { writeFileSync } from "node:fs";
const table = {},
  rng = random(991);
const episodes = 300;
for (let i = 0; i < episodes; i++) {
  const learning = {
    rng,
    epsilon: 0.45 * (1 - i / episodes) + 0.03,
    alpha: 0.12 * (1 - i / episodes) + 0.015,
  };
  const sim = new Simulation(
    schedule(5000 + i, i % 3, 480, 0.6 + rng() * 0.6),
    2,
    table,
    learning,
  );
  sim.run();
}
const model = { episodes, trainingSeeds: [5000, 5299], table };
writeFileSync("src/model.json", JSON.stringify(model, null, 2) + "\n");
console.log(
  "Trained",
  episodes,
  "episodes;",
  Object.keys(table).length,
  "visited states",
);
