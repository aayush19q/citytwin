import data from "./sensitivity.json" with { type: "json" };
import { writeFileSync } from "node:fs";
const svg = [
  '<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="382" viewBox="0 0 1080 382"><rect width="1080" height="382" rx="20" fill="#101c2a"/>',
];
const text = (x, y, label, size, color = "#f4f8fc") =>
  svg.push(
    `<text x="${x}" y="${y}" font-family="Arial,sans-serif" font-size="${size}" fill="${color}">${label}</text>`,
  );
const box = (x, y, w, h, c) =>
  svg.push(
    `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="4" fill="${c}"/>`,
  );
text(38, 46, "CityTwin    /    Waiting time per request", 28);
text(
  38,
  76,
  "Seconds   ·   Mean across 20 test seeds   ·   Lower is better",
  16,
  "#b4c5d8",
);
const colors = ["#dda4ff", "#84b2ff", "#65ebcc"];
["Green wave", "Pressure", "Q-learning"].forEach((s, i) => {
  box(630 + i * 140, 41, 12, 12, colors[i]);
  text(649 + i * 140, 53, s, 17);
});
for (let i = 0; i <= 4; i++) {
  const y = 318 - i * 46;
  box(60, y, 982, 1, "#2c4254");
  text(25, y + 5, i * 10, 14, "#a2b4c6");
}
data.forEach((r, i) => {
  const x = 100 + i * 245;
  [r.means.fixed, r.means.pressure, r.means.learned].forEach((n, j) => {
    const h = n * 4.6;
    box(x + j * 57, 318 - h, 46, h, colors[j]);
    text(x + j * 57 + 4, 307 - h, n.toFixed(1), 16);
  });
  text(x + 13, 351, r.scenario, 18);
});
writeFileSync("docs/results.svg", svg.join("\n") + "\n</svg>\n");
