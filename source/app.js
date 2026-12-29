/* ---------- The window ---------- */

var $ = function (id) { return document.getElementById(id); };
var FONTS = { main: readFont(FONT64.main), sfx: readFont(FONT64.sfx), ext: readFont(FONT64.ext) };
var MEASURE = makeMeasure(FONTS);
var SET = { trim: "us", size: 7.5, caps: true, notes: false, startLeft: false, follow: true, single: false, sfxWords: "", capWords: "", rules: [], figures: true };
var STORE = "dummybook.1", DB = { set: {}, scripts: [], last: null, picks: {}, casts: {} };
var S = { script: null, src: null, book: null, flat: [], lays: [], spreads: [], at: 0, half: 0, view: "book", sel: null, news: [], left: [], onlyDoubt: false };
var canSave = true;

function loadStore() {
  try { var d = JSON.parse(localStorage.getItem(STORE) || "null"); if (d && d.scripts) { DB = d; DB.picks = DB.picks || {}; DB.casts = DB.casts || {}; } localStorage.setItem(STORE + ".t", "1"); } catch (e) { canSave = false; }
  Object.keys(SET).forEach(function (k) { if (DB.set && DB.set[k] !== undefined) SET[k] = DB.set[k]; });
}
function save() {
  DB.set = SET;
  if (S.script) { S.script.when = Date.now(); DB.last = S.script.key; }
  DB.scripts.sort(function (a, b) { return b.when - a.when; });
  for (; ;) {
    try { localStorage.setItem(STORE, JSON.stringify(DB)); canSave = true; return; }
    catch (e) {
      var old = DB.scripts.filter(function (x) { return x !== S.script && x.segments; }).pop();
      if (old) { old.segments = null; continue; }
      canSave = false; return;
    }
  }
}
function own() { var f = function (t) { return (t || "").split(",").map(function (w) { return w.trim(); }).filter(Boolean); }; return { sfx: f(SET.sfxWords), cap: f(SET.capWords), rules: SET.rules }; }
function readIn(segments, fixes) { return parseScript(segments, fixes, own()); }
function newMemo() { return { panels: [], next: 1, marks: [], rows: {}, figs: {} }; }
// The cast is shared by every issue in a project, so a character looks the same in all of them
function cast() {
  var sc = S.script, key = S.src && S.src.project ? "project:" + S.src.project : sc.castKey || sc.key;
  if (!DB.casts[key]) DB.casts[key] = sc.castKey && DB.casts[sc.castKey] ? JSON.parse(JSON.stringify(DB.casts[sc.castKey])) : {};
  sc.castKey = key; return DB.casts[key];
}
function figsOf(id) { var f = S.script.memo.figs = S.script.memo.figs || {}; return f[id] || (f[id] = { add: [], out: [], put: [] }); }
function opts(extra) { var c = S.script ? cast() : {}, fg = S.script && S.script.memo.figs || {}; return Object.assign({ figures: SET.figures, cast: c, people: function (q) { return peopleIn(q, c, fg[q.id]); }, trim: SET.trim, size: SET.size, caps: SET.caps, notes: SET.notes, startLeft: SET.startLeft, measure: MEASURE, own: own() }, extra || {}); }

/* ----- taking in a script ----- */
function findScript(key, segments) {
  var hit = DB.scripts.filter(function (x) { return key && x.key === key; })[0];
  if (hit) return hit;
  var wordy = function (p) { return countWords(p.text) > 2; }, flat = flatPanels(readIn(segments, {})).filter(wordy), best = null, bs = 0.3;
  if (!flat.length) return null;
  DB.scripts.forEach(function (x) {
    if (x.key.indexOf("sample") === 0) return;
    if (key && x.key.indexOf("live:") === 0) return; // two different projects are never merged
    var had = x.memo.panels.filter(wordy), f = matchPanels(had, flat).filter(function (n) { return n >= 0; }).length / Math.max(1, Math.min(flat.length, had.length));
    if (f > bs) { bs = f; best = x; }
  });
  return best;
}
function take(segments, src) {
  var sc = src.same && S.script ? S.script : findScript(src.key, segments), fresh = !sc || sc !== S.script;
  if (!sc) { sc = { key: src.key || "paste:" + Date.now(), name: "", memo: newMemo(), fixes: {}, when: 0 }; }
  else if (src.key && sc.key !== src.key) sc.key = src.key;
  sc.name = src.name || sc.name || "Pasted script";
  if (DB.scripts.indexOf(sc) < 0 && readIn(segments, {}).pages.length) DB.scripts.push(sc);
  sc.segments = segments;
  if (fresh) { S.ask = null; S.news = []; S.sel = null; S.at = 0; S.half = 0; }
  S.script = sc; S.src = src;
  $("empty").hidden = true; $("work").hidden = false;
  ["tabs", "bOpen", "bPrint", "bSet", "bWhatIf"].forEach(function (i) { $(i).hidden = false; });
  if (fresh && S.view !== "book") setView("book", true);
  rebuild(!fresh);
}
function rebuild(follow) {
  var sc = S.script, where = S.spreads[S.at] && slotAtView();
  S.book = readIn(sc.segments, sc.fixes);
  if (S.book.pages.length || !sc.memo.panels.length) {
    S.flat = carryOver(sc.memo, S.book);
    addNews(checkMarks(sc.memo, S.flat, S.book, SET.startLeft));
  } else S.flat = [];
  S.doubt = {}; S.book.lines.forEach(function (l) { if (l.st !== "ok" && l.page !== undefined) S.doubt[l.page + ":" + (l.panel || 0)] = 1; });
  growCast(cast(), castOfBook(S.book));
  layout();
  if (follow && SET.follow) {
    var ch = S.flat.filter(function (f) { return f.changed; })[0];
    if (ch) goPage(ch.page); else if (where) goPage(Math.min(where.pi, S.book.pages.length - 1));
  }
  S.at = Math.max(0, Math.min(S.at, S.spreads.length - 1));
  save(); render();
}
function layout() {
  var rows = S.script.memo.rows;
  S.lays = S.book.pages.map(function (p) { return layPage(p, opts({ rows: rows[p.panels[0].id] })); });
  S.spreads = spreadsOf(S.book, SET.startLeft);
}
function addNews(list) {
  list.forEach(function (n) {
    S.news = S.news.filter(function (o) { return o.m !== n.m; });
    S.news.push({ m: n.m, kind: n.kind, from: n.from });
  });
}

/* ----- reading from the Finder ----- */
function pEntries(dir) {
  return new Promise(function (ok, no) {
    var r = dir.createReader(), all = [];
    (function more() { r.readEntries(function (l) { if (!l.length) ok(all); else { all = all.concat(Array.from(l)); more(); } }, no); })();
  });
}
function pFile(entry) { return new Promise(function (ok, no) { entry.file(ok, no); }); }
function pGet(dir, path) { return new Promise(function (ok) { dir.getFile(path, {}, ok, function () { ok(null); }); }); }
function fileText(f) {
  return new Promise(function (ok, no) { var r = new FileReader(); r.onload = function () { ok(r.result); }; r.onerror = function () { no(r.error); }; r.readAsText(f); });
}
function baseName(n) { return n.replace(/\.(scriv|zip|txt|rtf|md|fountain)$/i, "").replace(/\.scriv$/i, ""); }
var TEXTY = /\.(txt|rtf|md|markdown|fountain)$/i;

// A Scrivener project, whether it is being followed or was read once from a zip.
// disk: {name, live, xml(): {sig, text}, doc(path): {sig, paras} or null}
function scrivener(disk) {
  var binder = null, xmlSig = "", src = {
    key: "", name: "", live: disk.live, project: disk.name, pick: DB.picks[disk.name] || null,
    folders: function () { return binder ? binderFolders(binder) : []; },
    choose: function (id) { src.pick = id; DB.picks[disk.name] = id; },
    many: function (segs) { return manyBooks(binder, segs); },
    read: async function () {
      var x = await disk.xml();
      if (x.sig !== xmlSig) { var b = readBinder(x.text ? await x.text() : ""); if (!b) throw new Error("nodraft"); binder = b; xmlSig = x.sig; }
      var id = src.pick || "all", got = pickDocs(binder, id);
      if (!got) throw new Error("pickgone");
      src.key = "live:" + disk.name + (id === "all" ? "" : "#" + id);
      src.name = id === "all" ? baseName(disk.name) : got.title || "Untitled folder";
      var segs = [], sig = xmlSig + id;
      for (var d of got.docs) {
        var paras = [];
        for (var p of docPaths(d)) { var c = await disk.doc(p); if (c) { paras = c.paras; sig += "|" + p + c.sig; break; } }
        segs.push({ title: d.title, paras: paras });
      }
      return { segments: segs, sig: sig, left: got.left };
    }
  };
  return src;
}
function liveProject(root) {
  var cache = {}, scrivx = null;
  return scrivener({
    name: root.name, live: true,
    xml: async function () {
      if (!scrivx) scrivx = (await pEntries(root)).filter(function (e) { return e.isFile && /\.scrivx$/i.test(e.name); })[0];
      if (!scrivx) throw new Error("noscrivx");
      var f = await pFile(scrivx); return { sig: f.lastModified + ":" + f.size, text: function () { return fileText(f); } };
    },
    doc: async function (p) {
      var e = await pGet(root, p); if (!e) return null;
      var f = await pFile(e), st = f.lastModified + ":" + f.size, c = cache[p];
      if (!c || c.sig !== st) c = cache[p] = { sig: st, paras: textToParas(f.name, await fileText(f)) };
      return c;
    }
  });
}
function liveFolder(root) {
  return {
    key: "live:" + root.name, name: root.name, live: true,
    read: async function () {
      var l = await pEntries(root), sub = l.filter(function (e) { return e.isDirectory && /^(draft|manuscript|comic script)$/i.test(e.name); })[0];
      if (sub) l = await pEntries(sub);
      l = l.filter(function (e) { return e.isFile && TEXTY.test(e.name); }).sort(function (a, b) { return a.name.localeCompare(b.name, undefined, { numeric: true }); });
      if (!l.length) throw new Error("notext");
      var segs = [], sig = "";
      for (var e of l) { var f = await pFile(e); sig += "|" + e.name + f.lastModified + ":" + f.size; segs.push({ title: baseName(e.name).replace(/^\d+\s+/, "").replace(/\s*\[\d+\]$/, ""), paras: textToParas(f.name, await fileText(f)) }); }
      return { segments: segs, sig: sig, left: [] };
    }
  };
}
function liveFile(entry) {
  return {
    key: "live:" + entry.name, name: baseName(entry.name), live: true,
    read: async function () { var f = await pFile(entry); return { segments: [{ title: "", paras: textToParas(f.name, await fileText(f)) }], sig: f.lastModified + ":" + f.size, left: [] }; }
  };
}
async function zipProject(file) {
  var z = await unzip(await file.arrayBuffer()), x = z.names.filter(function (n) { return /(^|\/)[^/]+\.scrivx$/i.test(n) && !/__MACOSX/.test(n); })[0];
  if (!x) throw new Error("noscrivx");
  var base = x.replace(/[^/]+$/, "");
  return scrivener({
    name: x.split("/").pop().replace(/x$/, ""), live: false,
    xml: async function () { return { sig: "zip", text: function () { return z.text(x); } }; },
    doc: async function (p) { return z.names.indexOf(base + p) < 0 ? null : { sig: "", paras: textToParas("x.rtf", await z.text(base + p)) }; }
  });
}

var SAY = {
  noscrivx: "That folder isn't a Scrivener project, and I found no .txt or .rtf files in it.",
  notext: "I found no .txt or .rtf files in that folder.",
  pickgone: "The folder you were following isn't in the project any more. Drag the project in again to pick another.",
  nodraft: "I couldn't find the draft folder in that project.",
  type: "I can read a Scrivener project, a .rtf or a .txt file. For anything else, copy the script and paste it here.",
  scrivx: "That's a file from inside the project. Drag the whole .scriv project instead.",
  read: "I couldn't read that. Try copying the script in Scrivener and pasting it here."
};
function say(msg) { S.msg = msg; drawAlerts(); }

var pollTimer = null, live = null, fails = 0, busy = false;
function stopLive() { live = null; clearTimeout(pollTimer); }
async function startLive(src) {
  stopLive();
  var r;
  try { r = await src.read(); } catch (e) { if (e.message !== "pickgone") throw e; src.pick = null; r = await src.read(); }
  // Several books in one project: ask which, once, and remember
  if (src.project && !src.pick && src.many(r.segments)) return askFolder(src);
  if (src.live) live = src;
  src.sig = r.sig; S.left = r.left; fails = 0; S.stamp = new Date();
  S.msg = null;
  take(r.segments, src);
  tick();
}
function askFolder(src) {
  var l = src.folders(), box = $("folders"), cur = src.pick; box.textContent = "";
  $("pickIn").textContent = baseName(src.project);
  l.forEach(function (f) {
    var b = btn("", function () { $("dPick").close(); src.choose(f.id); src.same = false; startLive(src).catch(function (e) { say(SAY[e.message] || SAY.read); }); }, "fold");
    b.style.paddingLeft = 10 + f.depth * 20 + "px";
    b.append(el("span", "", f.draft ? "Everything in \u201c" + f.title + "\u201d" : f.title), el("small", "", plural(f.count, "document")));
    if (cur === f.id) b.setAttribute("aria-current", "true");
    box.append(b);
  });
  if (!$("dPick").open) openDialog("dPick");
  var c = box.querySelector("[aria-current]"); if (c) c.scrollIntoView({ block: "center" });
}
function tick() { clearTimeout(pollTimer); if (live) pollTimer = setTimeout(poll, 1200); }
async function poll() {
  if (!live || busy) return;
  busy = true;
  var src = live;
  try {
    var r = await src.read();
    if (src === live) {
      var back = fails > 3; fails = 0;
      if (r.sig !== src.sig) { src.sig = r.sig; S.left = r.left; S.stamp = new Date(); src.same = true; take(r.segments, src); }
      else if (back) drawHead();
    }
  } catch (e) {
    if (e.message === "pickgone" && src === live) { stopLive(); busy = false; say(SAY.pickgone); drawHead(); return; }
    fails++; if (fails === 4) drawHead();
  }
  busy = false; tick();
}

async function openEntry(entry, file) {
  try {
    if (entry && entry.isDirectory) {
      var l = await pEntries(entry), inner = l.filter(function (e) { return e.isDirectory && /\.scriv$/i.test(e.name); });
      if (l.some(function (e) { return /\.scrivx$/i.test(e.name); })) return await startLive(liveProject(entry));
      if (inner.length === 1) return await startLive(liveProject(inner[0]));
      return await startLive(liveFolder(entry));
    }
    var name = file ? file.name : entry.name;
    if (/\.json$/i.test(name)) return loadMarks(file);
    if (/\.scrivx$/i.test(name)) return say(SAY.scrivx);
    if (/\.(zip|scriv)$/i.test(name) || file && file.type === "application/zip") {
      var z = await zipProject(file); z.once = true; return await startLive(z);
    }
    if (!TEXTY.test(name)) return say(SAY.type);
    if (entry) return await startLive(liveFile(entry));
    stopLive(); S.left = []; S.stamp = new Date(); S.msg = null;
    take([{ title: "", paras: textToParas(name, await fileText(file)) }], { key: "live:" + name, name: baseName(name), once: true });
  } catch (e) { say(SAY[e.message] || SAY.read); }
}
function takePaste(text, html) {
  if (!text || !text.trim()) return;
  var paras = plainToParas(text);
  if (html) paras = indentsFromHtml(html, paras);
  stopLive(); S.left = []; S.stamp = new Date(); S.msg = null;
  var bk = readIn([{ title: "", paras: paras }], {}), one = bk.front[0] || bk.pages.length && bk.pages[0].panels[0].desc || "";
  one = one.split(/\s+/).slice(0, 5).join(" ").replace(/[.,;:]$/, "");
  take([{ title: "", paras: paras }], { paste: true, name: one && bk.pages.length ? "\u201c" + one + "\u201d" : "" });
  if ($("dPaste").open) $("dPaste").close();
}

/* ----- drawing the window ----- */
function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; }
function btn(text, fn, cls) { var b = el("button", cls || "", text); b.type = "button"; b.onclick = fn; return b; }
function plural(n, w) { return n + " " + w + (n === 1 ? "" : "s"); }
function pct(x) { return x < 0.01 ? "less than 1%" : Math.round(x * 100) + "%"; }
function markOf(id) { return S.script.memo.marks.filter(function (m) { return m.id === id; })[0]; }
function flatOf(pi, qi) { return S.flat.filter(function (f) { return f.page === pi && f.panel === qi; })[0]; }

function overlay(pi) {
  // on-screen marks only; none of this is printed
  var out = "", L = S.lays[pi];
  L.panels.forEach(function (c, i) {
    var r = c.r, id = c.q.id, m = markOf(id);
    if (S.doubt && S.doubt[pi + ":" + i]) out += '<g pointer-events="none"><circle cx="' + (r.x + r.w - 9) + '" cy="' + (r.y + r.h - 9) + '" r="6" fill="#1f6f94"/><text x="' + (r.x + r.w - 9) + '" y="' + (r.y + r.h - 5.8) + '" font-size="9" font-weight="700" font-family="sans-serif" text-anchor="middle" fill="#fff">?</text><title>A line here needs a check</title></g>';
    if (!c.letter.fits) out += '<rect x="' + (r.x + 1) + '" y="' + (r.y + 1) + '" width="' + (r.w - 2) + '" height="' + (r.h - 2) + '" fill="none" stroke="#d8412f" stroke-width="2.4" pointer-events="none"/>';
    if (S.sel === id) out += '<rect x="' + (r.x - 3) + '" y="' + (r.y - 3) + '" width="' + (r.w + 6) + '" height="' + (r.h + 6) + '" fill="none" stroke="#2a7fa8" stroke-width="2.6" pointer-events="none"/>';
    if (m) {
      var x = r.x + r.w - 15, y = r.y - 11;
      out += '<path d="M' + x + " " + y + "h11v16l-5.500 -4l-5.500 4z" + '" fill="' + (m.turn ? "#1f86b3" : "#d8412f") + '" pointer-events="none"><title>' + (m.turn ? "Reveal, on a page turn" : "Reveal, not on a page turn") + "</title></path>";
    }
  });
  return out;
}
function svgFor(slot) {
  var T = TRIMS[SET.trim];
  return '<svg viewBox="' + (slot.half === 1 ? T.w : 0) + " 0 " + T.w + " " + T.h + '" data-pi="' + slot.pi + '" role="img" aria-label="Page ' + slot.at + '">' + toSvg(drawPage(S.lays[slot.pi], opts())) + overlay(slot.pi) + "</svg>";
}
function pageEl(slot, cls) { var d = el("div", "pg " + cls + (slot ? "" : " none")); if (slot) d.innerHTML = svgFor(slot); return d; }

function viewSlots() { var s = S.spreads[S.at] || [null, null]; return SET.single ? [s[S.half] || s[0] || s[1]] : s; }
function slotAtView() { var s = viewSlots(); return s[0] || s[1]; }
function pageSize() {
  var T = TRIMS[SET.trim], n = SET.single ? 1 : 2, st = $("vBook").clientWidth || 600, tall = Math.max(320, window.innerHeight - $("vBook").getBoundingClientRect().top - window.scrollY - 130);
  var w = Math.min((st - 74) / n, SET.single ? 720 : 2000), h = w * T.h / T.w;
  if (h > tall && !SET.single) { h = tall; w = h * T.w / T.h; }
  return { w: Math.floor(w), h: Math.floor(h) };
}
function sized(d, z) { d.style.width = z.w + "px"; d.style.height = z.h + "px"; return d; }
function drawBook() {
  var b = $("book"), z = pageSize(), s = viewSlots();
  b.textContent = "";
  if (!S.book.pages.length) { b.append(el("p", "", "I found no page headings such as “PAGE 1” or “PAGE ONE”, so there are no pages to show yet. Script lines has everything I read.")); }
  else if (SET.single) b.append(sized(pageEl(s[0], "solo"), z));
  else { b.append(sized(pageEl(s[0], "l"), z)); b.append(sized(pageEl(s[1], "r"), z)); }
  var sp = S.spreads[S.at] || [];
  $("prev").disabled = S.at <= 0 && !(SET.single && S.half === 1 && sp[0]);
  $("next").disabled = S.at >= S.spreads.length - 1 && !(SET.single && S.half === 0 && sp[1] && sp[0]);
  drawWhere(); drawRail();
}
function drawWhere() {
  var w = $("where"), s = viewSlots().filter(Boolean); w.textContent = "";
  if (!s.length) return;
  var last = S.book.end, t = s.length > 1 ? "Pages " + s[0].at + " and " + s[1].at : "Page " + s[0].at;
  w.append(t + (S.book.start > 1 ? ", script runs " + S.book.start + " to " + last : " of " + last));
  if (SET.single) w.append(onTurn(s[0].at, SET.startLeft) ? ", a left-hand page (after a page turn)" : ", a right-hand page");
  w.append(btn(SET.single ? "Show two pages" : "Show one page, larger", function () {
    SET.single = !SET.single; var sp = S.spreads[S.at]; S.half = sp && sp[0] ? 0 : 1; save(); drawBook();
  }, "link"));
}
function tightOn(pi) { return S.lays[pi].panels.some(function (c) { return !c.letter.fits; }); }
function drawRail() {
  var r = $("rail"); r.textContent = "";
  S.spreads.forEach(function (sp, i) {
    var b = btn("", function () { turn(i); }, "sp"), names = [];
    if (i === S.at) b.setAttribute("aria-current", "true");
    [0, 1].forEach(function (k) {
      var x = sp[k], c = el("i", x ? "" : "x", x ? String(x.at) : "");
      if (x) {
        names.push(x.at);
        var ms = S.script.memo.marks.filter(function (m) { return !m.lost && m.at === S.book.pages[x.pi].at && x.half < 1; });
        if (ms.length) c.className += " rv" + (ms.some(function (m) { return !m.turn; }) ? " bad" : "");
        if (tightOn(x.pi)) c.className += " tight";
      }
      b.append(c);
    });
    b.setAttribute("aria-label", "Go to page " + names.join(" and "));
    r.append(b);
  });
  var cur = r.querySelector("[aria-current]");
  if (cur && r.scrollHeight > r.clientHeight) r.scrollTop = Math.max(0, cur.offsetTop - r.offsetTop - 34);
}

var turning = false;
function turn(i, half) {
  i = Math.max(0, Math.min(i, S.spreads.length - 1));
  if (turning) endTurn();
  var from = S.at, calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (SET.single || calm || i === from || S.view !== "book" || document.hidden) {
    S.at = i; S.half = half !== undefined ? half : S.spreads[i] && S.spreads[i][0] ? 0 : 1;
    drawBook(); drawSide(); return;
  }
  var a = S.spreads[from], z = pageSize(), b = $("book"), fwd = i > from, t = S.spreads[i];
  S.at = i; S.half = 0;
  b.textContent = "";
  b.append(sized(pageEl(fwd ? a[0] : t[0], "l"), z), sized(pageEl(fwd ? t[1] : a[1], "r"), z));
  var f = sized(el("div", "flip"), z);
  f.style.left = (fwd ? z.w : 0) + "px"; f.style.transformOrigin = fwd ? "left center" : "right center";
  var fr = pageEl(fwd ? a[1] : a[0], fwd ? "r" : "l"), bk = pageEl(fwd ? t[0] : t[1], (fwd ? "l" : "r") + " bk");
  f.append(fr, bk); b.append(f);
  turning = true; f.getBoundingClientRect();
  f.style.transform = "rotateY(" + (fwd ? -180 : 180) + "deg)";
  f.addEventListener("transitionend", endTurn); turn.t = setTimeout(endTurn, 700);
  drawWhere(); drawRail(); drawSide();
}
function endTurn() { if (!turning) return; turning = false; clearTimeout(turn.t); drawBook(); }
function step(d) {
  if (SET.single) {
    var sp = S.spreads[S.at];
    if (d > 0 && S.half === 0 && sp[1]) return turn(S.at, 1);
    if (d < 0 && S.half === 1 && sp[0]) return turn(S.at, 0);
    var to = S.at + d; if (to < 0 || to >= S.spreads.length) return;
    return turn(to, d > 0 ? (S.spreads[to][0] ? 0 : 1) : (S.spreads[to][1] ? 1 : 0));
  }
  if (S.at + d >= 0 && S.at + d < S.spreads.length) turn(S.at + d);
}
function goPage(pi) { // sets the place without drawing
  S.spreads.some(function (sp, i) { return [0, 1].some(function (k) { if (sp[k] && sp[k].pi === pi) { S.at = i; S.half = k; return true; } return false; }); });
}
function showPanel(id) {
  var f = S.flat.filter(function (x) { return x.id === id; })[0]; if (!f) return;
  S.sel = id; var was = S.at, wh = S.half; goPage(f.page); var i = S.at, h = S.half; S.at = was; S.half = wh;
  if (S.view !== "book") { S.at = i; S.half = h; setView("book"); } else turn(i, SET.single ? h : undefined);
}

function drawAll() {
  var v = $("vAll"); v.textContent = "";
  S.spreads.forEach(function (sp, i) {
    var c = btn("", function () { S.at = i; S.half = sp[0] ? 0 : 1; setView("book"); }, "cell"), p = el("div", "pair");
    p.append(pageEl(sp[0], "l"), pageEl(sp[1], "r"));
    var a = sp.filter(Boolean).map(function (x) { return x.at; }), w = 0, seen = {};
    sp.forEach(function (x) { if (x && !seen[x.pi]) { seen[x.pi] = 1; w += S.book.pages[x.pi].words; } });
    c.append(p, el("div", "cap", (a.length > 1 ? "Pages " + a.join(" and ") : "Page " + a[0]) + ", " + plural(w, "word")));
    v.append(c);
  });
}

function lineSelect(l) {
  var s = el("select"); s.setAttribute("aria-label", "How this line was read");
  var o0 = el("option", "", KNAME[l.k]); o0.value = ""; s.append(o0);
  KINDS.forEach(function (k) { if (k[0] !== l.k) { var o = el("option", "", k[1]); o.value = k[0]; s.append(o); } });
  if (l.fix) { var u = el("option", "", "Undo my change"); u.value = "undo"; s.append(u); }
  if (l.st !== "ok" && !l.fix) { var y = el("option", "", "That's right"); y.value = "yes"; s.append(y); }
  s.onchange = function () { correct(l, s.value); };
  return s;
}
function correct(l, v) {
  var k = lineKey(l.t); S.ask = null;
  if (v === "undo") delete S.script.fixes[k];
  else {
    var to = v === "yes" ? l.k : v; S.script.fixes[k] = to;
    if (v !== "yes" && (to === "caption" || to === "sfx")) S.ask = habit(l, to);
  }
  rebuild(false);
}
// Does this correction describe a habit? Only offered, never assumed.
function habit(l, kind) {
  var what = kind === "sfx" ? "sound effects" : "captions", I = S.book.indents, m = /^([A-Z][A-Z.\/ ]{0,20}?)\s*(?::|\s[-\u2013\u2014]\s)/.exec(l.t), like;
  if (m && !cueOf(l.t, own())) return { text: "Always read \u201c" + m[1] + "\u201d as the label for " + what + "?", yes: function () { var f = kind === "sfx" ? "sfxWords" : "capWords"; SET[f] = (SET[f] ? SET[f] + ", " : "") + m[1]; } };
  var other = function (x) { return x !== l && !x.fix && x.k !== kind && lineKey(x.t) !== lineKey(l.t); };
  if (l.i !== null && [I.desc, I.dlg, I.name].every(function (n) { return n === null || Math.abs(n - l.i) > 9; })) {
    like = S.book.lines.filter(function (x) { return other(x) && x.i !== null && Math.abs(x.i - l.i) < 4 && !/^(page|panel|paren)$/.test(x.k); }).length;
    return { text: "Read every unlabeled line set in that same place as " + what + "? " + (like ? "There " + (like === 1 ? "is 1 more" : "are " + like + " more") + " in this script." : "There are no others yet."), yes: function () { SET.rules.push({ i: l.i, kind: kind }); } };
  }
  like = l.why === "short" ? S.book.lines.filter(function (x) { return other(x) && x.why === "short"; }).length : 0;
  if (like) return { text: "Read every short line right under a panel heading as " + what + "? There " + (like === 1 ? "is 1 more" : "are " + like + " more") + " in this script.", yes: function () { SET.rules = SET.rules.filter(function (r) { return r.i !== undefined; }); SET.rules.push({ kind: kind }); } };
  return null;
}

var KINDS = [["page", "Page heading"], ["panel", "Panel heading"], ["desc", "Art note"], ["char", "Speaker's name"], ["dlg", "Dialogue"], ["caption", "Caption text"], ["sfx", "Sound effect"], ["skip", "Leave out"]];
var KNAME = { page: "Page heading", panel: "Panel heading", desc: "Art note", char: "Speaker's name", dlg: "Dialogue", caption: "Caption text", sfx: "Sound effect", cue: "Label", mix: "Note and lettering", loose: "Not in the book", skip: "Left out", both: "Name and line", paren: "Direction", silent: "No dialogue", front: "Before page 1" };
var WHY = {
  after: "Comes right after a line of dialogue. I read it as an art note, but it could be more dialogue.",
  name: "Starts like a speaker's name. I read it as an art note.",
  caps: "All capitals, like a speaker's name. I read it as an art note.",
  heading: "Starts like a heading but reads like a sentence. It's in the book as an art note.",
  cue: "The label and the words run together. I read it as shown on the left.",
  cuein: "There's a sound or caption on the same line. I took it out of the balloon.",
  sound: "It has no label, but it reads like a sound. I lettered it as a sound effect.",
  moresfx: "Comes right after a sound effect. I read it as more of the same.",
  place: "It has no label, but it reads like a time or a place. I lettered it as a caption.",
  short: "A short line above the art note. I read it as part of the note. If it's a caption, pick Caption text.",
  quote: "It's in quotation marks with no speaker. I lettered it as a caption.",
  early: "Comes before the first panel, so I put it in panel 1.",
  empty: "Nothing to letter goes with this yet, so it isn't in the book.",
  lost: "Some of these words didn't make it into the book.",
  newpage: "This document has panels but no page heading, so I gave it a page of its own.",
  loose: "This document has no page or panel heading, so it isn't in the book.",
  nopage: "Not in the book, because no page heading comes before it."
};
function drawLines() {
  var v = $("vLines"), all = S.book.lines, doubt = all.filter(function (l) { return l.st !== "ok"; });
  v.textContent = "";
  var bar = el("div", "bar"); bar.append(el("span", "", plural(all.length, "line") + " read, " + (doubt.length ? doubt.length + " to check" : "none in doubt")));
  if (doubt.length || S.onlyDoubt) { var lab = el("label"), cb = el("input"); cb.type = "checkbox"; cb.checked = S.onlyDoubt; cb.onchange = function () { S.onlyDoubt = cb.checked; drawLines(); }; lab.append(cb, " Only the ones to check"); bar.append(lab); }
  if (S.left.length) bar.append(el("span", "fine", "Left out, because Scrivener doesn't include them when compiling: " + S.left.slice(0, 6).join(", ") + (S.left.length > 6 ? " and " + (S.left.length - 6) + " more" : "")));
  v.append(bar);
  (S.onlyDoubt ? doubt : all).forEach(function (l) {
    var d = el("div", "ln " + l.k + (l.st !== "ok" ? " " + l.st : "")), s = lineSelect(l), p = el("p", "", l.t);
    if (l.st !== "ok") p.append(el("small", "", WHY[l.why] || ""));
    else if (l.fix) p.append(el("small", "", "You set this one."));
    d.append(s, p); v.append(d);
  });
}

function toggleMark(id) {
  var memo = S.script.memo, m = markOf(id), f = S.flat.filter(function (x) { return x.id === id; })[0];
  if (m) { memo.marks = memo.marks.filter(function (x) { return x !== m; }); S.news = S.news.filter(function (n) { return n.m !== m; }); }
  else if (f) {
    var t = f.q.desc || f.q.text || "Panel " + (f.panel + 1), w = t.split(/\s+/), lab = w.slice(0, 7).join(" ").replace(/[.,;:]$/, "") + (w.length > 7 ? "\u2026" : "");
    memo.marks.push({ id: id, text: f.text, label: lab, first: f.p.at });
    checkMarks(memo, S.flat, S.book, SET.startLeft);
  }
  memo.marks.sort(function (a, b) { return (a.at || 0) - (b.at || 0); });
  save(); render();
}
function markState(m) {
  if (m.lost) return ["bad", "Can't find this panel"];
  if (m.opening) return ["ok", "Page 1, the opening page"];
  return m.turn ? ["ok", "Page " + m.at + ", on a page turn"] : ["bad", "Page " + m.at + ", not on a page turn"];
}
function redo() { layout(); save(); render(); }
function figIcon(p, h) {
  var s = figureShapes(p.kind, 11, h - 1, h - 3, p.color), i = el("span", "fi"); i.innerHTML = '<svg width="22" height="' + h + '" viewBox="0 0 22 ' + h + '" aria-hidden="true">' + toSvg(s) + "</svg>"; return i;
}
// Who stands in the chosen panel, and how to add someone or take them out
function whoBox(f) {
  var C = cast(), p = peopleIn(f.q, C, S.script.memo.figs[f.id]), box = el("div", "who"), ed;
  function drop(l, k) { var i = l.indexOf(k); if (i >= 0) l.splice(i, 1); }
  box.append(el("b", "", "In this panel"));
  p.here.forEach(function (k) {
    var row = el("div", "wr"); row.append(figIcon(C[k], 26), el("span", "", C[k].name), btn("Take out", function () { ed = figsOf(f.id); drop(ed.add, k); drop(ed.put, k); if (f.q.items.some(function (it) { return it.k === "balloon" && it.who && speaks(it, k); })) ed.out.push(k); redo(); }, "link"));
    box.append(row);
  });
  p.away.forEach(function (k) {
    var row = el("div", "wr"); row.append(el("span", "fi"), el("span", "", C[k].name + ", heard but not seen"), btn("Put in", function () { ed = figsOf(f.id); drop(ed.out, k); if (ed.put.indexOf(k) < 0) ed.put.push(k); redo(); }, "link"));
    box.append(row);
  });
  var s = el("select"); s.setAttribute("aria-label", "Add someone to this panel");
  s.append(new Option("Add someone\u2026", ""));
  castNames().filter(function (k) { return p.here.indexOf(k) < 0 && p.away.indexOf(k) < 0; }).forEach(function (k) { s.append(new Option(C[k].name, k)); });
  s.append(new Option("Someone new\u2026", "*new"));
  s.onchange = function () {
    if (s.value === "*new") {
      var i = el("input"); i.type = "text"; i.placeholder = "Their name"; i.setAttribute("aria-label", "New character's name"); s.replaceWith(i); i.focus();
      i.onkeydown = function (e) { if (e.key === "Enter") i.blur(); };
      i.onblur = function () { var n = i.value.replace(/\s+/g, " ").trim(); if (n) { var w = whoIs(n, ""); growCast(C, [w]); C[w.key].byHand = true; figsOf(f.id).add.push(w.key); } i.onblur = null; redo(); };
    } else if (s.value) { figsOf(f.id).add.push(s.value); redo(); }
  };
  box.append(s);
  return box;
}
function speaks(it, k) { var w = whoIs(it.who, it.mod); return w.key === k || (pairOf(w.key) || []).indexOf(k) >= 0; }
// Everyone in this script, in order of appearance, then those added by hand
function castNames() {
  var C = cast(), l = castOfBook(S.book).map(function (w) { return w.key; }).filter(function (k) { return C[k]; });
  Object.keys(C).forEach(function (k) { if (C[k].byHand && l.indexOf(k) < 0) l.push(k); });
  return l;
}
var FKIND = [["n", "Neutral"], ["f", "Female"], ["m", "Male"]];
function castRow(k) {
  var p = cast()[k], row = el("div", "cr"), nm = el("span", "cn", p.name), g = el("span", "seg"), c = el("input"); nm.style.color = "";
  g.setAttribute("role", "group"); g.setAttribute("aria-label", "Figure for " + p.name);
  FKIND.forEach(function (x) {
    var b = btn("", function () { p.kind = x[0]; redo(); if ($("dCast").open) drawCast(); }); b.append(figIcon({ kind: x[0], color: p.kind === x[0] ? p.color : "#8a949d" }, 26)); b.title = x[1]; b.setAttribute("aria-label", x[1]); b.setAttribute("aria-pressed", String(p.kind === x[0])); g.append(b);
  });
  c.type = "color"; c.value = p.color; c.title = "Color"; c.setAttribute("aria-label", "Color for " + p.name);
  c.onchange = function () { p.color = c.value; redo(); if ($("dCast").open) drawCast(); };
  row.append(nm, g, c); return row;
}
function drawCast() { var b = $("castList"); b.textContent = ""; castNames().forEach(function (k) { b.append(castRow(k)); }); if (!b.children.length) b.append(el("p", "", "No one has spoken yet.")); }

function drawSide() {
  var a = $("side"), sec; a.textContent = "";
  function section(title) { sec = el("section"); sec.append(el("h3", "", title)); a.append(sec); return sec; }
  var f = S.flat.filter(function (x) { return x.id === S.sel; })[0];
  if (f) {
    var c = S.lays[f.page].panels[f.panel], m = markOf(f.id);
    section("Page " + f.p.at + ", panel " + (f.panel + 1));
    sec.append(el("small", "", (f.q.words ? plural(f.q.words, "word") + " lettered. " : "No lettering. ") + (f.q.words ? c.letter.fits ? "Balloons cover " + pct(c.letter.cover) + " of the panel." : "Only fits at " + c.letter.size + " pt." : "")));
    if (f.q.head || f.q.desc) sec.append(el("p", "", [f.q.head, f.q.desc].filter(Boolean).join(". ")));
    var mine = S.book.lines.filter(function (l) { return l.page === f.page && (l.panel === undefined ? 0 : l.panel) === f.panel && !/^(page|panel|silent)$/.test(l.k); });
    if (mine.length) {
      var dt = el("details"), bad = mine.filter(function (l) { return l.st !== "ok"; }).length; dt.open = !!bad || !!S.showLines;
      dt.ontoggle = function () { S.showLines = dt.open; };
      dt.append(el("summary", "", bad ? "How I read these lines, " + bad + " to check" : "How I read these lines"));
      mine.forEach(function (l) { var d = el("div", "ml" + (l.st !== "ok" ? " " + l.st : "")); d.append(el("p", "", l.t), lineSelect(l)); if (l.st !== "ok") d.append(el("small", "", WHY[l.why] || "")); dt.append(d); });
      sec.append(dt);
    }
    if (SET.figures) sec.append(whoBox(f));
    sec.append(btn(m ? "Remove the reveal mark" : "Mark as a reveal", function () { toggleMark(f.id); }, m ? "" : "main"));
  }
  section("Reveals");
  var marks = S.script.memo.marks;
  if (!marks.length) sec.append(el("small", "", "None marked yet. Click a panel to mark one."));
  else {
    var ul = el("ul");
    marks.forEach(function (m) {
      var li = el("li"), st = markState(m);
      li.append(m.lost ? el("span", "", m.label) : btn(m.label, function () { showPanel(m.id); }, "link"), el("small", "st " + st[0], st[1]));
      if (!m.lost && m.first !== m.at) li.append(el("small", "", "It was on page " + m.first + " when you marked it."));
      if (m.lost) {
        li.append(el("small", "", "It was cut, or changed too much to recognise. If you put it back, the mark returns."));
        if (f && !markOf(f.id)) li.append(btn("Use the panel I clicked", function () { m.id = f.id; m.lost = false; m.first = f.p.at; checkMarks(S.script.memo, S.flat, S.book, SET.startLeft); S.news = S.news.filter(function (n) { return n.m !== m; }); save(); render(); }, "link"), " ");
        li.append(btn("Remove the mark", function () { toggleMark(m.id); }, "link"));
      }
      ul.append(li);
    });
    sec.append(ul);
  }
  if (SET.figures && S.view === "book") {
    var near = {}, all = castNames();
    viewSlots().forEach(function (x) { if (x) S.book.pages[x.pi].panels.forEach(function (q) { var p = peopleIn(q, cast(), S.script.memo.figs[q.id]); p.here.concat(p.away).forEach(function (k) { near[k] = 1; }); }); });
    if (all.length) {
      section("Characters"); all.filter(function (k) { return near[k]; }).forEach(function (k) { sec.append(castRow(k)); });
      if (all.some(function (k) { return !near[k]; })) sec.append(btn("Everyone (" + all.length + ")", function () { drawCast(); openDialog("dCast"); }, "link"));
    }
  }
  var letter = function (x) { return S.lays[x.page].panels[x.panel].letter; };
  var tight = S.flat.filter(function (x) { return !letter(x).fits || letter(x).cover >= 0.4; });
  if (tight.length) {
    section("Crowded panels"); ul = el("ul");
    tight.slice(0, 12).forEach(function (x) { var li = el("li"); li.append(btn("Page " + x.p.at + ", panel " + (x.panel + 1), function () { showPanel(x.id); }, "link"), el("small", letter(x).fits ? "" : "bad", plural(x.q.words, "word") + (letter(x).fits ? ", balloons cover " + pct(letter(x).cover) : ", won't fit at " + SET.size + " pt, only at " + letter(x).size))); ul.append(li); });
    sec.append(ul); if (tight.length > 12) sec.append(el("small", "", "and " + (tight.length - 12) + " more"));
  }
  var odd = S.book.pages.filter(function (p) { return p.typed !== null && p.typed !== p.at; }), extra = S.book.pages.filter(function (p) { return p.extra; }), split = S.book.pages.filter(function (p) { return p.span > 1 && !onTurn(p.at, SET.startLeft); });
  if (odd.length || split.length) {
    section("Page numbers"); ul = el("ul");
    extra.forEach(function (p) { if (odd.length) { var le = el("li"); le.append(btn("\u201c" + p.head + "\u201d has no number and takes up page " + p.at, function () { showPanel(p.panels[0].id); }, "link")); ul.append(le); } });
    if (odd.length) { var li0 = el("li"); li0.append(btn("The heading says page " + odd[0].typed + ", but it falls on page " + odd[0].at, function () { showPanel(odd[0].panels[0].id); }, "link")); if (odd.length > 1) li0.append(el("small", "", plural(odd.length - 1, "later heading") + (odd.length === 2 ? " also doesn't match." : " also don't match."))); ul.append(li0); }
    split.forEach(function (p) { var li = el("li"); li.append(btn("Pages " + p.at + " and " + (p.at + 1) + " are one picture, but a page turn splits them", function () { showPanel(p.panels[0].id); }, "link")); ul.append(li); });
    sec.append(ul);
  }
  if (S.left.length) { section("Left out"); sec.append(el("small", "", S.left.slice(0, 6).join(", ") + (S.left.length > 6 ? " and " + (S.left.length - 6) + " more" : "") + ". Scrivener is set to leave " + (S.left.length > 1 ? "these" : "this") + " out when compiling.")); }
  var seen = {}, vis = viewSlots().filter(function (x) { if (!x || seen[x.pi]) return false; seen[x.pi] = 1; return true; });
  if (vis.length && S.view === "book") {
    section("On these pages");
    vis.forEach(function (x) {
      var p = S.book.pages[x.pi], n = p.panels.length;
      sec.append(el("small", "", "Page " + p.at + (p.span > 1 ? " and " + (p.at + 1) : "") + ": " + plural(n, "panel") + ", " + plural(p.words, "word")));
      if (p.head || p.notes.length) sec.append(el("p", "note", [p.head].concat(p.notes).filter(Boolean).join(" ")));
      if (n > 1) {
        var r = el("label", "pr"), i = el("input"); i.type = "text"; i.value = S.lays[x.pi].rows.join("-"); i.inputMode = "numeric";
        i.onchange = function () {
          var k = p.panels[0].id, ok = readRows(i.value, n);
          if (!i.value.trim()) { delete S.script.memo.rows[k]; } else if (ok) S.script.memo.rows[k] = ok.join("-");
          else { i.className = "no"; hint.textContent = "The numbers need to add up to " + n + "."; return; }
          layout(); save(); render();
        };
        var hint = el("small", "");
        r.append("Panels in each row", i); sec.append(r, hint);
      }
    });
  }
}

function drawAlerts() {
  var a = $("alerts"); a.textContent = "";
  function row(text, good, fn, act, no) { var d = el("div", "al" + (good ? " good" : "")); d.append(el("p", "", text)); if (act) d.append(act); d.append(btn(no || "Dismiss", fn)); a.append(d); }
  if (S.msg) row(S.msg, false, function () { S.msg = null; drawAlerts(); });
  if (S.ask && S.script) { var q = S.ask; row(q.text, true, function () { S.ask = null; drawAlerts(); }, btn("Yes, do that", function () { S.ask = null; q.yes(); save(); rebuild(false); }), "No, just this one"); }
  S.news.forEach(function (n) {
    var m = n.m, q = "\u201c" + m.label + "\u201d", t;
    if (n.kind === "off") t = q + " is no longer on a page turn. It moved from page " + n.from + " to page " + m.at + (m.at === n.from ? "" : ", a right-hand page") + ".";
    else if (n.kind === "on") t = q + " is on a page turn now, on page " + m.at + ".";
    else t = "I can't find the reveal " + q + " any more. It was on page " + n.from + ".";
    row(t, n.kind === "on", function () { S.news = S.news.filter(function (x) { return x !== n; }); drawAlerts(); }, n.kind === "lost" ? null : btn("Show me", function () { showPanel(m.id); }));
  });
  if (!canSave && S.script) row("This browser isn't keeping your reveal marks. Use Settings to save a copy of them.", false, function () { canSave = true; drawAlerts(); });
}
function clock(d) { return d.toLocaleTimeString([], { hour: "numeric", minute: "2-digit", second: "2-digit" }); }
function drawHead() {
  var s = $("stat"), src = S.src; s.className = "";
  $("name").textContent = S.script ? S.script.name : "No script open";
  if (!S.script) { s.textContent = ""; $("bPick").hidden = true; return; }
  if (live && fails > 3) { s.className = "bad"; s.textContent = "Lost sight of the file. Drag it in again."; }
  else if (live) s.textContent = (src.project && src.pick && src.pick !== "all" ? "In " + baseName(src.project) + ". " : "") + "Following your saves. Last change read at " + clock(S.stamp);
  else if (src && src.paste) s.textContent = "Pasted at " + clock(S.stamp) + ". Paste again to refresh.";
  else if (src && src.sample) s.textContent = "A made-up script, for trying things out";
  else if (src && src.once) s.textContent = "Read once at " + clock(S.stamp) + ". Drag the project in to follow along.";
  else s.textContent = "Your last look. Drag in the project or paste to refresh.";
  $("bPick").hidden = !(src && src.project && src.folders().length > 1);
  var n = S.book.lines.filter(function (l) { return l.st !== "ok"; }).length;
  $("badge").hidden = !n; $("badge").textContent = n; $("badge").setAttribute("aria-label", n + " to check");
}
function render() {
  if (!S.script) return;
  drawHead(); drawAlerts(); drawSide();
  if (S.view === "book") { if (turning) { turning = false; clearTimeout(turn.t); } drawBook(); } else if (S.view === "all") drawAll(); else drawLines();
}
function setView(v, quiet) {
  S.view = v;
  document.querySelectorAll("#tabs button").forEach(function (b) { b.setAttribute("aria-selected", b.dataset.v === v); });
  $("vBook").hidden = v !== "book"; $("vAll").hidden = v !== "all"; $("vLines").hidden = v !== "lines";
  if (!quiet) render();
}

/* ----- files out ----- */
function download(bytes, name, type) {
  var u = URL.createObjectURL(new Blob([bytes], { type: type })), a = el("a"); a.href = u; a.download = name; document.body.append(a); a.click(); a.remove();
  setTimeout(function () { URL.revokeObjectURL(u); }, 60000);
}
function safeName(s) { return s.replace(/[\u201c\u201d]/g, "").replace(/[\/\\:*?"<>|]+/g, " ").trim() || "Script"; }
$("singlePage").onclick = function () { makePrint("single"); };
function makePrint(kind) {
  var page = kind === "single" ? Number($("singleNumber").value) : null;
  if (page !== null && (!Number.isInteger(page) || page<1 || page>slotsOf(S.book).length)) {
    $("pMsg").textContent = "Choose a position from 1 to " + slotsOf(S.book).length; return;
  }
  var o = opts({ notes: $("pNotes").checked, figures: $("pFigs").checked }), t = S.script.name;
  var lays = S.book.pages.map(function (p) { return layPage(p, Object.assign({}, o, { rows: S.script.memo.rows[p.panels[0].id] })); }), r = (kind === "book" ? bookletPdf : proofPdf)(S.book, lays, o, FONTS, t, page);
  var name = safeName(t) + (kind === "book" ? " booklet.pdf" : page ? " page " + page + ".pdf" : " true size.pdf");
  download(r.bytes, name, "application/pdf");
  $("pMsg").textContent = "Saved \u201c" + name + "\u201d to your Downloads." + (r.missing.length ? " The lettering font has no shape for " + r.missing.slice(0, 8).join(" ") + ", so the paper copy shows a small box there." : "");
}
function saveMarks() {
  var s = S.script; download(JSON.stringify({ dummybook: 1, name: s.name, memo: s.memo, fixes: s.fixes, cast: cast() }), safeName(s.name) + " marks.json", "application/json");
}
async function loadMarks(file) {
  try {
    var d = JSON.parse(await fileText(file));
    if (!d.dummybook || !d.memo || !Array.isArray(d.memo.panels) || !Array.isArray(d.memo.marks)) throw 0;
    if (!S.script) return say("Open the script first, then load its marks.");
    S.script.memo = Object.assign(newMemo(), d.memo); S.script.fixes = d.fixes || {}; if (d.cast && typeof d.cast === "object") Object.keys(d.cast).forEach(function (k) { var c = d.cast[k]; if (c && /^#[0-9a-f]{6}$/i.test(c.color) && /^[nmf]$/.test(c.kind)) cast()[k] = { name: String(c.name || k), kind: c.kind, color: c.color, byHand: !!c.byHand }; }); S.news = []; $("dSet").close(); rebuild(false);
  } catch (e) { say("That isn't a marks file from Dummy Book."); }
}

/* ----- wiring ----- */
function openDialog(id) { $(id).showModal(); }
$("prev").onclick = function () { step(-1); }; $("next").onclick = function () { step(1); };
$("tabs").onclick = function (e) { var b = e.target.closest("button"); if (b) setView(b.dataset.v); };
$("book").onclick = function (e) {
  var p = e.target.closest && e.target.closest("svg"); if (!p) return;
  var pt = p.createSVGPoint(); pt.x = e.clientX; pt.y = e.clientY; pt = pt.matrixTransform(p.getScreenCTM().inverse());
  var pi = +p.dataset.pi, hit = -1; S.lays[pi].panels.forEach(function (c, i) { var r = c.r; if (pt.x >= r.x && pt.x <= r.x + r.w && pt.y >= r.y && pt.y <= r.y + r.h) hit = i; });
  if (hit < 0) return; var f = flatOf(pi, hit); S.sel = S.sel === f.id ? null : f.id; drawBook(); drawSide();
};
$("bPick").onclick = function () { askFolder(S.src); };
$("bHelp").onclick = function () { openDialog("dHelp"); };
$("bOpen").onclick = function () { stopLive(); S.script = S.src = null; S.view = "book"; S.news = []; S.msg = null; $("empty").hidden = false; $("work").hidden = true; ["tabs", "bOpen", "bPrint", "bSet", "bWhatIf"].forEach(function (i) { $(i).hidden = true; }); drawHead(); drawAlerts(); drawRecent(); };
$("bChoose").onclick = function () { $("file").click(); };
$("file").onchange = function () { var f = this.files[0]; this.value = ""; if (f) openEntry(null, f); };
$("bPasteBox").onclick = function () { $("pasteBox").value = ""; openDialog("dPaste"); $("pasteBox").focus(); };
$("bSample").onclick = function () {
  var t = $("sample"), title = t.dataset.title; stopLive(); S.left = []; S.stamp = new Date();
  take([{ title: "", paras: plainToParas(t.textContent.trim()) }], { key: "sample:" + title, name: title, sample: true });
  if (!S.script.shown) { // the first look at the sample comes with its reveals marked
    S.script.shown = true;
    t.dataset.reveals.split(",").forEach(function (n) { var f = S.flat.filter(function (x) { return x.p.at === +n && x.panel === 0; })[0]; if (f && !markOf(f.id)) toggleMark(f.id); });
    save();
  }
};
$("bPrint").onclick = function () {
  if (!S.book.pages.length) return;
  var n = bookletOrder(slotsOf(S.book), SET.startLeft).length / 2, T = TRIMS[SET.trim], s = Math.min((396 - 32) / T.w, (612 - 40) / T.h);
  $("bkInfo").textContent = plural(n, "letter-size sheet") + ", folded once. Pages come out at " + Math.round(s * 100) + "% of real size, so the spreads and page turns are right but the lettering is a little smaller.";
  $("pNotes").checked = SET.notes; $("pFigs").checked = SET.figures; $("pMsg").textContent = ""; openDialog("dPrint");
};
$("mkBook").onclick = function () { makePrint("book"); }; $("mkProof").onclick = function () { makePrint("proof"); };
$("bSet").onclick = function () {
  $("sTrim").value = SET.trim; $("sSize").value = SET.size; $("sLeft").value = SET.startLeft ? "1" : "0"; $("sCaps").checked = SET.caps; $("sNotes").checked = SET.notes; $("sFollow").checked = SET.follow; $("sSfx").value = SET.sfxWords; $("sCap").value = SET.capWords; $("habits").hidden = !SET.rules.length; $("sFigs").checked = SET.figures; openDialog("dSet");
};
Object.keys(TRIMS).forEach(function (k) { var o = el("option", "", TRIMS[k].name); o.value = k; $("sTrim").append(o); });
[6, 6.5, 7, 7.5, 8, 8.5, 9, 10].forEach(function (n) { var o = el("option", "", n + " pt" + (n === 7.5 ? " (usual)" : "")); o.value = n; $("sSize").append(o); });
function setting(id, fn) { $(id).onchange = function () { fn(this); save(); layout(); addNews(checkMarks(S.script.memo, S.flat, S.book, SET.startLeft)); S.at = Math.min(S.at, S.spreads.length - 1); render(); }; }
setting("sTrim", function (e) { SET.trim = e.value; }); setting("sSize", function (e) { SET.size = +e.value; });
setting("sLeft", function (e) { SET.startLeft = e.value === "1"; }); setting("sCaps", function (e) { SET.caps = e.checked; });
setting("sFigs", function (e) { SET.figures = e.checked; }); setting("sNotes", function (e) { SET.notes = e.checked; }); setting("sFollow", function (e) { SET.follow = e.checked; });
function wordSetting(id, k) { $(id).onchange = function () { SET[k] = this.value; save(); rebuild(false); }; }
wordSetting("sSfx", "sfxWords"); wordSetting("sCap", "capWords");
$("sRules").onclick = function () { SET.rules = []; $("habits").hidden = true; save(); rebuild(false); };
$("mSave").onclick = saveMarks; $("mLoad").onclick = function () { $("markFile").click(); };
$("markFile").onchange = function () { var f = this.files[0]; this.value = ""; if (f) loadMarks(f); };
var sure = false;
$("mForget").onclick = function () {
  if (!sure) { sure = true; this.textContent = "Click again to forget its text and marks here"; setTimeout(function () { sure = false; $("mForget").textContent = "Forget this script"; }, 5000); return; }
  sure = false; this.textContent = "Forget this script"; DB.scripts = DB.scripts.filter(function (x) { return x !== S.script; }); DB.last = null; $("dSet").close(); $("bOpen").onclick(); save();
};
document.addEventListener("beforepaste", function (e) { e.preventDefault(); });
document.addEventListener("paste", function (e) {
  var t = e.target; if (t && t.matches && t.matches("#side input")) return;
  var c = e.clipboardData; if (!c) return;
  var text = c.getData("text/plain"); if (!text) return;
  e.preventDefault(); takePaste(text, c.getData("text/html"));
});
$("pasteBox").addEventListener("input", function () { var t = this.value; if (t.trim()) takePaste(t, ""); });
["dragenter", "dragover"].forEach(function (n) { document.addEventListener(n, function (e) { e.preventDefault(); if (e.dataTransfer) e.dataTransfer.dropEffect = "copy"; document.body.classList.add("over"); }); });
document.addEventListener("dragleave", function (e) { if (!e.relatedTarget) document.body.classList.remove("over"); });
document.addEventListener("drop", function (e) {
  e.preventDefault(); document.body.classList.remove("over");
  var dt = e.dataTransfer, it = Array.from(dt.items || []).filter(function (x) { return x.kind === "file"; })[0], entry = it && it.webkitGetAsEntry ? it.webkitGetAsEntry() : null, f = dt.files && dt.files[0];
  if (entry || f) openEntry(entry, f); else { var t = dt.getData("text/plain"); if (t) takePaste(t, ""); else say(SAY.read); }
});
document.addEventListener("keydown", function (e) {
  if (!S.script || S.view !== "book" || document.querySelector("dialog[open]") || e.metaKey || e.ctrlKey || e.altKey || /^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName)) return;
  if (e.key === "ArrowRight") { step(1); e.preventDefault(); } else if (e.key === "ArrowLeft") { step(-1); e.preventDefault(); }
  else if ((e.key === "r" || e.key === "R") && S.sel !== null) toggleMark(S.sel); else if (e.key === "Escape" && S.sel !== null) { S.sel = null; drawBook(); drawSide(); }
});
document.addEventListener("visibilitychange", function () { if (!document.hidden && live) { clearTimeout(pollTimer); poll(); } });
var rz; window.addEventListener("resize", function () { clearTimeout(rz); rz = setTimeout(function () { if (S.script && S.view === "book") drawBook(); }, 120); });
function drawRecent() {
  var r = $("recent"), l = DB.scripts.filter(function (x) { return x.segments && x.key.indexOf("sample") !== 0; }).slice(0, 4); r.textContent = "";
  if (l.length) { r.append("Look again at: "); l.forEach(function (x, i) { if (i) r.append(", "); r.append(btn(x.name, function () { S.left = []; S.stamp = new Date(x.when); take(x.segments, { key: x.key, name: x.name, again: true }); }, "link")); }); }
}
/* What If? is a disposable view of a snapshot, never a mutation of the book or memo. */
(function () {
  var base = [], order = [], oldStart = 1, oldLeft = false, initialRevision = "", serial = 0, history = [], selected = null;
  var W = function(id) { return document.getElementById(id); };
  function compact(book) { return JSON.stringify([book.start, SET.startLeft, book.pages.map(function(p) {return [p.at,p.span,p.panels.map(function(q){return [q.id,q.text]})]}), S.script.memo.marks.map(function(m){return[m.id,m.label,m.at,m.turn,m.lost]})]); }
  function left(at) {return onTurn(at, oldLeft)}
  function pageLabel(at,sp) {return sp===2?"Pages "+at+"–"+(at+1):"Page "+at}
  function revealStatus(at) {return at===1&&!oldLeft?"Opening page":left(at)?"After a turn":"Already visible"}
  function safeReveal(at){return at===1&&!oldLeft||left(at)}
  function projected(items) {var at=oldStart;return items.map(function(item){var x={item:item,at:at};at+=item.span;return x})}
  function snap() {
    oldStart=S.book.start;oldLeft=SET.startLeft;initialRevision=compact(S.book);serial=0;history=[];
    var T=TRIMS[SET.trim], markById={};S.script.memo.marks.forEach(function(m){if(!m.lost)markById[m.id]=m});
    base=S.book.pages.map(function(p,i){
      var svg=toSvg(drawPage(S.lays[i], opts()));
      return {id:"p"+i,at:p.at,span:p.span,marks:p.panels.filter(function(q){return markById[q.id]}).map(function(q){var m=markById[q.id];return{id:m.id,label:m.label||"Panel "+m.panel,panel:m.panel}}),thumbs:Array.from({length:p.span},function(_,k){return '<svg viewBox="'+(k*T.w)+' 0 '+T.w+' '+T.h+'" role="img" aria-label="'+pageLabel(p.at,p.span)+'">'+svg+'</svg>'})};
    });order=base.slice();selected=order.length?order[0].id:null;
  }
  function storeUndo(){history.push({order:order.slice(),selected:selected});}
  function change(kind){
    var i=order.findIndex(function(x){return x.id===selected});
    if(kind==="insert"){storeUndo();var blank={id:"blank"+(++serial),span:1,at:null,marks:[],thumbs:[]};order.splice(i<0?order.length:i,0,blank);selected=blank.id;}
    else if(kind==="delete"&&i>=0){storeUndo();order.splice(i,1);selected=order[Math.min(i,order.length-1)]?.id||null;}
    else if(kind==="up"&&i>0){storeUndo();var x=order.splice(i,1)[0];order.splice(i-1,0,x)}
    else if(kind==="down"&&i>=0&&i<order.length-1){storeUndo();var x=order.splice(i,1)[0];order.splice(i+1,0,x)}
    else if(kind==="move"&&i>=0){var to=+W("wiMoveTo").value;if(to>=0&&to<order.length&&to!==i){storeUndo();var x=order.splice(i,1)[0];order.splice(to,0,x)}}
    else if(kind==="undo"&&history.length){var old=history.pop();order=old.order;selected=old.selected}
    else if(kind==="reset"){order=base.slice();history=[];selected=order[0]?.id||null}
    paint();
  }
  function stateFor(items) {
    var proj=projected(items), map={};proj.forEach(function(p){map[p.item.id]=p.at});
    var outcomes=[];
    base.forEach(function(p){
      var at=map[p.id], missing=at===undefined;
      p.marks.forEach(function(m){
        var was=revealStatus(p.at), now=missing?"Removed":revealStatus(at), bad=missing||safeReveal(p.at)&&!safeReveal(at), good=!missing&&!safeReveal(p.at)&&safeReveal(at);
        outcomes.push({kind:"Reveal",label:m.label,at:p.at,after:at,before:was,status:now,bad:bad,good:good,changed:missing||at!==p.at||was!==now});
      });
      if(p.span===2){var was=left(p.at)?"Facing spread":"Split across a turn",now=missing?"Removed":left(at)?"Facing spread":"Split across a turn";outcomes.push({kind:"Spread",label:pageLabel(p.at,2),at:p.at,after:at,before:was,status:now,bad:missing||left(p.at)&&!left(at),good:!missing&&!left(p.at)&&left(at),changed:missing||at!==p.at||was!==now})}
    });return{proj:proj,outcomes:outcomes};
  }
  function text(tag,txt,cls){return el(tag,cls||"",txt)}
  function paint(){
    var current=stateFor(order), changed=current.outcomes.filter(function(x){return x.changed}), bad=changed.filter(function(x){return x.bad}), good=changed.filter(function(x){return x.good});
    var n=base.reduce(function(a,x){return a+x.span},0), p=order.reduce(function(a,x){return a+x.span},0);W("wiSummary").textContent=n+" original pages · "+p+" preview pages · "+bad.length+" newly affected · "+good.length+" improved";
    W("wiChanges").textContent="";if(!changed.length)W("wiChanges").append(text("p","No marked reveals or two-page spreads changed position or status.","wiQuiet"));
    else changed.forEach(function(x){var row=text("div","", "wiOutcome"+(x.bad?" wiBad":x.good?" wiGood":""));row.append(text("strong",x.kind+": "+x.label),text("span","Page "+x.at+" → "+(x.after===undefined?"removed":"page "+x.after)),text("span",x.before+" → "+x.status));W("wiChanges").append(row)});
    var pick=W("wiPick");pick.textContent="";order.forEach(function(x,i){var p=current.proj[i], opt=new Option(pageLabel(p.at,x.span)+(x.at===null?" · new blank":" · originally "+pageLabel(x.at,x.span)),x.id);pick.append(opt)});if(selected)pick.value=selected;
    var selector=W("wiMoveTo");selector.textContent="";current.proj.forEach(function(p,i){selector.append(new Option("Position "+(i+1)+" · "+pageLabel(p.at,p.item.span),i))});
    var i=order.findIndex(function(x){return x.id===selected});if(i>=0)selector.value=String(i);
    W("wiUp").disabled=i<=0;W("wiDown").disabled=i<0||i===order.length-1;W("wiDelete").disabled=i<0;W("wiMove").disabled=i<0;W("wiUndo").disabled=!history.length;W("wiReset").disabled=!history.length;
    W("wiEmpty").hidden=!!order.length;W("wiSpread").textContent="";var spreads=[];
    current.proj.forEach(function(p){for(var k=0;k<p.item.span;k++){var slot={item:p.item,at:p.at+k,k:k};if(left(slot.at))spreads.push([slot,null]);else if(spreads.length&&spreads[spreads.length-1][0]&&!spreads[spreads.length-1][1])spreads[spreads.length-1][1]=slot;else spreads.push([null,slot])}});
    spreads.forEach(function(pair){var section=text("section","","wiPair");pair.forEach(function(slot){if(!slot){section.append(text("div","","wiNothing"));return}var item=slot.item,b=btn("",function(){selected=item.id;paint()},"wiThumb");b.setAttribute("aria-pressed",selected===item.id?"true":"false");b.append(text("b","Page "+slot.at));var frame=text("div","","wiPaper");if(item.at!==null)frame.innerHTML=item.thumbs[slot.k];else frame.append(text("p","Blank page"));
      b.append(frame,text("small",item.at===null?"New blank":"Original "+(item.at+slot.k)));
      if(slot.k===0&&item.marks.length){b.append(text("span",item.marks.length+" reveal"+(item.marks.length===1?"":"s")+" · "+revealStatus(slot.at),safeReveal(slot.at)?"wiGood":"wiBad"))}
      if(slot.k===0&&item.span===2&&!left(slot.at))b.append(text("span","Spread split across turn","wiBad"));
      section.append(b)});W("wiSpread").append(section)});
  }
  W("bWhatIf").onclick=function(){if(!S.book||!S.book.pages.length)return;snap();W("wiStale").hidden=true;paint();W("dWhatIf").showModal()};
  W("wiPick").onchange=function(){selected=this.value;paint()};
  [["wiInsert","insert"],["wiDelete","delete"],["wiUp","up"],["wiDown","down"],["wiMove","move"],["wiUndo","undo"],["wiReset","reset"]].forEach(function(x){W(x[0]).onclick=function(){change(x[1])}});
  // If the live source changes, the hypothetical snapshot stays stable until the writer refreshes it.
  var originalRender=render;render=function(){originalRender();W("bWhatIf").disabled=!S.book||!S.book.pages.length;if(W("dWhatIf").open&&S.script&&S.book){W("wiStale").hidden=compact(S.book)===initialRevision}};
  W("wiRefresh").onclick=function(){snap();W("wiStale").hidden=true;paint()};
}());

loadStore(); drawRecent();
if (document.fonts && document.fonts.load) ["DBMain", "DBSfx", "DBExt"].forEach(function (f) { document.fonts.load("12px " + f, f === "DBExt" ? "\u0142" : "A"); });
