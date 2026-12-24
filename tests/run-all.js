// node tests/run-all.js
const {spawnSync}=require("child_process"),fs=require("fs"),path=require("path");
let bad=0;
for(const f of fs.readdirSync(__dirname).filter(f=>f.endsWith(".test.js")).sort()){
  const r=spawnSync(process.execPath,[path.join(__dirname,f)],{encoding:"utf8"});
  const last=r.stdout.trim().split("\n").pop();
  console.log(f.padEnd(20)+last); if(r.status){bad++;console.log(r.stdout+r.stderr);}
}
process.exitCode=bad?1:0;
