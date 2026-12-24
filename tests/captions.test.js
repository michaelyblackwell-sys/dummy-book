
// unlabelled captions set to the right, (OFF) speakers, joined balloons, names list. Text made up.
const M=require("./harness.js"),{ok}=M;
const R=(ind,cent)=>[["PAGE 1",0],["PANEL 1",0],["Six Weeks Earlier",cent?400:222],["Oda, in an apron, counts loaves in the cold shop.",0],["ODA",180],["-BUT THE BREAD ROSE ANYWAY.",108],["PELL(OFF)",180],["GOOD.",108],["PANEL 2",0],["Pell on the stairs.",0],["PELL",180],["NO",108],["(cont)",63],["IT WAS HUNGRY, ODA.",108],["ODA (OFF)",180],["THEY ARE ALL HUNGRY!",108],["PANEL 3",0],["Oda shuts the till.",0],["ODA",180],["OUT",108],["PELL ON THE RADIO",180],["FINE",108]].map(([t,i])=>({t,i:ind?i:null,c:false}));
const J=b=>b.pages[0].panels.map(q=>q.items.map(i=>i.k[0]+":"+(i.who||"")+(i.mod?"("+i.mod+")":"")+":"+i.text).join("|"));
for(const [ind,c] of [[1,0],[1,1],[0,0]]){const b=M.parseScript([{title:"",paras:R(ind,c)}]),j=J(b);
 ok(b.names.sort().join()==="CAPTION,ODA,PELL,PELL ON THE RADIO"||b.names.sort().join()==="ODA,PELL,PELL ON THE RADIO","names "+ind,b.names);
 ok(j[1]==="d::Pell on the stairs.|b:PELL:NO|b:PELL(cont):IT WAS HUNGRY, ODA.|b:ODA(OFF):THEY ARE ALL HUNGRY!","join "+ind,j[1]); ok(j[0].endsWith("b:ODA:-BUT THE BREAD ROSE ANYWAY.|b:PELL(OFF):GOOD."),"off "+ind,j[0]);
 if(ind){ok(j[0].startsWith("c:CAPTION:Six Weeks Earlier|d::Oda"),"far caption",j[0]);ok(b.lines.every(l=>l.st==="ok"),"no flags",b.lines.filter(l=>l.st!=="ok"));}
 else{const l=b.lines[2];ok(l.st!=="ok","flagged with no indent",l);}}
let b=M.P("PAGE 1\nPANEL 1\nA Quiet Harbour\nBoats knock together in the dark.\nODA\nHELLO?\nPANEL 2\nThe Next Morning\nSun on the boats.\nODA\nOH.");ok(b.lines[2].why==="short"&&b.lines[7].k==="caption"&&b.lines[7].why==="place","plain captions flagged",b.lines.map(l=>[l.t,l.k,l.why]));
b=M.P("PAGE 1\nPANEL 1\nLater that night Oda walks home alone in the rain.\nODA\nHELLO?");ok(b.lines[2].k==="desc"&&b.lines[2].st==="ok","sentence starting with later",b.lines[2]);
M.done();
