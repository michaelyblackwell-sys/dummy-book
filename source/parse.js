/* ---------- Reading the script: pages, panels, balloons ---------- */

var ONES = "zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen".split(" ");
var TENS = "x x twenty thirty forty fifty sixty seventy eighty ninety".split(" ");
var W1 = "(?:one|two|three|four|five|six|seven|eight|nine)";
var WORDNUM = "(?:(?:one hundred(?: and)?(?:[ -]))?(?:(?:twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety)(?:[ -]?" + W1 + "\\b)?|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|" + W1 + ")|one hundred)\\b";
var TAG = "<\\$[A-Za-z]+(?::[^>]*)?>";
var NUM = "(?:" + TAG + "|\\d+|" + WORDNUM + ")";
var RE_PAGE = new RegExp("^[\\s#*=_\\-\\[]*(?:pages?|pgs?\\.?)\\s*#?\\s*(" + NUM + ")((?:\\s*(?:-|\u2013|\u2014|/|&|,|\\+|\\bto\\b|\\band\\b)\\s*(?:pages?\\s*)?" + NUM + ")*)(.*)$", "i");
var RE_PANEL = new RegExp("^[\\s#*=_\\-\\[]*(?:panels?|pnl\\.?)\\s*#?\\s*(" + NUM + ")((?:\\s*(?:-|\u2013|&|\\band\\b)\\s*" + NUM + ")*)(.*)$", "i");
var RE_TAG_G = new RegExp(TAG, "g");
var FLOAT = /^(floating text|title|titles|credits|logo|sign|text)\b/i;
var SILENT = /^\(?\s*(no copy|no dialogue|no dialog|silent|no text|silent panel)\s*\)?\.?$/i;
var NOTNAME = /^(int\b|ext\b|cut to|the end|end\b|end of|splash|full page|double[- ]page|close on|wide on|fade|smash|to be continued|same|later|notes?\b)/i;

function wordToNum(s) {
  s = s.toLowerCase().trim();
  if (/^\d+$/.test(s)) return +s;
  var n = 0;
  s.split(/[ -]+/).forEach(function (w) {
    if (w === "hundred") n = (n || 1) * 100;
    else if (ONES.indexOf(w) > 0) n += ONES.indexOf(w);
    else if (TENS.indexOf(w) > 1) n += TENS.indexOf(w) * 10;
    else { var m = /^(twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety)(.+)$/.exec(w); if (m) n += TENS.indexOf(m[1]) * 10 + Math.max(0, ONES.indexOf(m[2])); }
  });
  return n || null;
}
function caps(s) { return /[A-Z\u00c0-\u00de\u0100-\u024f]/.test(s) && !/[a-z\u00df-\u00f6\u00f8-\u00ff]/.test(s); }
function restOk(r) {
  r = r.trim();
  if (!r) return true;
  if (/^[(\[:.,;|\u2013\u2014\-\])*_=]/.test(r)) return true;
  if (/^\(?\d+ panels?/i.test(r) || /^cont/i.test(r)) return true;
  return caps(r.replace(RE_TAG_G, ""));
}
function trimRest(r) { return r.replace(/^[\s:.,;|\u2013\u2014\-\])*_=]+/, "").replace(/[\s*_=]+$/, "").trim(); }

function matchPage(t) {
  var m = RE_PAGE.exec(t);
  if (!m) return null;
  if (!restOk(m[3])) return { doubt: true };
  var nums = [m[1]].concat(m[2].match(new RegExp(NUM, "gi")) || []);
  var typed = nums.map(function (x) { return x[0] === "<" ? null : wordToNum(x); });
  var rest = trimRest(m[3]), span = 1;
  if (nums.length > 1) {
    var a = typed[0], b = typed[typed.length - 1];
    span = a !== null && b !== null ? Math.max(1, Math.min(8, b - a + 1)) : nums.length;
  } else if (/double[- ]page|double spread|two[- ]page spread|\bdps\b/i.test(rest)) span = 2;
  return { n: typed[0], span: span, rest: rest, cont: /^\(?cont(inued|'?d|\u2019d)?\b/i.test(rest) };
}
function matchPanel(t) {
  var m = RE_PANEL.exec(t);
  if (!m) return null;
  var r = m[3];
  if (!restOk(r) && !/^\s+["\u201c]?[A-Z]/.test(r)) return { doubt: true };
  return { rest: r.trim().replace(/^[:.,;|\u2013\u2014\-\])*_=]+\s*/, "").replace(/^\*+|\*+$/g, "").trim(), many: !!m[2] };
}
function stripName(t) {
  return t.replace(RE_TAG_G, "").replace(/^\s*\d+[.)]?\s+/, "").replace(/^[\s.#*@]+/, "").replace(/[\s:*]+$/, "").trim();
}
function splitName(t) {
  var s = stripName(t), m = /^(.*?)\s*((?:\([^)]*\)?\s*)+)$/.exec(s);
  return m && m[1] ? { name: m[1].trim(), mod: m[2].replace(/[()]/g, " ").replace(/\s+/g, " ").trim() } : { name: s, mod: "" };
}
function nameLike(t) {
  if (t.length > 60) return false;
  var s = splitName(t);
  if (!s.name || s.name.length > 36 || /[.!?\u2026,;]$/.test(s.name) && !/\b(DR|MR|MRS|MS|JR|SR|ST)\.$/.test(s.name)) return false;
  if (NOTNAME.test(s.name) || s.name.split(/\s+/).length > 5) return false;
  return caps(s.name);
}
function speakerKind(name, mod) {
  if (/^(cap|captions?|narration)\b/i.test(mod || "") || /(^|[\s\-\u2013\u2014/])(caption|narration|cap)s?$/i.test(name) || /^(caption|narrat(ion|or))\b/i.test(name)) return "caption";
  if (/^s\.?fx\b|^sound effect/i.test(mod || "") || /^s\.?f\.?x\b/i.test(name)) return "sfx";
  return FLOAT.test(name) ? "float" : "balloon";
}
function countWords(s) { return (s.trim().match(/\S+/g) || []).length; }
function lineKey(t) { return t.replace(/\s+/g, " ").trim().toLowerCase(); }
function median(a) { a = a.slice().sort(function (x, y) { return x - y; }); return a.length ? a[a.length >> 1] : null; }

// segments: [{title, paras}]   fixes: {lineKey: kind} set by the writer   own: the writer's own labels {sfx: [], cap: []}
function parseScript(segments, fixes, own) {
  fixes = fixes || {};
  var L = [];
  // Where most documents hold a page each, one with no page heading is something else
  function holds(seg, f) { return seg.paras.some(function (p) { var m = f(p.t.trim()); return m && !m.doubt; }); }
  var full = segments.filter(function (s) { return s.paras.some(function (p) { return p.t.trim(); }); });
  var byPage = full.length > 2 && full.filter(function (s) { return holds(s, matchPage) || (matchPage(s.title || "") || { doubt: 1 }).doubt !== 1; }).length > full.length / 2;
  segments.forEach(function (seg, si) {
    var first = L.length, has = false;
    seg.paras.forEach(function (p) {
      var t = p.t.replace(/[ \t]+$/, "").replace(/^\s+/, "");
      if (!t) { if (L.length > first) L[L.length - 1].gap = true; return; }
      var pg = matchPage(t);
      if (pg && !pg.doubt) has = true;
      L.push({ t: t, i: p.c ? 400 : p.i, doc: si });
    });
    // A document named "Page 4" whose text has no page heading still starts a page.
    if (!has && L.length > first && seg.title) {
      var tp = matchPage(seg.title);
      if (tp && !tp.doubt) { L.splice(first, 0, { t: seg.title, i: null, doc: si, fromTitle: true }); has = true; }
    }
    if (!has && byPage && L.length > first && L.slice(0, first).some(function (l) { return !l.loose; })) {
      if (holds(seg, matchPanel)) { // a bonus page, a cover: panels, but no page number
        var pn1 = matchPanel(L[first].t);
        if (pn1 && !pn1.doubt) L.splice(first, 0, { t: seg.title || "Page with no heading", i: null, doc: si, extra: true });
        else L[first].extra = true;
      } else for (var j = first; j < L.length; j++) L[j].loose = true;
    }
  });

  var hasPanels = L.some(function (l) { var p = matchPanel(l.t); return p && !p.doubt; });
  // Scripts that number panels "1." instead of "Panel 1"
  var numbered = !hasPanels && L.filter(function (l) { return /^\d{1,2}[.)]\s*(\S|$)/.test(l.t); }).length >= 2;

  // First pass: what is certain
  L.forEach(function (l) {
    var fx = fixes[lineKey(l.t)], pg = matchPage(l.t), pn;
    l.fix = fx || null;
    if (fx && fx !== "page" && fx !== "panel") { l.k = fx; return; }
    if (l.loose && !fx) { l.k = "loose"; return; }
    if (l.extra && !fx) { l.k = "page"; l.pg = { n: null, span: 1, rest: l.t }; return; }
    if (pg && (!pg.doubt || fx === "page")) { l.k = "page"; l.pg = pg.doubt ? { n: null, span: 1, rest: "" } : pg; return; }
    if (fx === "page") { l.k = "page"; l.pg = { n: null, span: 1, rest: "" }; return; }
    pn = matchPanel(l.t);
    if (pn && (!pn.doubt || fx === "panel")) { l.k = "panel"; l.pn = pn.doubt ? { rest: "" } : pn; return; }
    if (fx === "panel") { l.k = "panel"; l.pn = { rest: l.t }; return; }
    if (numbered && /^\d{1,2}[.)]/.test(l.t)) { l.k = "panel"; l.pn = { rest: l.t.replace(/^\d{1,2}[.)]\s*/, "") }; return; }
    if ((pg && pg.doubt) || (pn && pn.doubt)) l.doubt = true;
    if (SILENT.test(l.t)) { l.k = "silent"; return; }
    l.cue = cueOf(l.t, own);
    l.snd = l.cue ? 0 : bareSound(l.t);
  });

  // Indents used by this script, when the source has them
  var descI = [], dlgI = [], nameI = [];
  L.forEach(function (l, x) {
    if (l.k || l.cue || l.snd === 2 || l.i === null) return;
    var pv = L[x - 1], nx = L[x + 1];
    if (pv && !nameLike(l.t) && (pv.k || !nameLike(pv.t)) && !/^\(/.test(l.t)) descI.push(l.i);
    if (nameLike(l.t) && nx && !nx.k && !nameLike(nx.t)) { nameI.push(l.i); if (nx.i !== null && !/^\(/.test(nx.t)) dlgI.push(nx.i); }
  });
  var dI = descI.length ? Math.min.apply(null, descI) : null, gI = median(dlgI), cI = median(nameI);
  var useIndent = dI !== null && gI !== null && Math.abs(gI - dI) > 9;

  var pages = [], front = [], names = {}, page = null, panel = null, speaker = null, wait = false, lastDlg = null, num = 0;
  // "(cont)" joins two balloons, so a short capital line above it is speech, not a name
  var RE_JOIN = /^\((cont|link|join|beat|pause)/i;
  function aboveJoin(x) { var pv = L[x - 1]; return !!L[x + 1] && RE_JOIN.test(L[x + 1].t) && !!pv && !pv.k && nameLike(pv.t); }
  L.forEach(function (l, x) {
    var pv = L[x - 1], nx = L[x + 1];
    if (aboveJoin(x)) return;
    if (l.k || l.cue || l.snd === 2 || placeLine(l.t) || pv && pv.cue && !pv.cue.text) return;
    if (nameLike(l.t) && nx && !nx.k && !nx.cue && !nameLike(nx.t)) names[splitName(l.t).name.toUpperCase()] = 1;
  });
  // Some writers type every line of dialogue in capitals. Then a mixed-case line can't be speech, and a capital one probably is.
  var capSaid = 0, mixSaid = 0;
  L.forEach(function (l, x) { var nx = L[x + 1]; if (!l.k && !l.cue && names[splitName(l.t).name.toUpperCase()] && nameLike(l.t) && nx && !nx.k && !nx.cue && !/^\(/.test(nx.t)) { if (caps(nx.t)) capSaid++; else mixSaid++; } });
  var loud = capSaid >= 2 && capSaid >= 3 * mixSaid;
  if (loud) {
    names = {};
    // Short speeches such as "NO WAY" look like names, so settle who speaks here, two lines at a time
    for (var x0 = 0; x0 < L.length; x0++) {
      var l0 = L[x0], a0 = L[x0 + 1], b0 = L[x0 + 2];
      if (l0.k) continue;
      if (l0.cue) { if (!l0.cue.text && a0 && !a0.k && !a0.cue) x0++; continue; }
      if (l0.snd === 2 || placeLine(l0.t) || !nameLike(l0.t) || !a0 || a0.k || a0.cue || !caps(a0.t) && !/^\(/.test(a0.t)) continue;
      if (!nameLike(a0.t)) { names[splitName(l0.t).name.toUpperCase()] = 1; x0++; continue; }
      if (!b0 || b0.k || b0.cue || !caps(b0.t) || /^\(/.test(b0.t) || nameLike(b0.t) || names[splitName(l0.t).name.toUpperCase()]) { l0.pair = true; names[splitName(l0.t).name.toUpperCase()] = 1; x0++; }
    }
  }
  function shortUnder(l, x) { var nx = L[x + 1]; return (l.i === null || l.i === dI) && x > 0 && L[x - 1].k === "panel" && !!nx && !nx.k && !nx.cue && !nameLike(nx.t) && countWords(l.t) <= 6 && !/[.!?:,;]$/.test(l.t) && !caps(l.t); }
  function known(t) { return !!names[splitName(t).name.toUpperCase()]; }

  function newPanel(rest, implicit) {
    panel = { items: [], head: "", implicit: !!implicit };
    page.panels.push(panel);
    if (!implicit) { speaker = null; wait = false; lastDlg = null; }
  }
  function ensurePanel() { if (!panel) { newPanel("", true); page.notes.forEach(function (t) { panel.items.push({ k: "desc", text: t }); }); page.notes = []; } }
  function addItem(it) { ensurePanel(); panel.items.push(it); return it; }
  function note(t) { if (panel) panel.items.push({ k: "desc", text: t }); else page.notes.push(t); }
  function spoken(sp, text, linked) {
    var k = sp.kind || speakerKind(sp.name, sp.mod), clean = text.replace(RE_TAG_G, "").replace(/\s+/g, " ").trim();
    if (!clean) return;
    lastDlg = addItem({ k: k, who: sp.name, mod: sp.mod, text: clean, linked: !!linked });
  }

  function useCue(l, c) {
    var sp = { name: c.who, mod: c.mod, kind: c.kind }, more = splitInside(c.text, own);
    spoken(sp, more ? more.before : c.text);
    if (more) useCue(l, more.cue);
    if (c.tail) { var t = splitInside(c.tail, own), cc = t ? null : cueOf(c.tail, own); if (t) { note(t.before); useCue(l, t.cue); } else if (cc && cc.text) useCue(l, cc); else note(c.tail); }
    speaker = { name: c.who, mod: c.mod, kind: c.kind }; wait = false;
    if (!c.sure && l.st === "ok") { l.st = "unsure"; l.why = "cue"; }
  }
  // What a speaker says, with any sound or caption typed on the same line taken out
  function speak(l, sp, text, linked) {
    var more = sp.kind ? null : splitInside(text, own);
    spoken(sp, more ? more.before : text, linked);
    if (more) { var keep = sp; useCue(l, more.cue); speaker = keep; if (l.st === "ok") { l.st = "unsure"; l.why = "cuein"; } }
  }

  L.forEach(function (l, x) {
    var nx = L[x + 1], m, inline;
    l.st = "ok";
    if (l.k === "page") {
      if (l.pg.cont && page) { l.page = pages.length - 1; return; }
      num += 1;
      page = { typed: l.pg.n, span: l.pg.span, head: l.pg.rest, notes: [], panels: [], line: x };
      if (/splash/i.test(l.pg.rest)) page.splash = true;
      pages.push(page); panel = null; speaker = null; wait = false; lastDlg = null;
      l.page = pages.length - 1;
      if (l.extra && !l.fix) { l.st = "unsure"; l.why = "newpage"; page.extra = true; }
      return;
    }
    if (l.k === "loose") { l.st = "unread"; l.why = "loose"; return; }
    if (!page) { l.k = "front"; front.push(l.t); return; }
    l.page = pages.length - 1;
    if (l.k === "panel") {
      if (panel && panel.implicit) {
        // Lettering typed above the first panel heading belongs to that panel, not to one of its own
        page.notes = panel.items.filter(function (it) { return it.k === "desc"; }).map(function (it) { return it.text; });
        panel.items = panel.items.filter(function (it) { return it.k !== "desc"; });
        panel.implicit = false; speaker = null; wait = false; lastDlg = null;
        for (var y = page.line + 1; y < x; y++) if (L[y].st === "ok" && /^(sfx|caption|both|dlg)$/.test(L[y].k)) { L[y].st = "unsure"; L[y].why = "early"; }
      } else newPanel();
      l.panel = page.panels.length - 1;
      if (l.pn.rest) {
        var pc = cueOf(l.pn.rest, own), pi = splitInside(l.pn.rest, own);
        if (pc && pc.text) useCue(l, pc);
        else if (pi) { note(pi.before); useCue(l, pi.cue); }
        else if (pc) { speaker = { name: pc.who, mod: pc.mod, kind: pc.kind }; wait = true; }
        else if ((m = /^\(([^)]*)\)\s*(.*)$/.exec(l.pn.rest))) { panel.head = m[1]; if (m[2]) panel.items.push({ k: "desc", text: m[2] }); }
        else if (caps(l.pn.rest) && l.pn.rest.length < 24) panel.head = l.pn.rest;
        else panel.items.push({ k: "desc", text: l.pn.rest });
      }
      return;
    }
    function mark() { l.panel = panel ? page.panels.length - 1 : undefined; }
    if (l.k === "skip") { speaker = null; wait = false; mark(); return; }
    if (l.k === "silent") { ensurePanel(); panel.silent = true; wait = false; lastDlg = null; mark(); return; }
    if (l.fix) {
      if (l.k === "char") { speaker = splitName(l.t); names[speaker.name.toUpperCase()] = 1; wait = true; }
      else if (l.k === "dlg") { spoken(speaker || { name: "?", mod: "" }, l.t); wait = false; }
      else if (l.k === "caption" || l.k === "sfx") {
        var fc = l.cue || cueOf(l.t, own); wait = false;
        if (fc && !fc.text) { l.k = "cue"; speaker = { name: fc.who, mod: fc.mod, kind: l.fix }; wait = true; }
        else if (!fc && (m = /^(?:\d+[.)]?\s+)?([^:\t]{1,48}?)\s*(?::\s*|\t+)(\S.*)$/.exec(l.t)) && nameLike(m[1])) spoken({ name: splitName(m[1]).name, mod: splitName(m[1]).mod, kind: l.k }, m[2]);
        else { if (fc && fc.tail) note(fc.tail); spoken({ name: fc ? fc.who : l.k === "sfx" ? "SFX" : "CAPTION", mod: fc ? fc.mod : "", kind: l.k }, fc ? fc.text : l.t); }
      }
      else if (l.k === "desc") { if (panel) panel.items.push({ k: "desc", text: l.t }); else page.notes.push(l.t); wait = false; }
      mark(); return;
    }
    // A line that says what it is
    if (l.cue && l.cue.text) { l.k = l.cue.kind; useCue(l, l.cue); mark(); return; }
    if (l.cue && !(wait && speaker.kind && nx && nx.k)) {
      l.k = "cue"; ensurePanel(); speaker = { name: l.cue.who, mod: l.cue.mod, kind: l.cue.kind }; wait = true; mark(); return;
    }
    // A habit the writer confirmed: lines set in this place, or short lines right under a panel heading
    var hab = !l.cue && !wait && !/^\(/.test(l.t) && (own && own.rules || []).filter(function (r) { return r.i !== undefined ? l.i !== null && Math.abs(r.i - l.i) < 4 : shortUnder(l, x); })[0];
    if (hab) { l.k = hab.kind; spoken({ name: hab.kind === "sfx" ? "SFX" : "CAPTION", mod: "", kind: hab.kind }, l.t); speaker = null; lastDlg = null; mark(); return; }
    // Set further right than the names, or centred, with no label: a caption
    if (!(wait && speaker.kind) && !l.cue && l.i !== null && dI !== null && l.i > dI + 36 && countWords(l.t) <= 25 && !/^\(/.test(l.t) && (cI !== null ? l.i > cI + 14 && !(wait && gI !== null && gI > cI) : l.i >= 400 && !nameLike(l.t))) {
      l.k = "caption"; l.far = true; wait = false; spoken({ name: "CAPTION", mod: "", kind: "caption" }, l.t); speaker = null; lastDlg = null; mark(); return;
    }
    // Whatever follows a speaker's name is what they say
    if (wait && speaker.kind) {
      var nextName = nameLike(l.t) && known(l.t) && nx && !nx.k && !nx.cue && !nameLike(nx.t);
      if (/^\([^)]*\)?$/.test(l.t) && !l.snd && nx && !nx.k && !nx.cue && !(nameLike(nx.t) && known(nx.t))) { l.k = "paren"; speaker = { name: speaker.name, kind: speaker.kind, mod: (speaker.mod ? speaker.mod + ", " : "") + l.t.replace(/[()]/g, "").trim() }; mark(); return; }
      if (!nextName) { l.k = speaker.kind; if (/^\(/.test(l.t)) { l.st = "unsure"; l.why = "cue"; } spoken(speaker, l.t); wait = false; mark(); return; }
      wait = false;
    }
    if (wait) {
      if (/^\([^)]*\)?$/.test(l.t)) { l.k = "paren"; speaker = { name: speaker.name, mod: (speaker.mod ? speaker.mod + ", " : "") + l.t.replace(/[()]/g, "").trim() }; mark(); return; }
      if (!(nameLike(l.t) && nx && !nx.k && !nameLike(nx.t) && names[splitName(l.t).name.toUpperCase()] && L[x - 1].gap)) {
        l.k = "dlg"; speak(l, speaker, l.t, speaker.linked); speaker = { name: speaker.name, mod: speaker.mod }; wait = false; mark(); return;
      }
    }
    // Name and line together: "INES: Hello."
    inline = /^(?:\d+[.)]?\s+)?([^:\t]{1,48}?)\s*(?::\s*|\t+)(\S.*)$/.exec(l.t.replace(RE_TAG_G, "").trim());
    if (inline) { // the digit test keeps clock times such as 10:30 whole
      var sp = splitName(inline[1]), isKnown0 = names[sp.name.toUpperCase()];
      if (nameLike(inline[1]) && !/^\d+$/.test(inline[2].charAt(0) + inline[1].slice(-1)) || isKnown0) {
        l.k = "both"; speaker = sp; names[sp.name.toUpperCase()] = 1; speak(l, sp, inline[2]); wait = false; mark(); return;
      }
      if (/^[A-Z][\w'\u2019]+( [A-Z][\w'\u2019]+)?$/.test(sp.name) && !/^(note|panel|page|setting|time|location)/i.test(sp.name)) l.maybe = true;
    }
    // More of the same sound on the next line
    if (lastDlg && lastDlg.k === "sfx" && caps(l.t) && countWords(l.t) <= 3 && !known(l.t) && !l.pair && !placeLine(l.t)) {
      l.k = "sfx"; l.st = "unsure"; l.why = "moresfx"; spoken({ name: "SFX", mod: "", kind: "sfx" }, l.t); mark(); return;
    }
    // A sound, a time or place, or a quotation with no label. All go in the book, and all are flagged.
    if (!known(l.t) && l.snd && !(l.snd === 1 && loud && lastDlg && lastDlg.k === "balloon") && !(l.snd === 1 && NOTNAME.test(l.t)) && !(useIndent && l.i !== null && Math.abs(l.i - gI) < 9 && lastDlg)) {
      l.k = "sfx"; l.st = "unsure"; l.why = "sound"; spoken({ name: "SFX", mod: "", kind: "sfx" }, l.t); speaker = null; lastDlg = null; mark(); return;
    }
    if (!known(l.t) && placeLine(l.t)) { l.k = "caption"; l.st = "unsure"; l.why = "place"; spoken({ name: "CAPTION", mod: "", kind: "caption" }, l.t); speaker = null; lastDlg = null; mark(); return; }
    if (!lastDlg && /^["\u201c][^"\u201d]+["\u201d]$/.test(l.t)) { l.k = "caption"; l.st = "unsure"; l.why = "quote"; spoken({ name: "CAPTION", mod: "", kind: "caption" }, l.t); speaker = null; lastDlg = null; mark(); return; }
    // A name alone on its line
    var indentName = useIndent && cI !== null && l.i !== null && Math.abs(l.i - cI) < 9 && Math.abs(cI - gI) > 9 && Math.abs(cI - dI) > 9;
    var asName = nameLike(l.t) || (indentName && l.t.length < 40);
    if (asName) {
      var nm = splitName(l.t), isKnown = names[nm.name.toUpperCase()];
      if (nx && !nx.k && !nx.cue && nx.page === undefined && !(loud && !caps(nx.t) && !/^\(/.test(nx.t) && !indentName) && (indentName || l.pair || !nameLike(nx.t) || isKnown && !names[splitName(nx.t).name.toUpperCase()])) {
        if (indentName || !(useIndent && l.i !== null && Math.abs(l.i - dI) < 9 && cI !== null && Math.abs(cI - dI) > 9)) {
          l.k = "char"; speaker = nm; names[nm.name.toUpperCase()] = 1; wait = true; mark(); return;
        }
      } else if (isKnown || indentName) { l.k = "char"; wait = false; mark(); return; }
    }
    // Brackets straight after a balloon link the next balloon to it
    if (lastDlg && speaker && /^\([^)]*\)$/.test(l.t) && countWords(l.t) <= 4 && nx && !nx.k) {
      l.k = "paren"; speaker = { name: speaker.name, mod: l.t.replace(/[()]/g, "").trim(), linked: true }; wait = true; mark(); return;
    }
    // Second paragraph of a balloon, or a new art note?
    if (lastDlg && speaker) {
      if (useIndent && l.i !== null) {
        if (Math.abs(l.i - gI) < 9) { l.k = speaker.kind || "dlg"; speak(l, speaker, l.t, true); mark(); return; }
      } else if (loud) {
        if (caps(l.t) && !nameLike(l.t)) { l.k = speaker.kind || "dlg"; speak(l, speaker, l.t, true); mark(); return; }
      } else { l.st = "unsure"; l.why = "after"; }
    }
    var ins = splitInside(l.t, own);
    if (ins) { l.k = "mix"; note(ins.before); useCue(l, ins.cue); mark(); return; }
    l.k = "desc";
    if (l.st === "ok" && shortUnder(l, x)) { l.st = "unsure"; l.why = "short"; }
    if (l.maybe) { l.st = "unsure"; l.why = "name"; }
    if (l.doubt) { l.st = "unread"; l.why = "heading"; }
    if (asName && l.st === "ok" && !(panel && !panel.items.length)) { l.st = "unsure"; l.why = "caps"; }
    if (panel) panel.items.push({ k: "desc", text: l.t }); else page.notes.push(l.t);
    lastDlg = null;
    mark();
  });

  pages.forEach(function (p) {
    if (!p.panels.length) p.panels.push({ items: p.notes.map(function (t) { return { k: "desc", text: t }; }), head: "", implicit: true });
    p.panels.forEach(function (q) {
      q.words = q.items.reduce(function (a, it) { return a + (it.k === "desc" ? 0 : countWords(it.text)); }, 0);
      q.desc = q.items.filter(function (it) { return it.k === "desc"; }).map(function (it) { return it.text; }).join(" ");
      q.text = q.items.map(function (it) { return (it.who ? it.who + " " : "") + it.text; }).join(" / ");
    });
    p.words = p.panels.reduce(function (a, q) { return a + q.words; }, 0);
  });
  // Safety net: every word of every line has to have reached its panel, or the line is flagged
  var bags = {};
  L.forEach(function (l) {
    if (l.st !== "ok" || l.page === undefined || /^(page|panel|front|silent|skip|cue)$/.test(l.k) && l.k !== "cue") return;
    var key = l.page + ":" + l.panel, p = pages[l.page];
    if (!bags[key]) {
      var q = p.panels[l.panel === undefined ? 0 : l.panel], b = bags[key] = {};
      ((q ? q.items.map(function (it) { return [it.who, it.mod, it.text].join(" "); }).join(" ") : "") + " " + p.notes.join(" ")).toLowerCase().replace(/[\p{L}\p{N}]+/gu, function (w) { b[w] = 1; return ""; });
    }
    var lost = (l.t.replace(RE_TAG_G, "").replace(/^\s*\d+[.)]?\s+/, "").toLowerCase().match(/[\p{L}\p{N}]+/gu) || []).filter(function (w) { return !bags[key][w] && !(l.cue && (/^\d+$/.test(w) || bags[key][w.replace(/\d+$/, "")])); });
    if (lost.length) { l.st = "unread"; l.why = l.k === "char" || l.k === "cue" || l.k === "paren" ? "empty" : "lost"; }
  });
  var start = pages.length && pages[0].typed > 1 ? pages[0].typed : 1, at = start;
  pages.forEach(function (p) { p.at = at; at += p.span; });
  if (!pages.length) L.forEach(function (l) { l.st = "unread"; l.why = "nopage"; });
  return { pages: pages, lines: L, indents: { desc: dI, dlg: gI, name: cI }, front: front, start: start, end: at - 1, names: Object.keys(names) };
}
