/* Minimal Stata .dta reader (formats 113-115 = Stata 8-12, 117-119 = Stata 13-18).
 * Returns { columns: [names], rows: [[...]], labels: {varname: {value: label}} }.
 * Numeric variables with value labels are returned as their labels when
 * useLabels is true, so a province code stored as 1..96 with labels "Hà Nội"... comes
 * back as names. Missing values become null. Runs entirely in the browser. */
(function () {
  "use strict";

  function readDta(buffer, useLabels) {
    const u8 = new Uint8Array(buffer);
    const head = new TextDecoder("latin1").decode(u8.subarray(0, 64));
    if (head.startsWith("<stata_dta>")) return readNew(u8, useLabels);
    return readOld(u8, useLabels);
  }

  // ---------- helpers ----------
  function cstr(u8, start, len, dec) {
    let end = start;
    const stop = start + len;
    while (end < stop && u8[end] !== 0) end++;
    return dec.decode(u8.subarray(start, end));
  }
  function isMissing(type, v) {
    switch (type) {
      case "byte": return v > 100;
      case "int": return v > 32740;
      case "long": return v > 2147483620;
      case "float": return !(v <= 1.701e38) ;
      case "double": return !(v <= 8.988e307);
    }
    return false;
  }
  function readNum(dv, off, type, le) {
    switch (type) {
      case "byte": return dv.getInt8(off);
      case "int": return dv.getInt16(off, le);
      case "long": return dv.getInt32(off, le);
      case "float": return dv.getFloat32(off, le);
      case "double": return dv.getFloat64(off, le);
    }
  }
  const SIZE = { byte: 1, int: 2, long: 4, float: 4, double: 8 };

  function readValueLabelTable(dv, u8, p, le, dec) {
    const n = dv.getInt32(p, le);
    const txtlen = dv.getInt32(p + 4, le);
    const offs = [], vals = [];
    for (let i = 0; i < n; i++) offs.push(dv.getInt32(p + 8 + 4 * i, le));
    for (let i = 0; i < n; i++) vals.push(dv.getInt32(p + 8 + 4 * n + 4 * i, le));
    const txt = p + 8 + 8 * n;
    const map = {};
    for (let i = 0; i < n; i++) map[vals[i]] = cstr(u8, txt + offs[i], txtlen - offs[i], dec);
    return map;
  }

  function finish(names, types, lblnames, rows, vlabels, useLabels, varlbls) {
    const labels = {};
    names.forEach((nm, j) => {
      const ln = lblnames[j];
      if (ln && vlabels[ln]) labels[nm] = vlabels[ln];
    });
    if (useLabels) {
      names.forEach((nm, j) => {
        const map = labels[nm];
        if (!map) return;
        for (const r of rows) if (r[j] != null && map[r[j]] != null) r[j] = map[r[j]];
      });
    }
    const varLabels = {};
    names.forEach((nm, j) => { if (varlbls && varlbls[j]) varLabels[nm] = varlbls[j]; });
    return { columns: names, rows, labels, varLabels };
  }

  // ---------- Stata 13+ (117, 118, 119) ----------
  function readNew(u8, useLabels) {
    const lat = new TextDecoder("latin1");
    const tagAt = (tag, from) => {
      const t = new TextEncoder().encode(tag);
      outer: for (let i = from || 0; i < u8.length - t.length; i++) {
        for (let k = 0; k < t.length; k++) if (u8[i + k] !== t[k]) continue outer;
        return i;
      }
      return -1;
    };
    const relStart = tagAt("<release>") + 9;
    const release = parseInt(lat.decode(u8.subarray(relStart, relStart + 3)), 10);
    const boStart = tagAt("<byteorder>") + 11;
    const le = lat.decode(u8.subarray(boStart, boStart + 3)) === "LSF";
    const dec = release >= 118 ? new TextDecoder("utf-8") : new TextDecoder("windows-1252");
    const dv = new DataView(u8.buffer, u8.byteOffset, u8.byteLength);
    let p = tagAt("<K>") + 3;
    const K = release === 119 ? dv.getUint32(p, le) : dv.getUint16(p, le);
    p = tagAt("<N>") + 3;
    const N = release === 117 ? dv.getUint32(p, le) : Number(dv.getBigUint64(p, le));
    // map: 14 uint64 offsets
    p = tagAt("<map>") + 5;
    const map = [];
    for (let i = 0; i < 14; i++) map.push(Number(dv.getBigUint64(p + 8 * i, le)));
    // variable types
    p = map[2] + "<variable_types>".length;
    const raw = [];
    for (let j = 0; j < K; j++) raw.push(dv.getUint16(p + 2 * j, le));
    const types = raw.map((t) => {
      if (t >= 1 && t <= 2045) return { kind: "str", len: t };
      if (t === 32768) return { kind: "strL", len: 8 };
      const m = { 65526: "double", 65527: "float", 65528: "long", 65529: "int", 65530: "byte" }[t];
      return { kind: m, len: SIZE[m] };
    });
    const nameLen = release === 117 ? 33 : 129;
    p = map[3] + "<varnames>".length;
    const names = [];
    for (let j = 0; j < K; j++) names.push(cstr(u8, p + nameLen * j, nameLen, dec));
    p = map[6] + "<value_label_names>".length;
    const lblnames = [];
    for (let j = 0; j < K; j++) lblnames.push(cstr(u8, p + nameLen * j, nameLen, dec));

    // variable labels (the readable names researchers give their variables)
    const vlLen = release === 117 ? 81 : 321;
    p = map[7] + "<variable_labels>".length;
    const varlbls = [];
    for (let j = 0; j < K; j++) varlbls.push(cstr(u8, p + vlLen * j, vlLen, dec));

    // strLs
    const strls = new Map();
    p = map[10] + "<strls>".length;
    const strlEnd = map[11];
    while (p < strlEnd && lat.decode(u8.subarray(p, p + 3)) === "GSO") {
      const v = dv.getUint32(p + 3, le);
      let o, q;
      if (release === 117) { o = dv.getUint32(p + 7, le); q = p + 11; }
      else { o = Number(dv.getBigUint64(p + 7, le)); q = p + 15; }
      const t = u8[q];
      const len = dv.getUint32(q + 1, le);
      const body = u8.subarray(q + 5, q + 5 + len);
      strls.set(v + ":" + o, t === 130 ? cstr(body, 0, len, dec) : "[binary]");
      p = q + 5 + len;
    }

    // data
    const recLen = types.reduce((s, t) => s + t.len, 0);
    p = map[9] + "<data>".length;
    const rows = new Array(N);
    for (let i = 0; i < N; i++) {
      const row = new Array(K);
      let q = p + i * recLen;
      for (let j = 0; j < K; j++) {
        const t = types[j];
        if (t.kind === "str") row[j] = cstr(u8, q, t.len, dec);
        else if (t.kind === "strL") {
          let v, o;
          if (release === 117) { v = dv.getUint32(q, le); o = dv.getUint32(q + 4, le); }
          else if (release === 118) {
            v = dv.getUint16(q, le);
            o = le ? dv.getUint32(q + 2, true) + dv.getUint16(q + 6, true) * 2 ** 32
                   : dv.getUint16(q + 2, false) * 2 ** 32 + dv.getUint32(q + 4, false);
          } else {
            v = dv.getUint16(q, le) + u8[q + 2] * 65536;
            o = dv.getUint32(q + 3, le) + u8[q + 7] * 2 ** 32;
          }
          row[j] = v === 0 && o === 0 ? "" : strls.get(v + ":" + o) ?? "";
        } else {
          const x = readNum(dv, q, t.kind, le);
          row[j] = isMissing(t.kind, x) ? null : x;
        }
        q += t.len;
      }
      rows[i] = row;
    }

    // value labels
    const vlabels = {};
    p = map[11] + "<value_labels>".length;
    const vlEnd = map[12];
    while (p < vlEnd && lat.decode(u8.subarray(p, p + 5)) === "<lbl>") {
      const len = dv.getInt32(p + 5, le);
      const nm = cstr(u8, p + 9, nameLen, dec);
      const tbl = p + 9 + nameLen + 3;
      vlabels[nm] = readValueLabelTable(dv, u8, tbl, le, dec);
      p = tbl + len + "</lbl>".length;
    }
    return finish(names, types, lblnames, rows, vlabels, useLabels, varlbls);
  }

  // ---------- Stata 8-12 (113, 114, 115) ----------
  function readOld(u8, useLabels) {
    const release = u8[0];
    if (release < 113 || release > 115) throw new Error("Unsupported .dta version " + release + ". Re-save with Stata 13 or newer (saveold works too).");
    const le = u8[1] === 2;
    const dv = new DataView(u8.buffer, u8.byteOffset, u8.byteLength);
    const dec = new TextDecoder("windows-1252");
    const K = dv.getUint16(4, le);
    const N = dv.getUint32(6, le);
    let p = 10 + 81 + 18;
    const types = [];
    for (let j = 0; j < K; j++) {
      const t = u8[p + j];
      if (t <= 244) types.push({ kind: "str", len: t });
      else {
        const m = { 251: "byte", 252: "int", 253: "long", 254: "float", 255: "double" }[t];
        types.push({ kind: m, len: SIZE[m] });
      }
    }
    p += K;
    const names = [];
    for (let j = 0; j < K; j++) names.push(cstr(u8, p + 33 * j, 33, dec));
    p += 33 * K;
    p += 2 * (K + 1); // sort list
    p += (release === 113 ? 12 : 49) * K; // formats
    const lblnames = [];
    for (let j = 0; j < K; j++) lblnames.push(cstr(u8, p + 33 * j, 33, dec));
    p += 33 * K;
    const varlbls = [];
    for (let j = 0; j < K; j++) varlbls.push(cstr(u8, p + 81 * j, 81, dec));
    p += 81 * K;
    // expansion fields
    for (;;) {
      const t = u8[p];
      const len = dv.getInt32(p + 1, le);
      p += 5;
      if (t === 0 && len === 0) break;
      p += len;
    }
    const recLen = types.reduce((s, t) => s + t.len, 0);
    const rows = new Array(N);
    for (let i = 0; i < N; i++) {
      const row = new Array(K);
      let q = p + i * recLen;
      for (let j = 0; j < K; j++) {
        const t = types[j];
        if (t.kind === "str") row[j] = cstr(u8, q, t.len, dec);
        else {
          const x = readNum(dv, q, t.kind, le);
          row[j] = isMissing(t.kind, x) ? null : x;
        }
        q += t.len;
      }
      rows[i] = row;
    }
    p += N * recLen;
    const vlabels = {};
    while (p + 4 <= u8.length) {
      const len = dv.getInt32(p, le);
      if (len <= 0) break;
      const nm = cstr(u8, p + 4, 33, dec);
      const tbl = p + 4 + 33 + 3;
      vlabels[nm] = readValueLabelTable(dv, u8, tbl, le, dec);
      p = tbl + len;
    }
    return finish(names, types, lblnames, rows, vlabels, useLabels, varlbls);
  }

  window.readDta = readDta;
})();
