// The sample script that ships with the page: every line is read, and the big reveal sits on a page turn.
const M=require("./harness.js"),{ok}=M,fs=require("fs"),path=require("path");
const b=M.P(fs.readFileSync(path.join(__dirname,"..","source","sample","Twenty-Seven Dollars.txt"),"utf8"));
ok(b.pages.length===6&&b.end===6,"six pages",b.end);
ok(b.lines.every(l=>l.st==="ok"),"no line in doubt",b.lines.filter(l=>l.st!=="ok").map(l=>[l.t,l.k,l.why]));
const p4=b.pages[3].panels; ok(p4.length===1&&p4[0].items.some(i=>i.k==="sfx"&&i.text==="$27 OVER"),"page 4 splash",p4);
for(const n of [4,6]) ok(b.pages[n-1].at===n&&n%2===0,"reveal on a left-hand page",n);
const opt={trim:"us",size:7.5,caps:true,notes:false,measure:M.measure,startLeft:false};
b.pages.forEach(p=>M.layPage(p,opt).panels.forEach((c,i)=>ok(c.letter.fits,"fits p"+p.at+" panel "+(i+1),c.letter.size)));
M.done();
