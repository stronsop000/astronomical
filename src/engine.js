// Shared engine: data loading, answer normalization and matching.
var ENGINE = (function () {
  var TIERS = {
    o: { key: "o", name: "Low Orbit", pts: 10 },
    j: { key: "j", name: "Space Junk", pts: 15 },
    l: { key: "l", name: "Lunar", pts: 30 },
    c: { key: "c", name: "Comet", pts: 60 },
    d: { key: "d", name: "Deep Space", pts: 85 },
    a: { key: "a", name: "Astronomical", pts: 100 }
  };
  var ROMAN = { i: "1", ii: "2", iii: "3", iv: "4", v: "5", vi: "6", vii: "7", viii: "8", ix: "9", x: "10" };
  var ORD = { first: "1", "1st": "1", second: "2", "2nd": "2", third: "3", "3rd": "3" };

  function tokens(s, opt) {
    s = String(s).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
    s = s.replace(/\u00f8/g, "o").replace(/\u00e6/g, "ae").replace(/\u00df/g, "ss");
    s = s.replace(/\+\+/g, " plus plus ").replace(/#/g, " sharp ").replace(/&/g, " and ");
    s = s.replace(/[\u2019\u2018'`\u00b4]/g, "");
    s = s.replace(/[^a-z0-9]+/g, " ").trim();
    var t = s ? s.split(" ") : [];
    t = t.map(function (w, i) {
      if (opt && opt.num && i === 0 && ORD[w]) return ORD[w];
      return ROMAN[w] || w;
    });
    if (t.length > 1 && t[0] === "the") t.shift();
    return t;
  }
  function norm(s, opt) { return tokens(s, opt).join(""); }

  function parseList(str) {
    if (!str) return [];
    return str.split(";").map(function (e) { return e.trim(); }).filter(Boolean).map(function (e) {
      var parts = e.split("/").map(function (p) { return p.trim(); }).filter(Boolean);
      return parts;
    });
  }

  function build(raw) {
    var p = { q: raw.q, sub: raw.sub || "", fact: raw.f || "", entries: [], map: {}, miss: {}, opt: { num: !!raw.num, names: !!raw.names } };
    ["a", "d", "c", "l", "j", "o"].forEach(function (tk) {
      parseList(raw[tk]).forEach(function (parts) {
        var ent = { name: parts[0], tier: tk, keys: [], alts: parts.slice(1) };
        var idx = p.entries.length;
        p.entries.push(ent);
        var aliasSet = parts.slice();
        parts.forEach(function (al) {
          var m = al.match(/^(.*?)\s*\(.*\)\s*$/);
          if (m && m[1]) aliasSet.push(m[1]);
        });
        aliasSet.forEach(function (al) {
          var k = norm(al, p.opt);
          if (!k) return;
          if (ent.keys.indexOf(k) < 0) ent.keys.push(k);
          if (!(k in p.map)) p.map[k] = idx;
        });
      });
    });
    if (p.opt.names) {
      // auto-alias surname and first+last when unique within the prompt
      var cand = {};
      p.entries.forEach(function (ent, idx) {
        var t = tokens(ent.name, p.opt);
        if (t.length >= 2) {
          [t[t.length - 1], t[0] + t[t.length - 1]].forEach(function (k) {
            if (k.length < 3 || k in p.map) return;
            (cand[k] = cand[k] || []).push(idx);
          });
        }
      });
      Object.keys(cand).forEach(function (k) {
        var ids = cand[k].filter(function (v, i, a) { return a.indexOf(v) === i; });
        if (ids.length === 1) { p.map[k] = ids[0]; p.entries[ids[0]].keys.push(k); }
      });
    }
    Object.keys(raw.x || {}).forEach(function (k) { p.miss[norm(k, p.opt)] = raw.x[k]; });
    p.gem = p.entries.filter(function (e) { return e.tier === "a"; })[0];
    return p;
  }

  // Damerau-Levenshtein (optimal string alignment) with early cutoff
  function dist(a, b, max) {
    if (Math.abs(a.length - b.length) > max) return max + 1;
    var d = [], i, j;
    for (i = 0; i <= a.length; i++) { d[i] = [i]; }
    for (j = 0; j <= b.length; j++) { d[0][j] = j; }
    for (i = 1; i <= a.length; i++) {
      var rowMin = Infinity;
      for (j = 1; j <= b.length; j++) {
        var cost = a[i - 1] === b[j - 1] ? 0 : 1;
        var v = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + cost);
        if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) v = Math.min(v, d[i - 2][j - 2] + 1);
        d[i][j] = v;
        if (v < rowMin) rowMin = v;
      }
      if (rowMin > max) return max + 1;
    }
    return d[a.length][b.length];
  }
  function allowance(len) { return len <= 4 ? 0 : len <= 8 ? 1 : 2; }

  // returns {entry, exact} | {miss: message} | null
  function match(p, input) {
    var k = norm(input, p.opt);
    if (!k) return null;
    if (k in p.map) return { entry: p.entries[p.map[k]], exact: true };
    if (k in p.miss) return { miss: p.miss[k] };
    var variants = [];
    if (/es$/.test(k) && k.length > 4) variants.push(k.slice(0, -2));
    if (/s$/.test(k) && k.length > 3) variants.push(k.slice(0, -1));
    variants.push(k + "s");
    for (var v = 0; v < variants.length; v++) if (variants[v] in p.map) return { entry: p.entries[p.map[variants[v]]], exact: true };
    var best = null, bestD = 99;
    var keys = Object.keys(p.map);
    for (var i = 0; i < keys.length; i++) {
      var key = keys[i], al = allowance(Math.min(key.length, k.length));
      if (!al) continue;
      var dd = dist(k, key, al);
      if (dd <= al && dd < bestD) { bestD = dd; best = p.entries[p.map[key]]; }
    }
    if (best) return { entry: best, exact: false };
    return null;
  }

  return { TIERS: TIERS, norm: norm, build: build, match: match, dist: dist, allowance: allowance };
})();
if (typeof module !== "undefined") module.exports = ENGINE;
