/* ---------- Characters: who is in a panel, and the stick figures that stand for them ---------- */

var PALETTE = ["#1f6fb5", "#c33b1a", "#2b7d3c", "#8a3fa0", "#9a5a08", "#0f7a7e", "#bf2a6c", "#4a4fc0", "#5d6414", "#7a4a2b", "#3d6b8f", "#a01f2e"];
var AWAY_MOD = /\b(off|off[- ]?(panel|screen|camera|page)|o\.?p\.?|o\.?s\.?|o\.?c\.?|v\.?o\.?|voice[- ]?over|radio|phone|comms?|comlink|intercom|speakers?|tv|television|broadcast|earpiece|headset|walkie|recording)(?![a-z])/i;
var AWAY_NAME = /^(.+?)(?:\s*[,\-\u2013\u2014/]\s*|\s+)(?:(?:over|on|via|through|from)\s+(?:the\s+|a\s+)?(?:comms?|comlink|radio|phone|intercom|speakers?|tv|television|earpiece|headset|walkie|loudspeaker|recording|off)\b.*|v\.?o\.?|o\.[ps]\.?|off(?:[- ]?(?:panel|screen|camera|page))?|voice[- ]?over)$/i;

function whoIs(name, mod) { // ODA, ODA(OFF) and ODA OVER COMMS are one person
  var m = AWAY_NAME.exec(name), base = (m ? m[1] : name).replace(/\s+/g, " ").trim();
  return { key: base.toUpperCase(), name: base, away: (!!m || AWAY_MOD.test(mod || "")) && !/\b(on|into|to|holding)\s+(the\s+|a\s+)?(phone|radio|tv|walkie|headset)/i.test(m ? name : mod || "") };
}
function castOfBook(book) {
  var out = [], seen = {};
  book.pages.forEach(function (p) { p.panels.forEach(function (q) { q.items.forEach(function (it) {
    if (it.k !== "balloon" || !it.who || it.who === "?") return;
    var w = whoIs(it.who, it.mod); if (!seen[w.key]) { seen[w.key] = 1; out.push(w); }
  }); }); });
  // "ODA AND PELL" is two people when both are known
  return out.filter(function (w) { var p = pairOf(w.key); return !(p && p.every(function (k) { return seen[k]; })); });
}
function pairOf(key) { var p = key.split(/\s*(?:\/|&|\+|,|\bAND\b)\s*/).filter(Boolean); return p.length > 1 ? p : null; }
function nextColor(cast) {
  var n = {}; Object.keys(cast).forEach(function (k) { n[cast[k].color] = (n[cast[k].color] || 0) + 1; });
  return PALETTE.slice().sort(function (a, b) { return (n[a] || 0) - (n[b] || 0) || PALETTE.indexOf(a) - PALETTE.indexOf(b); })[0];
}
function growCast(cast, people) { people.forEach(function (w) { if (!cast[w.key]) cast[w.key] = { name: w.name, kind: "n", color: nextColor(cast) }; }); return cast; }

// Who stands in this panel. ed: {add: [], out: [], put: []}, the writer's own changes
function peopleIn(q, cast, ed) {
  ed = ed || {}; var out = [], away = [], seen = {};
  q.items.forEach(function (it) {
    if (it.k !== "balloon" || !it.who || it.who === "?") return;
    var w = whoIs(it.who, it.mod), p = pairOf(w.key), keys = p && p.every(function (k) { return cast[k]; }) ? p : [w.key];
    keys.forEach(function (k) {
      if (!cast[k]) return;
      var gone = (ed.out || []).indexOf(k) >= 0 || w.away && (ed.put || []).indexOf(k) < 0;
      if (seen[k]) { if (!gone && seen[k] === "away") { away = away.filter(function (x) { return x !== k; }); out.push(k); seen[k] = "in"; } return; }
      seen[k] = gone ? "away" : "in"; (gone ? away : out).push(k);
    });
  });
  (ed.add || []).forEach(function (k) { if (cast[k] && seen[k] !== "in") { out.push(k); seen[k] = "in"; away = away.filter(function (x) { return x !== k; }); } });
  return { here: out, away: away };
}

function circle(x, y, r) { var k = r * 0.5523; return [["M", x + r, y], ["C", x + r, y + k, x + k, y + r, x, y + r], ["C", x - k, y + r, x - r, y + k, x - r, y], ["C", x - r, y - k, x - k, y - r, x, y - r], ["C", x + k, y - r, x + r, y - k, x + r, y], ["Z"]]; }
// A figure h points tall with its feet at (x, y)
function figureShapes(kind, x, y, h, color) {
  var X = function (v) { return x + v * h; }, Y = function (v) { return y - v * h; }, sw = Math.max(0.7, h * 0.03), d = [];
  function line(p, fill) { var c = p.map(function (q, i) { return [i ? "L" : "M", X(q[0]), Y(q[1])]; }); if (fill !== undefined) c.push(["Z"]); d.push({ t: "path", c: c, fill: fill || null, stroke: color, sw: sw }); }
  var r = 0.12, hy = 0.87;
  if (kind === "f") {
    d.push({ t: "path", c: [["M", X(-0.15), Y(0.7)], ["C", X(-0.165), Y(0.86), X(-0.16), Y(1.02), X(0), Y(1.02)], ["C", X(0.16), Y(1.02), X(0.165), Y(0.86), X(0.15), Y(0.7)], ["Z"]], fill: color, stroke: color, sw: sw * 0.5 });
    line([[-0.07, 0.36], [-0.08, 0]]); line([[0.07, 0.36], [0.08, 0]]);
    line([[0, 0.7], [-0.21, 0.46]]); line([[0, 0.7], [0.21, 0.46]]);
    line([[0, 0.75], [0.17, 0.34], [-0.17, 0.34]], "#fff");
    d.push({ t: "path", c: circle(X(0), Y(0.855), 0.112 * h), fill: "#fff", stroke: color, sw: sw });
  } else {
    if (kind === "m") {
      line([[0, 0.42], [-0.11, 0]]); line([[0, 0.42], [0.11, 0]]);
      line([[-0.15, 0.7], [-0.21, 0.42]]); line([[0.15, 0.7], [0.21, 0.42]]);
      line([[-0.15, 0.71], [0.15, 0.71], [0.05, 0.38], [-0.05, 0.38]], "#fff");
    } else {
      line([[0, 0.75], [0, 0.4]]); line([[-0.12, 0], [0, 0.4], [0.12, 0]]); line([[-0.2, 0.46], [0, 0.67], [0.2, 0.46]]);
    }
    d.push({ t: "path", c: circle(X(0), Y(hy), r * h), fill: "#fff", stroke: color, sw: sw });
    if (kind === "m") d.push({ t: "path", c: [["M", X(-0.125), Y(hy + 0.02)], ["C", X(-0.13), Y(hy + 0.17), X(0.13), Y(hy + 0.17), X(0.125), Y(hy + 0.02)], ["C", X(0.06), Y(hy + 0.075), X(-0.06), Y(hy + 0.075), X(-0.125), Y(hy + 0.02)], ["Z"]], fill: color, stroke: color, sw: sw * 0.5 });
  }
  return d;
}

// Stands the figures under the lettering. The lettering never moves or shrinks for them.
function standFigures(c, opt) {
  var r = c.r, ppl = opt.people(c.q), n = ppl.here.length, boxes = c.letter.boxes, res = { figs: [], away: ppl.away };
  if (!n) return res;
  var noteH = opt.notes && c.q.desc ? Math.min(3, wrap(c.q.desc, 5.4, r.w - 12, opt.measure).length) * 6.5 + 2 : 0;
  var ls = 6, foot = r.y + r.h - 5 - noteH - ls * 1.35, W = r.w - 12, cap = boxes.some(function (b) { return b.k === "sfx" && b.bh > 60; }) ? 80 : Math.min(r.h * 0.5, 200); // next to giant lettering, people are small
  var list = ppl.here.map(function (k, i) {
    var mine = boxes.filter(function (b) { return b.k === "balloon" && b.keys && b.keys.indexOf(k) >= 0; });
    var want = mine.length ? mine[0].x + mine[0].w / 2 + (mine[0].y - r.y) / 1000 : null; // the first to speak stands first
    return { key: k, want: want, i: i };
  });
  // left to right in the order their balloons sit; silent people take the ends
  var said = list.filter(function (f) { return f.want !== null; }).sort(function (a, b) { return a.want - b.want || a.i - b.i; });
  list.filter(function (f) { return f.want === null; }).forEach(function (f, i) { if (i % 2) said.unshift(f); else said.push(f); });
  list = said;
  var slot = W / n, names = list.map(function (f) { return opt.measure(opt.cast[f.key].name, ls); }), side = Math.min(cap * 0.24, slot / 2);
  list.forEach(function (f, i) {
    var even = r.x + 6 + slot * (i + 0.5);
    f.x = f.want === null ? even : even + Math.max(-slot * 0.22, Math.min(slot * 0.22, f.want - even));
    if (c.fold && Math.abs(f.x - c.fold) < side + 6) f.x = c.fold + (f.x < c.fold ? -1 : 1) * (side + 6);
  });
  function room(x, hw) { // height free above the feet at x
    var low = r.y + 4;
    boxes.forEach(function (b) { if (b.x < x + hw && b.x + b.w > x - hw) low = Math.max(low, b.y + b.h + (b.k === "balloon" ? 5 : 3)); });
    return foot - low;
  }
  list.forEach(function (f) {
    var best = 0, bx = f.x;
    [0, -0.12, 0.12, -0.24, 0.24].forEach(function (s) { // step aside to stand next to a long speech rather than under it
      var x = Math.max(r.x + 8, Math.min(r.x + r.w - 8, f.x + s * slot)), h = Math.min(cap, slot / 0.46), edge = function () { return Math.max(r.x + 3 + h * 0.23, Math.min(r.x + r.w - 3 - h * 0.23, x)); };
      for (var k = 0; k < 6; k++) h = Math.min(h, room(edge(), Math.max(4, h * 0.22)));
      x = edge();
      if (h > best * 1.25 + 1) { best = h; bx = x; }
    });
    f.x = bx; f.h = best;
  });
  // never let two figures stand on each other
  list.forEach(function (f, i) { var g = list[i + 1]; if (!g) return; var gap = Math.max(4, g.x - f.x), need = 0.21 * (f.h + g.h); if (need > gap) { f.h *= gap / need; g.h *= gap / need; } });
  var tall = list.filter(function (f) { return f.h >= 20; }), common = tall.length ? Math.min.apply(null, tall.map(function (f) { return f.h; })) : 0;
  list.forEach(function (f, i) {
    if (f.h < 20) { res.squeezed = (res.squeezed || []).concat(f.key); return; } // no room: the name under the balloon does the job
    var p = opt.cast[f.key], h = Math.min(f.h, Math.max(common, f.h * 0.6)), nm = p.name, fs = ls;
    while (opt.measure(nm, fs) > slot - 1 && fs > 3.4) fs -= 0.2;
    if (opt.measure(nm, fs) > slot - 1) { while (nm.length > 2 && opt.measure(nm + "\u2026", fs) > slot - 1) nm = nm.slice(0, -1); nm += "\u2026"; }
    var half = opt.measure(nm, fs) / 2, tx = Math.max(r.x + 3 + half, Math.min(r.x + r.w - 3 - half, f.x));
    res.figs.push({ key: f.key, x: f.x, foot: foot, h: h, kind: p.kind, color: p.color, name: nm, fs: fs, tx: tx });
  });
  return res;
}

function hits(b, x, y) { return x > b.x - 1 && x < b.x + b.w + 1 && y > b.y - 1 && y < b.y + b.h + 1; }
// A tail from balloon b towards (tx, ty), stopping before it touches any other lettering
function tailTo(b, tx, ty, others, gap, most) {
  var bx = b.x + (b.w - b.bw) / 2, B = { l: bx, r: bx + b.bw, t: b.y, b: b.y + b.bh }, cx = (B.l + B.r) / 2, cy = (B.t + B.b) / 2, sx, sy, nx = 0, ny = 0;
  var hw = Math.min(3, b.bh / 4, b.bw / 5), cr = Math.min(b.bh / 2, b.fs * 1.7, b.bw / 2) * 0.6 + hw;
  if (ty > B.b + 3) { sx = Math.max(B.l + cr, Math.min(B.r - cr, cx + (tx - cx) * 0.45)); if (B.r - B.l < 2 * cr) sx = cx; sy = B.b - 0.5; nx = 1; }
  else { sx = tx < cx ? B.l + 0.5 : B.r - 0.5; sy = cy; ny = 1; }
  var dx = tx - sx, dy = ty - sy, len = Math.sqrt(dx * dx + dy * dy) || 1, reach = Math.max(0, len - gap), t = reach = most ? Math.min(most, reach) : reach;
  for (var s = 1; s <= reach; s += 1) if (others.some(function (o) { return hits(o, sx + dx / len * s, sy + dy / len * s); })) { t = s - 2; break; }
  if (t < 3) return null;
  return { t: "path", open: true, c: [["M", sx - nx * hw, sy - ny * hw], ["L", sx + dx / len * t, sy + dy / len * t], ["L", sx + nx * hw, sy + ny * hw]], fill: "#fff", stroke: b.color, sw: b.sw, at: sx, full: t === reach };
}
// The neck between two joined balloons
function neck(a, b, others) {
  var A = { l: a.x + (a.w - a.bw) / 2, w: a.bw, t: a.y, h: a.bh }, B = { l: b.x + (b.w - b.bw) / 2, w: b.bw, t: b.y, h: b.bh }, k = 3, c;
  if (B.t >= A.t + A.h - 1) {
    var lo = Math.max(A.l, B.l), hi = Math.min(A.l + A.w, B.l + B.w), xa, xb;
    if (hi - lo > 16) xa = xb = (lo + hi) / 2; else { xa = B.l > A.l ? A.l + A.w - 14 : A.l + 14; xb = B.l > A.l ? B.l + 14 : B.l + B.w - 14; }
    c = [[xa - k, A.t + A.h - 0.6], [xb - k, B.t + 0.6], [xb + k, B.t + 0.6], [xa + k, A.t + A.h - 0.6]];
  } else {
    var right = B.l > A.l, x1 = right ? A.l + A.w - 0.6 : A.l + 0.6, x2 = right ? B.l + 0.6 : B.l + B.w - 0.6, ya = A.t + A.h / 2, yb = Math.min(B.t + B.h / 2, B.t + B.h - 6);
    c = [[x1, ya - k], [x2, yb - k], [x2, yb + k], [x1, ya + k]];
  }
  for (var s = 0; s <= 1; s += 0.1) { var px = (c[0][0] + c[3][0]) / 2 * (1 - s) + (c[1][0] + c[2][0]) / 2 * s, py = (c[0][1] + c[3][1]) / 2 * (1 - s) + (c[1][1] + c[2][1]) / 2 * s; if (others.some(function (o) { return hits(o, px, py); })) return null; }
  return [{ t: "path", c: [["M"].concat(c[0]), ["L"].concat(c[1]), ["L"].concat(c[2]), ["L"].concat(c[3]), ["Z"]], fill: "#fff", stroke: null, sw: 0 },
    { t: "path", c: [["M"].concat(c[0]), ["L"].concat(c[1])], fill: null, stroke: b.color, sw: b.sw }, { t: "path", c: [["M"].concat(c[3]), ["L"].concat(c[2])], fill: null, stroke: b.color, sw: b.sw }];
}
