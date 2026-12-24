/* ---------- Drawing pages: grids, balloons, lettering. Units are points (72 to the inch) ---------- */

var TRIMS = {
  us: { name: "US comic, 6.625 \u00d7 10.25 in", w: 477, h: 738, mx: 22.5, my: 45 },
  digest: { name: "Digest, 5.5 \u00d7 8.5 in", w: 396, h: 612, mx: 22.5, my: 36 },
  manga: { name: "Small book, 5 \u00d7 7.5 in", w: 360, h: 540, mx: 22.5, my: 34 },
  mag: { name: "Magazine, 8.5 \u00d7 11 in", w: 612, h: 792, mx: 36, my: 45 }
};

function readFont(b64) {
  var bin = atob(b64), u = new Uint8Array(bin.length), i;
  for (i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
  var v = new DataView(u.buffer), t = {}, n = v.getUint16(4);
  for (i = 0; i < n; i++) { var p = 12 + i * 16; t[bin.substr(p, 4)] = { o: v.getUint32(p + 8), l: v.getUint32(p + 12) }; }
  var upm = v.getUint16(t.head.o + 18), nh = v.getUint16(t.hhea.o + 34), ng = v.getUint16(t.maxp.o + 4), adv = [];
  for (i = 0; i < ng; i++) adv.push(v.getUint16(t.hmtx.o + 4 * Math.min(i, nh - 1)));
  var cm = {}, c = t.cmap.o, cn = v.getUint16(c + 2);
  for (i = 0; i < cn; i++) {
    var s = c + v.getUint32(c + 4 + i * 8 + 4);
    if (v.getUint16(s) !== 4) continue;
    var sc = v.getUint16(s + 6) / 2, e = s + 14, st = e + sc * 2 + 2, dl = st + sc * 2, ro = dl + sc * 2;
    for (var k = 0; k < sc; k++) {
      var a = v.getUint16(st + k * 2), z = v.getUint16(e + k * 2), d = v.getUint16(dl + k * 2), r = v.getUint16(ro + k * 2);
      for (var ch = a; ch <= z && ch < 0xffff; ch++) {
        var g = r ? v.getUint16(ro + k * 2 + r + (ch - a) * 2) : ch;
        if (g || !r) g = (g + d) & 0xffff;
        if (g) cm[ch] = g;
      }
    }
    break;
  }
  return {
    bytes: u, upm: upm, adv: adv, cmap: cm,
    bbox: [v.getInt16(t.head.o + 36), v.getInt16(t.head.o + 38), v.getInt16(t.head.o + 40), v.getInt16(t.head.o + 42)],
    asc: v.getInt16(t.hhea.o + 4), desc: v.getInt16(t.hhea.o + 6)
  };
}

function makeMeasure(fonts) {
  return function (text, size, which) {
    var w = 0, first = fonts[which || "main"];
    for (var ch of text) {
      var c = ch.codePointAt(0), f = first.cmap[c] ? first : fonts.main.cmap[c] ? fonts.main : fonts.ext.cmap[c] ? fonts.ext : null;
      w += f ? f.adv[f.cmap[c]] / f.upm : 0.62;
    }
    return w * size;
  };
}

function gridFor(n) {
  return n <= 1 ? [1] : ({ 2: [1, 1], 3: [1, 1, 1], 4: [2, 2], 5: [2, 1, 2], 6: [2, 2, 2], 7: [2, 3, 2], 8: [2, 2, 2, 2], 9: [3, 3, 3], 10: [3, 2, 2, 3], 11: [3, 3, 2, 3], 12: [3, 3, 3, 3] })[n] ||
    Array.from({ length: Math.ceil(n / 4) }, function (_, i) { return Math.min(4, n - i * 4); });
}
function gridForSpread(n) {
  if (n <= 1) return [1];
  if (n <= 3) return n === 2 ? [1, 1] : [1, 2];
  var rows = [], r = Math.min(3, Math.ceil(n / 4)), left = n;
  for (; r > 0; r--) { var k = Math.floor(left / r); rows.push(k); left -= k; }
  return rows;
}
function readRows(s, n) {
  var r = (s || "").match(/\d+/g);
  if (!r) return null;
  r = r.map(Number);
  return r.length <= 8 && r.every(function (x) { return x > 0 && x <= 6; }) && r.reduce(function (a, b) { return a + b; }, 0) === n ? r : null;
}

function wrap(text, size, maxw, measure, which) {
  var lines = [], cur = "";
  text.split(" ").forEach(function (w) {
    while (measure(w, size, which) > maxw && w.length > 1) { // a word longer than the balloon
      var k = w.length - 1;
      while (k > 1 && measure(w.slice(0, k) + "-", size, which) > maxw) k--;
      if (cur) { lines.push(cur); cur = ""; }
      lines.push(w.slice(0, k) + "-"); w = w.slice(k);
    }
    var t = cur ? cur + " " + w : w;
    if (cur && measure(t, size, which) > maxw) { lines.push(cur); cur = w; } else cur = t;
  });
  if (cur) lines.push(cur);
  return lines;
}

function shapeText(it, size, maxw, squeeze, opt) {
  var m = opt.measure, sfx = it.k === "sfx", fs = sfx ? size * 2.6 : size, which = sfx ? "sfx" : "main";
  var text = opt.caps || sfx ? it.text.toUpperCase() : it.text;
  var px = it.k === "caption" ? 4 : it.k === "balloon" ? 0.95 * size : 0, py = it.k === "caption" ? 3 : it.k === "balloon" ? 0.68 * size : 1;
  var avail = maxw - 2 * px, lh = fs * (sfx ? 1.0 : 1.1);
  if (sfx && opt.big) { fs = Math.max(fs, Math.min(opt.big, avail * 0.94 / m(text, 1, which))); lh = fs; }
  if (sfx) while (fs > size && wrap(text, fs, avail, m, which).length > 1) { fs *= 0.92; lh = fs; }
  var full = m(text, fs, which) || size, longest = Math.max.apply(null, text.split(" ").map(function (w) { return m(w, fs, which); }));
  // Aim for the usual lozenge: about twice as wide as it is tall
  var ideal = Math.sqrt(full * lh * 2.1 * squeeze), w = Math.min(avail, Math.max(ideal, Math.min(full, size * 6), Math.min(longest, avail)) + 0.01);
  var lines = wrap(text, fs, w, m, which), lo = Math.min(longest, avail), hi = w;
  for (var k = 0; k < 9 && lines.length > 1; k++) { var mid = (lo + hi) / 2; if (wrap(text, fs, mid, m, which).length <= lines.length) hi = mid; else lo = mid; }
  lines = wrap(text, fs, hi + 0.01, m, which);
  var tw = Math.max.apply(null, lines.map(function (l) { return m(l, fs, which); }).concat([size]));
  var bare = it.k !== "balloon" && (/^(sfx|floating text)$/i.test(it.who) || !!cueOf(it.who + ":", opt.own)), label = bare ? it.mod : it.who + (it.mod ? " (" + it.mod + ")" : "");
  label = label.trim();
  var ls = Math.max(3.6, size * 0.6), lab = label ? ls + (it.k === "balloon" ? 3.2 : 1.6) : 0;
  return { k: it.k, w: Math.max(tw + 2 * px, label ? m(label, ls) + 2 : 0), bw: tw + 2 * px, h: lines.length * lh + 2 * py + lab, bh: lines.length * lh + 2 * py, lines: lines, fs: fs, lh: lh, px: px, py: py, label: label, ls: ls, which: which, linked: it.linked, who: it.who, mod: it.mod || "" };
}

function pack(items, size, W, opt, squeeze, frac) {
  var gx = 5, gy = 3, rows = [], row = null;
  items.forEach(function (it) {
    var s = shapeText(it, size, it.k === "sfx" ? W : W * frac, squeeze, opt);
    if (row && row.w + gx + s.w <= W && s.k !== "sfx" && !row.solo) { row.b.push(s); row.w += gx + s.w; row.h = Math.max(row.h, s.h); }
    else { row = { b: [s], w: s.w, h: s.h, solo: s.k === "sfx" }; rows.push(row); }
  });
  var h = rows.reduce(function (a, r) { return a + r.h; }, 0) + gy * Math.max(0, rows.length - 1);
  return { rows: rows, h: h, gy: gy };
}

// On a panel that fills the page, a sound or a title can be as big as it likes, if everything else still fits
function letterPanel(q, r, opt) {
  if (r.h > 400 && r.w > 280 && q.items.some(function (it) { return it.k === "sfx"; })) {
    var big = letterIn(q, r, Object.assign({}, opt, { big: r.h * 0.28 }));
    if (big.fits) return big;
  }
  return letterIn(q, r, opt);
}
function letterIn(q, r, opt) {
  var items = q.items.filter(function (it) { return it.k !== "desc" && it.text; });
  if (!items.length) return { boxes: [], size: opt.size, fits: true, cover: 0 };
  var pad = 5, W = r.w - 2 * pad, H = r.h - 2 * pad, size = opt.size, best = null;
  var tries = [[1, 0.62], [1, 0.78], [1.5, 0.8], [1.6, 0.94], [2.4, 0.94], [3.2, 1]];
  for (; ;) {
    best = null;
    for (var k = 0; k < tries.length; k++) {
      var p = pack(items, size, W, opt, tries[k][0], tries[k][1]);
      if (p.h <= H) { best = p; break; }
    }
    if (best || size <= 2) break;
    size = Math.max(2, size - 0.25);
  }
  if (!best) best = pack(items, size, W, opt, 3.2, 1);
  var sides = {}, next = 0, y = r.y + pad, boxes = [], area = 0;
  var slack = Math.max(0, H - best.h), extra = best.rows.length > 1 ? Math.min(12, slack / (best.rows.length)) : 0;
  best.rows.forEach(function (row, ri) {
    var free = W - row.w, x = r.x + pad, gap = row.b.length > 1 ? Math.min(40, free / (row.b.length - 1)) : 0;
    row.b.forEach(function (b, bi) {
      if (b.k === "balloon" && sides[b.who] === undefined) sides[b.who] = next++ % 2;
      var bx = x;
      if (row.b.length === 1) bx = b.k === "sfx" ? r.x + pad + (W - b.w) / 2 : b.k === "balloon" && sides[b.who] ? r.x + pad + free * 0.92 : r.x + pad + (b.k === "balloon" ? free * 0.08 : 0);
      b.x = bx; b.y = y; x += b.w + 5 + gap; boxes.push(b); area += b.bw * b.bh;
    });
    y += row.h + best.gy + extra;
  });
  if (!opt.figures && best.rows.length && best.rows[best.rows.length - 1].solo && best.rows.length > 1) { var last = best.rows[best.rows.length - 1]; last.b[0].y = r.y + r.h - pad - last.h; }
  return { boxes: boxes, size: size, fits: size >= opt.size - 0.01, cover: area / (r.w * r.h) };
}

// A panel that crosses the fold is lettered on either side of it, never in the middle
function letterAcross(q, r, fold, opt) {
  var it = q.items.filter(function (x) { return x.k !== "desc" && x.text; }), n = it.length, best = null, order = [];
  var L = { x: r.x, y: r.y, w: fold - 6 - r.x, h: r.h }, R = { x: fold + 6, y: r.y, w: r.x + r.w - fold - 6, h: r.h };
  for (var k = 0; k <= n; k++) order.push(k);
  order.sort(function (a, b) { return Math.abs(a - n / 2 - 0.1) - Math.abs(b - n / 2 - 0.1); });
  order.some(function (k) {
    var a = letterPanel({ items: it.slice(0, k) }, L, opt), b = letterPanel({ items: it.slice(k) }, R, opt), size = Math.min(a.size, b.size);
    if (!best || size > best.size) best = { boxes: a.boxes.concat(b.boxes), size: size, fits: a.fits && b.fits, cover: (a.cover * L.w + b.cover * R.w) / r.w };
    return best.fits;
  });
  return best;
}

// opt: {trim, size, caps, notes, measure, rows(page) -> string}
function layPage(page, opt) {
  var T = TRIMS[opt.trim], two = page.span >= 2, W = two ? T.w * 2 : T.w, H = T.h, gut = 9;
  var n = page.panels.length, rows = readRows(opt.rows, n) || (two ? gridForSpread(n) : gridFor(n));
  var fx = T.mx, fy = T.my, fw = W - 2 * T.mx, fh = H - 2 * T.my, ph = (fh - gut * (rows.length - 1)) / rows.length, out = [], k = 0;
  rows.forEach(function (c, ri) {
    var pw = (fw - gut * (c - 1)) / c;
    for (var j = 0; j < c; j++) {
      var q = page.panels[k++], r = { x: fx + j * (pw + gut), y: fy + ri * (ph + gut), w: pw, h: ph };
      out.push({ q: q, r: r, fold: two && r.x < T.w && r.x + r.w > T.w ? T.w : 0, letter: two && r.x < T.w - 20 && r.x + r.w > T.w + 20 ? letterAcross(q, r, T.w, opt) : letterPanel(q, r, opt) });
    }
  });
  if (opt.cast) out.forEach(function (c) {
    c.letter.boxes.forEach(function (b) {
      b.color = "#1b1f27"; b.sw = 0.6;
      if (b.k !== "balloon" || !b.who) return;
      var w = whoIs(b.who, b.mod), p = pairOf(w.key); b.keys = p && p.every(function (k) { return opt.cast[k]; }) ? p : [w.key];
      if (opt.figures && opt.cast[b.keys[0]]) { b.color = opt.cast[b.keys[0]].color; b.sw = 0.9; }
    });
    c.stand = opt.figures ? standFigures(c, opt) : { figs: [], away: [] };
  });
  return { w: W, h: H, panels: out, rows: rows, page: page };
}

/* A page becomes a short list of shapes, used for both the screen and the printed copy */
function drawPage(lay, opt) {
  var d = [], late = [], P = lay.page, T = TRIMS[opt.trim];
  lay.panels.forEach(function (c, i) {
    var r = c.r;
    d.push({ t: "rect", x: r.x, y: r.y, w: r.w, h: r.h, fill: "#fff", stroke: "#1b1f27", sw: 1.1, panel: i });
    if (opt.notes && c.q.desc) {
      var fs = 5.4, lines = wrap(c.q.desc, fs, r.w - 12, opt.measure), low = r.y + 5;
      c.letter.boxes.forEach(function (b) { if (b.k !== "sfx") low = Math.max(low, b.y + b.h + 2); });
      var room = Math.floor((r.y + r.h - 5 - low) / (fs * 1.2));
      if (c.stand && c.stand.figs.length) room = Math.min(room, 3);
      if (room < lines.length && room > 0) { lines = lines.slice(0, room); lines[room - 1] = lines[room - 1].replace(/\W*\s?\S*$/, "") + "\u2026"; }
      if (room > 0) lines.forEach(function (l, k) { d.push({ t: "text", x: r.x + 6, y: r.y + r.h - 6 - (lines.length - 1 - k) * fs * 1.2, s: l, fs: fs, f: "main", fill: "#5e93ad" }); });
    }
    var figs = c.stand ? c.stand.figs : [], bx0 = c.letter.boxes;
    figs.forEach(function (f) {
      figureShapes(f.kind, f.x, f.foot, f.h, f.color).forEach(function (s) { d.push(s); });
      d.push({ t: "text", x: f.tx, y: f.foot + f.fs * 1.15, s: f.name, fs: f.fs, f: "main", fill: f.color, mid: 1 });
    });
    c.letter.boxes.forEach(function (b, bi) {
      var bx = b.x + (b.w - b.bw) / 2, cx = b.x + b.w / 2, off = 0;
      if (b.k === "caption") {
        if (b.label) { d.push({ t: "text", x: bx, y: b.y + b.ls * 0.85, s: b.label, fs: b.ls, f: "main", fill: "#7a8089" }); off = b.h - b.bh; }
        d.push({ t: "rect", x: bx, y: b.y + off, w: b.bw, h: b.bh, fill: "#fff", stroke: "#1b1f27", sw: 0.6 });
      } else if (b.k === "balloon") {
        var col = b.color || "#1b1f27", sw = b.sw || 0.6, others = bx0.filter(function (o) { return o !== b; }), nx = bx0[bi + 1], extra = [], label = b.label, tail = null, lx = cx;
        var fig = figs.filter(function (f) { return b.keys && b.keys.indexOf(f.key) >= 0; });
        // joined to the next balloon: a neck between them, and only the last one gets the tail
        var joined = nx && nx.linked && nx.k === "balloon" && neck(b, nx, bx0.filter(function (o) { return o !== b && o !== nx; }));
        if (joined) { label = ""; }
        else if (fig.length) {
          fig.forEach(function (f, fi) { var t = tailTo(b, f.x, f.foot - f.h, others, 4, 44); if (t) { extra.push(t); if (!fi) tail = t; } });
          label = /^(cont|link|join)/i.test(b.mod) ? "" : b.mod;
          if (!tail) label = b.label; else if (label) label = "(" + label + ")";
          if (tail && label) { var lw = measureHalf(label, b.ls, opt); var toR = bx + b.bw - tail.at >= tail.at - bx; lx = tail.at + (toR ? 5 + lw : -5 - lw); if (lx + lw > r.x + r.w - 2) lx = tail.at - 5 - lw; if (lx - lw < r.x + 2) lx = tail.at + 5 + lw; }
        } else if (opt.figures && c.stand && b.keys && c.stand.away.indexOf(b.keys[0]) >= 0) {
          var goR = r.x + r.w - (bx + b.bw) < bx - r.x, ty = b.y + b.bh * 0.55, a1 = tailTo(b, goR ? r.x + r.w : r.x, ty, others, 0.5), a2 = a1 && a1.full ? null : tailTo(b, goR ? r.x : r.x + r.w, ty, others, 0.5);
          tail = a1 && a1.full ? a1 : a2 && a2.full ? a2 : null; if (tail) extra.push(tail);
        }
        d.push({ t: "balloon", x: bx, y: b.y, w: b.bw, h: b.bh, r: Math.min(b.bh / 2, b.fs * 1.7), tail: extra.length || joined ? 0 : 3.2, fill: "#fff", stroke: col, sw: sw });
        extra.forEach(function (t) { d.push(t); });
        if (joined) late.push(joined);
        if (label) d.push({ t: "text", x: lx, y: b.y + b.h - b.ls * 0.12, s: label, fs: b.ls, f: "main", fill: col === "#1b1f27" ? "#7a8089" : col, mid: 1 });
      } else if (b.label) d.push({ t: "text", x: cx, y: b.y + b.h - b.ls * 0.15, s: b.label, fs: b.ls, f: "main", fill: "#7a8089", mid: 1 });
      b.lines.forEach(function (l, k) {
        var capH = b.which === "sfx" ? 0.72 : 0.67;
        d.push({ t: "text", x: b.k === "caption" ? bx + b.px : cx, y: b.y + off + b.py + k * b.lh + b.lh / 2 + b.fs * capH / 2, s: l, fs: b.fs, f: b.which, fill: "#0d1016", mid: b.k !== "caption" });
      });
    });
    late.splice(0).forEach(function (n) { n.forEach(function (s) { d.push(s); }); });
  });
  var nY = lay.h - T.my * 0.42;
  if (P.span >= 2) {
    d.push({ t: "text", x: T.mx, y: nY, s: String(P.at), fs: 7, f: "main", fill: "#7a8089" });
    d.push({ t: "text", x: lay.w - T.mx, y: nY, s: String(P.at + 1), fs: 7, f: "main", fill: "#7a8089", end: 1 });
  } else {
    var left = onTurn(P.at, opt.startLeft);
    d.push({ t: "text", x: left ? T.mx : lay.w - T.mx, y: nY, s: String(P.at), fs: 7, f: "main", fill: "#7a8089", end: !left });
  }
  return d;
}

function measureHalf(s, fs, opt) { return opt.measure(s, fs) / 2 + 1; }
function pathData(c) { return c.map(function (q) { return q[0] + q.slice(1).map(f2).join(" "); }).join(""); }
function balloonPath(b) {
  var x = b.x, y = b.y, w = b.w, h = b.h, r = Math.min(b.r, w / 2, h / 2), c = r * 0.45, cx = x + w / 2, t = Math.min(3, w / 5);
  return [["M", x + r, y], ["L", x + w - r, y], ["C", x + w - c, y, x + w, y + c, x + w, y + r], ["L", x + w, y + h - r],
    ["C", x + w, y + h - c, x + w - c, y + h, x + w - r, y + h], ["L", Math.min(cx + t, x + w - r), y + h], ["L", cx, y + h + b.tail], ["L", Math.max(cx - t, x + r), y + h], ["L", x + r, y + h],
    ["C", x + c, y + h, x, y + h - c, x, y + h - r], ["L", x, y + r], ["C", x, y + c, x + c, y, x + r, y], ["Z"]];
}

function esc(s) { return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;"); }
function f2(n) { return Math.round(n * 100) / 100; }
var FAMILY = { main: "DBMain, DBExt, 'Chalkboard SE', 'Comic Sans MS', sans-serif", sfx: "DBSfx, DBMain, DBExt, 'Chalkboard SE', sans-serif" };
function toSvg(d) {
  return d.map(function (s) {
    if (s.t === "rect") return '<rect x="' + f2(s.x) + '" y="' + f2(s.y) + '" width="' + f2(s.w) + '" height="' + f2(s.h) + '" fill="' + s.fill + '" stroke="' + s.stroke + '" stroke-width="' + s.sw + '"' + (s.panel !== undefined ? ' class="pn" data-p="' + s.panel + '"' : "") + "/>";
    if (s.t === "path") return '<path d="' + pathData(s.c) + '" fill="' + (s.fill || "none") + '" stroke="' + (s.stroke || "none") + '" stroke-width="' + f2(s.sw) + '" stroke-linecap="round" stroke-linejoin="round"/>';
    if (s.t === "balloon") return '<path d="' + balloonPath(s).map(function (c) { return c[0] + c.slice(1).map(f2).join(" "); }).join("") + '" fill="' + s.fill + '" stroke="' + s.stroke + '" stroke-width="' + s.sw + '"/>';
    // every letter is placed by hand, so spacing on screen matches the printed copy
    var w = MEASURE(s.s, s.fs, s.f), x = s.mid ? s.x - w / 2 : s.end ? s.x - w : s.x, xs = [];
    for (var ch of s.s) { xs.push(f2(x)); if (ch.length > 1) xs.push(f2(x)); x += MEASURE(ch, s.fs, s.f); }
    return '<text x="' + xs.join(" ") + '" y="' + f2(s.y) + '" font-size="' + f2(s.fs) + '" font-family="' + FAMILY[s.f] + '" fill="' + s.fill + '" xml:space="preserve">' + esc(s.s) + "</text>";
  }).join("");
}

/* Physical pages: a two-page spread takes two places */
function slotsOf(book) {
  var out = [];
  book.pages.forEach(function (p, i) { for (var k = 0; k < p.span; k++) out.push({ pi: i, half: p.span === 1 ? -1 : k, at: p.at + k }); });
  return out;
}
function spreadsOf(book, startLeft) {
  var s = slotsOf(book), out = [];
  s.forEach(function (x) {
    if (onTurn(x.at, startLeft)) out.push([x, null]);
    else if (out.length && out[out.length - 1][1] === null && out[out.length - 1][0]) out[out.length - 1][1] = x;
    else out.push([null, x]);
  });
  return out;
}
