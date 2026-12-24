import { createServer } from "node:http";
import { readFileSync } from "node:fs";
const html = readFileSync("index.html");
createServer((req, res) => {
  if (!["/", "/index.html"].includes(req.url)) {
    res.writeHead(404);
    res.end();
    return;
  }
  res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
  res.end(html);
}).listen(8080, "127.0.0.1", () =>
  console.log("CityTwin at http://127.0.0.1:8080"),
);
