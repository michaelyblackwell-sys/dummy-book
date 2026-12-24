const M=require("./harness.js"),{P,ok}=M;
const b=P(M.sample);
console.log(b.pages.map(p=>p.at+(p.span>1?"+":"")+":"+p.panels.map(q=>q.items.map(i=>i.k[0]).join("")||"-").join(" ")).join("\n"));
console.log(b.lines.filter(l=>l.st!=="ok").map(l=>l.st+" "+l.why+" "+l.t));
ok(b.pages.length===9,"pages",b.pages.length); ok(b.end===10,"end",b.end);
const sig=x=>JSON.stringify(x.pages.map(p=>[p.at,p.span,p.panels.map(q=>q.items.map(i=>[i.k,i.who||"",i.mod||"",i.text]))]));
// typed numbers, words, blank lines, colon headings
let n=0,k=0; const words=["","ONE","TWO","THREE","FOUR","FIVE","SIX","SEVEN","EIGHT","NINE","TEN","ELEVEN"];
const typed=(pg,pn,sep)=>{let n=0,k=0;return M.sample.split("\n").map(l=>{
 if(/^PAGES /.test(l)){n+=2;k=0;return pg.replace("PAGE","PAGES")+(words===pg?"":"")+"@"+(n-1)+(sep||"-")+"@"+n} if(/^PAGE /.test(l)){n++;k=0;return pg+"@"+n} if(/^PANEL/.test(l)){k++;return pn(k)} return l}).join("\n")};
ok(sig(P(typed("PAGE ",k=>"PANEL "+k).replace(/@/g,"")))===sig(b),"typed digits");
ok(sig(P(typed("PAGE ",k=>"Panel "+k+":"," AND ").replace(/@(\d+)/g,(_,d)=>words[d])))===sig(b),"words+colon");
ok(sig(P(typed("PAGE ",k=>"PANEL "+k).replace(/@(\d+)/g,"$1 (5 PANELS)").replace(/ \(5 PANELS\)-/,"-")))===sig(b),"panel count suffix");
// blank lines everywhere
ok(sig(P(M.sample.replace(/\n/g,"\n\n")))===sig(b),"double spaced",0);
// inline style
const inl=M.sample.replace(/^([A-Z][A-Z ]+(?: \([A-Z]+\))?)\n(\(shouting\)\n)?(?!PANEL|PAGE)(.+)$/gm,(m,a,par,c)=>/^(PAGE|PANEL)/.test(a)?m:a+(par?" (shouting)":"")+": "+c);
ok(sig(P(inl))===sig(b),"inline names");
const cap=M.sample.replace(/PANEL <\$sn>\n(.+)/g,"PANEL <$sn>. $1"); ok(sig(P(cap))===sig(b),"desc on panel line");
// traps
for(const [t,want] of [["Page 3 of the diary falls open.",0],["PAGE FROM A LOGBOOK",0],["PAGE TWENTY-ONE",21],["Page Twenty Two - Splash",22],["PAGE 12 (CONT)",12],["PG. 4",4],["PAGE ONE HUNDRED AND TWO",102],["PAGE <$n:page>",null],["**PAGE 5**",5],["Pages of the logbook",0],["PAGE 7: THE DOCK",7]]){const m=M.matchPage(t); ok(want===0?(!m||m.doubt):(m&&!m.doubt&&m.n===want),"page:"+t,m);}
const e=P("PAGE 1\nPANEL 1\nA room.\nINES\nHello.\nShe turns away from the glass.\nPANEL 2\nPanel 2 shows the door.\nTOM\nPANEL 3\nTom at the door.\nTOM\nWhat?\n(link)\nWhat now?\nPAGE 3\nPANEL 1\nEnd.");
console.log(e.lines.map(l=>[l.k,l.st,l.why||"",l.t].join(" | ")).join("\n")); 
ok(e.pages[1].typed===3&&e.pages[1].at===2,"mismatch noted");
// fixes
const f=P("PAGE 1\nPANEL 1\nA room.\nINES\nHello.\nShe turns.",{"she turns.":"dlg"}); ok(f.pages[0].panels[0].items.length===3&&f.pages[0].panels[0].items[2].k==="balloon","fix",f.pages[0].panels[0]);
// indents settle the second paragraph
const ind=[["PAGE 1",0],["PANEL 1",0],["A room.",0],["INES",150],["Hello.",80],["And goodbye.",80],["She turns.",0],["Tom",150],["Fine",80]].map(([t,i])=>({t,i}));
const g=P(ind); console.log(g.lines.map(l=>[l.k,l.st,l.t].join("|")).join("  ")); ok(g.lines.map(l=>l.k).join()==="page,panel,desc,char,dlg,dlg,desc,char,dlg","indents");
ok(P("just some prose\nwith no headings").pages.length===0,"none"); ok(P("").pages.length===0,"empty");
ok(P("PAGE 1\n1. A room.\nINES: Hi.\n2. A door.\n3. Out.").pages[0].panels.length===3,"numbered");
ok(P("PAGE 1\nSPLASH. The rock.\nINES\nHi.").pages[0].panels.length===1,"splash no panel");
// every line is accounted for
for(const x of [b,e,g]) ok(x.lines.every(l=>l.k&&l.st),"all lines labelled");
M.done();
