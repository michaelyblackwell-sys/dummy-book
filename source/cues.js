/* ---------- Sound effects and captions, however they are typed ---------- */

var SFX_W = "s\\.?f\\.?x\\.?(?![a-z])|fx|sound\\s*(?:effects?|efx|fx)|onomatopoeia";
var CAP_W = "(?:location|time|place|opening|closing|title|narrat(?:ion|or|ive))\\s+(?:captions?|cap|box)|captions?(?:\\s+box)?|text\\s*box|title\\s+card|narrat(?:ion|or|ive)";
var SFX_WEAK = "sounds?|noises?", CAP_WEAK = "capt?\\.?|caps|box|narr\\.?|voice[- ]?over\\s+caption|time\\s*stamp";
var SOUNDS = {};
("aagh aargh achoo ahem argh arf bam bang bash baroom bash beep bing blam blip bloop blub bonk bong boom boing brakka brring bump burp buzz bzzt caw chatter chirp chk chomp choom chop clack clang clank clap clash clatter click clink clomp clop clunk crack crackle crash creak creek croak crunch ding dong drip fizz flap flash flump foom fshh fwip fwoom fwoosh gasp glug gong gulp grr growl gurgle hiss honk howl huff jingle kaboom kapow kerplunk kersplat kchak klang klik klunk knock kraka krack krak krakoom krash kthoom meow moan munch oof patter ping plink plonk plop poof pop pow puff purr rattle rip roar rumble rustle scrape scratch screech shhh shing shunk sizzle skreee slam slap slash slurp smack smash snap snarl sniff snikt snore splash splat splish splosh sploosh squeak squeal squelch squish swish swoosh tap thok thoom thud thump thunk thwack thwap thwip tick tock ting tinkle tonk toot trill twang tweet vroom vwoop wham whack whirr whoosh whomp whump wooosh woof wump yip zap zip zoom").split(" ").forEach(function (w) { SOUNDS[w] = 1; });
var PLACE = /^(meanwhile|elsewhere|later|earlier|the (next|following|previous) (day|morning|night|evening|week|month|year)|that (day|morning|night|evening)|(one|two|three|four|five|six|seven|eight|nine|ten|\d+|several|many|a few) (seconds?|minutes?|hours?|days?|nights?|weeks?|months?|years?) (later|earlier|ago))\b/i;

function wordList(a) {
  return (a || []).map(function (w) { return w.trim(); }).filter(Boolean).map(function (w) { return w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/\s+/g, "\\s+"); });
}
var CUE_RX = {};
function cueRx(own) {
  own = own || {};
  var key = JSON.stringify([own.sfx, own.cap]);
  if (CUE_RX[key]) return CUE_RX[key];
  var os = wordList(own.sfx), oc = wordList(own.cap), end = "(?!\\p{L})";
  var all = os.concat(oc, [CAP_W, SFX_W, SFX_WEAK, CAP_WEAK]).join("|");
  var full = function (l) { return l.length ? new RegExp("^(?:" + l.join("|") + ")$", "iu") : /^(?!)/; };
  return (CUE_RX[key] = {
    // optional balloon number, optional bracket or asterisks, the cue word, its number, a bracketed note, a separator, the text
    line: new RegExp("^(?:\\d{1,2}[.)]?\\s+)?([\\[({<*_~]*)\\s*(" + all + ")" + end + "([*_]*)((?:\\s*(?:#|no\\.?\\s*)?\\d{1,2}|\\s*#?" + TAG + ")(?=\\s*(?:$|[*_:.)\\]=|/\\-\u2013\u2014(])))?([\\])}>]*)((?:\\s*\\([^)]*\\))*)([*_]*)(\\s*(?:[:=|/>,;]+|\\.(?=\\s|$)|[-\u2013\u2014]+)[*_]*|\\t)?\\s*(.*)$", "iu"),
    inside: new RegExp("^(.*?[^\\s\\[({*_])\\s*?[\\s(\\[{*_]+(?=(?:" + os.concat(oc, [SFX_W, "captions?", "cap", "narration"]).join("|") + ")(?:\\s*\\d{1,2})?(?:\\s*\\([^)]*\\))?\\s*:)", "iu"),
    after: new RegExp("^(.+?)\\s*(?:[\\[(]\\s*(" + os.concat([SFX_W, "sound"]).join("|") + ")\\s*[\\])]|(?:[-\u2013\u2014,:]\\s*|\\s)(sfx))\\s*[.:]?$", "iu"),
    ownS: full(os), ownC: full(oc), strongS: full([SFX_W]), strongC: full([CAP_W]), weakS: full([SFX_WEAK]), weakC: full([CAP_WEAK])
  });
}
function capsWord(w) { return /[A-Z]/.test(w) && w === w.toUpperCase(); }

// Reads a line that names itself as a sound effect or a caption. Returns null for anything else.
function cueOf(t, own) {
  var R = cueRx(own), m = R.line.exec(t), open, word, kind, strong, mine, sep, rest, mod, sure = true, tail = "";
  if (m) {
    open = m[1]; word = m[2]; sep = (m[8] || "").replace(/[*_]/g, ""); rest = m[9];
    mine = R.ownS.test(word) ? "sfx" : R.ownC.test(word) ? "caption" : "";
    kind = mine || (R.strongS.test(word) || R.weakS.test(word) ? "sfx" : "caption");
    if (!sep.trim() && /\.$/.test(word) && !mine) sep = ".";
    if (/^capt\.?$/i.test(word) && !/^\s*[:=]/.test(sep)) return null;   // CAPT. HOOK is a person
    strong = mine || R.strongS.test(word) || R.strongC.test(word);
    mod = (m[6] || "").replace(/[()]/g, " ").replace(/\s+/g, " ").trim();
    var shut = !!m[5], brack = /[\[({<]/.test(open), up = capsWord(word), dash = /^\s*[-\u2013\u2014]/.test(sep), spaced = /\s/.test(sep) || /^\s/.test(t.slice(t.indexOf(word) + word.length));
    if (/^\s*[,;/.]/.test(sep) && !up) return null;                  // "Sound, then silence."
    if (dash && !up && !(strong && spaced)) return null;                 // "cap-gun"
    if (brack && !shut) {
      var end = rest.search(/[\])}>]/);
      if (end >= 0) { tail = rest.slice(end + 1).replace(/^[\s.]+/, ""); rest = rest.slice(0, end); }
    }
    if (/[*_~]/.test(open)) rest = rest.replace(/[*_~]+$/, "");
    rest = rest.trim();
    if (!sep && !shut && rest) {
      // Only a space between the label and the words
      if (mod) sure = up || !!mine;
      else if (mine) sure = up;
      else if (up && (strong || kind === "sfx" || /^cap$/i.test(word))) sure = !/narrat/i.test(word) && /^(sfx|fx|cap|captions?)$/i.test(word);
      else if (/^s\.?f\.?x/i.test(word) || /^sound\s*(e|fx)/i.test(word) && capsish(rest) || /^captions?$/i.test(word)) sure = false;
      else return null;
    } else if (!strong && dash) sure = up;
    if (!rest && !sep && !shut && !strong && !up) return null;          // the word "box" by itself
    return { kind: kind, who: word, mod: mod, text: rest, tail: tail, sure: sure };
  }
  m = R.after.exec(t);
  if (m && m[1].length < 60 && !(m[3] && !capsWord(m[3]))) return { kind: "sfx", who: "SFX", mod: "", text: m[1].trim(), tail: "", sure: true };
  return null;
}
function capsish(s) { return /[A-Z]/.test(s) && !/[a-z]{2}/.test(s); }

// "The door slams. SFX: SLAM" becomes the art note and the sound
function splitInside(t, own) {
  var R = cueRx(own), m = R.inside.exec(t);
  if (!m) return null;
  var from = m[0].length, before = t.slice(0, from), b = /[\[({*_]+\s*$/.exec(before), at = b ? from - b[0].length : from;
  var cue = cueOf(t.slice(at), own);
  if (!cue || !cue.text) return null;
  if (/^cap$/i.test(cue.who) && !capsWord(cue.who)) return null;
  return { before: t.slice(0, at).trim(), cue: cue };
}

function soundWords(t) {
  var w = t.toLowerCase().replace(/[^\p{L}\s\-']/gu, " ").split(/[\s\-]+/).filter(Boolean);
  return w.length > 0 && w.length <= 5 && w.every(function (x) { return SOUNDS[x] || SOUNDS[x.replace(/(.)\1+/g, "$1")] || SOUNDS[x.replace(/(.)\1+/g, "$1$1")] || /(.)\1\1/.test(x) || /^[^aeiouy]{3,}$/.test(x) && /^(bz|br|fw|kr|sk|th|zz|gr|sh|hs|ps|pf|kl|ch)/.test(x); });
}
// A sound with no label: "BOOM!", "*creak*", "[CRASH]"
function bareSound(t) {
  var wrapped = /^([*~<\[(_]+)\s*(.+?)\s*[*~>\])_]+[.!]*$/.exec(t), s = wrapped ? wrapped[2] : t;
  if (countWords(s) > 5) return 0;
  if (soundWords(s)) return 2;
  if (/^[*~<]/.test(t) && wrapped && countWords(s) <= 3) return 2;
  return countWords(s) <= 3 && caps(s) && /!$/.test(t) ? 1 : 0;
}
function placeLine(t) {
  if (/^(int|ext)\b/i.test(t) || t.length > 60) return false;
  var pm = PLACE.exec(t);
  if (pm && !caps(t)) return countWords(t.slice(pm[0].length)) <= 3 && !/^\s*[a-z]\S*(s|ed|ing)\b/.test(t.slice(pm[0].length)); // "The next day"
  return caps(t) && (PLACE.test(t) || /\b(1\d{3}|20\d\d)\b/.test(t) || /,\s*\S/.test(t) && /[.\d]$/.test(t));
}
