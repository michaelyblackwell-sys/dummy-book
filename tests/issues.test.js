// capital-letter dialogue, with and without indents; projects holding many issues. All text made up.
const M=require("./harness.js"),{ok}=M;
const S=["PAGE 7:0","PANEL 1:0","A bakery before dawn. Flour hangs in the air.:0","ODA:180","IT ROSE TWICE!:107","PELL:180","NO WAY:107","PANEL 2:0","The oven door swings open.:0","ODA ON THE INTERCOM:180","SOMEBODY FED IT WHILE WE WERE ASLEEP. WE LOCKED THE PANTRY.:107","(cont):63","WHO HAS THE KEY?:107","PELL:180","ME:107"];
const mk=(rows,ind)=>M.parseScript([{title:"",paras:rows.map(r=>{const i=r.lastIndexOf(":");return{t:r.slice(0,i),i:ind?+r.slice(i+1):null}})}]);
const show=b=>b.pages.map(p=>p.panels.map(q=>q.items.map(i=>i.k+"/"+(i.who||"")+"/"+i.text).join(" ; ")).join(" || ")).join("\n");
for(const ind of [true,false]){ const b=mk(S,ind),T=ind?"indents":"none";
 ok(b.lines.every(l=>l.st==="ok"),"base flags "+T,b.lines.filter(l=>l.st!=="ok")); ok(b.pages[0].panels[0].items.length===3&&b.pages[0].panels[0].items[2].text==="NO WAY"&&b.pages[0].panels[1].items.length===4&&b.pages[0].panels[1].items[2].linked,"base "+T,show(b));
 const X=[["SFX:180|TONK:107","sfx","TONK"],["SFX:180|KRAKA THOOM!:107","sfx","KRAKA THOOM!"],["SFX:0|TONK:0","sfx","TONK"],["CAPTION:180|DAWN:107","caption","DAWN"],["CAPTION:180|LATER THAT DAY:107","caption","LATER THAT DAY"],["CAPTION:180|THE BAKERY HAD NOT CLOSED IN NINE YEARS.:107","caption","THE BAKERY HAD NOT CLOSED IN NINE YEARS."],["NARRATOR:180|NOBODY SLEPT:107","caption","NOBODY SLEPT"],["SFX\\: TONK:0","sfx","TONK"],["CAP\\: DAWN:107","caption","DAWN"],["(SFX\\: TONK):63","sfx","TONK"],["CAPTION (ODA):180|I KNEW:107","caption","I KNEW"],["ODA (CAPTION):180|I KNEW:107","caption","I KNEW"],["SFX (OVEN):180|TONK:107","sfx","TONK"]];
 for(const [t,k,w] of X) for(const at of [2,3,5,7,9,13,15]){ const add=t.replace(/\\/g,"").split("|"); const b=mk([...S.slice(0,at),...add,...S.slice(at)],ind); const all=b.pages[0].panels.flatMap(q=>q.items);
  ok(all.some(i=>i.k===k&&i.text===w),T+" at"+at+" "+t,show(b)); ok(b.lines.every(l=>l.st==="ok"),T+" flags at"+at+" "+t,b.lines.filter(l=>l.st!=="ok").map(l=>[l.t,l.k,l.why]));
  ok(all.filter(i=>i.k==="balloon").length===6-1&&all.filter(i=>i.k==="desc").length===2,T+" rest kept at"+at+" "+t,show(b)); }
 for(const w of ["THOOM!","WHAM","SPLOOSH!"]) for(const at of [3,5,9]) for(const col of [0,180]){const b=mk([...S.slice(0,at),w+":"+col,...S.slice(at)],ind);ok(b.lines.find(l=>l.t===w).st!=="ok"&&show(b).includes("sfx/SFX/"+w),T+" bare "+w+at+"/"+col,show(b));}
}
// --- a project with many issues
const B=[]; let uid=0; const kids={}; const tx={};
const doc=(t,text,inc="Yes")=>{const u="U"+(++uid);tx[u]=text;return `<BinderItem UUID="${u}" Type="Text"><Title>${t}</Title><MetaData><IncludeInCompile>${inc}</IncludeInCompile></MetaData></BinderItem>`};
const fol=(id,t,k,type="Folder")=>`<BinderItem UUID="${id}" Type="${type}"><Title>${t}</Title><MetaData><IncludeInCompile>Yes</IncludeInCompile></MetaData><Children>${k.join("")}</Children></BinderItem>`;
const pg=(n,w)=>`PAGE ${n}\nPANEL 1\n${w} ${n} room.\nODA\nTHIS IS ${w} ${n}!`;
const issue=(id,w,n,mid)=>fol(id,"Issue "+w,[...Array.from({length:n},(_,i)=>i===2&&mid?mid+doc("",pg(i+1,w)):doc("",pg(i+1,w)))]);
const series=(id,t,k)=>fol(id,t,k);
const xml=(draftKids,out="")=>`<ScrivenerProject><Binder>${fol("D","Manuscript",draftKids,"DraftFolder")}${out}${fol("R","Research",[doc("PAGE 9","x"),`<BinderItem UUID="P" Type="PDF"><Title>pic</Title></BinderItem>`],"ResearchFolder")}${fol("TR","Trash",[fol("TX","Old issue",[doc("","PAGE 1")])],"TrashFolder")}</Binder></ScrivenerProject>`;
const segs=(b,id)=>pickDocs(b,id).docs.map(d=>({title:d.title,paras:M.plainToParas(tx[d.uuid]||"")})); const {pickDocs}=M;
const extra=doc("Extra Page","PANEL 1\nAn extra room.\nPELL\nHELLO AGAIN!"), notes=doc("Outline","Some loose thoughts.\nNothing else.");
let b=M.readBinder(xml([series("S1","The Bakery",[issue("I5","Two",4,extra),issue("I6","Three",3),notes]),series("S2","Second Series",[issue("J1","I",2)])]));
ok(M.binderFolders(b).map(f=>f.depth+f.title+f.count).join("|")==="0Manuscript11|1The Bakery9|2Issue Two5|2Issue Three3|1Second Series2|2Issue I2|0Research1","folders",M.binderFolders(b)); // PDF and Trash left out
ok(M.manyBooks(b,segs(b,"all")),"many"); let v=M.parseScript(segs(b,"I6")); ok(v.pages.length===3&&v.pages[2].panels[0].text.includes("Three 3"),"issue Three");
v=M.parseScript(segs(b,"I5")); ok(v.pages.length===5&&v.pages[2].typed===null&&v.pages[2].panels.length===1&&v.pages[1].panels.length===1&&v.lines.some(l=>l.why==="newpage"),"extra page on its own",v.pages.map(p=>[p.typed,p.at,p.panels.length]));
b=M.readBinder(xml([],fol("I7","Issue Four",[doc("",pg(1,"X"),"No"),doc("",pg(2,"X"),"No")]))); ok(M.parseScript(segs(b,"I7")).pages.length===2,"outside the draft"); ok(M.binderFolders(b)[0].id==="I7","listed");
b=M.readBinder(xml([issue("I6","Three",3)])); ok(!M.manyBooks(b,segs(b,"all")),"one issue is one book");
b=M.readBinder(xml([1,2,3].map(n=>fol("F"+n,"Page "+n,[doc("",`PAGE ${n}\nPANEL 1\nRoom.`),doc("","PANEL 2\nDoor.")])))); ok(!M.manyBooks(b,segs(b,"all")),"folder per page"); v=M.parseScript(segs(b,"all")); ok(v.pages.length===3&&v.pages.every(p=>p.panels.length===2),"doc per panel",v.pages.length);
b=M.readBinder(xml([fol("I1","Issue",[doc("",pg(1,"A")),doc("",pg(2,"A")),doc("Scrap","A loose thought."),doc("",pg(3,"A")),doc("Skip me","PAGE 9","No")])])); v=M.parseScript(segs(b,"I1")); ok(v.pages.length===3&&v.lines.some(l=>l.why==="loose")&&pickDocs(b,"I1").left[0]==="Skip me","loose doc flagged",v.lines.filter(l=>l.st!=="ok"));
ok(pickDocs(b,"nope")===null,"missing folder");
M.done();
