import { build } from "esbuild";
import { readFileSync, writeFileSync } from "node:fs";
const read = (path) => readFileSync(path, "utf8");
const result = await build({
  entryPoints: ["src/app.js"],
  bundle: true,
  format: "iife",
  minify: true,
  write: false,
  legalComments: "inline",
  target: "es2021",
});
const script = result.outputFiles[0].text.replaceAll(
  "</script>",
  "<\\/script>",
);
const license = read("node_modules/three/LICENSE");
const html = read("src/page.html")
  .replace("/*STYLE*/", () => read("src/style.css"))
  .replace("/*BUNDLE*/", () => "/*\n" + license + "\n*/\n" + script);
writeFileSync("index.html", html);
console.log("Built standalone index.html");
