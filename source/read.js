/* ---------- Reading files: RTF, Scrivener projects, zip ---------- */

// A paragraph is {t: text, i: left indent in points or null, c: centred}
function cleanTags(s) {
  return s
    .replace(/<!?\$Scr_[^>]*>/g, "")
    .replace(/\{\\Scrv_(annot|fn)[\s\S]*?\\end_Scrv_\1\}/g, "")
    .replace(/\u00a0/g, " ");
}

var CP1252 = "\u20ac\u0081\u201a\u0192\u201e\u2026\u2020\u2021\u02c6\u2030\u0160\u2039\u0152\u008d\u017d\u008f\u0090\u2018\u2019\u201c\u201d\u2022\u2013\u2014\u02dc\u2122\u0161\u203a\u0153\u009d\u017e\u0178";
function cp1252(n) { return n >= 0x80 && n < 0xa0 ? CP1252[n - 0x80] : String.fromCharCode(n); }

function rtfToParas(rtf) {
  var paras = [], stack = [], text = "", i = 0, n = rtf.length;
  var st = { skip: false, uc: 1 };
  var li = 0, fi = 0, qc = false, skipChars = 0, started = false;
  var SKIP = { fonttbl: 1, colortbl: 1, stylesheet: 1, info: 1, pict: 1, header: 1, footer: 1, headerl: 1, headerr: 1, headerf: 1, footerl: 1, footerr: 1, footerf: 1, fldinst: 1, listtable: 1, listoverridetable: 1, generator: 1, nonshppict: 1, themedata: 1, listtext: 1 };
  var SYM = { emdash: "\u2014", endash: "\u2013", lquote: "\u2018", rquote: "\u2019", ldblquote: "\u201c", rdblquote: "\u201d", bullet: "\u2022", tab: "\t", emspace: " ", enspace: " " };
  function put(s) {
    if (st.skip) return;
    if (skipChars > 0) { skipChars--; return; }
    text += s;
  }
  function endPara() { if (st.skip) return; paras.push({ t: text, i: (li + Math.max(fi, -li)) / 20, c: qc }); text = ""; }
  while (i < n) {
    var ch = rtf[i];
    if (ch === "{") { stack.push({ skip: st.skip, uc: st.uc }); skipChars = 0; i++; }
    else if (ch === "}") { st = stack.pop() || st; skipChars = 0; i++; }
    else if (ch === "\\") {
      var nx = rtf[i + 1];
      if (nx === undefined) break;
      if (/[a-zA-Z]/.test(nx)) {
        var m = /^([a-zA-Z]+)(-?\d+)? ?/.exec(rtf.substr(i + 1, 60));
        var w = m[1], arg = m[2] === undefined ? null : parseInt(m[2], 10);
        i += 1 + m[0].length;
        if (SKIP[w]) st.skip = true;
        else if (w === "par" || w === "sect" || w === "page" || w === "cell" || w === "row") endPara();
        else if (w === "line") put("\u2028");
        else if (w === "pard") { li = 0; fi = 0; qc = false; }
        else if (w === "li") li = arg || 0;
        else if (w === "fi") fi = arg || 0;
        else if (w === "qc") qc = true;
        else if (w === "ql" || w === "qr" || w === "qj") qc = false;
        else if (w === "uc") st.uc = arg === null ? 1 : arg;
        else if (w === "u") { if (skipChars > 0) skipChars = 0; put(String.fromCharCode(arg < 0 ? arg + 65536 : arg)); if (!st.skip) skipChars = st.uc; }
        else if (w === "bin") i += Math.max(0, arg || 0);
        else if (SYM[w]) put(SYM[w]);
      } else if (nx === "'") {
        put(cp1252(parseInt(rtf.substr(i + 2, 2), 16) || 63)); i += 4;
      } else if (nx === "\n" || nx === "\r") {
        endPara(); i += 2; if (nx === "\r" && rtf[i] === "\n") i++;
      } else if (nx === "*") { st.skip = true; i += 2; }
      else if (nx === "~") { put(" "); i += 2; }
      else if (nx === "_") { put("-"); i += 2; }
      else if (nx === "-") { i += 2; }
      else { put(nx); i += 2; }
    } else if (ch === "\n" || ch === "\r") i++;
    else { put(ch); i++; }
  }
  if (text) paras.push({ t: text, i: (li + Math.max(fi, -li)) / 20, c: qc });
  return splitBreaks(paras);
}

function splitBreaks(paras) {
  // Tags such as Scrivener's annotations can span paragraphs, so clean the whole text first.
  var out = [], joined = paras.map(function (p) { return p.t; }).join("\n");
  if (/\\Scrv_(annot|fn)/.test(joined)) {
    var j = -1;
    joined = joined.replace(/\{\\Scrv_(annot|fn)[\s\S]*?\\end_Scrv_\1\}/g, function (s) { return s.replace(/[^\n]/g, ""); });
    joined.split("\n").forEach(function (t) { j++; paras[j] = { t: t, i: paras[j].i, c: paras[j].c }; });
  }
  paras.forEach(function (p) {
    cleanTags(p.t).split(/\u2028|\u2029|\x0b|\f/).forEach(function (t) { out.push({ t: t, i: p.i, c: !!p.c }); });
  });
  return out;
}

function plainToParas(txt) {
  txt = cleanTags(txt.replace(/^\ufeff/, "").replace(/\r\n?/g, "\n"));
  return txt.split(/\n|\u2028|\u2029|\x0b|\f/).map(function (t) {
    var m = /^[ \t]*/.exec(t)[0], w = 0;
    for (var k = 0; k < m.length; k++) w += m[k] === "\t" ? 36 : 7.2;
    return { t: t, i: w > 0 ? w : null, c: false };
  });
}

// Safari hands over a web version of what was copied. It is only used for indents, never for the words.
function indentsFromHtml(html, paras) {
  try {
    var doc = new DOMParser().parseFromString(html, "text/html");
    var rules = {}, css = "";
    doc.querySelectorAll("style").forEach(function (s) { css += s.textContent; });
    css.replace(/p\.(\w+)\s*\{([^}]*)\}/g, function (_, c, b) { rules[c] = b; return ""; });
    var list = [];
    doc.querySelectorAll("p, div, li").forEach(function (el) {
      if (el.querySelector("p, div, li")) return;
      var s = (rules[el.className] || "") + ";" + (el.getAttribute("style") || "");
      var left = null, m;
      if ((m = /margin:\s*[\d.]+\w*\s+[\d.]+\w*\s+[\d.]+\w*\s+([\d.]+)/.exec(s))) left = parseFloat(m[1]);
      if ((m = /margin-left:\s*([\d.]+)/.exec(s))) left = parseFloat(m[1]);
      if ((m = /text-indent:\s*(-?[\d.]+)/.exec(s)) && left !== null) left += parseFloat(m[1]);
      list.push({ t: el.textContent.replace(/\s+/g, " ").trim(), i: left, c: /text-align:\s*center/.test(s) });
    });
    list = list.filter(function (x) { return x.t; });
    var body = paras.filter(function (p) { return p.t.trim(); });
    if (list.length !== body.length) return paras;
    for (var k = 0; k < body.length; k++) if (list[k].t !== cleanTags(body[k].t).replace(/\s+/g, " ").trim()) return paras;
    for (k = 0; k < body.length; k++) { body[k].i = list[k].i; body[k].c = list[k].c; }
  } catch (e) { /* the plain text is enough */ }
  return paras;
}

function textToParas(name, text) {
  return /^\s*\{\\rtf/.test(text) ? rtfToParas(text) : plainToParas(text);
}

/* Scrivener binder: which documents are in the draft, in order */
function decodeXml(s) {
  return s.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1").replace(/&#x([0-9a-f]+);/gi, function (_, h) { return String.fromCodePoint(parseInt(h, 16)); })
    .replace(/&#(\d+);/g, function (_, d) { return String.fromCodePoint(+d); })
    .replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, "&");
}
function readBinder(xml) {
  // A small reader for the only four tags needed, so it behaves the same everywhere.
  var re = /<BinderItem\b([^>]*?)(\/?)>|<\/BinderItem>|<Title>([\s\S]*?)<\/Title>|<IncludeInCompile>\s*(\w+)\s*<\/IncludeInCompile>|<\/Binder>/g;
  var root = { kids: [] }, stack = [root], m;
  while ((m = re.exec(xml))) {
    if (m[0] === "</Binder>") break;
    var top = stack[stack.length - 1];
    if (m[1] !== undefined) {
      var at = function (k) { var a = new RegExp("\\b" + k + '="([^"]*)"').exec(m[1]); return a ? a[1] : ""; };
      var it = { uuid: at("UUID"), id: at("ID"), type: at("Type"), title: "", include: false, kids: [] };
      top.kids.push(it);
      if (!m[2]) stack.push(it);
    } else if (m[0] === "</BinderItem>") { if (stack.length > 1) stack.pop(); }
    else if (m[3] !== undefined) { if (stack.length > 1) top.title = decodeXml(m[3]).trim(); }
    else if (m[4] !== undefined) top.include = /^yes$/i.test(m[4]);
  }
  var draft = null;
  (function find(l) { l.forEach(function (x) { if (!draft && x.type === "DraftFolder") draft = x; find(x.kids); }); })(root.kids);
  if (!draft) return null;
  return { top: root.kids.filter(function (x) { return x.type !== "TrashFolder"; }), draft: draft };
}
function nodeId(x) { return x.uuid || x.id; }
var NOT_TEXT = /^(PDF|Image|WebArchive|Movie|Sound|WebPage|Other|QuickTime)$/i;
function under(x) { var out = []; (function go(l) { l.forEach(function (k) { out.push(k); go(k.kids); }); })(x.kids); return out; }

// Every folder that could be a book of its own
function binderFolders(b) {
  var out = [];
  (function go(l, depth, inDraft) {
    l.forEach(function (x) {
      var d = inDraft || x === b.draft, n = under(x).filter(function (k) { return !k.kids.length && !NOT_TEXT.test(k.type); }).length;
      if (x.kids.length && n) out.push({ id: x === b.draft ? "all" : nodeId(x), title: x.title || "Untitled folder", depth: depth, count: n, draft: x === b.draft });
      go(x.kids, depth + 1, d);
    });
  })(b.top, 0, false);
  return out;
}
// The documents of one folder, in binder order. "all" is the whole draft.
function pickDocs(b, id) {
  var node = null, inDraft = false;
  if (id === "all") { node = b.draft; inDraft = true; }
  else b.top.forEach(function (t) { [t].concat(under(t)).forEach(function (x) { if (!node && nodeId(x) === id && x.kids.length) { node = x; inDraft = t === b.draft || under(b.draft).indexOf(x) >= 0; } }); });
  if (!node) return null;
  var l = under(node).filter(function (x) { return !NOT_TEXT.test(x.type); }), obey = inDraft && l.some(function (x) { return x.include && !x.kids.length; });
  return {
    title: node.title,
    docs: (id === "all" ? [] : [node]).concat(l.filter(function (x) { return !obey || x.include; })).map(function (x) { return { uuid: x.uuid, id: x.id, title: x.kids.length ? "" : x.title, folder: x.kids.length > 0 ? x.title : "" }; }),
    left: obey ? l.filter(function (x) { return !x.include && !x.kids.length; }).map(function (x) { return x.title || "an untitled document"; }) : []
  };
}
// More than one book in the draft: page numbers start again, or several folders each hold several documents
function manyBooks(b, segments) {
  var last = 0, again = 0;
  segments.forEach(function (s) { s.paras.forEach(function (p) { var m = matchPage(p.t.trim()); if (m && !m.doubt && !m.cont && m.n) { if (m.n <= last) again++; last = m.n; } }); });
  if (again) return true;
  if (last > 1) return false;
  return binderFolders(b).filter(function (f) { return !f.draft && f.count > 1 && !matchPage(f.title); }).filter(function (f) { return pickInDraft(b, f.id); }).length > 1;
}
function pickInDraft(b, id) { return under(b.draft).some(function (x) { return nodeId(x) === id; }); }
function docPaths(d) {
  var p = [];
  if (d.uuid) p.push("Files/Data/" + d.uuid + "/content.rtf");
  if (d.id) p.push("Files/Docs/" + d.id + ".rtf", d.id + ".rtfd/TXT.rtf");
  return p;
}

/* Zip reader, for zipped Scrivener projects and backups */
async function unzip(buf) {
  var v = new DataView(buf), u8 = new Uint8Array(buf), e = buf.byteLength - 22, files = {};
  while (e >= 0 && v.getUint32(e, true) !== 0x06054b50) e--;
  if (e < 0) throw new Error("not a zip");
  var count = v.getUint16(e + 10, true), p = v.getUint32(e + 16, true);
  for (var k = 0; k < count; k++) {
    if (v.getUint32(p, true) !== 0x02014b50) break;
    var method = v.getUint16(p + 10, true), size = v.getUint32(p + 20, true), nl = v.getUint16(p + 28, true),
      xl = v.getUint16(p + 30, true), cl = v.getUint16(p + 32, true), off = v.getUint32(p + 42, true);
    var name = new TextDecoder().decode(u8.subarray(p + 46, p + 46 + nl));
    files[name] = { method: method, size: size, off: off };
    p += 46 + nl + xl + cl;
  }
  return {
    names: Object.keys(files),
    text: async function (name) {
      var f = files[name], s = f.off + 30 + v.getUint16(f.off + 26, true) + v.getUint16(f.off + 28, true);
      var raw = u8.slice(s, s + f.size);
      if (f.method === 0) return new TextDecoder().decode(raw);
      var ds = new Blob([raw]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
      return new Response(ds).text();
    }
  };
}
