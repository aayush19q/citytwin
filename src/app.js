import {
  Simulation,
  schedule,
  names,
  methods as coreMethods,
} from "./engine.js";
import { city } from "./city.js";
import model from "./model.json";
import results from "../experiments/sensitivity.json";
const methods = [...coreMethods, "Green wave"];
const $ = (id) => document.getElementById(id);
const text = (id, v) => ($(id).textContent = v);
const colors = ["#ffbb76", "#87aaff", "#65ebcc", "#dd94ff"];
const option = (key, items, def) => {
  items.forEach((x, i) => $(key).add(new Option(x, i)));
  $(key).value = def;
};
option("scenario", names, 1);
option("method", methods, 2);
option(
  "junction",
  Array.from({ length: 9 }, (_, i) => "Junction " + (i + 1)),
  4,
);
let scenarios,
  events,
  playing = true,
  topDown = false,
  fraction = 0,
  invalid = true;
const selected = () => scenarios[+$("method").value];
const view = city($("city"), (i) => {
  $("junction").value = i;
  refresh();
});
if (!view.is3d) {
  $("view").hidden = true;
  text("tip", "Plan view · WebGL2 unavailable · Select a junction");
}
function start(t = 0) {
  $("seed").value = Math.min(
    999999,
    Math.max(0, Math.floor(+$("seed").value || 0)),
  );
  events = schedule(
    +$("seed").value,
    +$("scenario").value,
    600,
    +$("demand").value,
  );
  scenarios = methods.map(
    (_, i) =>
      new Simulation(
        events,
        i === 3 ? { period: 16, offset: true } : i,
        model.table,
      ),
  );
  fraction = 0;
  advance(t);
  refresh();
}
function advance(seconds) {
  for (let i = 0; i < seconds && scenarios[0].t < 600; i++)
    for (const s of scenarios) s.step();
  if (scenarios[0].t >= 600) playing = false;
}
function plot() {
  const series = scenarios.map((s) => s.samples.slice(-36));
  const max = Math.max(
    10,
    Math.ceil(Math.max(0, ...series.flat().map((d) => d.queue)) / 10) * 10,
  );
  let svg = "";
  for (let i = 0; i < 3; i++) {
    const y = 10 + 40 * i;
    svg +=
      '<path stroke="#304155" stroke-dasharray="4 5" d="M32 ' +
      y +
      ' H329"/><text x="0" y="' +
      (y + 4) +
      '" fill="#a4b7c7" font-size="11">' +
      max * (1 - i / 2) +
      "</text>";
  }
  series.forEach((line, i) => {
    const points = line.map(
      (d, k) => 32 + k * 8.4 + "," + (90 - (d.queue / max) * 80),
    );
    svg +=
      '<polyline points="' +
      points.join(" ") +
      '" fill="none" stroke="' +
      colors[i] +
      '" stroke-width="2.4" stroke-linejoin="round"/>';
  });
  $("chart").innerHTML = svg;
}
function refresh() {
  const s = selected(),
    m = s.metrics(),
    f = scenarios[3].metrics();
  const junction = s.signals[+$("junction").value];
  text(
    "time",
    String(Math.floor(s.t / 60)).padStart(2, "0") +
      ":" +
      String(s.t % 60).padStart(2, "0"),
  );
  $("scrub").value = s.t;
  text("queue", s.stopped + s.backlog);
  text("delay", m.delay.toFixed(1) + " s");
  text("completed", m.completed + " / " + m.requests);
  text("prediction", s.t >= 31 ? s.predicted : "Learning");
  text("running", s.t === 600 ? "COMPLETE" : playing ? "RUNNING" : "PAUSED");
  text("pause", playing ? "Ⅱ  Pause" : s.t === 600 ? "↻  Replay" : "Play");
  text(
    "phase",
    junction.clear
      ? "All red · " + junction.clear + "s"
      : (junction.phase ? "N–S" : "E–W") + " green",
  );
  text(
    "pressure",
    "Pressure   E–W " +
      junction.pressure[0] +
      "   /   N–S " +
      junction.pressure[1] +
      (junction.priority !== null
        ? "  ·  Priority"
        : "  ·  J" + (junction.id + 1)),
  );
  text(
    "carbon",
    "Estimated idle CO₂ · " +
      (((s.wait - s.pendingSeconds) * 0.65) / 1000).toFixed(2) +
      " kg  ·  0.65 g/s assumed",
  );
  text(
    "mae",
    m.forecastMAE === null
      ? "Forecast calibration in progress"
      : "Forecast MAE · " +
          m.forecastMAE.toFixed(1) +
          " vehicles   /   Persistence · " +
          m.persistenceMAE.toFixed(1),
  );
  $("emergency").hidden = +$("scenario").value !== 3;
  text(
    "emergency",
    "Ambulances through · " +
      m.ambulanceCompleted +
      (m.ambulanceSeconds
        ? "  /  Mean trip " + m.ambulanceSeconds.toFixed(0) + "s"
        : ""),
  );
  $("policies").innerHTML = scenarios
    .map(
      (run, i) =>
        '<div class="row ' +
        (run === s ? "active" : "") +
        '"><span><i style="background:' +
        colors[i] +
        '"></i>' +
        methods[i] +
        "</span><strong>" +
        run.metrics().delay.toFixed(1) +
        " s</strong></div>",
    )
    .join("");
  const change = ((m.delay - f.delay) / Math.max(f.delay, 0.001)) * 100;
  $("delta").className = change > 0.05 ? "worse" : "";
  text(
    "delta",
    s === scenarios[3]
      ? "Reference · Staggered 16s phases"
      : f.delay === 0
        ? "Waiting for baseline measurements"
        : Math.abs(change).toFixed(1) +
          "% " +
          (change <= 0 ? "less" : "more") +
          " delay than green wave",
  );
  plot();
  invalid = true;
}
$("pause").onclick = () => {
  if (selected().t === 600) {
    playing = true;
    start();
  } else playing = !playing;
  refresh();
};
$("reset").onclick = () => {
  playing = false;
  start();
};
$("end").onclick = () => {
  advance(600);
  refresh();
};
$("scrub").oninput = () => {
  const t = +$("scrub").value;
  playing = false;
  if (t < selected().t) start(t);
  else advance(t - selected().t);
  fraction = 0;
  refresh();
};
for (const id of ["scenario", "demand", "seed"])
  $(id).onchange = () => {
    playing = true;
    start();
  };
for (const id of ["method", "junction"]) $(id).onchange = refresh;
$("view").onclick = () => {
  topDown = !topDown;
  view.reset(topDown);
  text("view", topDown ? "3D view" : "Top view");
  invalid = true;
};
$("info").onclick = () => {
  playing = false;
  refresh();
  $("guide").showModal();
};
$("close").onclick = () => $("guide").close();
$("export").onclick = () => {
  const csv = [
    "scenario,seed,demand,policy,second,waiting,completed,cumulative_wait_s,predicted_waiting_30s",
  ];
  for (const sim of scenarios)
    for (const p of sim.samples) {
      csv.push(
        [
          names[+$("scenario").value],
          $("seed").value,
          $("demand").value,
          methods[scenarios.indexOf(sim)],
          p.second,
          p.queue,
          p.completed,
          p.delay,
          p.forecast,
        ].join(","),
      );
    }
  const link = document.createElement("a");
  link.href = URL.createObjectURL(
    new Blob([csv.join("\n")], { type: "text/csv" }),
  );
  link.download = "citytwin-seed-" + $("seed").value + ".csv";
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 2000);
};
$("study").onclick = () => {
  playing = false;
  refresh();
  $("paper").showModal();
};
$("dismiss").onclick = () => $("paper").close();
for (const r of results) {
  const tr = document.createElement("tr");
  for (const content of [
    r.scenario,
    ...[r.means.fixed, r.means.pressure, r.means.learned].map((x) =>
      x.toFixed(2),
    ),
    (r.delta - r.halfWidth).toFixed(2) +
      " to " +
      (r.delta + r.halfWidth).toFixed(2),
  ]) {
    const cell = document.createElement("td");
    cell.textContent = content;
    tr.append(cell);
  }
  $("studyRows").append(tr);
}
start(90);
let last = performance.now(),
  rendered = 0;
function frame(now) {
  if (playing) {
    fraction += Math.min(0.3, (now - last) / 1000) * Number($("speed").value);
    if (fraction >= 1) {
      const n = Math.floor(fraction);
      advance(n);
      fraction -= n;
      refresh();
    }
  }
  last = now;
  if (invalid || now - rendered >= 1000 / 30) {
    view.render(selected(), playing ? fraction : 1, +$("junction").value);
    rendered = now;
    invalid = false;
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
