
// characters: one person under several labels, figures never touch the lettering or change its size. Text made up.
const M=require("./harness.js"),{ok,P}=M,o0={trim:"us",size:7.5,caps:true,notes:false,measure:M.measure,startLeft:false};
for(const [n,m,k,a] of [["PELL","","PELL",0],["PELL","OFF","PELL",1],["PELL","off panel","PELL",1],["OLD MILLER OVER THE RADIO","","OLD MILLER",1],["ODA (OFF)".slice(0,3),"O.P.","ODA",1],["ODA V.O.","","ODA",1],["ODA VO","","ODA",1],["ODA","shouting","ODA",0],["ODA OFF-PANEL","","ODA",1],["ODA ON PHONE","","ODA",0],["ODA","on phone","ODA",0],["ODA","from phone","ODA",1],["GEOFF","","GEOFF",0],["OFFICER","","OFFICER",0],["COOPER","","COOPER",0],["VOICE FROM RADIO","","VOICE",1],["DR. OP","","DR. OP",0],["ODA","cont","ODA",0]]){const w=M.whoIs(n,m);ok(w.key===k&&w.away===!!a,"who "+n+"/"+m,w);}
function run(b,ed,figures,o){const cast=M.growCast({},M.castOfBook(b));return {cast,lays:b.pages.map((p,i)=>M.layPage(p,{...o0,...o,figures,cast,people:q=>M.peopleIn(q,cast,ed&&ed(q))}))};}
const big=[M.sample];let s=3;const R=n=>(s=(s*48271)%2147483647)%n,W="NOT A SINGLE LOAF WAS LEFT IN THE SHOP WHEN WE CAME DOWN THE STAIRS THIS MORNING".split(" "),N=["ODA","PELL","MARGIT THE BAKER","TWO","BEN","ODA(OFF)","PELL OVER THE RADIO"];
for(let t=0;t<60;t++){let x="PAGE 1";const np=1+R(9);for(let p=0;p<np;p++){x+="\nPANEL "+(p+1)+"\nArt note for this one goes here.";for(let i=R(6);i>0;i--)x+="\n"+(R(8)===0?"SFX\nTONK":N[R(7)]+"\n"+Array.from({length:1+R(22)},()=>W[R(W.length)]).join(" ")+".");}big.push(x);}
let figs=0,sq=0;
for(const t of big) for(const trim of ["us","manga"]) for(const notes of [false,true]){const b=P(t),A=run(b,null,true,{trim,notes}),B=run(b,null,false,{trim,notes});
 A.lays.forEach((L,i)=>L.panels.forEach((c,j)=>{const d=B.lays[i].panels[j]; ok(c.letter.size===d.letter.size&&c.letter.fits===d.letter.fits,"same size",[c.letter.size,d.letter.size]);
  sq+=(c.stand.squeezed||[]).length; c.stand.figs.forEach(f=>{figs++;const h=f.h,x1=f.x-.12*h,x2=f.x+.12*h,y1=f.foot-1.0*h;ok(y1>=c.r.y&&f.foot+f.fs*1.2<=c.r.y+c.r.h+.1&&x1>c.r.x-6&&x2<c.r.x+c.r.w+6,"inside",[f,c.r]);c.letter.boxes.forEach(z=>ok(x2<z.x+.5||x1>z.x+z.w-.5||y1>=z.y+z.h-.5,"clear of lettering",[f.key,f.h,z.lines]));});
  c.stand.figs.forEach((f,a)=>c.stand.figs.forEach((g,b2)=>{if(b2>a)ok(Math.abs(f.x-g.x)>=.15*(f.h+g.h)*.8,"apart",[f.x,g.x,f.h,g.h]);}));}));
 ok(A.lays.every(L=>M.toSvgSafe(M.drawPage(L,{...o0,trim,notes,figures:true}))),"no NaN");}
console.log(figs+" figures, "+sq+" had no room");
// edits
const b=P("PAGE 1\nPANEL 1\nRoom.\nODA\nHI.\nPELL(OFF)\nHELLO.\nPANEL 2\nRoom.\nODA AND PELL\nRUN!"),C=M.growCast({},M.castOfBook(b)); ok(Object.keys(C).join()==="ODA,PELL"&&C.ODA.color!==C.PELL.color&&C.ODA.kind==="n","cast",C);
const q=b.pages[0].panels[0]; ok(M.peopleIn(q,C).here.join()==="ODA"&&M.peopleIn(q,C).away.join()==="PELL","off"); ok(M.peopleIn(q,C,{put:["PELL"]}).here.join()==="ODA,PELL","put in"); ok(M.peopleIn(q,C,{out:["ODA"]}).here.length===0,"take out"); ok(M.peopleIn(b.pages[0].panels[1],C).here.join()==="ODA,PELL","two at once");
M.done();
