/* ---------- Following each panel from one version of the script to the next ---------- */

function bag(t) {
  var b = {}, n = 0;
  (t.toLowerCase().match(/[\p{L}\p{N}'\u2019]+/gu) || []).forEach(function (w) { b[w] = (b[w] || 0) + 1; n++; });
  return { b: b, n: n };
}
function likeness(a, b) {
  if (!a.n || !b.n) return 0;
  var s = 0, k;
  for (k in a.b) if (Object.prototype.hasOwnProperty.call(b.b, k)) s += Math.min(a.b[k], b.b[k]);
  return 2 * s / (a.n + b.n);
}
function norm(t) { return t.toLowerCase().replace(/\s+/g, " ").trim(); }

// Returns an array: for each new panel, the index of the old panel it came from, or -1
function matchPanels(oldP, newP) {
  var O = oldP.length, N = newP.length, from = new Array(N).fill(-1), used = new Array(O).fill(false);
  function take(o, n) { from[n] = o; used[o] = true; }
  var a = 0, i;
  // unchanged start and end
  while (a < O && a < N && norm(oldP[a].text) === norm(newP[a].text)) { take(a, a); a++; }
  var z = 0;
  while (z < O - a && z < N - a && norm(oldP[O - 1 - z].text) === norm(newP[N - 1 - z].text)) { take(O - 1 - z, N - 1 - z); z++; }
  // same words elsewhere, wherever the page went
  var where = {};
  oldP.forEach(function (p, o) { if (!used[o] && norm(p.text)) (where["$" + norm(p.text)] = where["$" + norm(p.text)] || []).push(o); });
  for (i = 0; i < N; i++) if (from[i] < 0 && norm(newP[i].text)) {
    var l = where["$" + norm(newP[i].text)];
    if (l && l.length === 1 && newP.filter(function (q) { return norm(q.text) === norm(newP[i].text); }).length === 1) { take(l[0], i); l.length = 0; }
  }
  // repeated panels ("Same.") go by their neighbours, reworded ones by likeness
  var ob = oldP.map(function (p) { return bag(p.text); }), nb = newP.map(function (p) { return bag(p.text); });
  function near(o, n) {
    var s = 0;
    if (n > 0 && o > 0 && from[n - 1] === o - 1) s += 0.12;
    if (n < N - 1 && o < O - 1 && from[n + 1] === o + 1) s += 0.12;
    return s;
  }
  for (var round = 0; round < 3; round++) {
    var pairs = [];
    for (i = 0; i < N; i++) if (from[i] < 0) for (var o = 0; o < O; o++) if (!used[o]) {
      var s = norm(oldP[o].text) === norm(newP[i].text) ? 1 : likeness(ob[o], nb[i]);
      if (!ob[o].n && !nb[i].n) s = 0.45;
      if (s >= 0.45) pairs.push([s + near(o, i) - Math.min(0.1, Math.abs(o - i) / 1000), o, i]);
    }
    pairs.sort(function (x, y) { return y[0] - x[0]; });
    var got = 0;
    pairs.forEach(function (p) { if (!used[p[1]] && from[p[2]] < 0 && p[0] >= 0.5) { take(p[1], p[2]); got++; } });
    if (!got) break;
  }
  // a rewritten panel that still sits between the same two neighbours
  for (i = 0; i < N; i++) if (from[i] < 0) {
    var lo = i === 0 ? -1 : from[i - 1], hi = i === N - 1 ? O : from[i + 1];
    if ((i === 0 || lo >= 0) && (i === N - 1 || hi >= 0) && hi - lo === 2 && !used[lo + 1]) take(lo + 1, i);
  }
  return from;
}

function flatPanels(book) {
  var out = [];
  book.pages.forEach(function (p, pi) { p.panels.forEach(function (q, qi) { out.push({ page: pi, panel: qi, text: q.text, q: q, p: p }); }); });
  return out;
}

// memo: {panels:[{id,text}], next, marks:[{id,text,label,at,turn}], rows:{firstPanelId: "2-1-2"}}
function carryOver(memo, book) {
  var flat = flatPanels(book), from = matchPanels(memo.panels, flat), taken = {};
  flat.forEach(function (f, i) {
    f.id = from[i] >= 0 ? memo.panels[from[i]].id : null;
    f.changed = from[i] < 0 || norm(memo.panels[from[i]].text) !== norm(f.text);
    if (f.id !== null) taken[f.id] = 1;
  });
  // a marked panel that was cut and has come back
  memo.marks.forEach(function (m) {
    if (taken[m.id]) return;
    var mb = bag(m.text), best = null, bs = 0.6;
    flat.forEach(function (f) { if (f.id === null) { var s = norm(f.text) === norm(m.text) ? 1 : likeness(mb, bag(f.text)); if (s >= bs) { bs = s + 1e-6; best = f; } } });
    if (best) { best.id = m.id; taken[m.id] = 1; }
  });
  flat.forEach(function (f) { if (f.id === null) f.id = memo.next++; f.q.id = f.id; });
  memo.panels = flat.map(function (f) { return { id: f.id, text: f.text }; });
  return flat;
}

function onTurn(at, startLeft) { var left = startLeft ? at % 2 === 1 : at % 2 === 0; return left; }

// Works out where each reveal is now, and what changed since the last look
function checkMarks(memo, flat, book, startLeft) {
  var news = [];
  memo.marks.forEach(function (m) {
    var f = flat.filter(function (x) { return x.id === m.id; })[0], was = { at: m.at, turn: m.turn, lost: m.lost };
    if (!f) { m.lost = true; if (!was.lost) news.push({ m: m, kind: "lost", from: was.at }); return; }
    m.lost = false; m.text = f.text;
    m.at = f.p.at; m.panel = f.panel + 1; m.opening = f.p.at === 1 && !startLeft;
    m.turn = onTurn(f.p.at, startLeft);
    if (was.turn && !m.turn) news.push({ m: m, kind: "off", from: was.at });
    else if (!was.turn && m.turn && was.at !== undefined && !was.lost) news.push({ m: m, kind: "on", from: was.at });
  });
  return news;
}
