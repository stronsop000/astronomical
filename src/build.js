// Builds public/index.html and public/prompts.json from src/. Run: npm run build
const fs = require("fs"), path = require("path");
const SRC = __dirname, OUT = path.join(__dirname, "..", "public");
const RAW = []; global.P = (o) => RAW.push(o);
fs.readdirSync(path.join(SRC, "data")).filter((f) => f.endsWith(".js")).sort()
  .forEach((f) => eval(fs.readFileSync(path.join(SRC, "data", f), "utf8")));
fs.mkdirSync(OUT, { recursive: true });
fs.writeFileSync(path.join(OUT, "prompts.json"), "[\n" + RAW.map((r) => JSON.stringify(r)).join(",\n") + "\n]\n");
const page = fs.readFileSync(path.join(SRC, "template.html"), "utf8")
  .replace("/*ENGINE*/", () => fs.readFileSync(path.join(SRC, "engine.js"), "utf8"));
const cut = page.indexOf('<svg width="0"');
const fav = "data:image/svg+xml," + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><rect width="24" height="24" rx="6" fill="#080b1a"/><path d="M12 3l1.8 6.2 6.2 2.8-6.2 2.8L12 21l-1.8-6.2L4 12l6.2-2.8z" fill="#ffc24d"/></svg>');
fs.writeFileSync(path.join(OUT, "index.html"), `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="theme-color" content="#080b1a">
<meta name="description" content="Seven prompts a day. Rarer answers launch you farther from Earth. How far out can you go?">
<meta property="og:title" content="Astronomical">
<meta property="og:description" content="Seven prompts a day. Rarer answers launch you farther from Earth.">
<link rel="icon" href="${fav}">
${page.slice(0, cut).trim()}
<style>html, body { margin: 0; }</style>
</head>
<body>
${page.slice(cut).trim()}
</body>
</html>
`);
console.log(`Built ${RAW.length} prompts into public/`);
