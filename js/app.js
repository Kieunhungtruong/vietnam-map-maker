/* Vietnam Map Maker: choropleth maps of Vietnam's provinces, entirely in the browser. */
(function () {
  "use strict";
  const REF = window.VNMAP_REF;
  const I18N = window.VNMAP_I18N;
  const LAYERS = window.VNMAP_LAYERS || {};
  const norm = REF.normName;
  const $ = (id) => document.getElementById(id);
  const W = 1000;
  const SVGNS = "http://www.w3.org/2000/svg";
  const STORE = "vnmap-settings-v1";

  // ---------------------------------------------------------------- state
  const S = {
    ui: "vi",
    level: LAYERS["34"] ? "34" : "63",
    table: null,          // { columns, rows, labels, sheets?, workbook? }
    values: new Map(),    // code -> value for the current level
    valKind: "num",
    demo: false,
    sel: null,
    drawing: false,
    sizeValues: new Map(),  // code -> value for the circle layer
    view: null,             // d3.zoomTransform of the map view (zoom and pan)
    set: {
      palette: "DkViolet", reverse: false, fill: "color", method: "quantile", k: 5, custom: "",
      noDataColor: "#3a3d41", noDataHatch: false, islandsInherit: true,
      borderColor: "#ffffff", borderWidth: 0.6, outlineColor: "#8c9196", outlineWidth: 0.7, showCommunes: true,
      mapLang: "vi", labelMode: "name", labelSize: 13, labelColor: "#f2f2f2", halo: true, decimals: 1, unit: "", leader: true,
      title: "", subtitle: "", legendTitle: "", note: null, showLegend: true, legendSize: 15, titleSize: 26,
      fmt: "png", widthCm: 16, dpi: 1200, bg: "white", tight: false, fileName: "vietnam-map",
      provKind: "auto", valType: "auto", dupMethod: "mean", crossMethod: "mean",
      offsets: {},
      theme: "dark",
      names: {}, sizeColor: "#4c4c4c", sizeMax: 24, sizeCross: "sum",
      insets: [], insetConnect: true, insetHideMain: true, insetColor: "#b8bec4",
    },
  };
  const t = (k) => (I18N[S.ui] && I18N[S.ui][k]) || I18N.vi[k] || k;
  const tm = (k) => (I18N[S.set.mapLang] && I18N[S.set.mapLang][k]) || I18N.vi[k] || k;

  function loadSettings() {
    try { Object.assign(S.set, JSON.parse(localStorage.getItem(STORE) || "{}")); } catch (e) { /* ignore */ }
  }
  let saveTimer;
  function saveSettings() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => { try { localStorage.setItem(STORE, JSON.stringify(S.set)); } catch (e) { /* ignore */ } }, 300);
  }

  // ---------------------------------------------------------------- fonts
  function installFonts() {
    const F = window.VNMAP_FONTS;
    if (!F) return Promise.resolve();
    const css = `@font-face{font-family:"NotoSans";font-weight:400;src:url(data:font/ttf;base64,${F.regular}) format("truetype");}
@font-face{font-family:"NotoSans";font-weight:700;src:url(data:font/ttf;base64,${F.bold}) format("truetype");}`;
    const st = document.createElement("style");
    st.textContent = css;
    document.head.appendChild(st);
    return Promise.all([document.fonts.load('400 12px "NotoSans"'), document.fonts.load('700 12px "NotoSans"')]).catch(() => {});
  }

  // ---------------------------------------------------------------- geography
  const GEO = {};
  let proj, path, H;
  let vpath; // path for the current view (zoom and pan applied)
  const VIEW = () => S.view || d3.zoomIdentity;
  const vA = (p) => VIEW().apply(p);
  const vRect = (r) => { const T = VIEW(); return { x: r.x * T.k + T.x, y: r.y * T.k + T.y, w: r.w * T.k, h: r.h * T.k }; };
  const zoomed = () => { const T = VIEW(); return T.k !== 1 || T.x !== 0 || T.y !== 0; };
  function layer(level) {
    if (GEO[level]) return GEO[level];
    const topo = LAYERS[level];
    if (!topo) return null;
    const obj = topo.objects.units;
    const fc = topojson.feature(topo, obj);
    GEO[level] = {
      fc,
      inner: topojson.mesh(topo, obj, (a, b) => a !== b),
      outer: topojson.mesh(topo, obj, (a, b) => a === b),
    };
    return GEO[level];
  }
  // detailed geometry for zoomed-in views: every commune, merged into provinces here, so
  // commune lines and province borders match exactly. Loaded on the first zoom-in.
  const DETAIL_K = 1.8, COMMUNE_K = 2.5;
  const DGEO = {};
  let detailLoading = false;
  function ensureDetail() {
    if (window.VNMAP_DETAIL || detailLoading) return;
    detailLoading = true;
    const sc = document.createElement("script");
    sc.src = "geo/vn-detail.js";
    sc.onload = () => scheduleRender();
    sc.onerror = () => { detailLoading = false; };
    document.head.appendChild(sc);
  }
  function detailLayer(level) {
    if (DGEO[level]) return DGEO[level];
    const topo = window.VNMAP_DETAIL, base = layer(level);
    if (!topo || !base) return null;
    const obj = topo.objects.communes, key = level === "34" ? "a" : "b";
    const groups = new Map();
    for (const g of obj.geometries) { const c = g.properties[key]; if (!groups.has(c)) groups.set(c, []); groups.get(c).push(g); }
    const features = base.fc.features.filter((f) => groups.has(f.properties.code))
      .map((f) => ({ type: "Feature", properties: f.properties, geometry: topojson.merge(topo, groups.get(f.properties.code)) }));
    return (DGEO[level] = {
      fc: { type: "FeatureCollection", features },
      inner: topojson.mesh(topo, obj, (a, b) => a !== b && a.properties[key] !== b.properties[key]),
      outer: topojson.mesh(topo, obj, (a, b) => a === b),
      communes: topojson.mesh(topo, obj, (a, b) => a !== b && a.properties[key] === b.properties[key]),
    });
  }
  // the part of the svg's coordinate space that is visible in the map area: the drawing is
  // W x H, but the map area is usually wider (or taller), and the background, the map and
  // the download all fill that whole area
  function visRect() {
    const n = svg.node(), cw = n.clientWidth, ch = n.clientHeight;
    if (!cw || !ch) return { x: 0, y: 0, w: W, h: H };
    const k = Math.min(cw / W, ch / H), w = cw / k, h = ch / k;
    return { x: (W - w) / 2, y: (H - h) / 2, w, h };
  }
  function setupProjection() {
    const ref = layer("34") || layer("63");
    const top = 118, bottom = 70, side = 36;
    proj = d3.geoMercator().fitWidth(W - 2 * side, ref.fc);
    const b = d3.geoPath(proj).bounds(ref.fc);
    const [tx, ty] = proj.translate();
    proj.translate([tx + side - b[0][0], ty + top - b[0][1]]);
    H = Math.round(b[1][1] - b[0][1] + top + bottom);
    path = d3.geoPath(proj);
  }
  // label anchor: centroid of the largest polygon
  const anchorCache = {};
  function anchorOf(level, f) {
    const key = level + f.properties.code;
    if (anchorCache[key]) return anchorCache[key];
    let g = f.geometry;
    if (g.type === "MultiPolygon") {
      let best = null, area = -1;
      for (const c of g.coordinates) {
        const a = d3.geoArea({ type: "Polygon", coordinates: c });
        if (a > area) { area = a; best = c; }
      }
      g = { type: "Polygon", coordinates: best };
    }
    const c = path.centroid(f.properties.island ? f : { type: "Feature", geometry: g });
    return (anchorCache[key] = c);
  }

  // Default nudges (SVG units) for labels that crowd in the deltas.
  const DEFAULT_OFFSETS = {
    "34": {
      "01": { dx: -44, dy: -14 }, "25": { dx: -24, dy: 24 }, "24": { dx: 40, dy: -16 }, "33": { dx: 52, dy: 8 }, "31": { dx: 70, dy: -2 },
      "37": { dx: 48, dy: 18 }, "22": { dx: 6, dy: -4 }, "46": { dx: 28, dy: -6 }, "48": { dx: 46, dy: 0 },
      "92": { dx: -40, dy: 14 }, "86": { dx: 48, dy: 18 }, "79": { dx: 44, dy: 6 }, "82": { dx: -8, dy: -16 },
      "HS": { dx: 0, dy: 34 }, "TS": { dx: 0, dy: 36 },
    },
    "63": { "HS": { dx: 0, dy: 34 }, "TS": { dx: 0, dy: 36 } },
  };
  const isGlobalKey = (k) => ["title", "legend", "legend2", "note"].includes(k) || /^I[a-z0-9]+$/.test(k);
  function off(key, scope) {
    const sc = scope || (isGlobalKey(key) ? "*" : S.level);
    const all = (S.set.offsets[sc] = S.set.offsets[sc] || {});
    if (!all[key]) {
      const d = (DEFAULT_OFFSETS[sc] || {})[key] || {};
      all[key] = { dx: d.dx || 0, dy: d.dy || 0, s: 1, h: false };
    }
    return all[key];
  }

  // ---------------------------------------------------------------- palettes
  const PALETTES = {
    seq: ["Blues", "Greens", "Reds", "Oranges", "Purples", "Greys", "YlOrRd", "YlGnBu", "YlGn", "OrRd", "PuBu", "BuPu", "GnBu", "RdPu", "PuRd", "YlOrBr", "Viridis", "Cividis", "Magma", "Inferno", "Plasma"],
    div: ["RdBu", "RdYlBu", "RdYlGn", "BrBG", "PiYG", "PRGn", "PuOr", "Spectral"],
    cat: ["Set2", "Tableau10", "Dark2", "Set1", "Paired", "Pastel1"],
    // for the dark style: low values dark (they sink into the background), high values bright
    darkSeq: ["DkLime", "DkMagenta", "DkCyan", "DkAmber", "DkViolet"],
    darkDiv: ["DkBlueGold", "DkCyanPink"],
  };
  // diverging ramps for the dark style keep a dark grey centre, so values near the middle recede
  const CUSTOM = {
    DkLime: ["#26292c", "#22433a", "#1d6e52", "#33a56c", "#8fdc66", "#e8ff80"],
    DkMagenta: ["#28272e", "#43264c", "#7a2a74", "#c23d8c", "#ff72b4", "#ffd6ea"],
    DkCyan: ["#252a31", "#1c3d58", "#1d6789", "#2b9dbd", "#66d3e3", "#d8fbff"],
    DkAmber: ["#2a2926", "#4a351f", "#864f20", "#cc781d", "#ffb52b", "#fff27e"],
    DkViolet: ["#27272f", "#2f2a55", "#4b3a8f", "#7a5cc8", "#b58cf0", "#eedcff"],
    DkBlueGold: ["#5fd0ff", "#2c86b8", "#2f4f63", "#33363a", "#5e5128", "#b8901f", "#ffd84a"],
    DkCyanPink: ["#62f0e6", "#239c96", "#2c5552", "#33363a", "#5f3550", "#b84b8f", "#ff86c8"],
  };
  const interpOf = (id) => (CUSTOM[id] ? d3.interpolateRgbBasis(CUSTOM[id]) : d3["interpolate" + id]);
  const palType = (id) => (PALETTES.div.includes(id) || PALETTES.darkDiv.includes(id) ? "div" : PALETTES.cat.includes(id) ? "cat" : "seq");
  // colours that depend on the light / dark style
  const THEMES = {
    light: { bg: "#ffffff", text: "#111111", text2: "#444444", note: "#555555", legend: "#222222", halo: "#ffffff", island: "#333333",
      leader: "#555555", swatch: "#777777", hatchBg: "#ffffff", hatchInk: "#111111", borderOpacity: 1 },
    dark: { bg: "#18191c", text: "#f2f2f2", text2: "#c9c9c9", note: "#a9adb1", legend: "#e6e6e6", halo: "#18191c", island: "#d4d4d4",
      leader: "#a0a4a8", swatch: "#5a5e63", hatchBg: "#2a2d31", hatchInk: "#dcdcdc", borderOpacity: 0.35 },
  };
  const THEME_DEFAULTS = {
    light: { palette: "Blues", noDataColor: "#e6e6e6", noDataHatch: true, borderColor: "#ffffff", borderWidth: 0.8, outlineColor: "#4d4d4d", outlineWidth: 0.9, labelColor: "#1a1a1a", insetColor: "#333333" },
    dark: { palette: "DkViolet", noDataColor: "#3a3d41", noDataHatch: false, borderColor: "#ffffff", borderWidth: 0.6, outlineColor: "#8c9196", outlineWidth: 0.7, labelColor: "#f2f2f2", insetColor: "#b8bec4" },
  };
  const TH = () => THEMES[S.set.theme] || THEMES.light;
  function palColors(id, k) {
    const sch = d3["scheme" + id];
    let c;
    if (palType(id) === "cat") c = Array.from({ length: k }, (_, i) => sch[i % sch.length]);
    else if (sch && sch[k]) c = sch[k].slice();
    else if (CUSTOM[id]) c = d3.quantize(interpOf(id), k);
    else if (sch && Array.isArray(sch[sch.length - 1]) && k > sch.length - 1) c = d3.quantize(d3["interpolate" + id], k);
    else c = d3.quantize((x) => d3["interpolate" + id](0.08 + 0.88 * x), k);
    return S.set.reverse ? c.reverse() : c;
  }
  function palInterp(id) {
    const f = interpOf(id) || d3.interpolateBlues;
    return S.set.reverse ? (x) => f(1 - x) : f;
  }

  // ---------------------------------------------------------------- classification
  function jenks(data, k) {
    const x = data.slice().sort((a, b) => a - b), n = x.length;
    if (n <= k) return x.slice(1);
    const lower = Array.from({ length: n + 1 }, () => new Array(k + 1).fill(0));
    const vari = Array.from({ length: n + 1 }, () => new Array(k + 1).fill(0));
    for (let i = 1; i <= k; i++) { lower[1][i] = 1; for (let j = 2; j <= n; j++) vari[j][i] = Infinity; }
    for (let l = 2; l <= n; l++) {
      let s1 = 0, s2 = 0, w = 0, v = 0;
      for (let m = 1; m <= l; m++) {
        const i3 = l - m + 1, val = x[i3 - 1];
        s2 += val * val; s1 += val; w++;
        v = s2 - (s1 * s1) / w;
        const i4 = i3 - 1;
        if (i4 !== 0) for (let j = 2; j <= k; j++) if (vari[l][j] >= v + vari[i4][j - 1]) { lower[l][j] = i3; vari[l][j] = v + vari[i4][j - 1]; }
      }
      lower[l][1] = 1; vari[l][1] = v;
    }
    const br = [];
    let kk = n;
    for (let j = k; j >= 2; j--) { const id = lower[kk][j] - 2; br.unshift(x[id + 1]); kk = lower[kk][j] - 1; }
    return br;
  }
  function thresholds(vals) {
    const k = Math.max(2, Math.min(9, +S.set.k || 5));
    const mn = d3.min(vals), mx = d3.max(vals);
    let th;
    switch (S.set.method) {
      case "equal": th = d3.range(1, k).map((i) => mn + ((mx - mn) * i) / k); break;
      case "jenks": th = jenks(vals, k); break;
      case "custom":
        th = String(S.set.custom).split(/[;\n]/).map((s) => parseNum(s)).filter((v) => v != null).sort((a, b) => a - b);
        break;
      default: th = d3.scaleQuantile().domain(vals).range(d3.range(k)).quantiles();
    }
    return [...new Set(th.map((v) => +v.toPrecision(12)))];
  }

  // build fill function + legend items from S.values
  function buildScale() {
    const vals = [...S.values.values()].filter((v) => v != null);
    const st = S.set;
    if (!vals.length) return { fill: () => null, items: [], kind: "none" };
    if (S.valKind === "cat") {
      const cats = [...new Set(vals.map(String))].sort((a, b) => a.localeCompare(b, "vi", { numeric: true }));
      const id = palType(st.palette) === "cat" ? st.palette : "Set2";
      const cols = palColors(id, cats.length);
      const fills = cats.map((c, i) => classFill(i, cats.length, cols[i]));
      const m = new Map(cats.map((c, i) => [c, fills[i]]));
      return { kind: "cat", fill: (v) => m.get(String(v)), items: cats.map((c, i) => ({ fill: fills[i], label: c })) };
    }
    const mn = d3.min(vals), mx = d3.max(vals);
    if (st.method === "continuous") {
      let interp = palInterp(palType(st.palette) === "cat" ? "Blues" : st.palette);
      if (st.fill !== "color") interp = (x) => d3.interpolateGreys(st.theme === "dark" ? 0.9 - 0.82 * x : 0.08 + 0.82 * x);
      let sc;
      if (palType(st.palette) === "div" && st.fill === "color") {
        const mid = mn < 0 && mx > 0 ? 0 : (mn + mx) / 2;
        sc = d3.scaleDiverging(interp).domain([mn, mid, mx]);
      } else sc = d3.scaleSequential(interp).domain([mn, mx === mn ? mn + 1 : mx]);
      return { kind: "cont", fill: (v) => sc(v), interp, mn, mx };
    }
    const th = thresholds(vals);
    const k = th.length + 1;
    const cols = palColors(palType(st.palette) === "cat" ? "Blues" : st.palette, Math.max(k, 3)).slice(0, k);
    if (k === 2 && palType(st.palette) !== "cat") { const c3 = palColors(st.palette, 3); cols[0] = c3[0]; cols[1] = c3[2]; }
    const fills = cols.map((c, i) => classFill(i, k, c));
    const sc = d3.scaleThreshold().domain(th).range(d3.range(k));
    const items = d3.range(k).map((i) => {
      const lo = i === 0 ? mn : th[i - 1], hi = i === k - 1 ? mx : th[i];
      return { fill: fills[i], label: `${fmtNum(lo)} – ${fmtNum(hi)}`, n: vals.filter((v) => sc(v) === i).length };
    });
    return { kind: "class", fill: (v) => fills[sc(v)], items, k };
  }
  function classFill(i, k, color) {
    if (S.set.fill === "gray") { const x = k === 1 ? 0.5 : (0.8 * i) / (k - 1); return d3.interpolateGreys(S.set.theme === "dark" ? 0.9 - x : 0.08 + x); }
    if (S.set.fill === "hatch") return `url(#hatch-${i}-${k})`;
    return color;
  }

  // ---------------------------------------------------------------- numbers
  function parseNum(v) {
    if (v == null) return null;
    if (typeof v === "number") return Number.isFinite(v) ? v : null;
    let s = String(v).trim().replace(/[\s\u00a0%]/g, "");
    if (!s || /^[-.,]$/.test(s)) return null;
    const hasC = s.includes(","), hasD = s.includes(".");
    if (hasC && hasD) {
      if (s.lastIndexOf(",") > s.lastIndexOf(".")) s = s.replace(/\./g, "").replace(",", ".");
      else s = s.replace(/,/g, "");
    } else if (hasC) {
      const parts = s.split(",");
      s = parts.length === 2 && parts[1].length !== 3 ? s.replace(",", ".") : s.replace(/,/g, "");
    } else if (hasD) {
      const parts = s.split(".");
      if (parts.length > 2) s = s.replace(/\./g, "");
    }
    const x = Number(s);
    return Number.isFinite(x) ? x : null;
  }
  function fmtNum(v) {
    if (v == null || !Number.isFinite(v)) return "";
    const d = Math.max(0, Math.min(6, +S.set.decimals || 0));
    return new Intl.NumberFormat(S.set.mapLang === "vi" ? "vi-VN" : "en-US", { minimumFractionDigits: d, maximumFractionDigits: d }).format(v);
  }
  function fmtVal(v) {
    if (v == null) return "";
    if (S.valKind === "cat") return String(v);
    const u = S.set.unit ? (S.set.unit === "%" ? "%" : " " + S.set.unit) : "";
    return fmtNum(v) + u;
  }

  // ---------------------------------------------------------------- matching
  const ALIAS = {
    "34": { thuathienhue: "46", hcm: "79", tphcm: "79", saigon: "79", daclac: "66", hn: "01" },
    "63": { hue: "46", hcm: "79", tphcm: "79", saigon: "79", brvt: "77", vungtau: "77", daclac: "66", backan: "06", baccan: "06", hn: "01" },
  };
  const IDX = {};
  function index(sys) {
    if (IDX[sys]) return IDX[sys];
    const tbl = sys === "34" ? REF.P34 : REF.P63;
    const m = new Map();
    for (const r of tbl) { m.set(norm(r[1]), r[0]); m.set(norm(r[2]), r[0]); }
    for (const [a, c] of Object.entries(ALIAS[sys])) if (!m.has(a)) m.set(a, c);
    const codes = new Set(tbl.map((r) => r[0]));
    return (IDX[sys] = { m, codes, tbl });
  }
  // 3-digit province codes used by VHLSS 2004-2008 (and other GSO data of that era),
  // mapped to today's 2-digit codes of the 63 provinces. 105 Hà Tây joined Hà Nội in 2008.
  const OLD3 = { 101: "01", 103: "31", 104: "26", 105: "01", 106: "27", 107: "30", 109: "33", 111: "35", 113: "36", 115: "34", 117: "37", 201: "02", 203: "04", 205: "10", 207: "06", 209: "20", 211: "08", 213: "15", 215: "19", 217: "25", 221: "24", 225: "22", 301: "12", 302: "11", 303: "14", 305: "17", 401: "38", 403: "40", 405: "42", 407: "44", 409: "45", 411: "46", 501: "48", 503: "49", 505: "51", 507: "52", 509: "54", 511: "56", 601: "62", 603: "64", 605: "66", 606: "67", 607: "68", 701: "79", 705: "58", 707: "70", 709: "72", 711: "74", 713: "75", 715: "60", 717: "77", 801: "80", 803: "87", 805: "89", 807: "82", 809: "86", 811: "83", 813: "91", 815: "92", 816: "93", 817: "84", 819: "94", 821: "95", 823: "96" };
  const old3 = (s) => { const m = /^(\d{3})(\.0+)?$/.exec(s); return m ? OLD3[m[1]] || null : null; };
  function matchOne(v, sys) {
    if (v == null || v === "") return null;
    const I = index(sys);
    const s = String(v).trim();
    const o = old3(s);
    if (o) return sys === "63" ? o : (REF.P63.find((r) => r[0] === o) || [])[4] || null;
    if (/^\d{1,2}(\.0+)?$/.test(s)) {
      const c = String(parseInt(s, 10)).padStart(2, "0");
      return I.codes.has(c) ? c : null;
    }
    return I.m.get(norm(s)) || null;
  }
  const ONLY63 = new Set(REF.P63.map((r) => r[0]).filter((c) => !REF.P34.find((r) => r[0] === c)));
  function detectSystem(col) {
    const vals = [...new Set(S.table.rows.map((r) => r[col]).filter((v) => v != null && v !== ""))];
    // any VHLSS-style 3-digit code means the old 63-province system
    if (vals.some((v) => old3(String(v).trim())) && vals.every((v) => old3(String(v).trim()) || /^\d{1,2}(\.0+)?$/.test(String(v).trim()))) return "63";
    const numeric = vals.filter((v) => /^\d{1,2}(\.0+)?$/.test(String(v).trim()));
    if (numeric.length >= 0.8 * vals.length && vals.length) {
      const codes = new Set(numeric.map((v) => String(parseInt(v, 10)).padStart(2, "0")));
      if (codes.size > 34 || [...codes].some((c) => ONLY63.has(c))) return "63";
      return S.level === "63" && codes.size > 0 && ![...codes].some((c) => !index("63").codes.has(c)) && codes.size > 34 ? "63" : "34";
    }
    const c34 = new Set(vals.map((v) => matchOne(v, "34")).filter(Boolean)).size;
    const c63 = new Set(vals.map((v) => matchOne(v, "63")).filter(Boolean)).size;
    const only63Names = vals.some((v) => { const c = matchOne(v, "63"); return c && ONLY63.has(c) && !matchOne(v, "34"); });
    if (c63 > c34 || only63Names) return "63";
    if (c34 > c63) return "34";
    // every name is valid in both systems (all 34 new names were also old names): a near-complete
    // list of at most 34 units is the new system, since 63-province data would have more
    if (c34 >= 30 && c34 <= 34) return "34";
    return S.level;
  }
  function scoreProvCol(col) {
    const vals = S.table.rows.slice(0, 500).map((r) => r[col]);
    let hit = 0;
    for (const v of vals) if (typeof v === "string" && (matchOne(v, "34") || matchOne(v, "63"))) hit++;
    const name = norm(S.table.columns[col]);
    const bonus = /tinh|province|prov|ten|name|matinh|code/.test(name) ? 0.5 : 0;
    return hit / Math.max(1, vals.length) + bonus * 0.2;
  }

  function aggregate(arr, method) {
    const nums = arr.filter((v) => v != null);
    if (!nums.length) return null;
    if (typeof nums[0] !== "number") return nums[0];
    switch (method) {
      case "sum": return d3.sum(nums);
      case "first": return nums[0];
      case "max": return d3.max(nums);
      case "min": return d3.min(nums);
      default: return d3.mean(nums);
    }
  }

  // ---------------------------------------------------------------- data pipeline
  function compute() {
    const R = $("report");
    S.values = new Map();
    S.sizeValues = new Map();
    if (!S.table) { R.innerHTML = ""; render(); return; }
    const tb = S.table;
    const pc = +$("provCol").value, vc = +$("valCol").value, fc = $("filterCol").value;
    const fv = $("filterVal").value;
    let rows = tb.rows;
    if (fc !== "") rows = rows.filter((r) => String(r[+fc]) === fv);

    // value type
    const rawVals = rows.map((r) => r[vc]).filter((v) => v != null && v !== "");
    const numOk = rawVals.filter((v) => parseNum(v) != null).length;
    let kind = S.set.valType === "auto" ? (numOk >= 0.8 * rawVals.length && rawVals.length ? "num" : "cat") : S.set.valType;
    if (kind === "num" && numOk === 0 && rawVals.length) kind = "cat";
    S.valKind = kind;

    const sys = S.set.provKind === "auto" ? detectSystem(pc) : S.set.provKind;
    const groups = new Map();
    const unmatched = new Set();
    for (const r of rows) {
      const code = matchOne(r[pc], sys);
      if (!code) { if (r[pc] != null && r[pc] !== "") unmatched.add(String(r[pc])); continue; }
      const v = kind === "num" ? parseNum(r[vc]) : (r[vc] == null || r[vc] === "" ? null : String(r[vc]));
      if (!groups.has(code)) groups.set(code, []);
      groups.get(code).push(v);
    }
    const dups = [...groups.values()].filter((a) => a.length > 1).length;
    const src = new Map([...groups].map(([c, a]) => [c, aggregate(a, S.set.dupMethod)]));

    let info = "";
    if (sys === S.level) S.values = src;
    else if (sys === "63" && S.level === "34") {
      const g2 = new Map();
      for (const r of REF.P63) if (src.has(r[0])) { if (!g2.has(r[4])) g2.set(r[4], []); g2.get(r[4]).push(src.get(r[0])); }
      S.values = new Map([...g2].map(([c, a]) => [c, aggregate(a, S.set.crossMethod)]));
      info = `<div class="warn">${t("crossInfo63to34")} ${t({ mean: "mMean", sum: "mSum", max: "mMax", min: "mMin" }[S.set.crossMethod])}.</div>`;
    } else {
      for (const r of REF.P63) if (src.has(r[4])) S.values.set(r[0], src.get(r[4]));
      info = `<div class="warn">${t("crossInfo34to63")}</div>`;
    }

    const tbl = S.level === "34" ? REF.P34 : REF.P63;
    const have = tbl.filter((r) => S.values.get(r[0]) != null);
    const missing = tbl.filter((r) => S.values.get(r[0]) == null).map((r) => r[1]);
    let html = `<div class="${missing.length ? "warn" : "ok"}">${t("matched")} ${have.length} ${t("of")} ${tbl.length} ${t("provinces")}` +
      ` · ${sys === "34" ? t("kindCode34") : t("kindCode63")}</div>` + info;
    const n3 = new Set(rows.map((r) => String(r[pc] ?? "").trim()).filter(old3));
    if (n3.size) html += `<div>${t("old3Info")}${n3.has("105") ? " " + t("old3HaTay") : ""}</div>`;
    if (dups) html += `<div class="warn">${dups} ${t("dupWarn")} ${t({ mean: "mMean", sum: "mSum", first: "mFirst", max: "mMax", min: "mMin" }[S.set.dupMethod])}.</div>`;
    if (unmatched.size) html += `<div class="bad">${t("unmatched")}: ${[...unmatched].slice(0, 15).map(esc).join(", ")}${unmatched.size > 15 ? "…" : ""}</div>`;
    if (missing.length && missing.length < tbl.length) html += `<div>${t("missingProv")}: ${missing.slice(0, 20).join(", ")}${missing.length > 20 ? "…" : ""}</div>`;
    if (kind === "cat" && S.set.valType === "auto" && rawVals.length) html += `<div>${t("noNumeric")}</div>`;
    R.innerHTML = html;
    const scol = $("sizeCol").value;
    if (scol !== "") S.sizeValues = sizeValuesFor(rows, pc, +scol, sys);
    render();
  }
  // readable indicator names: what the user typed, else the Stata variable label, else the
  // column name with underscores turned into spaces
  const pretty = (c) => { const x = String(c).replace(/[_.]+/g, " ").replace(/\s+/g, " ").trim(); return x ? x[0].toUpperCase() + x.slice(1) : x; };
  function dispName(i) {
    if (!S.table || i == null || i === "" || isNaN(+i)) return "";
    const c = S.table.columns[+i];
    return S.set.names[c] || (S.table.varLabels && S.table.varLabels[c]) || pretty(c);
  }
  function syncNames() {
    $("valName").value = dispName($("valCol").value);
    const sc = $("sizeCol").value;
    $("sizeName").value = sc === "" ? "" : dispName(sc);
    ["sizeNameRow", "sizeColorRow", "sizeMaxRow"].forEach((id) => ($(id).hidden = sc === ""));
    if (!S.set.legendTitle) $("legendTitle").placeholder = dispName($("valCol").value);
  }
  function sizeValuesFor(rows, pc, sc, sys) {
    const groups = new Map();
    for (const r of rows) {
      const code = matchOne(r[pc], sys);
      const v = parseNum(r[sc]);
      if (!code || v == null) continue;
      if (!groups.has(code)) groups.set(code, []);
      groups.get(code).push(v);
    }
    const src = new Map([...groups].map(([c, a]) => [c, aggregate(a, S.set.dupMethod)]));
    if (sys === S.level) return src;
    const out = new Map();
    if (sys === "63") {
      const g2 = new Map();
      for (const r of REF.P63) if (src.has(r[0])) { if (!g2.has(r[4])) g2.set(r[4], []); g2.get(r[4]).push(src.get(r[0])); }
      for (const [c, a] of g2) out.set(c, aggregate(a, S.set.sizeCross));
    } else for (const r of REF.P63) if (src.has(r[4])) out.set(r[0], src.get(r[4]));
    return out;
  }
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

  function setTable(tb) {
    S.table = tb;
    S.demo = false;
    $("dataCfg").hidden = false;
    const cols = tb.columns;
    const opt = (sel, list, withNone) => {
      sel.innerHTML = (withNone ? `<option value="">${t("none")}</option>` : "") + list.map((c, i) => `<option value="${i}">${esc(c)}</option>`).join("");
    };
    opt($("provCol"), cols); opt($("valCol"), cols); opt($("filterCol"), cols, true); opt($("sizeCol"), cols, true);
    $("sizeCol").value = "";
    // guess province column
    let best = 0, bs = -1;
    cols.forEach((c, i) => { const s = scoreProvCol(i); if (s > bs) { bs = s; best = i; } });
    if (bs < 0.2) { // maybe codes
      const ci = cols.findIndex((c) => /^(ma_?tinh|tinh|matinh|province_?code|code|prov)$/i.test(norm(c)) || /^(tinh|matinh)$/.test(norm(c)));
      if (ci >= 0) best = ci;
    }
    $("provCol").value = best;
    // guess value column: first mostly-numeric column that is not the province column
    let vbest = cols.findIndex((c, i) => i !== best && !/^(ma|code|id|stt|year|nam)/i.test(norm(c)) &&
      tb.rows.slice(0, 200).filter((r) => parseNum(r[i]) != null).length >= 0.8 * Math.min(200, tb.rows.length));
    if (vbest < 0) vbest = cols.findIndex((c, i) => i !== best);
    $("valCol").value = Math.max(0, vbest);
    $("filterCol").value = "";
    $("filterValRow").hidden = true;
    syncNames();
    $("dataMeta").textContent = `${tb.name ? tb.name + " · " : ""}${tb.rows.length} ${t("rows")} × ${cols.length} ${t("cols")}`;
    renderPreview();
    compute();
  }
  function renderPreview() {
    const tb = S.table;
    if (!tb) return;
    const head = "<tr>" + tb.columns.map((c) => `<th>${esc(c)}</th>`).join("") + "</tr>";
    const body = tb.rows.slice(0, 12).map((r) => "<tr>" + r.map((v) => `<td>${esc(v ?? "")}</td>`).join("") + "</tr>").join("");
    $("preview").innerHTML = `<table>${head}${body}</table>`;
  }
  function fillFilterValues() {
    const fc = $("filterCol").value;
    $("filterValRow").hidden = fc === "";
    if (fc === "") return;
    const vals = [...new Set(S.table.rows.map((r) => r[+fc]).filter((v) => v != null && v !== "").map(String))]
      .sort((a, b) => a.localeCompare(b, "vi", { numeric: true })).slice(0, 500);
    $("filterVal").innerHTML = vals.map((v) => `<option>${esc(v)}</option>`).join("");
    $("filterVal").value = vals[vals.length - 1] || "";
  }

  // ---------------------------------------------------------------- file reading
  let fileType = "csv";
  const ACCEPT = { csv: ".csv,.txt,.tsv", excel: ".xlsx,.xls,.xlsm,.ods", dta: ".dta", json: ".json,.geojson" };
  function loadScript(src) {
    return new Promise((res, rej) => {
      if (document.querySelector(`script[src="${src}"]`)) return res();
      const s = document.createElement("script");
      s.src = src; s.onload = res; s.onerror = () => rej(new Error("load " + src));
      document.head.appendChild(s);
    });
  }
  function parseDelimited(text) {
    text = text.replace(/^\ufeff/, "");
    const first = text.split(/\r?\n/)[0] || "";
    const cnt = (ch) => first.split(ch).length - 1;
    const delim = [["\t", cnt("\t")], [";", cnt(";")], [",", cnt(",")], ["|", cnt("|")]].sort((a, b) => b[1] - a[1])[0][0];
    const rows = d3.dsvFormat(delim).parseRows(text).filter((r) => r.some((c) => c.trim() !== ""));
    const columns = rows.shift().map((c, i) => c.trim() || "col" + (i + 1));
    return { columns, rows: rows.map((r) => columns.map((_, i) => (r[i] ?? "").trim())) };
  }
  function fromObjects(arr) {
    const columns = [...new Set(arr.flatMap((o) => Object.keys(o)))];
    return { columns, rows: arr.map((o) => columns.map((c) => o[c] ?? null)) };
  }
  async function readFile(file) {
    const ext = file.name.split(".").pop().toLowerCase();
    let type = fileType;
    if (["xlsx", "xls", "xlsm", "ods"].includes(ext)) type = "excel";
    else if (ext === "dta") type = "dta";
    else if (["json", "geojson"].includes(ext)) type = "json";
    else if (["csv", "txt", "tsv"].includes(ext)) type = "csv";
    setType(type);
    try {
      let tb;
      if (type === "excel") {
        await loadScript("vendor/xlsx.full.min.js");
        const wb = XLSX.read(await file.arrayBuffer(), { type: "array" });
        S.workbook = wb;
        const sel = $("sheetSel");
        sel.innerHTML = wb.SheetNames.map((n) => `<option>${esc(n)}</option>`).join("");
        $("sheetRow").hidden = wb.SheetNames.length < 2;
        // open the sheet with the most cells, not a cover/notes sheet
        const size = (n) => { const r = wb.Sheets[n]["!ref"]; if (!r) return 0; const d = XLSX.utils.decode_range(r); return (d.e.r - d.s.r + 1) * (d.e.c - d.s.c + 1); };
        const first = wb.SheetNames.slice().sort((a, b) => size(b) - size(a))[0];
        sel.value = first;
        tb = sheetTable(first);
      } else if (type === "dta") {
        const r = window.readDta(await file.arrayBuffer(), $("dtaLabels").checked);
        tb = { columns: r.columns, rows: r.rows, varLabels: r.varLabels };
      } else if (type === "json") {
        const j = JSON.parse(await file.text());
        if (Array.isArray(j) && j.length && Array.isArray(j[0])) tb = { columns: j[0].map(String), rows: j.slice(1) };
        else if (Array.isArray(j)) tb = fromObjects(j);
        else if (j && j.type === "FeatureCollection") tb = fromObjects(j.features.map((f) => f.properties || {}));
        else tb = { columns: ["province", "value"], rows: Object.entries(j) };
      } else {
        const buf = await file.arrayBuffer();
        let text = new TextDecoder("utf-8").decode(buf);
        if (text.includes("\ufffd")) text = new TextDecoder("windows-1258").decode(buf);
        tb = parseDelimited(text);
      }
      tb.name = file.name;
      $("sheetRow").hidden = type !== "excel" || !S.workbook || S.workbook.SheetNames.length < 2;
      setTable(tb);
    } catch (e) {
      console.error(e);
      $("report").innerHTML = `<div class="bad">${t("readError")}: ${esc(e.message)}</div>`;
      $("dataCfg").hidden = false;
    }
  }
  function sheetTable(name) {
    const aoa = XLSX.utils.sheet_to_json(S.workbook.Sheets[name], { header: 1, raw: true, defval: null, blankrows: false });
    const columns = (aoa.shift() || []).map((c, i) => (c == null || c === "" ? "col" + (i + 1) : String(c)));
    return { columns, rows: aoa.map((r) => columns.map((_, i) => r[i] ?? null)), name };
  }
  function setType(v) {
    fileType = v;
    d3.selectAll("#typeSeg button").classed("on", function () { return this.dataset.v === v; });
    $("pasteBox").hidden = v !== "paste";
    $("drop").hidden = v === "paste";
    $("dtaLabelsRow").hidden = v !== "dta";
    $("file").accept = ACCEPT[v] || "";
  }

  function demoData() {
    let seed = 7;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const g = layer(S.level);
    const rows = g.fc.features.filter((f) => !f.properties.island).map((f) => {
      const lat = d3.geoCentroid(f)[1];
      const v = 35 + (23.5 - lat) * 2.4 + (rnd() - 0.5) * 22;
      const pop = (S.level === "34" ? 900 : 450) + rnd() * rnd() * (S.level === "34" ? 9000 : 4500);
      return [f.properties.code, f.properties.vi, Math.round(v * 10) / 10, Math.round(pop)];
    });
    const cols = S.ui === "vi"
      ? ["Mã tỉnh", "Tỉnh", "Chỉ số minh hoạ (điểm)", "Dân số minh hoạ (nghìn người)"]
      : ["Code", "Province", "Demo index (points)", "Demo population (thousand)"];
    setTable({ columns: cols, rows, name: t("demoNote") });
    S.demo = true;
    $("valCol").value = 2; $("provCol").value = 1; $("sizeCol").value = "";
    syncNames();
    compute();
  }
  function downloadTemplate() {
    const tbl = S.level === "34" ? REF.P34 : REF.P63;
    const head = S.ui === "vi" ? "ma_tinh,ten_tinh,gia_tri" : "code,province,value";
    const csv = "\ufeff" + head + "\n" + tbl.map((r) => `${r[0]},"${S.ui === "vi" ? r[1] : r[2]}",`).join("\n") + "\n";
    saveBlob(new Blob([csv], { type: "text/csv;charset=utf-8" }), `template_${S.level}_${S.ui}.csv`);
  }

  // ---------------------------------------------------------------- rendering
  const svg = d3.select("#map");
  function provName(p) {
    if (p.island) {
      const I = REF.ISLANDS.find((i) => i.id === p.code);
      const parent = (S.level === "34" ? REF.P34 : REF.P63).find((r) => r[0] === p.parent);
      const pn = parent ? (S.set.mapLang === "vi" ? parent[1] : parent[2]) : "";
      return [S.set.mapLang === "vi" ? I.vi : I.en, `(${pn})`];
    }
    return [S.set.mapLang === "vi" ? p.vi : p.en];
  }

  function render() {
    const st = S.set;
    const g = layer(S.level);
    if (!g) return;
    svg.selectAll("*").remove();
    const T = VIEW();
    const VR0 = visRect();
    const [ptx, pty] = proj.translate();
    vpath = d3.geoPath(d3.geoMercator().scale(proj.scale() * T.k).translate([ptx * T.k + T.x, pty * T.k + T.y]).clipExtent([[VR0.x - 2, VR0.y - 2], [VR0.x + VR0.w + 2, VR0.y + VR0.h + 2]]));
    $("canvas").style.background = TH().bg;
    $("zoomLvl").hidden = T.k <= 1.001; $("zoomLvl").textContent = `${t("zoomLevel")} ×${T.k.toFixed(1)}`;
    $("viewNote").hidden = !zoomed();
    svg.attr("viewBox", `0 0 ${W} ${H}`).attr("font-family", "NotoSans, sans-serif");
    const defs = svg.append("defs");
    svg.append("rect").attr("class", "bg").attr("x", VR0.x).attr("y", VR0.y).attr("width", VR0.w).attr("height", VR0.h).attr("fill", TH().bg);
    const scale = buildScale();
    S.scale = scale;

    // patterns
    const hk = scale.kind === "cat" ? scale.items.length : scale.k || 0;
    if (st.fill === "hatch" && hk) {
      for (let i = 0; i < hk; i++) {
        const p = defs.append("pattern").attr("id", `hatch-${i}-${hk}`).attr("patternUnits", "userSpaceOnUse")
          .attr("width", 7).attr("height", 7).attr("patternTransform", `rotate(${scale.kind === "cat" ? (i * 37) % 180 : 45})`);
        p.append("rect").attr("width", 7).attr("height", 7).attr("fill", TH().hatchBg);
        const w = hk === 1 ? 3 : (scale.kind === "cat" ? 1.2 + (i % 3) * 0.9 : 6.3 * (i / (hk - 1)));
        if (w > 0) p.append("rect").attr("width", w).attr("height", 7).attr("fill", TH().hatchInk);
      }
    }
    const nd = defs.append("pattern").attr("id", "nodata").attr("patternUnits", "userSpaceOnUse").attr("width", 6).attr("height", 6).attr("patternTransform", "rotate(-45)");
    nd.append("rect").attr("width", 6).attr("height", 6).attr("fill", st.noDataColor);
    nd.append("rect").attr("width", 1).attr("height", 6).attr("fill", st.theme === "dark" ? d3.color(st.noDataColor).brighter(0.9).formatHex() : d3.color(st.noDataColor).darker(0.9).formatHex());
    const noFill = st.noDataHatch ? "url(#nodata)" : st.noDataColor;

    const root = svg.append("g").attr("class", "content");
    if (T.k >= DETAIL_K) ensureDetail();
    const gd = (T.k >= DETAIL_K && detailLayer(S.level)) || g;
    const valueFor = (p) => (p.island ? (st.islandsInherit ? S.values.get(p.parent) : null) : S.values.get(p.code));
    root.append("g").attr("class", "units").selectAll("path").data(gd.fc.features).join("path")
      .attr("class", "unit").attr("d", vpath)
      .attr("fill", (f) => { const v = valueFor(f.properties); return v == null ? noFill : scale.fill(v) || noFill; })
      .attr("stroke", (f) => (f.properties.island ? st.outlineColor : "none"))
      .attr("stroke-width", (f) => (f.properties.island ? Math.max(0.6, st.outlineWidth) : 0))
      .on("mousemove", (e, f) => showTip(e, f))
      .on("mouseleave", () => ($("tip").hidden = true));
    if (gd.communes && st.showCommunes && T.k >= COMMUNE_K) root.append("path").attr("class", "communes").attr("d", vpath(gd.communes)).attr("fill", "none")
      .attr("stroke", st.borderColor).attr("stroke-opacity", TH().borderOpacity * 0.6).attr("stroke-width", Math.max(0.25, st.borderWidth * 0.4)).attr("stroke-linejoin", "round").attr("pointer-events", "none");
    const showC = gd.communes && st.showCommunes && T.k >= COMMUNE_K;
    if (+st.borderWidth > 0) root.append("path").attr("class", "borders").attr("d", vpath(gd.inner)).attr("fill", "none")
      .attr("stroke", st.borderColor).attr("stroke-opacity", TH().borderOpacity).attr("stroke-width", showC ? Math.max(1.6, st.borderWidth * 2) : st.borderWidth).attr("stroke-linejoin", "round").attr("pointer-events", "none");
    if (+st.outlineWidth > 0) root.append("path").attr("class", "outline").attr("d", vpath(gd.outer)).attr("fill", "none")
      .attr("stroke", st.outlineColor).attr("stroke-width", st.outlineWidth).attr("stroke-linejoin", "round").attr("pointer-events", "none");

    // the archipelagos are tiny at country scale: mark every island with a dot
    const dots = root.append("g").attr("class", "island-dots").attr("pointer-events", "none");
    for (const f of g.fc.features.filter((f) => f.properties.island)) {
      const v = valueFor(f.properties);
      const fillC = v == null ? st.noDataColor : (scale.fill(v) || st.noDataColor);
      const polys = f.geometry.type === "MultiPolygon" ? f.geometry.coordinates : [f.geometry.coordinates];
      for (const c of polys) {
        const [x, y] = vpath.centroid({ type: "Polygon", coordinates: c });
        if (!isFinite(x)) continue;
        dots.append("circle").attr("cx", x).attr("cy", y).attr("r", 2.2)
          .attr("fill", String(fillC).startsWith("url") ? "#999" : fillC).attr("stroke", st.outlineColor).attr("stroke-width", 0.6);
      }
    }
    const visibleInsets = S.set.insets.filter((ins) => !off("I" + ins.id).h);
    const regions = visibleInsets.map((ins) => regionRect(ins.b));
    const inRegion = (x, y) => regions.some((r) => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h);
    const anchorsMain = g.fc.features.map((f) => {
      const a0 = anchorOf(S.level, f);
      const [ax, ay] = vA(a0);
      if (ax < VR0.x || ay < VR0.y || ax > VR0.x + VR0.w || ay > VR0.y + VR0.h) return null;
      return { f, key: f.properties.code, ax, ay, hide: st.insetHideMain && !f.properties.island && inRegion(a0[0], a0[1]) };
    }).filter(Boolean);
    drawCircles(root, anchorsMain);
    addLabels(root, anchorsMain.filter((a) => !a.hide));
    drawInsets(root, g, valueFor, scale, noFill, visibleInsets);
    drawLeaders();
    drawConnectors();

    // title
    const tg = root.append("g").attr("class", "movable").attr("data-key", "title");
    const to = off("title");
    tg.attr("transform", `translate(${36 + to.dx},${46 + to.dy})`).datum({ key: "title", name: t("title") });
    let ty = 0;
    if (st.title) { textBlock(tg, [{ s: st.title, w: 700 }], st.titleSize * to.s, TH().text, "start", W - 80); ty = st.titleSize * to.s * 1.25; }
    if (st.subtitle) { const sg = tg.append("g").attr("transform", `translate(0,${ty})`); textBlock(sg, [{ s: st.subtitle, w: 400 }], st.titleSize * 0.6 * to.s, TH().text2, "start", W - 80); }
    if (!st.title && !st.subtitle) tg.remove();

    // legend
    if (st.showLegend && scale.kind !== "none") drawLegend(root, scale);
    if (st.showLegend && S.sizeValues.size) drawSizeLegend(root);

    // note
    const note = st.note == null ? tm("noteDefault") : st.note;
    if (note) {
      const no = off("note");
      const ng = root.append("g").attr("class", "movable").attr("data-key", "note").datum({ key: "note", name: t("note") })
        .attr("transform", `translate(${36 + no.dx},${H - 40 + no.dy})`);
      textBlock(ng, note.split("\n").map((s) => ({ s, w: 400 })), 13 * no.s, TH().note, "start", W - 80);
    }

    if (S.drawing) addDrawLayer();
    bindDrag();
    drawSelection();
    updatePxInfo();
    renderInsetList();
    const tbl = S.level === "34" ? REF.P34 : REF.P63;
    $("status").textContent = S.table ? `${[...S.values.values()].filter((v) => v != null).length}/${tbl.length} ${t("provinces")}` + (S.demo ? " · " + t("demoNote") : "") : "";
  }

  // labels for a set of features; items: { f, key, ax, ay } in the container's coordinates
  function addLabels(container, items, sizeMul = 1) {
    const st = S.set;
    const host = container.append("g").attr("class", "lbl-host");
    host.append("g").attr("class", "leaders");
    const labels = host.append("g").attr("class", "labels");
    for (const { f, key, ax, ay } of items) {
      const p = f.properties;
      const lines = [];
      if (p.island) lines.push(...provName(p).map((s, i) => ({ s, w: i === 0 ? 700 : 400 })));
      else {
        if (st.labelMode === "none") continue;
        const v = S.values.get(p.code);
        if (st.labelMode === "name" || st.labelMode === "both") lines.push({ s: provName(p)[0], w: st.labelMode === "both" ? 700 : 400 });
        if ((st.labelMode === "value" || st.labelMode === "both") && v != null) lines.push({ s: fmtVal(v), w: 400 });
        if (!lines.length) continue;
      }
      const o = off(key);
      if (o.h) continue;
      const size = st.labelSize * sizeMul * (p.island ? 0.92 : 1) * o.s;
      const lg = labels.append("g").attr("class", "movable lbl").attr("data-key", key)
        .attr("transform", `translate(${ax + o.dx},${ay + o.dy})`);
      textBlock(lg, lines, size, p.island ? TH().island : st.labelColor, "middle");
      lg.datum({ key, ax, ay, name: provName(p).join(" ") });
    }
  }

  // ---------------------------------------------------------------- layer 2: proportional circles
  function sizeScale() {
    const vals = [...S.sizeValues.values()].filter((v) => v != null && v > 0);
    if (!vals.length) return null;
    return d3.scaleSqrt().domain([0, d3.max(vals)]).range([0, +S.set.sizeMax || 24]);
  }
  function drawCircles(container, items) {
    const rs = sizeScale();
    if (!rs) return;
    const list = items.filter((a) => !a.f.properties.island).map((a) => ({ ...a, v: S.sizeValues.get(a.f.properties.code) }))
      .filter((a) => a.v != null && a.v > 0).sort((a, b) => b.v - a.v);
    const g = container.append("g").attr("class", "bubbles").attr("pointer-events", "none");
    for (const a of list) g.append("circle").attr("cx", a.ax).attr("cy", a.ay).attr("r", rs(a.v))
      .attr("fill", S.set.sizeColor).attr("fill-opacity", 0.55).attr("stroke", "#ffffff")
      .attr("stroke-opacity", 0.95).attr("stroke-width", 1);
  }
  const niceRound = (v) => { if (v <= 0) return 0; const e = 10 ** Math.floor(Math.log10(v)); const m = v / e; return (m >= 5 ? 5 : m >= 2 ? 2 : 1) * e; };
  function drawSizeLegend(root) {
    const rs = sizeScale();
    if (!rs) return;
    const st = S.set;
    const lo = off("legend2");
    const sz = st.legendSize * lo.s;
    const [lx, ly] = proj([102.25, 11.0]);
    const lg = root.append("g").attr("class", "movable").attr("data-key", "legend2").datum({ key: "legend2", name: t("layer2") })
      .attr("transform", `translate(${lx + lo.dx},${ly + lo.dy})`);
    let y = 0;
    const title = $("sizeName").value || dispName($("sizeCol").value);
    if (title) wrap(title, sz * 1.05, 700, 260).forEach((s) => { lg.append("text").attr("y", y).attr("font-size", sz * 1.05).attr("font-weight", 700).attr("fill", TH().text).text(s); y += sz * 1.3; });
    const mx = rs.domain()[1];
    const vals = [...new Set([niceRound(mx), niceRound(mx / 4), niceRound(mx / 16)])].filter((v) => v > 0 && v <= mx * 1.0001);
    const loc = st.mapLang === "vi" ? "vi-VN" : "en-US";
    const fmtI = (v) => (Number.isInteger(v) ? new Intl.NumberFormat(loc).format(v) : fmtNum(v));
    const k = lo.s || 1;
    const R = rs(vals[0]) * k;
    for (const v of vals) {
      const r = rs(v) * k;
      const rowH = Math.max(2 * r, sz * 1.2) + 6;
      lg.append("circle").attr("cx", R).attr("cy", y + rowH / 2).attr("r", r)
        .attr("fill", st.sizeColor).attr("fill-opacity", 0.55).attr("stroke", "#ffffff").attr("stroke-width", 1);
      lg.append("text").attr("x", 2 * R + 10).attr("y", y + rowH / 2 + sz * 0.35).attr("font-size", sz).attr("fill", TH().legend).text(fmtI(v));
      y += rowH;
    }
  }

  // ---------------------------------------------------------------- zoom insets
  // An inset is { id, b: [west, south, east, north], x, y, w, cap }: the area b drawn
  // enlarged in a frame whose top-left corner is (x, y) and width w, in SVG units.
  const PRESETS = {
    rrd: { b: [105.28, 19.88, 107.02, 21.52], cap: "pRRD" },
    hcm: { b: [106.05, 10.32, 107.62, 11.55], cap: "pHCM" },
    mekong: { b: [104.42, 8.55, 106.85, 10.98], cap: "pMekong" },
  };
  function regionRect(b) {
    const p0 = proj([b[0], b[3]]), p1 = proj([b[2], b[1]]);
    return { x: p0[0], y: p0[1], w: p1[0] - p0[0], h: p1[1] - p0[1] };
  }
  function insetGeom(ins) {
    const r = regionRect(ins.b);
    const o = off("I" + ins.id);
    const w = ins.w * o.s, k = w / r.w, h = r.h * k;
    return { r, w, h, k, x: ins.x + o.dx, y: ins.y + o.dy };
  }
  function insetCaption(ins) {
    if (ins.cap == null) return "";
    return ins.cap.startsWith("@") ? tm(ins.cap.slice(1)) : ins.cap;
  }
  function addInset(b, cap, at) {
    const r = regionRect(b);
    // park it in open sea: east of the north coast for northern areas, between the
    // two archipelagos for southern ones; stack a little if that spot is taken
    const south = (b[1] + b[3]) / 2 < 15;
    const maxH = south ? 230 : 330;
    let w = 300;
    if ((r.h / r.w) * w > maxH) w = (maxH * r.w) / r.h;
    const ins = { id: Math.random().toString(36).slice(2, 8), b: b.map((v) => +v.toFixed(4)), w: Math.round(w), cap: cap || "" };
    const same = S.set.insets.filter((i) => ((i.b[1] + i.b[3]) / 2 < 15) === south).length;
    ins.x = Math.round(W - w - 40 - same * 24);
    ins.y = Math.round((south ? proj([110, 14.9])[1] : 140) + same * 30);
    // drawn by hand: the frame sits exactly over the area, at the current scale, so it
    // blends into the map; the user drags it aside and pulls its corner to enlarge it
    if (at) { ins.w = Math.round(at.w * 10) / 10; ins.x = Math.round(at.x); ins.y = Math.round(at.y); }
    S.set.insets.push(ins);
    if (S.drawing) setDrawing(false, true);
    saveSettings();
    render();
    select("I" + ins.id);
    return ins;
  }
  function removeInset(id) {
    S.set.insets = S.set.insets.filter((i) => i.id !== id);
    delete (S.set.offsets["*"] || {})["I" + id];
    for (const sc of Object.keys(S.set.offsets)) for (const k of Object.keys(S.set.offsets[sc])) if (k.startsWith(id + ":")) delete S.set.offsets[sc][k];
    if (S.sel && (S.sel === "I" + id || S.sel.startsWith(id + ":"))) select(null);
    changed();
  }
  function drawInsets(root, g, valueFor, scale, noFill, list) {
    if (!list.length) return;
    const st = S.set;
    const defs = svg.select("defs");
    const marks = root.append("g").attr("class", "inset-marks").attr("pointer-events", "none");
    const [tx, ty] = proj.translate();
    list.forEach((ins) => {
      const G = insetGeom(ins);
      // clipExtent cuts the geometry itself, so the frame's bounding box (used for dragging,
      // selection and cropped export) is the frame, not the whole enlarged country
      const p2 = d3.geoMercator().scale(proj.scale() * G.k).translate([(tx - G.r.x) * G.k, (ty - G.r.y) * G.k])
        .clipExtent([[0, 0], [G.w, G.h]]);
      const path2 = d3.geoPath(p2);
      const VR = vRect(G.r);
      marks.append("rect").attr("x", VR.x).attr("y", VR.y).attr("width", VR.w).attr("height", VR.h)
        .attr("fill", "none").attr("stroke", st.insetColor).attr("stroke-width", 1.1);
      const key = "I" + ins.id;
      const ig = root.append("g").attr("class", "movable inset").attr("data-key", key)
        .attr("transform", `translate(${G.x},${G.y})`)
        .datum({ key, name: insetCaption(ins) || t("insetN"), inset: ins.id, r: VR, w: G.w, h: G.h });
      const cid = "inset-clip-" + ins.id;
      defs.append("clipPath").attr("id", cid).append("rect").attr("width", G.w).attr("height", G.h);
      ig.append("rect").attr("width", G.w).attr("height", G.h).attr("fill", TH().bg);
      const geo = ig.append("g").attr("clip-path", `url(#${cid})`);
      geo.selectAll("path").data(g.fc.features.filter((f) => path2(f))).join("path").attr("d", path2)
        .attr("fill", (f) => { const v = valueFor(f.properties); return v == null ? noFill : scale.fill(v) || noFill; })
        .attr("stroke", (f) => (f.properties.island ? st.outlineColor : "none"))
        .attr("stroke-width", (f) => (f.properties.island ? Math.max(0.6, st.outlineWidth) : 0));
      if (+st.borderWidth > 0) geo.append("path").attr("d", path2(g.inner)).attr("fill", "none")
        .attr("stroke", st.borderColor).attr("stroke-opacity", TH().borderOpacity).attr("stroke-width", st.borderWidth).attr("stroke-linejoin", "round");
      if (+st.outlineWidth > 0) geo.append("path").attr("d", path2(g.outer)).attr("fill", "none")
        .attr("stroke", st.outlineColor).attr("stroke-width", st.outlineWidth).attr("stroke-linejoin", "round");
      ig.append("rect").attr("width", G.w).attr("height", G.h).attr("fill", "none")
        .attr("stroke", st.insetColor).attr("stroke-width", 1.3);
      const hdl = ig.append("g").attr("class", "inset-resize").attr("transform", `translate(${G.w},${G.h})`);
      hdl.append("rect").attr("x", -11).attr("y", -11).attr("width", 11).attr("height", 11).attr("fill", "#fff").attr("stroke", "#4c4c4c").attr("stroke-width", 1);
      hdl.append("path").attr("d", "M-8,-3L-3,-8M-5,-3L-3,-5").attr("stroke", "#4c4c4c").attr("stroke-width", 1).attr("fill", "none");
      // measured against the whole svg: the frame is redrawn while the corner is pulled
      hdl.call(d3.drag().container(svg.node()).on("start", (e) => { e.sourceEvent.stopPropagation(); hdl.datum({ p: [e.x, e.y], w0: G.w, s0: off(key, "*").s, ratio: G.w / G.h }); select(key, true); })
        .on("drag", (e) => {
          const d = hdl.datum();
          const grow = Math.max(e.x - d.p[0], (e.y - d.p[1]) * d.ratio);
          off(key, "*").s = Math.max(0.05, d.s0 * Math.max(30, d.w0 + grow) / d.w0);
          scheduleRender();
        })
        .on("end", () => saveSettings()));
      const cap = insetCaption(ins);
      if (cap) {
        const cg = ig.append("g").attr("transform", `translate(0,${-st.labelSize * 0.55})`);
        textBlock(cg, [{ s: cap, w: 700 }], st.labelSize * 1.05, TH().text, "start");
      }
      const items = [];
      for (const f of g.fc.features) {
        if (f.properties.island) continue;
        const [ax0, ay0] = anchorOf(S.level, f);
        const ax = (ax0 - G.r.x) * G.k, ay = (ay0 - G.r.y) * G.k;
        if (ax < 0 || ay < 0 || ax > G.w || ay > G.h) continue;
        items.push({ f, key: ins.id + ":" + f.properties.code, ax, ay });
      }
      drawCircles(ig, items);
      addLabels(ig, items);
    });
  }
  function translateOf(el) {
    const m = /translate\(\s*([-\d.e]+)[,\s]+([-\d.e]+)\s*\)/.exec(el.getAttribute("transform") || "");
    return m ? [+m[1], +m[2]] : [0, 0];
  }
  // position of an element's local origin in SVG user units (sums ancestor translates)
  function absOrigin(el) {
    let x = 0, y = 0;
    for (let n = el; n && n !== svg.node(); n = n.parentNode) { const [a, b] = translateOf(n); x += a; y += b; }
    return [x, y];
  }
  function drawConnectors() {
    svg.selectAll(".inset-conn").remove();
    const M = svg.select(".inset-marks");
    if (M.empty() || !S.set.insetConnect) return;
    const clamp = (R, x, y) => [Math.max(R.x, Math.min(x, R.x + R.w)), Math.max(R.y, Math.min(y, R.y + R.h))];
    svg.selectAll(".inset").each(function (d) {
      const [bx, by] = translateOf(this);
      const B = { x: bx, y: by, w: d.w, h: d.h }, A = d.r;
      if (A.x < B.x + B.w && B.x < A.x + A.w && A.y < B.y + B.h && B.y < A.y + A.h) return; // overlapping
      let p = clamp(A, B.x + B.w / 2, B.y + B.h / 2);
      const q = clamp(B, p[0], p[1]);
      p = clamp(A, q[0], q[1]);
      M.append("line").attr("class", "inset-conn").attr("x1", p[0]).attr("y1", p[1]).attr("x2", q[0]).attr("y2", q[1])
        .attr("stroke", S.set.insetColor).attr("stroke-width", 0.9);
    });
  }
  // Snipping-tool style: the whole map dims, the dragged rectangle stays clear with its size
  // shown, and on release the cut-out lifts off and slides to its frame
  function addDrawLayer() {
    const full = `M0,0H${W}V${H}H0Z`;
    const g = svg.append("g").attr("class", "snip").attr("pointer-events", "none");
    const dim = g.append("path").attr("fill", "rgba(8,10,14,.55)").attr("fill-rule", "evenodd").attr("d", full);
    const box = g.append("rect").attr("fill", "none").attr("stroke", "#fff").attr("stroke-width", 1.4).attr("display", "none");
    const handles = g.append("g").attr("display", "none");
    for (let i = 0; i < 4; i++) handles.append("rect").attr("width", 7).attr("height", 7).attr("fill", "#fff").attr("stroke", "#222").attr("stroke-width", 0.8);
    const sizeTag = g.append("g").attr("display", "none");
    const tagBg = sizeTag.append("rect").attr("rx", 0).attr("fill", "rgba(8,10,14,.85)");
    const tagTx = sizeTag.append("text").attr("fill", "#fff").attr("font-size", 12).attr("font-weight", 600);
    const layerRect = svg.append("rect").attr("class", "draw-layer").attr("width", W).attr("height", H).attr("fill", "transparent");
    let p0, sel;
    const inv = (p) => proj.invert(VIEW().invert(p));
    const km = (a, b2) => Math.round(d3.geoDistance(inv(a), inv(b2)) * 6371);
    const update = (a, p) => {
      const x = Math.max(0, Math.min(a[0], p[0])), y = Math.max(0, Math.min(a[1], p[1]));
      const w = Math.min(W, Math.max(a[0], p[0])) - x, h = Math.min(H, Math.max(a[1], p[1])) - y;
      sel = { x, y, w, h };
      dim.attr("d", `${full}M${x},${y}h${w}v${h}h${-w}Z`);
      box.attr("display", null).attr("x", x).attr("y", y).attr("width", w).attr("height", h);
      handles.attr("display", null).selectAll("rect").each(function (_, i) {
        d3.select(this).attr("x", x + (i % 2) * w - 3.5).attr("y", y + (i > 1 ? h : 0) - 3.5);
      });
      const label = `${km([x, y + h / 2], [x + w, y + h / 2])} × ${km([x + w / 2, y], [x + w / 2, y + h])} km`;
      tagTx.text(label).attr("x", x + 7).attr("y", y - 9);
      const tw = tagTx.node().getComputedTextLength();
      tagBg.attr("x", x).attr("y", y - 24).attr("width", tw + 14).attr("height", 20);
      sizeTag.attr("display", null).attr("transform", y < 30 ? `translate(0,${h + 30})` : null);
    };
    const finish = () => {
      if (!sel || sel.w < 8 || sel.h < 8) { sel = null; dim.attr("d", full); box.attr("display", "none"); handles.attr("display", "none"); sizeTag.attr("display", "none"); return; }
      const nw = inv([sel.x, sel.y]);
      const se = inv([sel.x + sel.w, sel.y + sel.h]);
      const at = sel; sel = null; p0 = null;
      addInset([nw[0], se[1], se[0], nw[1]], "", at);
    };
    // one finger or the mouse: drag a corner to the opposite corner
    let two = false;
    layerRect.call(d3.drag().container(svg.node())
      .filter((e) => !two && !e.button)
      .on("start", (e) => { p0 = [e.x, e.y]; })
      .on("drag", (e) => { if (!two && p0) update(p0, [e.x, e.y]); })
      .on("end", () => { if (!two && p0) finish(); }));
    // two fingers: the rectangle spans the two touch points
    const node = layerRect.node();
    const onTouch = (e) => {
      if (e.touches.length === 2) {
        e.preventDefault(); e.stopImmediatePropagation(); two = true;
        const [a, b] = d3.pointers(e, svg.node());
        update(a, b);
      } else if (two && e.touches.length < 2) { two = false; finish(); }
    };
    node.addEventListener("touchstart", onTouch, { passive: false });
    node.addEventListener("touchmove", onTouch, { passive: false });
    node.addEventListener("touchend", onTouch);
  }
  function setDrawing(on, noRender) {
    S.drawing = on;
    $("drawHint").hidden = !on;
    $("map").classList.toggle("drawing", on);
    $("insetDraw").classList.toggle("on", on);
    $("snipBtn").classList.toggle("on", on);
    if (on) select(null);
    if (!noRender) render();
  }
  function renderInsetList() {
    const box = $("insetList");
    if (!box) return;
    if (document.activeElement && box.contains(document.activeElement)) return; // don't rebuild while typing
    box.innerHTML = "";
    if (!S.set.insets.length) { box.innerHTML = `<p class="meta">${esc(t("insetNone"))}</p>`; return; }
    S.set.insets.forEach((ins, i) => {
      const el = document.createElement("div");
      el.className = "inset-item";
      el.innerHTML = `<label><span>${esc(t("insetCap"))} ${i + 1}</span><input type="text" value="${esc(insetCaption(ins))}"></label>
        <button type="button" class="ghost sm">${esc(t("insetDel"))}</button>
        <label class="w"><span>${esc(t("insetWidth"))}</span><input type="range" min="120" max="600" step="5" value="${ins.w}"></label>`;
      const [cap, wr] = el.querySelectorAll("input");
      cap.addEventListener("input", () => { ins.cap = cap.value; saveSettings(); render(); });
      wr.addEventListener("input", () => { ins.w = +wr.value; saveSettings(); render(); });
      el.querySelector("button").onclick = () => removeInset(ins.id);
      el.addEventListener("mouseenter", () => select("I" + ins.id));
      box.appendChild(el);
    });
  }

  // multi-line text with optional halo and wrapping
  function textBlock(g, lines, size, color, anchor, wrapW) {
    const lh = size * 1.18;
    const all = [];
    for (const ln of lines) {
      if (wrapW) all.push(...wrap(ln.s, size, ln.w, wrapW).map((s) => ({ s, w: ln.w })));
      else all.push(ln);
    }
    const y0 = anchor === "middle" ? -((all.length - 1) * lh) / 2 + size * 0.35 : 0;
    const halo = S.set.halo && anchor === "middle";
    // halos first, then text, so a halo never covers the line above it
    if (halo) all.forEach((ln, i) => g.append("text").attr("class", "halo").attr("x", 0).attr("y", y0 + i * lh).attr("text-anchor", anchor)
      .attr("font-size", size).attr("font-weight", ln.w).attr("fill", TH().halo).attr("stroke", TH().halo)
      .attr("stroke-width", Math.max(1.5, size * 0.22)).attr("stroke-linejoin", "round").text(ln.s));
    all.forEach((ln, i) => g.append("text").attr("x", 0).attr("y", y0 + i * lh).attr("text-anchor", anchor).attr("font-size", size)
      .attr("font-weight", ln.w).attr("fill", color).text(ln.s));
  }
  let measurer;
  function textWidth(s, size, w) {
    if (!measurer) measurer = svg.append("text").attr("visibility", "hidden");
    if (!measurer.node().isConnected) { svg.node().appendChild(measurer.node()); }
    measurer.attr("font-size", size).attr("font-weight", w).text(s);
    return measurer.node().getComputedTextLength();
  }
  function wrap(s, size, w, maxW) {
    const words = String(s).split(/\s+/);
    const out = [];
    let cur = "";
    for (const wd of words) {
      const test = cur ? cur + " " + wd : wd;
      if (cur && textWidth(test, size, w) > maxW) { out.push(cur); cur = wd; } else cur = test;
    }
    if (cur) out.push(cur);
    if (measurer) measurer.remove();
    return out;
  }

  function drawLegend(root, scale) {
    const st = S.set;
    const lo = off("legend");
    const sz = st.legendSize * lo.s;
    const [lx, ly] = proj([102.25, 14.6]);
    const lg = root.append("g").attr("class", "movable").attr("data-key", "legend").datum({ key: "legend", name: t("legendTitle") })
      .attr("transform", `translate(${lx + lo.dx},${ly + lo.dy})`);
    let y = 0;
    const title = st.legendTitle || $("valName").value || dispName($("valCol").value) || "";
    if (title) {
      const tl = wrap(title, sz * 1.05, 700, 260);
      tl.forEach((s) => { lg.append("text").attr("y", y).attr("font-size", sz * 1.05).attr("font-weight", 700).attr("fill", TH().text).text(s); y += sz * 1.3; });
      y += sz * 0.2;
    }
    const sw = sz * 2, sh = sz * 1.15, gap = sz * 0.42;
    const items = scale.kind === "cont" ? [] : scale.items.slice();
    const tbl = S.level === "34" ? REF.P34 : REF.P63;
    const anyMissing = tbl.some((r) => S.values.get(r[0]) == null);
    if (scale.kind === "cont") {
      const id = "lgrad";
      const gr = svg.select("defs").append("linearGradient").attr("id", id).attr("x1", 0).attr("x2", 0).attr("y1", 1).attr("y2", 0);
      d3.range(0, 1.0001, 0.1).forEach((x) => gr.append("stop").attr("offset", x).attr("stop-color", scale.fill(scale.mn + (scale.mx - scale.mn) * x)));
      const bh = sz * 9;
      lg.append("rect").attr("y", y - sz * 0.8).attr("width", sw * 0.6).attr("height", bh).attr("fill", `url(#${id})`).attr("stroke", TH().swatch).attr("stroke-width", 0.5);
      [[scale.mx, 0], [(scale.mn + scale.mx) / 2, 0.5], [scale.mn, 1]].forEach(([v, f]) => {
        lg.append("text").attr("x", sw * 0.6 + sz * 0.5).attr("y", y - sz * 0.8 + bh * f + sz * 0.35).attr("font-size", sz).attr("fill", TH().legend).text(fmtNum(v));
      });
      y += bh + sz * 0.6;
    }
    if (anyMissing) items.push({ fill: S.set.noDataHatch ? "url(#nodata)" : S.set.noDataColor, label: tm("noDataLabel") });
    for (const it of items) {
      lg.append("rect").attr("y", y - sh + sz * 0.22).attr("width", sw).attr("height", sh).attr("fill", it.fill).attr("stroke", TH().swatch).attr("stroke-width", 0.5);
      lg.append("text").attr("x", sw + sz * 0.55).attr("y", y).attr("font-size", sz).attr("fill", TH().legend).text(it.label);
      y += sh + gap;
    }
  }

  function drawLeaders() {
    svg.selectAll(".lbl-host").each(function () {
      const L = d3.select(this).select(".leaders");
      L.selectAll("*").remove();
      if (!S.set.leader) return;
      d3.select(this).selectAll(".lbl").each(function (d) {
        const o = off(d.key);
        const dist = Math.hypot(o.dx, o.dy);
        if (dist < 16) return;
        const bb = this.getBBox();
        const x0 = d.ax + o.dx + bb.x, y0 = d.ay + o.dy + bb.y;
        const tx = Math.max(x0, Math.min(d.ax, x0 + bb.width)), ty = Math.max(y0, Math.min(d.ay, y0 + bb.height));
        L.append("line").attr("x1", d.ax).attr("y1", d.ay).attr("x2", tx).attr("y2", ty)
          .attr("stroke", TH().leader).attr("stroke-width", 0.7).attr("pointer-events", "none");
        L.append("circle").attr("cx", d.ax).attr("cy", d.ay).attr("r", 1.6).attr("fill", TH().leader).attr("pointer-events", "none");
      });
    });
  }

  function showTip(e, f) {
    const p = f.properties;
    const v = p.island ? null : S.values.get(p.code);
    const sv = p.island ? null : S.sizeValues.get(p.code);
    const tip = $("tip");
    const rect = $("canvas").getBoundingClientRect();
    tip.hidden = false;
    tip.style.left = e.clientX - rect.left + "px";
    tip.style.top = e.clientY - rect.top + "px";
    let html = `<b>${esc(provName(p).join(" "))}</b>`;
    if (v != null) html += `<br>${esc($("valName").value || t("valCol"))}: ${esc(fmtVal(v))}`;
    if (sv != null) html += `<br>${esc($("sizeName").value)}: ${esc(fmtNum(sv))}`;
    tip.innerHTML = html;
  }

  // ---------------------------------------------------------------- drag + select
  function keyScope(key) { return isGlobalKey(key) ? "*" : S.level; }
  function bindDrag() {
    svg.selectAll(".movable").each(function (d) {
      const el = this;
      let start;
      d3.select(el).call(d3.drag()
        .filter((e) => !e.button && !(e.target.closest && e.target.closest(".inset-resize")))
        .clickDistance(3)
        .on("start", (e) => {
          const m = /translate\(\s*([-\d.e]+)[,\s]+([-\d.e]+)\s*\)/.exec(el.getAttribute("transform"));
          start = [+m[1], +m[2]];
          select(d.key);
        })
        .on("drag", (e) => {
          const o = off(d.key, keyScope(d.key));
          o.dx += e.dx; o.dy += e.dy;
          start[0] += e.dx; start[1] += e.dy;
          el.setAttribute("transform", `translate(${start[0]},${start[1]})`);
          if (d.ax != null) drawLeaders();
          if (d.inset) drawConnectors();
          drawSelection();
        })
        .on("end", () => saveSettings()));
    });
    svg.on("click", (e) => { if (e.target === svg.node() || e.target.classList.contains("bg") || e.target.classList.contains("unit")) select(null); });
  }
  function select(key, quiet) {
    S.sel = key;
    const box = $("selBox");
    box.hidden = !key;
    if (key) {
      const el = svg.select(`.movable[data-key="${key}"]`);
      $("selName").textContent = el.empty() ? key : el.datum().name;
      const o = off(key, keyScope(key));
      $("selScale").value = o.s;
      $("selHide").disabled = key === "HS" || key === "TS" || /^I[a-z0-9]+$/.test(key);
      if (quiet) { /* keep the current tab */ }
      else if (/^I[a-z0-9]+$/.test(key)) { if (!isOpen("insets")) showTab("insets"); }
      else if (!isOpen("labels")) showTab("labels");
    }
    drawSelection();
  }
  function drawSelection() {
    svg.selectAll(".sel-box").remove();
    if (!S.sel) return;
    const el = svg.select(`.movable[data-key="${S.sel}"]`);
    if (el.empty()) return;
    const bb = el.node().getBBox();
    const [ox, oy] = absOrigin(el.node());
    svg.append("rect").attr("class", "sel-box").attr("x", ox + bb.x - 4).attr("y", oy + bb.y - 3)
      .attr("width", bb.width + 8).attr("height", bb.height + 6);
  }

  // ---------------------------------------------------------------- export
  function exportSvgString(forRaster) {
    const node = svg.node().cloneNode(true);
    node.querySelectorAll(".sel-box, .draw-layer, .draw-rect, .snip, .inset-resize").forEach((n) => n.remove());
    const V = visRect();
    let vb = [V.x, V.y, V.w, V.h];
    if (S.set.tight && !zoomed()) {
      const bb = svg.select(".content").node().getBBox();
      const pad = 14;
      vb = [bb.x - pad, bb.y - pad, bb.width + 2 * pad, bb.height + 2 * pad];
    }
    node.setAttribute("viewBox", vb.join(" "));
    const bg = node.querySelector(".bg");
    if (S.set.bg === "none" && S.set.fmt !== "jpg") bg.remove();
    else { bg.setAttribute("x", vb[0]); bg.setAttribute("y", vb[1]); bg.setAttribute("width", vb[2]); bg.setAttribute("height", vb[3]); }
    const wcm = +S.set.widthCm || 16;
    const hcm = (wcm * vb[3]) / vb[2];
    if (forRaster) { node.setAttribute("width", forRaster.w); node.setAttribute("height", forRaster.h); }
    else { node.setAttribute("width", wcm + "cm"); node.setAttribute("height", hcm.toFixed(3) + "cm"); }
    node.removeAttribute("style");
    node.querySelectorAll("[class]").forEach((n) => n.removeAttribute("class"));
    const F = window.VNMAP_FONTS;
    if (F) {
      const style = document.createElementNS(SVGNS, "style");
      style.textContent = `@font-face{font-family:"NotoSans";font-weight:400;src:url(data:font/ttf;base64,${F.regular});}@font-face{font-family:"NotoSans";font-weight:700;src:url(data:font/ttf;base64,${F.bold});}`;
      node.insertBefore(style, node.firstChild);
    }
    return { str: new XMLSerializer().serializeToString(node), vb, wcm, hcm, node };
  }
  function pxSize() {
    const wcm = +S.set.widthCm || 16;
    const dpi = +S.set.dpi || 300;
    const V = visRect();
    let vb = [0, 0, V.w, V.h];
    if (S.set.tight && !zoomed() && !svg.select(".content").empty()) { const bb = svg.select(".content").node().getBBox(); vb = [0, 0, bb.width + 28, bb.height + 28]; }
    // browsers cannot draw arbitrarily large canvases: above about 120 million pixels or
    // 16,384 px a side, lower the DPI just enough (the printed size in cm stays the same)
    const hcm = (wcm * vb[3]) / vb[2];
    const MAXA = 120e6, MAXS = 16384;
    const fit = Math.floor(Math.min(MAXS / (Math.max(wcm, hcm) / 2.54), Math.sqrt(MAXA / ((wcm / 2.54) * (hcm / 2.54)))));
    const eff = Math.min(dpi, fit);
    const w = Math.round((wcm / 2.54) * eff);
    return { w, h: Math.round((w * vb[3]) / vb[2]), wcm, hcm, dpi: eff, capped: eff < dpi };
  }
  function updatePxInfo() {
    const p = pxSize();
    const vec = S.set.fmt === "svg" || S.set.fmt === "pdf";
    $("pxInfo").textContent = `${t("pxInfo")}: ${p.wcm} × ${p.hcm.toFixed(1)} cm` + (vec ? " (vector)" : ` · ${p.w} × ${p.h} px @ ${p.dpi} DPI` + (p.capped ? ` (${t("dpiCapped")})` : ""));
  }
  function saveBlob(blob, name) {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = name;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 2000);
  }
  // CRC32 for PNG chunks
  const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
  function crc32(u8) { let c = 0xffffffff; for (let i = 0; i < u8.length; i++) c = CRC[(c ^ u8[i]) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; }
  async function withDpi(blob, dpi, type) {
    const u8 = new Uint8Array(await blob.arrayBuffer());
    if (type === "png") {
      const ppm = Math.round(dpi / 0.0254);
      const chunk = new Uint8Array(21);
      const dv = new DataView(chunk.buffer);
      dv.setUint32(0, 9); chunk.set([0x70, 0x48, 0x59, 0x73], 4); dv.setUint32(8, ppm); dv.setUint32(12, ppm); chunk[16] = 1;
      dv.setUint32(17, crc32(chunk.subarray(4, 17)));
      const at = 8 + 25; // after signature + IHDR
      const out = new Uint8Array(u8.length + 21);
      out.set(u8.subarray(0, at)); out.set(chunk, at); out.set(u8.subarray(at), at + 21);
      return new Blob([out], { type: "image/png" });
    }
    if (type === "jpg" && u8[2] === 0xff && u8[3] === 0xe0 && String.fromCharCode(...u8.subarray(6, 10)) === "JFIF") {
      u8[13] = 1; u8[14] = dpi >> 8; u8[15] = dpi & 255; u8[16] = dpi >> 8; u8[17] = dpi & 255;
      return new Blob([u8], { type: "image/jpeg" });
    }
    return blob;
  }
  async function download() {
    const btn = $("downloadBtn");
    btn.disabled = true; $("quickDownload").disabled = true;
    const prevSel = S.sel; select(null);
    try {
      const fmt = S.set.fmt;
      const name = (S.set.fileName || "vietnam-map").replace(/[\\/:*?"<>|]+/g, "_");
      if (fmt === "svg") {
        const { str } = exportSvgString();
        saveBlob(new Blob(['<?xml version="1.0" encoding="UTF-8"?>\n' + str], { type: "image/svg+xml" }), name + ".svg");
      } else if (fmt === "pdf") {
        await loadScript("vendor/jspdf.umd.min.js");
        await loadScript("vendor/svg2pdf.umd.min.js");
        const { node, wcm, hcm } = exportSvgString();
        const wmm = wcm * 10, hmm = hcm * 10;
        const { jsPDF } = window.jspdf;
        const doc = new jsPDF({ unit: "mm", format: [wmm, hmm], orientation: wmm > hmm ? "l" : "p", compress: true });
        const F = window.VNMAP_FONTS;
        doc.addFileToVFS("NotoSans-Regular.ttf", F.regular); doc.addFont("NotoSans-Regular.ttf", "NotoSans", "normal");
        doc.addFileToVFS("NotoSans-Bold.ttf", F.bold); doc.addFont("NotoSans-Bold.ttf", "NotoSans", "bold");
        node.querySelector("style")?.remove();
        node.querySelectorAll("[font-family]").forEach((n) => n.setAttribute("font-family", "NotoSans"));
        // svg2pdf applies text stroke widths in points instead of user units; compensate
        node.querySelectorAll("text[stroke]").forEach((n) => n.setAttribute("stroke-width", (+n.getAttribute("stroke-width") * 72) / 25.4 * (wmm / (+node.getAttribute("viewBox").split(" ")[2])) ));
        const holder = document.createElement("div");
        holder.style.cssText = "position:fixed;left:-99999px;top:0;width:10px;height:10px;overflow:hidden";
        holder.appendChild(node);
        document.body.appendChild(holder);
        try { await doc.svg(node, { x: 0, y: 0, width: wmm, height: hmm }); } finally { holder.remove(); }
        doc.save(name + ".pdf");
      } else {
        const p = pxSize();
        const { str } = exportSvgString({ w: p.w, h: p.h });
        const img = new Image();
        const url = URL.createObjectURL(new Blob([str], { type: "image/svg+xml;charset=utf-8" }));
        await new Promise((res, rej) => { img.onload = res; img.onerror = () => rej(new Error("render")); img.src = url; });
        const cv = document.createElement("canvas");
        cv.width = p.w; cv.height = p.h;
        const ctx = cv.getContext("2d");
        if (fmt === "jpg") { ctx.fillStyle = TH().bg; ctx.fillRect(0, 0, p.w, p.h); }
        ctx.drawImage(img, 0, 0, p.w, p.h);
        URL.revokeObjectURL(url);
        const mime = fmt === "jpg" ? "image/jpeg" : "image/png";
        let blob = await new Promise((res) => cv.toBlob(res, mime, 0.95));
        if (!blob) throw new Error(t("dpiTooBig"));
        blob = await withDpi(blob, p.dpi, fmt);
        saveBlob(blob, `${name}.${fmt}`);
      }
    } catch (e) {
      console.error(e);
      alert("Export failed: " + e.message);
    } finally {
      btn.disabled = false; $("quickDownload").disabled = false;
      select(prevSel, true);
    }
  }

  // ---------------------------------------------------------------- UI wiring
  function applyI18n() {
    document.documentElement.lang = S.ui;
    document.querySelectorAll("[data-i18n]").forEach((el) => { el.textContent = t(el.dataset.i18n); });
    document.querySelectorAll("[data-i18n-ph]").forEach((el) => { el.placeholder = t(el.dataset.i18nPh); });
    document.querySelectorAll("[data-i18n-title]").forEach((el) => { el.title = t(el.dataset.i18nTitle); });
    document.querySelectorAll(".rbtn").forEach((el) => { const sp = el.querySelector("span[data-i18n]"); if (sp) el.title = t(sp.dataset.i18n); });
    d3.selectAll("#uiLang button").classed("on", function () { return this.dataset.v === S.ui; });
    const has63 = !!LAYERS["63"];
    const b63 = document.querySelector('#levelSeg button[data-v="63"]');
    b63.disabled = !has63;
    b63.title = has63 ? "" : t("level63Missing");
    $("note").placeholder = tm("noteDefault");
  }
  function buildPalettes() {
    const box = $("palettes");
    box.innerHTML = "";
    const groups = S.set.theme === "dark" ? ["darkSeq", "darkDiv", "seq", "div", "cat"] : ["seq", "div", "cat", "darkSeq", "darkDiv"];
    for (const grp of groups) for (const id of PALETTES[grp]) {
      const cols = grp === "cat" ? d3["scheme" + id].slice(0, 6) : CUSTOM[id] ? d3.quantize(interpOf(id), 6) : (d3["scheme" + id] && d3["scheme" + id][6]) || d3.quantize(d3["interpolate" + id], 6);
      const el = document.createElement("div");
      el.className = "pal" + (S.set.palette === id ? " on" : "") + (grp.startsWith("dark") ? " dk" : "");
      el.title = id;
      el.innerHTML = `<div class="sw">${cols.map((c) => `<i style="background:${c}"></i>`).join("")}</div><small>${id}</small>`;
      el.onclick = () => { S.set.palette = id; box.querySelectorAll(".pal").forEach((p) => p.classList.toggle("on", p.title === id)); changed(); };
      box.appendChild(el);
    }
  }
  function changed() { saveSettings(); render(); }

  const BIND = [
    ["reverse", "reverse", "check"], ["fillStyle", "fill"], ["method", "method"], ["k", "k", "num"], ["custom", "custom"],
    ["noDataColor", "noDataColor"], ["noDataHatch", "noDataHatch", "check"], ["islandsInherit", "islandsInherit", "check"],
    ["showCommunes", "showCommunes", "check"], ["borderColor", "borderColor"], ["borderWidth", "borderWidth", "num"], ["outlineColor", "outlineColor"], ["outlineWidth", "outlineWidth", "num"],
    ["mapLang", "mapLang"], ["labelMode", "labelMode"], ["labelSize", "labelSize", "num"], ["labelColor", "labelColor"],
    ["decimals", "decimals", "num"], ["unit", "unit"], ["halo", "halo", "check"], ["leader", "leader", "check"],
    ["title", "title"], ["subtitle", "subtitle"], ["legendTitle", "legendTitle"], ["note", "note"],
    ["showLegend", "showLegend", "check"], ["legendSize", "legendSize", "num"], ["titleSize", "titleSize", "num"],
    ["sizeColor", "sizeColor"], ["sizeMax", "sizeMax", "num"],
    ["insetConnect", "insetConnect", "check"], ["insetHideMain", "insetHideMain", "check"], ["insetColor", "insetColor"],
    ["widthCm", "widthCm", "num"], ["dpi", "dpi", "num"], ["bg", "bg"], ["crop", "tight", "check"], ["fileName", "fileName"],
  ];
  const DATA_BIND = [["provKind", "provKind"], ["valType", "valType"], ["dupMethod", "dupMethod"], ["crossMethod", "crossMethod"], ["sizeCross", "sizeCross"]];
  function wire() {
    for (const [id, key, kind] of [...BIND, ...DATA_BIND]) {
      const el = $(id);
      const v = S.set[key];
      if (kind === "check") el.checked = !!v;
      else if (key === "note") el.value = v == null ? tm("noteDefault") : v;
      else el.value = v;
      const isData = DATA_BIND.some((b) => b[0] === id);
      el.addEventListener(el.tagName === "SELECT" || kind === "check" || el.type === "color" ? "change" : "input", () => {
        S.set[key] = kind === "check" ? el.checked : kind === "num" ? +el.value : el.value;
        if (id === "method") $("customRow").hidden = el.value !== "custom";
        if (id === "mapLang" && S.set.note != null && (S.set.note === I18N.vi.noteDefault || S.set.note === I18N.en.noteDefault)) {
          S.set.note = tm("noteDefault"); $("note").value = S.set.note;
        }
        saveSettings();
        if (isData) compute(); else render();
      });
    }
    $("customRow").hidden = S.set.method !== "custom";
    d3.selectAll("#fmtSeg button").classed("on", function () { return this.dataset.v === S.set.fmt; })
      .on("click", function () { S.set.fmt = this.dataset.v; d3.selectAll("#fmtSeg button").classed("on", function () { return this.dataset.v === S.set.fmt; }); saveSettings(); updatePxInfo(); });
    d3.selectAll("#levelSeg button").on("click", function () { if (!this.disabled) setLevel(this.dataset.v); });
    d3.selectAll("#uiLang button").on("click", function () { setUiLang(this.dataset.v); });
    d3.selectAll("#typeSeg button").on("click", function () { setType(this.dataset.v); if (this.dataset.v !== "paste") $("file").click(); });
    $("pickBtn").onclick = () => $("file").click();
    $("file").onchange = (e) => { const f = e.target.files[0]; if (f) readFile(f); e.target.value = ""; };
    const drop = $("drop");
    ["dragenter", "dragover"].forEach((ev) => drop.addEventListener(ev, (e) => { e.preventDefault(); drop.classList.add("over"); }));
    ["dragleave", "drop"].forEach((ev) => drop.addEventListener(ev, (e) => { e.preventDefault(); drop.classList.remove("over"); }));
    drop.addEventListener("drop", (e) => { const f = e.dataTransfer.files[0]; if (f) readFile(f); });
    $("pasteBtn").onclick = () => { const tx = $("pasteArea").value; if (tx.trim()) setTable({ ...parseDelimited(tx), name: t("typePaste") }); };
    $("tplBtn").onclick = downloadTemplate;
    $("demoBtn").onclick = demoData;
    $("sheetSel").onchange = (e) => setTable(sheetTable(e.target.value));
    ["provCol", "valCol", "filterVal", "sizeCol"].forEach((id) => $(id).addEventListener("change", () => {
      syncNames();
      compute();
    }));
    [["valName", "valCol"], ["sizeName", "sizeCol"]].forEach(([inp, sel]) => $(inp).addEventListener("input", () => {
      const c = S.table && S.table.columns[+$(sel).value];
      if (c == null) return;
      S.set.names[c] = $(inp).value;
      if (inp === "valName" && !S.set.legendTitle) $("legendTitle").placeholder = $(inp).value;
      saveSettings(); render();
    }));
    $("filterCol").addEventListener("change", () => { fillFilterValues(); compute(); });
    $("selScale").addEventListener("input", (e) => { if (!S.sel) return; off(S.sel, keyScope(S.sel)).s = +e.target.value; saveSettings(); render(); });
    $("selHide").onclick = () => { if (!S.sel) return; off(S.sel, keyScope(S.sel)).h = true; select(null); changed(); };
    $("selReset").onclick = () => { if (!S.sel) return; delete S.set.offsets[keyScope(S.sel)][S.sel]; changed(); select(S.sel); };
    $("resetAll").onclick = () => { S.set.offsets = {}; select(null); changed(); };
    $("downloadBtn").onclick = download;
    syncThemeBtn();
    $("theme").addEventListener("click", () => setTheme(S.set.theme === "dark" ? "light" : "dark"));
    $("insetDraw").onclick = () => setDrawing(!S.drawing);
    $("quickDownload").onclick = download;
    document.querySelectorAll(".rbtn[data-tab]").forEach((b) => { b.onclick = () => showTab(b.dataset.tab, true); });
    document.querySelectorAll("[data-close]").forEach((b) => { b.onclick = () => closeSide(b.dataset.close); });
    $("railExpand").onclick = () => document.querySelectorAll(".rail").forEach((r) => r.classList.toggle("wide"));
    setupZoom();
    document.querySelectorAll("[data-preset]").forEach((b) => {
      b.onclick = () => { const P = PRESETS[b.dataset.preset]; addInset(P.b, "@" + P.cap); };
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && S.drawing) { setDrawing(false); return; }
      if (!S.sel || /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) return;
      const step = e.shiftKey ? 10 : 1;
      const m = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[e.key];
      if (e.key === "Escape") { select(null); return; }
      if (!m) return;
      e.preventDefault();
      const o = off(S.sel, keyScope(S.sel));
      o.dx += m[0]; o.dy += m[1];
      saveSettings(); render();
    });
  }
  // ---------------------------------------------------------------- tabs
  // Map Viewer-style chrome: a rail of icons on each side opens one panel on that side
  const openTabs = { left: null, right: null };
  const sideOf = (tab) => document.querySelector(`.pane[data-tab="${tab}"]`).closest(".side").id.replace("side-", "");
  const isOpen = (tab) => Object.values(openTabs).includes(tab);
  function showTab(tab, toggle) {
    const side = sideOf(tab);
    if (toggle && openTabs[side] === tab) return closeSide(side);
    openTabs[side] = tab;
    // on narrow screens only one panel floats over the map at a time
    if (matchMedia("(max-width: 900px)").matches) closeSide(side === "left" ? "right" : "left", true);
    $("side-" + side).hidden = false;
    document.querySelectorAll(`#side-${side} .pane`).forEach((p) => p.classList.toggle("on", p.dataset.tab === tab));
    syncRails();
  }
  function closeSide(side, quiet) {
    openTabs[side] = null;
    $("side-" + side).hidden = true;
    if (!quiet) syncRails();
  }
  function syncRails() {
    document.querySelectorAll(".rbtn[data-tab]").forEach((b) => b.classList.toggle("on", isOpen(b.dataset.tab)));
  }

  // map zoom and pan like a web map: the map is re-projected, so lines and labels keep
  // their size and the download shows exactly the current view
  let zoomer, raf = 0;
  const scheduleRender = () => { if (!raf) raf = requestAnimationFrame(() => { raf = 0; render(); }); };
  new ResizeObserver(() => { if (proj && layer(S.level)) { scheduleRender(); updatePxInfo(); } }).observe(document.getElementById("mapWrap"));
  function setupZoom() {
    zoomer = d3.zoom().scaleExtent([1, 16]).extent([[0, 0], [W, H]]).translateExtent([[0, 0], [W, H]])
      .filter((e) => !S.drawing && e.type !== "dblclick" && (e.type === "wheel" || (!e.button && !(e.target.closest && e.target.closest(".movable")))))
      .on("start", (e) => { if (e.sourceEvent && e.sourceEvent.type === "mousedown") $("map").classList.add("panning"); })
      .on("zoom", (e) => { S.view = e.transform; scheduleRender(); })
      .on("end", () => $("map").classList.remove("panning"));
    svg.call(zoomer).on("dblclick.zoom", null);
    $("snipBtn").onclick = () => setDrawing(!S.drawing);
    $("zoomIn").onclick = () => svg.transition().duration(300).call(zoomer.scaleBy, 1.6);
    $("zoomOut").onclick = () => svg.transition().duration(300).call(zoomer.scaleBy, 1 / 1.6);
    $("zoomHome").onclick = () => svg.transition().duration(350).call(zoomer.transform, d3.zoomIdentity);
    $("zoomFull").onclick = () => {
      if (document.fullscreenElement) document.exitFullscreen();
      else document.documentElement.requestFullscreen?.().catch(() => {});
    };
  }
  // switching style also resets the colours that only make sense on one background
  // one button on the right bar: shows the moon on a light map, the sun on a dark one
  function syncThemeBtn() {
    const b = $("theme"), dark = S.set.theme === "dark";
    b.querySelector(".ic-moon").style.display = dark ? "none" : "";
    b.querySelector(".ic-sun").style.display = dark ? "" : "none";
    const tip = t(dark ? "themeToLight" : "themeToDark");
    b.title = tip; b.setAttribute("aria-label", tip); b.querySelector("span").textContent = tip;
  }
  function setTheme(th) {
    S.set.theme = th === "dark" ? "dark" : "light";
    Object.assign(S.set, THEME_DEFAULTS[S.set.theme]);
    for (const [id, key, kind] of BIND) {
      if (!(key in THEME_DEFAULTS[S.set.theme])) continue;
      if (kind === "check") $(id).checked = !!S.set[key]; else $(id).value = S.set[key];
    }
    syncThemeBtn();
    document.body.classList.toggle("dark-map", S.set.theme === "dark");
    buildPalettes();
    changed();
  }
  function setUiLang(lang) {
    if (lang !== "vi" && lang !== "en") return;
    S.ui = lang;
    setTimeout(syncThemeBtn);
    const oldDefault = I18N[S.set.mapLang].noteDefault;
    if (S.set.mapLang !== S.ui) {
      S.set.mapLang = S.ui; $("mapLang").value = S.ui;
      if (S.set.note == null || S.set.note === oldDefault) { S.set.note = tm("noteDefault"); $("note").value = S.set.note; }
    }
    applyI18n(); saveSettings();
    if (S.demo) demoData(); // demo column names and note follow the language
    else if (S.table) compute(); else render();
  }
  function setLevel(lv) {
    if (!LAYERS[lv]) return;
    S.level = lv;
    S.sel = null;
    $("selBox").hidden = true;
    d3.selectAll("#levelSeg button").classed("on", function () { return this.dataset.v === lv; });
    if (S.table) compute(); else render();
  }

  // ---------------------------------------------------------------- boot
  // ---------------------------------------------------------------- first-visit tour
  // a short walk through the controls: the target is cut out of a dim overlay and a card
  // beside it says what it does; Esc or "Skip" ends it, the ? button on the left bar replays it
  const TOUR = [
    { sel: '.rbtn[data-tab="data"]', tab: "data", k: "tour1" },
    { sel: "#drop", tab: "data", k: "tour2" },
    { sel: "#provCol", tab: "data", k: "tour3", wide: "#valName" },
    { sel: "#sizeCol", tab: "data", k: "tour4" },
    { sel: "#levelSeg", k: "tour5" },
    { sel: '.rbtn[data-tab="colors"]', tab: "colors", k: "tour6" },
    { sel: "#map", k: "tour7", pad: -40 },
    { sel: "#snipBtn", k: "tour8" },
    { sel: "#zoomHome", k: "tour9", wide: "#zoomOut" },
    { sel: "#theme", k: "tour10" },
    { sel: "#quickDownload", k: "tour11" },
  ];
  let tourEl = null;
  function endTour() {
    if (!tourEl) return;
    tourEl.remove(); tourEl = null;
    document.removeEventListener("keydown", tourKey, true);
    window.removeEventListener("resize", tourPlace);
    try { localStorage.setItem(STORE + ":tour", "1"); } catch (e) { /* ignore */ }
  }
  function tourKey(e) {
    if (e.key === "Escape") { e.stopPropagation(); endTour(); }
    else if (e.key === "ArrowRight" || e.key === "Enter") tourGo(tourEl.i + 1);
    else if (e.key === "ArrowLeft") tourGo(tourEl.i - 1);
  }
  function tourPlace() {
    if (!tourEl) return;
    const st = TOUR[tourEl.i];
    const a = document.querySelector(st.sel);
    if (!a || !a.getClientRects().length) return;
    const r = a.getBoundingClientRect();
    const b = st.wide && document.querySelector(st.wide) ? document.querySelector(st.wide).getBoundingClientRect() : r;
    const pad = st.pad != null ? st.pad : 4;
    const x0 = Math.min(r.left, b.left) - pad, y0 = Math.min(r.top, b.top) - pad;
    const x1 = Math.max(r.right, b.right) + pad, y1 = Math.max(r.bottom, b.bottom) + pad;
    const hole = tourEl.querySelector(".tour-hole");
    Object.assign(hole.style, { left: x0 + "px", top: y0 + "px", width: x1 - x0 + "px", height: y1 - y0 + "px" });
    const card = tourEl.querySelector(".tour-card");
    const cw = card.offsetWidth, ch = card.offsetHeight, gap = 12, vw = innerWidth, vh = innerHeight;
    // prefer the side with the most room: right, left, below, above, then inside
    let x, y;
    if (vw - x1 > cw + gap * 2) { x = x1 + gap; y = y0; }
    else if (x0 > cw + gap * 2) { x = x0 - gap - cw; y = y0; }
    else if (vh - y1 > ch + gap * 2) { x = x0; y = y1 + gap; }
    else if (y0 > ch + gap * 2) { x = x0; y = y0 - gap - ch; }
    else { x = (x0 + x1 - cw) / 2; y = (y0 + y1 - ch) / 2; }
    card.style.left = Math.max(8, Math.min(vw - cw - 8, x)) + "px";
    card.style.top = Math.max(8, Math.min(vh - ch - 8, y)) + "px";
  }
  function tourGo(i) {
    if (!tourEl) return;
    if (i >= TOUR.length) { endTour(); return; }
    if (i < 0) return;
    tourEl.i = i;
    const st = TOUR[i];
    if (st.tab && !isOpen(st.tab)) showTab(st.tab);
    const target = document.querySelector(st.sel);
    if (target && target.scrollIntoView) target.scrollIntoView({ block: "nearest" });
    const [title, body] = t(st.k).split("|");
    const card = tourEl.querySelector(".tour-card");
    card.querySelector(".tour-step").textContent = `${i + 1} / ${TOUR.length}`;
    card.querySelector("h3").textContent = title;
    card.querySelector("p").textContent = body || "";
    card.querySelector(".tour-prev").disabled = i === 0;
    card.querySelector(".tour-next").textContent = i === TOUR.length - 1 ? t("tourDone") : t("tourNext");
    requestAnimationFrame(tourPlace);
  }
  function startTour() {
    endTour();
    tourEl = document.createElement("div");
    tourEl.className = "tour";
    tourEl.innerHTML = `<div class="tour-hole"></div><div class="tour-card" role="dialog" aria-live="polite">
      <div class="tour-step"></div><h3></h3><p></p>
      <div class="tour-actions"><button type="button" class="tour-skip">${esc(t("tourSkip"))}</button><span></span>
      <button type="button" class="ghost sm tour-prev">${esc(t("tourPrev"))}</button><button type="button" class="primary sm tour-next"></button></div></div>`;
    document.body.appendChild(tourEl);
    tourEl.querySelector(".tour-skip").onclick = endTour;
    tourEl.querySelector(".tour-prev").onclick = () => tourGo(tourEl.i - 1);
    tourEl.querySelector(".tour-next").onclick = () => tourGo(tourEl.i + 1);
    document.addEventListener("keydown", tourKey, true);
    window.addEventListener("resize", tourPlace);
    tourGo(0);
  }

  async function boot() {
    loadSettings();
    const q = new URLSearchParams(location.search);
    if (q.get("embed") === "1" || window.self !== window.top) document.body.classList.add("embed");
    S.ui = q.get("lang") === "en" ? "en" : q.get("lang") === "vi" ? "vi" : (navigator.language || "vi").startsWith("vi") ? "vi" : S.set.mapLang || "vi";
    if (q.get("lang")) S.set.mapLang = S.ui;
    if (q.get("level") && LAYERS[q.get("level")]) S.level = q.get("level");
    await installFonts();
    setupProjection();
    applyI18n();
    buildPalettes();
    wire();
    setType("csv");
    const narrow = matchMedia("(max-width: 900px)").matches;
    if (q.get("tab")) showTab(q.get("tab"));
    else if (!narrow) { showTab("data"); if (innerWidth >= 1300) showTab("colors"); }
    document.body.classList.toggle("dark-map", S.set.theme === "dark");
    $("openFull").href = location.pathname + "?lang=" + S.ui;
    setLevel(S.level);
    if (q.get("demo") !== "0") demoData();
    $("tourBtn").onclick = () => startTour();
    let seen = false;
    try { seen = localStorage.getItem(STORE + ":tour") === "1"; } catch (e) { /* ignore */ }
    if (q.get("tour") === "1" || (!seen && !navigator.webdriver && q.get("tour") !== "0" && !document.body.classList.contains("embed"))) setTimeout(startTour, 600);
    // when embedded in a same-origin page with its own EN/VI switch, follow it
    try {
      const pd = window.parent !== window && window.parent.document;
      if (pd) {
        if (!q.get("lang") && /^(vi|en)$/.test(pd.documentElement.lang)) setUiLang(pd.documentElement.lang);
        pd.addEventListener("langchange", (e) => setUiLang(e.detail));
      }
    } catch (e) { /* cross-origin parent: ignore */ }
    // screenshot helpers: ?sel=KEY selects a label, ?open=section ids to expand
    if (q.get("sel")) select(q.get("sel"));
  }
  boot();
})();
