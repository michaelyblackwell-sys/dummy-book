// tracking, rtf, binder, zip, layout, booklet
const M=require("./harness.js"),{P,ok}=M,fs=require("fs");
const fresh=()=>({panels:[],next:1,marks:[],rows:{}});
function start(t){const m=fresh(),b=P(t),f=M.carryOver(m,b);return{m,b,f}}
function mark(s,page,panel){const f=s.f.find(x=>x.p.at===page&&x.panel===panel-1);s.m.marks.push({id:f.id,text:f.text,label:"r"});M.checkMarks(s.m,s.f,s.b,false);}
function next(s,t){s.b=P(t);s.f=M.carryOver(s.m,s.b);return M.checkMarks(s.m,s.f,s.b,false)}
const T=M.sample, pages=T.split(/\n\n(?=PAGE)/); ok(pages.length===9,"chunks");
let s=start(T); mark(s,4,1); mark(s,9,3); mark(s,3,5);
ok(s.m.marks[0].turn===true&&s.m.marks[1].turn===false,"turn state");
let n=next(s,[...pages.slice(0,2),"PAGE <$n>\nPANEL <$sn>\nA new page about rain.\nTOM\nRain.",...pages.slice(2)].join("\n\n"));
ok(n.some(x=>x.m===s.m.marks[0]&&x.kind==="off"&&x.from===4)&&s.m.marks[0].at===5,"insert page moves reveal off",n);
ok(n.some(x=>x.m===s.m.marks[1]&&x.kind==="on"),"and p9 on");
n=next(s,T); ok(s.m.marks[0].at===4&&s.m.marks[0].turn,"undo restores"); 
n=next(s,T.replace("Full page. A second Ines stands across the desk, holding two cups.\nOTHER INES\nYou're early.","Full page. Another Ines, seated, two cups poured.\nOTHER INES\nYou are late."));
ok(!s.m.marks[0].lost&&s.m.marks[0].at===4,"reworded reveal kept",s.m.marks[0]);
n=next(s,T.replace("Full page. A second Ines stands across the desk, holding two cups.\nOTHER INES\nYou're early.","The kettle whistles.\nTOM\nNobody.")); ok(!s.m.marks[0].lost&&s.m.marks[0].at===4,"fully rewritten in place kept",s.m.marks[0]);
s=start(T);mark(s,4,1);
n=next(s,[...pages.slice(0,3),...pages.slice(4)].join("\n\n")); ok(s.m.marks[0].lost&&n[0].kind==="lost","cut page = lost",n);
n=next(s,T); ok(!s.m.marks[0].lost&&s.m.marks[0].at===4,"comes back");
n=next(s,[pages[0],pages[3],pages[1],pages[2],...pages.slice(4)].join("\n\n")); ok(s.m.marks[0].at===2,"moved page followed",s.m.marks[0].at);
// repeated "Same." panels
s=start(T); mark(s,9,2); mark(s,5,5); next(s,["PAGE <$n>\nPANEL <$sn>\nNew first page.",...pages].join("\n\n")); ok(s.m.marks[0].at===10&&s.m.marks[1].at===6&&s.m.marks[1].panel===5,"Same. panels keep apart",s.m.marks.map(m=>[m.at,m.panel]));
// typing one letter at a time
s=start(T); mark(s,4,1); let full="PAGE <$n>\nPANEL <$sn>\nRain on glass, very slow, a long page.\nTOM\nWait.",bad=0;
for(let i=0;i<=full.length;i++){ next(s,[...pages.slice(0,2),full.slice(0,i),...pages.slice(2)].join("\n\n")); if(s.m.marks[0].lost)bad++; } ok(!bad&&s.m.marks[0].at===5,"typing a page in",[bad,s.m.marks[0].at]);
// cut-and-paste swap of panels in a page
// size
let big=[];for(let p=0;p<150;p++){let t="PAGE "+(p+1);for(let k=0;k<6;k++)t+="\nPANEL "+(k+1)+"\nRoom "+p*7%13+" word"+(p*6+k)+" thing"+(k*p%31)+".\nINES\nLine "+(p*31+k)+" goes here "+(p*k%17)+".";big.push(t)}
let t0=Date.now();s=start(big.join("\n"));mark(s,100,1);let mid=big.slice();mid.splice(20,1);mid=mid.map(x=>x.replace(/Room/g,"Hall"));next(s,mid.join("\n"));let ms=Date.now()-t0;console.log("150 pages, everything reworded:",ms,"ms");ok(s.m.marks[0].at===99,"big",s.m.marks[0].at);

// RTF as Mac Scrivener writes it
const esc=t=>t.replace(/[\\{}]/g,"\\$&").replace(/[\u0080-\uffff]/g,c=>c==="\u2019"?"\\'92":"\\uc0\\u"+c.charCodeAt(0)+" ");
const I={PAGE:0,PANEL:0};
M.rtf=function(t){let prev="";return "{\\rtf1\\ansi\\ansicpg1252\\cocoartf2761\n\\cocoatextscaling0\\cocoaplatform0{\\fonttbl\\f0\\fmodern\\fcharset0 Courier;}\n{\\colortbl;\\red255\\green255\\blue255;}\n{\\*\\expandedcolortbl;;}\n"+t.split("\n").map(l=>{const c=/^[A-Z][A-Z ]+(\(\w+\))?$/.test(l)&&!/^PA(GE|NEL)/.test(l),h=/^PA(GE|NEL)/.test(l),d=(prev==="c")&&!h; prev=c?"c":/^\(/.test(l)?"c":"";return "\\pard\\li"+(c?2880:d?1440:0)+"\\sb240\\ql\\qnatural\\pardirnatural\n\\f0\\fs24 \\cf0 "+esc(l)}).join("\\\n")+"}"};
const rt=M.rtfToParas(M.rtf(T.replace("I didn't light you.","I didn\u2019t light you \u2014 not \u0142\u00f3d\u017a."))), rb=M.parseScript([{title:"",paras:rt}]);
ok(rb.pages.length===9&&rb.lines.every(l=>l.st==="ok"),"rtf parse",rb.lines.filter(l=>l.st!=="ok")); ok(rb.pages[0].panels[2].items[1].text==="I didn\u2019t light you \u2014 not \u0142\u00f3d\u017a.","rtf unicode",rb.pages[0].panels[2]);
ok(M.rtfToParas("{\\rtf1 {\\field{\\*\\fldinst{HYPERLINK \"scrivcmt://AB\"}}{\\fldrslt INES}}\\par <$Scr_Ps::0>Hello.<!$Scr_Ps::0>\\{\\\\Scrv_annot \\\\color=\\{\\\\R=1.0\\} \\\\text=note\n\\\nto self\\\\end_Scrv_annot\\} Bye.\\par}").map(p=>p.t).join("|").replace(/\|+/g,"|")==="INES|Hello.| Bye.","rtf comment+style+annotation",M.rtfToParas("{\\rtf1 {\\field{\\*\\fldinst{HYPERLINK \"scrivcmt://AB\"}}{\\fldrslt INES}}\\par <$Scr_Ps::0>Hello.<!$Scr_Ps::0>\\{\\\\Scrv_annot \\\\color=\\{\\\\R=1.0\\} \\\\text=note\n\\\nto self\\\\end_Scrv_annot\\} Bye.\\par}"));
// layout: every word is lettered, nothing leaves its panel
const opt={trim:"us",size:7.5,caps:true,notes:false,measure:M.measure,startLeft:false};
for(const trim of Object.keys(M.TRIMS)) for(const caps of [true,false]) { const o={...opt,trim,caps},b=P(T); let tight=[];
 b.pages.forEach(p=>{const L=M.layPage(p,o);L.panels.forEach(c=>{const want=c.q.items.filter(i=>i.k!=="desc").map(i=>caps||i.k==="sfx"?i.text.toUpperCase():i.text).join(" ").replace(/\s/g,""),got=c.letter.boxes.map(x=>x.lines.join("")).join("").replace(/\s/g,"");
  ok(want.replace(/-/g,"")===got.replace(/-/g,""),"words kept p"+p.at,[want,got]);
  c.letter.boxes.forEach((x,i)=>{ok(x.x>=c.r.x-.1&&x.y>=c.r.y-.1&&x.x+x.w<=c.r.x+c.r.w+.1&&x.y+x.h<=c.r.y+c.r.h+.1,"inside panel "+trim+" p"+p.at,[x.x,x.y,x.w,x.h,c.r]); c.letter.boxes.forEach((z,j)=>{if(j>i)ok(x.x+x.w<=z.x+.1||z.x+z.w<=x.x+.1||x.y+x.h<=z.y+.1||z.y+z.h<=x.y+.1,"no overlap "+trim+p.at)})});
  if(!c.letter.fits)tight.push([p.at,p.panels.indexOf(c.q)+1,c.letter.size]);})}); console.log(trim,caps,"too full:",JSON.stringify(tight)); }
// booklet order for 10 pages and 8 and 5
const pagesOnly=(n,l)=>M.bookletOrder(Array.from({length:n},(_,i)=>({at:i+1})),l).map(s=>s.map(x=>x?x.at:0).join("|")).join(" ");
console.log(pagesOnly(10,false)); ok(pagesOnly(8,false)==="8|1 2|7 6|3 4|5","order 8",pagesOnly(8,false)); ok(pagesOnly(7,true)==="7|0 1|6 5|2 3|4","order 7 left",pagesOnly(7,true));
M.done();
