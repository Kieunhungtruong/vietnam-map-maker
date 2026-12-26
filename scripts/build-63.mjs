// Rebuild the 63 pre-July-2025 provinces from the 2025 commune layer, so the old map
// has exactly the same coastline and outer border as the 34-province map, and every
// old province nests inside the new province it was merged into.
//
//   node scripts/build-63.mjs
//
// Inputs (not committed, see README):
//   raw/hdx/vnm_admin2.shp   2025 communes (OCHA/HDX COD-AB, CC BY-IGO)
//   raw/hdx/vnm_admin1.shp   2025 provinces, used for the two archipelagos
//   a reference layer of the old 63 provinces, used ONLY to decide which old province
//   each commune belongs to (its geometry is not copied). Default: geoBoundaries VNM ADM1
//   (public domain) at raw/gb_adm1.geojson. A more precise layer gives a better split:
//     node scripts/build-63.mjs --ref path/to/old63.shp --ref-name-field Name
//
// Method: a commune whose new province was formed from a single old province goes to
// that old province. Otherwise it goes to whichever of the merged old provinces covers
// the largest share of its area (candidates limited to the old provinces that formed its
// new province). Communes are then dissolved by old province. The script prints every
// commune where the winning old province covers less than 80% of its area, and an area
// check, so the reconstruction can be audited.
import mapshaper from "mapshaper";
import { writeFileSync, mkdirSync } from "node:fs";
import { P34, P63, ISLANDS, normName } from "./provinces.mjs";

const argv = process.argv.slice(2);
const arg = (k, d) => { const i = argv.indexOf("--" + k); return i >= 0 ? argv[i + 1] : d; };
const REF = arg("ref", "raw/gb_adm1.geojson");
const REF_NAME = arg("ref-name-field", "shapeName");
const run = (cmd, inputs) => mapshaper.applyCommands(cmd, inputs);
const n34 = new Map(P34.map((r) => [normName(r[1]), r[0]]));
const n63 = new Map(P63.map((r) => [normName(r[1]), r[0]]));
n63.set("hochiminh", "79"); n63.set("condao", "77"); n63.set("bariavungtau", "77");
const to34 = new Map(P63.map((r) => [r[0], r[4]]));

// 1. communes, lightly simplified (topology-preserving), tagged with their new province code
console.log("reading communes…");
let out = await run([
  `-i raw/hdx/vnm_admin2.shp encoding=utf8`,
  `-simplify 12% weighted keep-shapes`,
  `-filter-fields adm2_pcode,adm2_name,adm1_name`,
  `-o format=geojson precision=0.000001 c.json`,
].join(" "));
const communes = JSON.parse(out["c.json"]);
let islandsDropped = 0;
communes.features = communes.features.filter((f) => {
  const p = f.properties;
  if (/paracel|spratly/i.test(p.adm1_name)) { islandsDropped++; return false; }
  p.new = n34.get(normName(p.adm1_name));
  if (!p.new) throw new Error("unknown new province " + p.adm1_name);
  return true;
});
console.log(`${communes.features.length} communes (${islandsDropped} archipelago features handled separately)`);

// 2. old provinces from geoBoundaries, tagged with old code and target new code
out = await run(`-i "${REF}" encoding=utf8 -o format=geojson precision=0.000001 g.json`);
const gb = JSON.parse(out["g.json"]);
gb.features = gb.features.filter((f) => {
  const nm = String(f.properties[REF_NAME] ?? "");
  if (/paracel|spratly|hoang ?sa|truong ?sa/i.test(normName(nm))) return false;
  const c = n63.get(normName(nm));
  if (!c) throw new Error("unknown old province in reference layer: " + nm);
  f.properties = { old: c, to: to34.get(c) };
  return true;
});

// 3. assign each commune to an old province
const cands = new Map();
for (const r of P63) { if (!cands.has(r[4])) cands.set(r[4], []); cands.get(r[4]).push(r[0]); }
const assigned = [];
const audit = [];
for (const [nc, olds] of cands) {
  const fc = { type: "FeatureCollection", features: communes.features.filter((f) => f.properties.new === nc) };
  if (olds.length === 1) {
    fc.features.forEach((f) => { f.properties.old = olds[0]; assigned.push(f); });
    continue;
  }
  const src = { type: "FeatureCollection", features: gb.features.filter((f) => f.properties.to === nc) };
  // share of each commune covered by each candidate, via area interpolation of a 0/1 indicator
  const shares = {};
  for (const o of olds) {
    const s2 = { type: "FeatureCollection", features: src.features.map((f) => ({ ...f, properties: { hit: f.properties.old === o ? 1 : 0, one: 1 } })) };
    const r = await run(`-i t.json -join s.json interpolate=hit,one -o format=geojson r.json`, { "t.json": JSON.stringify(fc), "s.json": JSON.stringify(s2) });
    JSON.parse(r["r.json"]).features.forEach((f) => {
      const id = f.properties.adm2_pcode;
      (shares[id] = shares[id] || {})[o] = f.properties.hit || 0;
      shares[id].__cov = f.properties.one || 0;
    });
  }
  for (const f of fc.features) {
    const sh = shares[f.properties.adm2_pcode] || {};
    let best = null, bv = -1;
    for (const o of olds) if ((sh[o] || 0) > bv) { bv = sh[o] || 0; best = o; }
    const cov = sh.__cov || 0;
    if (bv <= 0) { // outside every candidate polygon (coarse coastline): nearest by centroid later
      f.properties.old = null;
    } else f.properties.old = best;
    const pct = cov > 0 ? bv / cov : 0;
    if (bv > 0 && pct < 0.8) audit.push({ commune: f.properties.adm2_name, new: nc, chosen: best, share: Math.round(pct * 100) });
    assigned.push(f);
  }
}
// communes not touching any candidate (tiny islands, coastline mismatch): use the
// candidate whose polygon is nearest to the commune centroid
const unassigned = assigned.filter((f) => !f.properties.old);
if (unassigned.length) {
  const cent = (f) => { const c = JSON.stringify(f.geometry.coordinates).match(/-?\d+\.\d+/g).map(Number); let x = 0, y = 0; for (let i = 0; i < c.length; i += 2) { x += c[i]; y += c[i + 1]; } return [x / (c.length / 2), y / (c.length / 2)]; };
  const verts = (g) => { const c = JSON.stringify(g.geometry.coordinates).match(/-?\d+\.\d+/g).map(Number); const v = []; for (let i = 0; i < c.length; i += 2) v.push([c[i], c[i + 1]]); return v; };
  const gbV = gb.features.map((g) => ({ old: g.properties.old, to: g.properties.to, v: verts(g) }));
  for (const f of unassigned) {
    const [x, y] = cent(f);
    let best = null, bd = Infinity;
    for (const g of gbV) if (g.to === f.properties.new) for (const [a, b] of g.v) { const d = (a - x) ** 2 + (b - y) ** 2; if (d < bd) { bd = d; best = g.old; } }
    f.properties.old = best;
    audit.push({ commune: f.properties.adm2_name, new: f.properties.new, chosen: best, share: "nearest" });
  }
}

// 4. dissolve communes into old provinces, add the archipelagos, simplify like the 34 layer
const fc = { type: "FeatureCollection", features: assigned.map((f) => ({ type: "Feature", geometry: f.geometry, properties: { old: f.properties.old } })) };
out = await run(`-i a.json -dissolve2 old -o format=geojson precision=0.000001 d.json`, { "a.json": JSON.stringify(fc) });
const old63 = JSON.parse(out["d.json"]);
const nameOf = new Map(P63.map((r) => [r[0], r[1]]));
old63.features.forEach((f) => { f.properties = { __name: nameOf.get(f.properties.old) }; });
mkdirSync("raw/build", { recursive: true });
writeFileSync("raw/build/old63.json", JSON.stringify(old63));
// commune -> old province, used by build-detail.mjs for the zoomed-in layer
writeFileSync("raw/build/commune_old63.json", JSON.stringify(Object.fromEntries(assigned.map((f) => [f.properties.adm2_pcode, f.properties.old]))));

// area check against the reconstructed geometry
out = await run(`-i raw/build/old63.json -each "km2=this.area/1e6" -o format=json a.json`);
const areas = JSON.parse(out["a.json"]);
writeFileSync("raw/build/old63_areas.json", JSON.stringify(areas, null, 1));
writeFileSync("raw/build/audit.json", JSON.stringify(audit, null, 1));
console.log(`old provinces: ${old63.features.length}; communes below 80% share or assigned by distance: ${audit.length}`);
console.log("now run: node scripts/build-geo.mjs --level 63 --input raw/build/old63.json --name-field __name --islands-from raw/hdx/vnm_admin1.shp --islands-name-field adm1_name");
