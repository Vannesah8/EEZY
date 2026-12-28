const {test}=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path"),ts=require("typescript");
const source=fs.readFileSync(path.resolve(__dirname,"../lib/portfolio-api.ts"),"utf8");
const {outputText}=ts.transpileModule(source,{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS}});
const id=n=>"00000000-0000-4000-8000-"+String(n).padStart(12,"0");
test("Discovery feed makes one bounded public query and rejects unconsented or unmatched look rows",async()=>{
 let calls=[];
 const good={id:id(10),business_id:id(1),studio_slug:"public",studio_name:"Studio",published:true,consent:true,category:"nails"};
 const rows=[good,{...good,id:id(11),consent:false},{...good,id:id(12),published:false},{...good,id:id(13),business_id:id(2)},{...good,id:id(14),studio_slug:"wrong"},{...good,id:id(15),category:"hair"}];
 const mod={exports:{}};new Function("module","exports","require",outputText)(mod,mod.exports,k=>{assert.equal(k,"./owner-api");return {api:async request=>{calls.push(request);return rows}}});
 const stores=[{business_id:id(1),slug:"public",published:true,categories:["nails"]},{business_id:id(2),slug:"private",published:false,categories:["nails"]}];
 assert.deepEqual(await mod.exports.discoveryLooks(stores,"nails"),[good]);assert.equal(calls.length,1);
 const q=new URL(calls[0],"https://eezy.invalid").searchParams;
 assert.equal(q.get("business_id"),"in.("+id(1)+")");assert.equal(q.get("published"),"eq.true");assert.equal(q.get("consent"),"eq.true");assert.equal(q.get("category"),"eq.nails");assert.equal(q.get("limit"),"48");
 assert.deepEqual(await mod.exports.discoveryLooks(stores,"hair"),[]);assert.equal(calls.length,1);
 assert.deepEqual(await mod.exports.discoveryLooks([],""),[]);assert.equal(calls.length,1);
});
