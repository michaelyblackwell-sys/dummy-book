// Loads the app's own source files into Node so the rules can be tested without a browser.
const fs=require("fs"),path=require("path"),S=path.join(__dirname,"..","source")+path.sep;
const src=["read","cues","parse","track","cast","layout","pdf"].map(f=>fs.readFileSync(S+f+".js","utf8")).join("\n");
const M={}; new Function("M",src+";Object.assign(M,{rtfToParas,plainToParas,parseScript,readBinder,whoIs,castOfBook,growCast,peopleIn,pairOf,binderFolders,pickDocs,manyBooks,matchPanels,carryOver,checkMarks,readFont,makeMeasure,layPage,drawPage,toSvg,bookletPdf,proofPdf,bookletOrder,slotsOf,spreadsOf,flatPanels,TRIMS,unzip,matchPage,matchPanel,wordToNum});")(M);
const F=JSON.parse(fs.readFileSync(S+"fonts.json")),fonts={}; for(const k in F) fonts[k]=M.readFont(F[k]);
global.MEASURE=M.makeMeasure(fonts); M.fonts=fonts; M.measure=M.makeMeasure(fonts); M.sample=fs.readFileSync(path.join(__dirname,"lighthouse.txt"),"utf8");
let pass=0,fail=0; M.ok=(c,n,x)=>{ if(c)pass++; else {fail++;console.log("FAIL",n,x===undefined?"":JSON.stringify(x));} }; M.done=()=>{console.log(pass+" passed, "+fail+" failed"); if(fail) process.exitCode=1;};
M.P=(t,f,o)=>M.parseScript([{title:"",paras:typeof t==="string"?M.plainToParas(t):t}],f,o);
M.toSvgSafe=d=>!/NaN|undefined|Infinity/.test(M.toSvg(d));
module.exports=M;
