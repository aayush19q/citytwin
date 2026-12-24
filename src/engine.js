// Spatial cellular automaton. One logical tick is one second.
// Each lane crosses three signals and travels in increasing cell order.
export const stops = [14, 30, 46];
export const length = 64;
export const interval = 8;
export const names = [
  "Balanced",
  "Morning peak",
  "Tidal reversal",
  "Emergency",
];
export const methods = ["Fixed time", "Queue pressure", "Q-learning"];
export function random(seed) {
  let s = seed >>> 0;
  return () => (s = (Math.imul(1664525, s) + 1013904223) >>> 0) / 4294967296;
}
export const lanes = Array.from({ length: 12 }, (_, id) => {
  const axis = +(id >= 6),
    sign = id % 2 ? -1 : 1,
    line = Math.floor(id / 2) % 3;
  const nodes = [0, 1, 2].map((k) => {
    const i = sign === 1 ? k : 2 - k;
    return axis ? 3 * i + line : 3 * line + i;
  });
  return { id, axis, sign, line, nodes };
});
export function position(lane, cell) {
  const d = lanes[lane];
  const across = (d.line - 1) * 96 + d.sign * (d.axis ? -3.1 : 3.1);
  const along = (cell + 0.5 - 32) * 6 * d.sign;
  return d.axis ? [across, along] : [along, across];
}

// Precompute arrivals so every policy receives the same external requests,
// including requests that have to wait outside a full network.
export function schedule(seed, scenario, seconds, scale = 1) {
  const rng = random(seed);
  let id = 0;
  return Array.from({ length: seconds }, (_, t) => {
    const result = [];
    for (const lane of lanes) {
      let p = 0.114;
      if (scenario === 1 || scenario === 3) p = lane.axis ? 0.054 : 0.204;
      if (scenario === 2)
        p = lane.axis === Math.floor(t / 150) % 2 ? 0.21 : 0.05;
      const ambulance =
        scenario === 3 &&
        t % 95 === 25 &&
        lane.id === [2, 8, 3, 9][Math.floor(t / 95) % 4];
      if (rng() < Math.min(0.5, p * scale) || ambulance)
        result.push({ id: id++, lane: lane.id, t, ambulance });
    }
    return result;
  });
}

const bin = (q) => (q === 0 ? 0 : q <= 2 ? 1 : q <= 5 ? 2 : 3);
export class Signal {
  constructor(id) {
    this.id = id;
    this.phase = 0;
    this.age = 0;
    this.clear = 0;
    this.queue = [0, 0];
    this.pressure = [0, 0];
    this.priority = null;
    this.reward = 0;
    this.prev = null;
  }
  observe() {
    const g = this.phase,
      r = 1 - g;
    return [
      bin(this.pressure[g]),
      bin(this.pressure[r]),
      Math.min(4, this.age / interval),
    ].join(",");
  }
  decide(method, table, learning, t) {
    const key = this.observe();
    const values = table[key] ?? [0, 0];
    const forceSwitch = this.age >= 32;
    if (learning && this.prev) {
      const old = table[this.prev.key];
      const best = forceSwitch ? values[1] : Math.max(...values);
      old[this.prev.action] +=
        learning.alpha * (this.reward + 0.87 * best - old[this.prev.action]);
    }
    this.reward = 0;
    let change = false;
    if (t > 0) {
      const pressure =
        this.pressure[1 - this.phase] > this.pressure[this.phase] + 1;
      if (typeof method === "object") {
        // Offline fixed-plan study. Checkerboard starts alternating junctions
        // in the opposite phase, allowing a wave in both grid directions.
        change = this.age >= method.period;
      } else if (method === 0) change = this.age >= 16;
      else if (method === 1) change = pressure;
      else if (learning && learning.rng() < learning.epsilon)
        change = learning.rng() < 0.5;
      else change = values[0] === values[1] ? pressure : values[1] > values[0];
      if (this.priority !== null) change = this.priority !== this.phase;
      else if (forceSwitch) change = true;
    }
    this.prev = null;
    if (learning && this.priority === null && t > 0) {
      table[key] ??= [0, 0];
      this.prev = { key, action: +change };
    }
    if (change) {
      this.phase = 1 - this.phase;
      this.clear = 4;
      this.age = 0;
    }
  }
}

// Online ridge regression, updated with targets only after the forecast horizon.
// State is scaled to keep the recursive least squares updates well conditioned.
export class Forecast {
  constructor() {
    this.w = [0, 1, 0, 0];
    this.P = this.w.map((_, i) => this.w.map((_, j) => (i === j ? 8 : 0)));
    this.history = [];
    this.error = 0;
    this.naive = 0;
    this.n = 0;
  }
  update(t, q, active, inflow) {
    const x = [1, q / 100, active / 200, inflow / 20];
    if (t >= 30) {
      const old = this.history[t - 30];
      this.error += Math.abs(old.pred - q);
      this.naive += Math.abs(old.q - q);
      this.n++;
      const u = this.P.map((row) => dot(row, old.x));
      const gain = u.map((v) => v / (0.997 + dot(old.x, u)));
      const residual = q / 100 - dot(old.x, this.w);
      this.w = this.w.map((w, i) => w + gain[i] * residual);
      this.P = this.P.map((row, i) =>
        row.map((v, j) => (v - gain[i] * u[j]) / 0.997),
      );
    }
    const pred = Math.max(0, Math.round(100 * dot(x, this.w)));
    this.history.push({ q, pred });
    this.history[t].x = x;
    return pred;
  }
}
function dot(a, b) {
  return a.reduce((s, v, i) => s + v * b[i], 0);
}

export class Simulation {
  constructor(events, method, table = {}, learning = null) {
    this.events = events;
    this.method = method;
    this.table = table;
    this.learning = learning;
    this.t = 0;
    this.signals = Array.from({ length: 9 }, (_, id) => new Signal(id));
    if (typeof method === "object" && method.offset) {
      for (const signal of this.signals) signal.phase = signal.id % 2;
    }
    this.roads = lanes.map((l) => ({
      ...l,
      cells: Array(length).fill(null),
      waiting: [],
    }));
    this.arrived = 0;
    this.completed = 0;
    this.wait = 0;
    this.pendingSeconds = 0;
    this.stopped = 0;
    this.backlog = 0;
    this.peak = 0;
    this.forecast = learning ? null : new Forecast();
    this.emergencyTrips = [];
    this.predicted = 0;
    this.samples = [];
    this.inflow = [];
    this.completedDelays = [];
  }
  sense() {
    for (const s of this.signals) {
      s.queue.fill(0);
      s.pressure.fill(0);
      s.priority = null;
    }
    for (const lane of this.roads) {
      for (let k = 0; k < 3; k++) {
        const s = this.signals[lane.nodes[k]],
          end = stops[k],
          axis = lane.axis;
        let upstream = 0,
          downstream = 0;
        for (let j = end - 10; j <= end; j++) {
          const v = lane.cells[j];
          if (!v) continue;
          upstream++;
          if (v.stopped) s.queue[axis]++;
          if (v.ambulance && s.priority === null) s.priority = axis;
        }
        for (let j = end + 5; j < end + 12; j++)
          if (lane.cells[j]) downstream++;
        s.pressure[axis] += Math.max(0, upstream - downstream * 0.5);
      }
    }
  }
  step() {
    if (this.t >= this.events.length) return false;
    const batch = this.events[this.t];
    for (const event of batch) {
      this.roads[event.lane].waiting.push({
        ...event,
        wait: 0,
        stopped: false,
      });
      this.arrived++;
    }
    if (this.t % interval === 0) {
      this.sense();
      for (const s of this.signals)
        s.decide(this.method, this.table, this.learning, this.t);
    }
    let stopped = 0,
      backlog = 0;
    for (const lane of this.roads) {
      const c = lane.cells;
      // Descending traversal with an old-occupancy flag ensures a car never
      // advances into a cell that was occupied at the start of the tick.
      let ahead = false;
      for (let j = length - 1; j >= 0; j--) {
        const v = c[j],
          blocked = ahead;
        ahead = !!v;
        if (!v) continue;
        if (j === length - 1) {
          c[j] = null;
          this.completed++;
          this.completedDelays.push(v.wait);
          if (v.ambulance) this.emergencyTrips.push(this.t - v.t);
          continue;
        }
        const k = j <= 14 ? 0 : j <= 30 ? 1 : j <= 46 ? 2 : -1;
        const s = k < 0 ? null : this.signals[lane.nodes[k]];
        let canMove = !blocked;
        if (s && j === stops[k]) {
          canMove = canMove && s.clear === 0 && s.phase === lane.axis;
          // Reserve exit space before entering the intersection.
          let occupied = 0;
          for (let h = 1; h <= 10; h++) if (c[j + h]) occupied++;
          if (occupied > 4) canMove = false;
          if (canMove) s.reward += 3;
        }
        v.stopped = !canMove;
        if (canMove) {
          c[j + 1] = v;
          c[j] = null;
        } else {
          v.wait++;
          stopped++;
          if (s) s.reward -= 1;
        }
      }
      if (!c[0] && !ahead && lane.waiting.length) {
        const v = lane.waiting.shift();
        v.wait = this.t - v.t;
        c[0] = v;
      }
      backlog += lane.waiting.length;
      this.signals[lane.nodes[0]].reward -= lane.waiting.length;
    }
    for (const s of this.signals) {
      s.age++;
      if (s.clear > 0) s.clear--;
    }
    this.backlog = backlog;
    this.stopped = stopped;
    this.wait += stopped + backlog;
    this.pendingSeconds += backlog;
    this.peak = Math.max(this.peak, stopped + backlog);
    if (this.forecast) {
      this.inflow.push(batch.length);
      if (this.inflow.length > 10) this.inflow.shift();
      this.predicted = this.forecast.update(
        this.t,
        stopped + backlog,
        this.arrived - this.completed,
        this.inflow.reduce((a, b) => a + b, 0),
      );
      if (this.t % 5 === 4)
        this.samples.push({
          second: this.t + 1,
          queue: stopped + backlog,
          completed: this.completed,
          delay: this.wait,
          forecast: this.predicted,
        });
    }
    this.t++;
    return true;
  }
  run() {
    while (this.step()) {}
    return this.metrics();
  }
  metrics() {
    const f = this.forecast;
    return {
      requests: this.arrived,
      completed: this.completed,
      backlog: this.backlog,
      peak: this.peak,
      delay: this.wait / Math.max(1, this.arrived),
      stoppedSeconds: this.wait,
      ambulanceSeconds: this.emergencyTrips.length
        ? this.emergencyTrips.reduce((a, b) => a + b) /
          this.emergencyTrips.length
        : null,
      ambulanceCompleted: this.emergencyTrips.length,
      forecastMAE: f?.n ? f.error / f.n : null,
      persistenceMAE: f?.n ? f.naive / f.n : null,
    };
  }
}
