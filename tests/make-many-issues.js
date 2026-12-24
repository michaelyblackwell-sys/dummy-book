// Writes a made-up Scrivener project holding several issues to tests/out/
const fs=require("fs"),k=require("./make-project.js");let uid=0;const D=require("path").join(__dirname,"out","Many Books.scriv");fs.rmSync(D,{recursive:true,force:true});
const put=(u,t)=>{fs.mkdirSync(D+"/Files/Data/"+u,{recursive:true});fs.writeFileSync(D+"/Files/Data/"+u+"/content.rtf",k.rtf(t))};
const doc=(t,text)=>{const u="U"+(++uid);put(u,text);return `<BinderItem UUID="${u}" Type="Text">${t?`<Title>${t}</Title>`:""}<MetaData><IncludeInCompile>Yes</IncludeInCompile></MetaData></BinderItem>`};
const fol=(id,t,c,type="Folder")=>`<BinderItem UUID="${id}" Type="${type}"><Title>${t}</Title><MetaData><IncludeInCompile>Yes</IncludeInCompile></MetaData><Children>${c.join("\n")}</Children></BinderItem>`;
const pg=(n,w)=>`PAGE ${n}\nPANEL 1\nThe ${w} bakery, room ${n}.\nODA\nTHE ${w} OVEN SAID ${n} TIMES!\nSFX\nTONK\nPANEL 2\nPell counts the ${w} loaves.\nPELL\nNO WAY`;
const issue=(w,n,x)=>fol("I"+w,"Issue "+w,Array.from({length:n},(_,i)=>(i===2&&x?x:"")+doc("",pg(i+1,w))));
const xml=(o)=>`<?xml version="1.0"?><ScrivenerProject Version="2.0"><Binder>${fol("D","Manuscript",[fol("S1","The Bakery",o),fol("S2","Second Series",[issue("ONE",3)])],"DraftFolder")}${fol("R","Research",[doc("Bread","notes")],"ResearchFolder")}${fol("T","Trash",[doc("x","PAGE 1")],"TrashFolder")}</Binder></ScrivenerProject>`;
const o=[issue("FIVE",6,doc("Extra Page","PANEL 1\nAn extra room.\nPELL\nHELLO AGAIN!")),issue("SIX",5),fol("F","Prose",[doc("Draft","Oda baked bread all night.")])];
fs.writeFileSync(D+"/Many Books.scrivx",xml(o));
module.exports={D,put,pg,xml,o,issue};
