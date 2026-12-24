// Use the very same JS policy in both simulators via a line-delimited protocol.
import { schedule, lanes, Signal } from "../src/engine.js";
import model from "../src/model.json" with { type: "json" };
import { createInterface } from "node:readline";
const [seed, scenario, method] = process.argv.slice(2).map(Number);
const signals = Array.from({ length: 9 }, (_, i) => new Signal(i));
if (method === 3) for (const signal of signals) signal.phase = signal.id % 2;
console.log(
  JSON.stringify({ lanes, events: schedule(seed, scenario, 600).flat() }),
);
for await (const line of createInterface({ input: process.stdin })) {
  const { t, sensors } = JSON.parse(line);
  const result = signals.map((s, i) => {
    s.pressure = sensors[i].pressure;
    s.priority = sensors[i].priority;
    s.decide(
      method === 3 ? { period: 16, offset: true } : method,
      model.table,
      null,
      t,
    );
    const state = { phase: s.phase, clear: s.clear };
    s.age += 8;
    s.clear = 0;
    return state;
  });
  console.log(JSON.stringify(result));
}
