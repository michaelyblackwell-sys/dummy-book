/* ---------- The printed copy, written as a PDF on this Mac ---------- */

function makePdf(sheets, fonts, measure, title) {
  // sheets: [{w, h, parts:[{draw, x, y, s, clip:[x,y,w,h] in page units}], marks:[...draw items in sheet units]}]
  var chunks = [], len = 0, offs = [], enc = new TextEncoder(), missing = {};
  function put(x) { var b = typeof x === "string" ? enc.encode(x) : x; chunks.push(b); len += b.length; }
  function obj(n, body, stream) {
    offs[n] = len; put(n + " 0 obj\n");
    if (stream) { put("<<" + body + "/Length " + stream.length + ">>\nstream\n"); put(stream); put("\nendstream"); } else put(body);
    put("\nendobj\n");
  }
  var hex4 = function (n) { return ("000" + n.toString(16)).slice(-4); };
  var used = { main: {}, sfx: {}, ext: {} }, R = { main: "F1", sfx: "F2", ext: "F3" };
  function col(c, op) {
    if (c.length === 4) c = "#" + c[1] + c[1] + c[2] + c[2] + c[3] + c[3];
    return [1, 3, 5].map(function (i) { return f2(parseInt(c.substr(i, 2), 16) / 255); }).join(" ") + " " + op + " ";
  }
  function shapes(d) {
    return d.map(function (s) {
      if (s.t === "rect") return (s.fill ? col(s.fill, "rg") : "") + col(s.stroke, "RG") + s.sw + " w " + [s.x, s.y, s.w, s.h].map(f2).join(" ") + (s.fill ? " re B\n" : " re S\n");
      if (s.t === "line") return col(s.stroke, "RG") + s.sw + " w " + [s.x, s.y].map(f2).join(" ") + " m " + [s.x2, s.y2].map(f2).join(" ") + " l S\n";
      if (s.t === "path") return "1 J 1 j " + (s.fill ? col(s.fill, "rg") : "") + (s.stroke ? col(s.stroke, "RG") + f2(s.sw) + " w " : "") + s.c.map(function (c) {
        return c[0] === "Z" ? "h" : c.slice(1).map(f2).join(" ") + " " + ({ M: "m", L: "l", C: "c" })[c[0]];
      }).join(" ") + (s.fill && s.stroke ? " B" : s.fill ? " f" : " S") + " 0 J 0 j\n";
      if (s.t === "balloon") return col(s.fill, "rg") + col(s.stroke, "RG") + s.sw + " w " + balloonPath(s).map(function (c) {
        return c[0] === "Z" ? "h" : c.slice(1).map(f2).join(" ") + " " + ({ M: "m", L: "l", C: "c" })[c[0]];
      }).join(" ") + " B\n";
      var w = measure(s.s, s.fs, s.f), x = s.mid ? s.x - w / 2 : s.end ? s.x - w : s.x, out = col(s.fill, "rg"), run = "", rf = null;
      function flush(nx) { if (run) out += "BT /" + R[rf] + " " + f2(s.fs) + " Tf 1 0 0 -1 " + f2(x0) + " " + f2(s.y) + " Tm <" + run + "> Tj ET\n"; run = ""; x0 = nx; }
      var x0 = x, cx = x;
      for (var ch of s.s) {
        var c = ch.codePointAt(0), k = fonts[s.f].cmap[c] ? s.f : fonts.main.cmap[c] ? "main" : fonts.ext.cmap[c] ? "ext" : null;
        if (!k) { // not in the lettering fonts: a small box keeps its place
          flush(cx); missing[ch] = 1;
          out += col("#0d1016", "RG") + "0.4 w " + [cx + 0.06 * s.fs, s.y - 0.6 * s.fs, 0.46 * s.fs, 0.6 * s.fs].map(f2).join(" ") + " re S\n";
          cx += 0.62 * s.fs; x0 = cx; continue;
        }
        if (k !== rf) { flush(cx); rf = k; }
        var g = fonts[k].cmap[c]; used[k][g] = c; run += hex4(g); cx += fonts[k].adv[g] / fonts[k].upm * s.fs;
      }
      flush(cx);
      return out;
    }).join("");
  }
  put("%PDF-1.5\n%\u00e2\u00e3\u00cf\u00d3\n");
  var n = 3, fontObj = {}, pages = [];
  ["main", "sfx", "ext"].forEach(function (k) { fontObj[k] = n; n += 5; });
  sheets.forEach(function (sh) {
    var c = "1 0 0 -1 0 " + f2(sh.h) + " cm\n" + shapes(sh.marks || []);
    sh.parts.forEach(function (p) {
      c += "q " + [f2(p.s * 1000) / 1000, 0, 0, f2(p.s * 1000) / 1000, f2(p.x - p.clip[0] * p.s), f2(p.y - p.clip[1] * p.s)].join(" ") + " cm " + p.clip.map(f2).join(" ") + " re W n\n" + shapes(p.draw) + "Q\n";
    });
    var cn = n++, pn = n++;
    obj(cn, "", enc.encode(c));
    obj(pn, "<</Type/Page/Parent 2 0 R/MediaBox[0 0 " + sh.w + " " + sh.h + "]/Contents " + cn + " 0 R/Resources<</Font<</F1 " + fontObj.main + " 0 R/F2 " + fontObj.sfx + " 0 R/F3 " + fontObj.ext + " 0 R>>>>>>");
    pages.push(pn + " 0 R");
  });
  ["main", "sfx", "ext"].forEach(function (k) {
    var f = fonts[k], o = fontObj[k], q = function (v) { return Math.round(v * 1000 / f.upm); }, name = { main: "DBMain", sfx: "DBSfx", ext: "DBExt" }[k];
    obj(o, "<</Type/Font/Subtype/Type0/BaseFont/" + name + "/Encoding/Identity-H/DescendantFonts[" + (o + 1) + " 0 R]/ToUnicode " + (o + 4) + " 0 R>>");
    obj(o + 1, "<</Type/Font/Subtype/CIDFontType2/BaseFont/" + name + "/CIDSystemInfo<</Registry(Adobe)/Ordering(Identity)/Supplement 0>>/FontDescriptor " + (o + 2) + " 0 R/CIDToGIDMap/Identity/DW 600/W[0[" + f.adv.map(q).join(" ") + "]]>>");
    obj(o + 2, "<</Type/FontDescriptor/FontName/" + name + "/Flags 4/FontBBox[" + f.bbox.map(q).join(" ") + "]/ItalicAngle 0/Ascent " + q(f.asc) + "/Descent " + q(f.desc) + "/CapHeight 700/StemV 90/FontFile2 " + (o + 3) + " 0 R>>");
    obj(o + 3, "/Length1 " + f.bytes.length, f.bytes);
    var g = Object.keys(used[k]), cm = "/CIDInit /ProcSet findresource begin 12 dict begin begincmap /CMapName /X def /CMapType 2 def 1 begincodespacerange <0000><ffff> endcodespacerange\n";
    for (var i = 0; i < g.length; i += 90) { var part = g.slice(i, i + 90); cm += part.length + " beginbfchar\n" + part.map(function (x) { return "<" + hex4(+x) + "><" + hex4(used[k][x]) + ">"; }).join("\n") + "\nendbfchar\n"; }
    obj(o + 4, "", enc.encode(cm + "endcmap end end"));
  });
  obj(1, "<</Type/Catalog/Pages 2 0 R>>");
  obj(2, "<</Type/Pages/Count " + pages.length + "/Kids[" + pages.join(" ") + "]>>");
  var info = n++;
  obj(info, "<</Title<feff" + Array.from(title).map(function (c) { return c.charCodeAt(0) < 0xd800 && c.length === 1 ? hex4(c.charCodeAt(0)) : "003f"; }).join("") + ">>>");
  var x = len;
  put("xref\n0 " + n + "\n0000000000 65535 f \n");
  for (var i = 1; i < n; i++) put(("000000000" + offs[i]).slice(-10) + " 00000 n \n");
  put("trailer\n<</Size " + n + "/Root 1 0 R/Info " + info + " 0 R>>\nstartxref\n" + x + "\n%%EOF");
  var all = new Uint8Array(len), at = 0;
  chunks.forEach(function (b) { all.set(b, at); at += b.length; });
  return { bytes: all, missing: Object.keys(missing) };
}

function partFor(slot, lays, opt, x, y, s) {
  var T = TRIMS[opt.trim], L = lays[slot.pi];
  return { draw: drawPage(L, opt), x: x, y: y, s: s, clip: [slot.half === 1 ? T.w : 0, 0, T.w, T.h] };
}

// Which story pages go on each side of each folded sheet
function bookletOrder(slots, startLeft) {
  var a = slots.slice();
  if (a.length && onTurn(a[0].at, startLeft)) a.unshift(null);
  while (a.length % 4) a.push(null);
  var N = a.length, sides = [];
  for (var k = 0; k < N / 2; k++) sides.push(k % 2 ? [a[k], a[N - 1 - k]] : [a[N - 1 - k], a[k]]);
  return sides;
}
function bookletPdf(book, lays, opt, fonts, title) {
  var T = TRIMS[opt.trim], W = 792, H = 612, hw = W / 2, s = Math.min((hw - 32) / T.w, (H - 40) / T.h);
  var sheets = bookletOrder(slotsOf(book), opt.startLeft).map(function (side) {
    var parts = [];
    side.forEach(function (sl, i) { if (sl) parts.push(partFor(sl, lays, opt, i ? hw : hw - T.w * s, (H - T.h * s) / 2, s)); });
    return { w: W, h: H, parts: parts, marks: [{ t: "line", x: hw, y: 6, x2: hw, y2: 14, stroke: "#aab2bb", sw: 0.5 }, { t: "line", x: hw, y: H - 14, x2: hw, y2: H - 6, stroke: "#aab2bb", sw: 0.5 }] };
  });
  var r = makePdf(sheets, fonts, opt.measure, title); r.scale = s; r.sheets = sheets.length / 2; return r;
}
function proofPdf(book, lays, opt, fonts, title) {
  var T = TRIMS[opt.trim], W = 612, H = 792, x = (W - T.w) / 2, y = (H - T.h) / 2;
  var page = arguments[5];
  var sheets = slotsOf(book).filter(function (_,i) { return !page || i+1===page; }).map(function (sl) {
    return { w: W, h: H, parts: [partFor(sl, lays, opt, x, y, 1)], marks: opt.trim === "mag" ? [] : [{ t: "rect", x: x, y: y, w: T.w, h: T.h, stroke: "#c3cad1", sw: 0.4 }] };
  });
  return makePdf(sheets, fonts, opt.measure, title);
}
