const fs = require("fs");
const E = require("./engine.js");
const RAW = [];
global.P = (o) => RAW.push(o);
for (const f of ["data1.js", "data2.js", "data3.js", "data4.js"]) eval(fs.readFileSync(__dirname + "/data/" + f, "utf8"));

let problems = 0;
const warn = (q, m) => { problems++; console.log(`  [${q.slice(0, 40)}] ${m}`); };
console.log("prompts:", RAW.length);
for (const raw of RAW) {
  const q = raw.q;
  // placeholders
  for (const t of ["o", "j", "l", "c", "d", "a"]) {
    (raw[t] || "").split(";").forEach((e) => { if (/\?\s*$/.test(e.trim()) && !/Guess Who\?|Road\?/.test(e)) warn(q, `placeholder "${e.trim()}" in ${t}`); });
    if (!raw[t] && t !== "d") warn(q, `empty tier ${t}`);
  }
  if (!raw.a || raw.a.includes(";")) warn(q, "gem must be exactly one");
  if (!raw.f) warn(q, "no fact");
  const p = E.build(raw);
  // duplicate keys across entries
  const seen = {};
  p.entries.forEach((ent, i) => ent.keys.forEach((k) => {
    if (k in seen && seen[k] !== i) warn(q, `key "${k}" used by "${p.entries[seen[k]].name}"(${p.entries[seen[k]].tier}) and "${ent.name}"(${ent.tier})`);
    else seen[k] = i;
  }));
  // misses that are valid answers
  Object.keys(p.miss).forEach((k) => { if (k in p.map) warn(q, `miss "${k}" is also a valid answer`); });
  // fuzzy collisions: a canonical key within fuzzy range of another entry's key
  const keys = Object.keys(p.map);
  for (let i = 0; i < keys.length; i++) for (let j = i + 1; j < keys.length; j++) {
    const a = keys[i], b = keys[j];
    if (p.map[a] === p.map[b]) continue;
    const al = E.allowance(Math.min(a.length, b.length));
    if (process.env.FUZZY && al && E.dist(a, b, al) <= al) warn(q, `FUZZY: "${a}" ~ "${b}" (${p.entries[p.map[a]].name} / ${p.entries[p.map[b]].name})`);
  }
  const counts = {}; p.entries.forEach((e) => counts[e.tier] = (counts[e.tier] || 0) + 1);
  console.log(`${q.padEnd(62)} ${p.entries.length} entries`, JSON.stringify(counts));
}
// bounded set checks
const ELEMENTS = "Hydrogen Helium Lithium Beryllium Boron Carbon Nitrogen Oxygen Fluorine Neon Sodium Magnesium Aluminum Silicon Phosphorus Sulfur Chlorine Argon Potassium Calcium Scandium Titanium Vanadium Chromium Manganese Iron Cobalt Nickel Copper Zinc Gallium Germanium Arsenic Selenium Bromine Krypton Rubidium Strontium Yttrium Zirconium Niobium Molybdenum Technetium Ruthenium Rhodium Palladium Silver Cadmium Indium Tin Antimony Tellurium Iodine Xenon Cesium Barium Lanthanum Cerium Praseodymium Neodymium Promethium Samarium Europium Gadolinium Terbium Dysprosium Holmium Erbium Thulium Ytterbium Lutetium Hafnium Tantalum Tungsten Rhenium Osmium Iridium Platinum Gold Mercury Thallium Lead Bismuth Polonium Astatine Radon Francium Radium Actinium Thorium Protactinium Uranium Neptunium Plutonium Americium Curium Berkelium Californium Einsteinium Fermium Mendelevium Nobelium Lawrencium Rutherfordium Dubnium Seaborgium Bohrium Hassium Meitnerium Darmstadtium Roentgenium Copernicium Nihonium Flerovium Moscovium Livermorium Tennessine Oganesson".split(" ");
const CONST = "Andromeda,Antlia,Apus,Aquarius,Aquila,Ara,Aries,Auriga,Bootes,Caelum,Camelopardalis,Cancer,Canes Venatici,Canis Major,Canis Minor,Capricornus,Carina,Cassiopeia,Centaurus,Cepheus,Cetus,Chamaeleon,Circinus,Columba,Coma Berenices,Corona Australis,Corona Borealis,Corvus,Crater,Crux,Cygnus,Delphinus,Dorado,Draco,Equuleus,Eridanus,Fornax,Gemini,Grus,Hercules,Horologium,Hydra,Hydrus,Indus,Lacerta,Leo,Leo Minor,Lepus,Libra,Lupus,Lynx,Lyra,Mensa,Microscopium,Monoceros,Musca,Norma,Octans,Ophiuchus,Orion,Pavo,Pegasus,Perseus,Phoenix,Pictor,Pisces,Piscis Austrinus,Puppis,Pyxis,Reticulum,Sagitta,Sagittarius,Scorpius,Sculptor,Scutum,Serpens,Sextans,Taurus,Telescopium,Triangulum,Triangulum Australe,Tucana,Ursa Major,Ursa Minor,Vela,Virgo,Volans,Vulpecula".split(",");
function checkSet(qStart, list, n) {
  const raw = RAW.find((r) => r.q.startsWith(qStart)); const p = E.build(raw);
  const missing = list.filter((x) => !(E.norm(x, p.opt) in p.map));
  console.log(`SET ${qStart}: expected ${n}, list ${list.length}, entries ${p.entries.length}, missing: ${missing.join(", ") || "none"}`);
  if (missing.length || p.entries.length !== n) problems++;
}
checkSet("Name a chemical", ELEMENTS, 118);
checkSet("Name one of the 88", CONST, 88);
console.log("\nproblems:", problems);
