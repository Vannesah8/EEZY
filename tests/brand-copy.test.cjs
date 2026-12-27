const {test}=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path");
test("EEZY-authored interface copy contains no decorative emoji or dingbat characters",()=>{
 const root=path.resolve(__dirname,"../app");
 function walk(dir){for(const e of fs.readdirSync(dir,{withFileTypes:true})){const p=path.join(dir,e.name);if(e.isDirectory())walk(p);else if(/\.(tsx|ts|css)$/.test(e.name)){const source=fs.readFileSync(p,"utf8");assert.doesNotMatch(source,/[\u{1F300}-\u{1FAFF}\u2600-\u27BF\uFE0F]/u,path.relative(root,p)+" contains decorative symbols")}}}
 walk(root);
});
