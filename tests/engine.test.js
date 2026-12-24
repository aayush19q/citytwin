import assert from "node:assert/strict";
import test from "node:test";
import {
  Signal,
  Simulation,
  Forecast,
  schedule,
  position,
  lanes,
} from "../src/engine.js";
import model from "../src/model.json" with { type: "json" };

test("the network has four approaches per junction", () => {
  assert.equal(lanes.length, 12);
  for (let i = 0; i < 9; i++) {
    const approaches = lanes.filter((l) => l.nodes.includes(i));
    assert.equal(approaches.length, 4);
    for (const lane of approaches) {
      const k = lane.nodes.indexOf(i),
        [x, z] = position(lane.id, 15.5 + 16 * k);
      assert.ok(
        Math.abs(x - ((i % 3) - 1) * 96) < 4 &&
          Math.abs(z - (Math.floor(i / 3) - 1) * 96) < 4,
      );
    }
  }
});
test("common requests are deterministic and never mutated by controllers", () => {
  const events = schedule(103, 3, 600);
  const before = structuredClone(events);
  const result = [0, 1, 2].map((m) =>
    new Simulation(events, m, model.table).run(),
  );
  assert.deepEqual(events, before);
  assert.deepEqual(events, schedule(103, 3, 600));
  assert.notDeepEqual(events, schedule(104, 3, 600));
  assert.ok(result.every((m) => m.requests === events.flat().length));
});
test("each request exists exactly once even when demand exceeds capacity", () => {
  for (const method of [0, 1, 2]) {
    const s = new Simulation(schedule(181, 1, 450, 1.8), method, model.table);
    while (s.step()) {
      const present = s.roads.flatMap((r) => [
        ...r.waiting,
        ...r.cells.filter(Boolean),
      ]);
      assert.equal(present.length + s.completed, s.arrived);
      assert.equal(new Set(present.map((v) => v.id)).size, present.length);
      const accounted = present.reduce(
        (sum, v) =>
          sum +
          (s.t -
            1 -
            v.t -
            (s.roads[v.lane].cells.indexOf(v) >= 0
              ? s.roads[v.lane].cells.indexOf(v)
              : -1)),
        0,
      );
      assert.equal(
        s.wait,
        accounted + s.completedDelays.reduce((a, b) => a + b, 0),
      );
    }
  }
});
test("a stationary red holds a vehicle until the all-red transition is over", () => {
  const s = new Simulation(
    Array.from({ length: 23 }, () => []),
    0,
  );
  const lane = s.roads[6];
  lane.cells[14] = { id: 0, t: 0, lane: 6, wait: 0 };
  for (let i = 0; i < 20; i++) {
    s.step();
    assert.ok(lane.cells[14]);
  }
  s.step();
  assert.ok(lane.cells[15]);
  assert.equal(lane.cells[15].wait, 20);
});
test("priority can change a fixed decision, but still uses clearance", () => {
  const s = new Signal(0);
  s.age = 8;
  s.priority = 1;
  s.decide(0, {}, null, 8);
  assert.equal(s.phase, 1);
  assert.equal(s.clear, 4);
});
test("no simultaneous crossing traffic on opposing axes", () => {
  for (const m of [0, 1, 2]) {
    const s = new Simulation(schedule(91, 3, 600, 1.25), m, model.table);
    while (s.step()) {
      const occupied = new Map();
      for (const r of s.roads)
        for (const [k, id] of r.nodes.entries()) {
          if (!r.cells.slice(15 + k * 16, 17 + k * 16).some(Boolean)) continue;
          if (occupied.has(id)) assert.equal(occupied.get(id), r.axis);
          occupied.set(id, r.axis);
        }
    }
  }
});
test("evaluation never updates the trained policy", () => {
  const before = structuredClone(model);
  const trial = () =>
    new Simulation(schedule(901, 2, 600), 2, model.table).run();
  assert.deepEqual(trial(), trial());
  assert.deepEqual(model, before);
  assert.equal(Object.keys(model.table).length, 64);
});
test("forecast error is measured only once a 30-second target exists", () => {
  const f = new Forecast();
  for (let i = 0; i < 30; i++) f.update(i, 4, 10, 1);
  assert.equal(f.n, 0);
  f.update(30, 7, 14, 0);
  assert.equal(f.n, 1);
  assert.equal(f.error, 3);
  assert.equal(f.naive, 3);
});
test("an empty run has finite, zero-valued outcomes", () => {
  const s = new Simulation(schedule(42, 0, 600, 0), 2, model.table);
  const m = s.run();
  assert.equal(m.delay, 0);
  assert.equal(m.forecastMAE, 0);
  assert.equal(s.samples.length, 120);
  assert.equal(s.step(), false);
});
test("green wave shifts adjacent phases and keeps the 16-second period", () => {
  const sim = new Simulation(schedule(42, 1, 40), { period: 16, offset: true });
  assert.deepEqual(
    sim.signals.map((x) => x.phase),
    [0, 1, 0, 1, 0, 1, 0, 1, 0],
  );
  for (let t = 0; t < 17; t++) sim.step();
  assert.deepEqual(
    sim.signals.map((x) => x.phase),
    [1, 0, 1, 0, 1, 0, 1, 0, 1],
  );
  assert.ok(sim.signals.every((s) => s.clear === 3));
});
