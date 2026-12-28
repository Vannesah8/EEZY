const {test}=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path"),ts=require("typescript");
function load(file){
 const source=fs.readFileSync(path.resolve(__dirname,"..",file),"utf8");
 const {outputText}=ts.transpileModule(source,{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS}});
 const mod={exports:{}};new Function("module","exports","require",outputText)(mod,mod.exports,()=>{throw Error("Unexpected import")});return mod.exports;
}
const {safeNext,signupIntent,startLanding,customerDiscovery}=load("lib/auth-intent.ts");
const {directoryParameters,cleanSearch}=load("lib/discovery-search.ts");
test("Discovery account intent preserves filters and exact booking returns without widening session cookie scope",()=>{
 assert.equal(safeNext("/discover?q=gel+pedicure&area=Nairobi"),"/start/discover?q=gel+pedicure&area=Nairobi");
 assert.equal(signupIntent(customerDiscovery),"customer");assert.equal(safeNext("/start/book/studio?day=2027-01-04&starts=x"),"/start/book/studio?day=2027-01-04&starts=x");
 assert.equal(safeNext("//outside.invalid/discover"),"");assert.equal(safeNext("/start?onboarding=admin"),"");
});
test("Installed start resolves customer discovery, staff and existing provider paths safely",()=>{
 const base={signed:true,loadFailed:false,business:false,staff:false,businessOnboarding:false,account:false,intent:"customer"};
 assert.equal(startLanding(base),customerDiscovery);
 assert.equal(startLanding({...base,staff:true}),"/start/team");
 for(const change of [{business:true},{loadFailed:true},{signed:false},{account:true},{businessOnboarding:true},{intent:undefined},{intent:"business"}])assert.equal(startLanding({...base,...change}),"");
});
test("Service name matches join directory business IDs with location and category filters",()=>{
 const id="00000000-0000-4000-8000-000000000001",p=directoryParameters("business_id","gel pedicure","Kilimani","nails",2,[id,id,"invalid"]);
 assert.equal(p.get("published"),"eq.true");assert.equal(p.get("offset"),"48");assert.equal(p.get("limit"),"25");
 assert.ok(p.get("or").includes("business_id.in.("+id+")"));assert.ok(p.get("or").includes("display_name.ilike.*gel pedicure*"));assert.equal(p.get("and"),"(or(city.ilike.*Kilimani*,area.ilike.*Kilimani*))");assert.equal(p.get("categories"),"cs.{nails}");
 assert.equal(cleanSearch("hello,(in).*"),"helloin");
 assert.throws(()=>directoryParameters("id","gel","","",0,Array.from({length:101},(_,n)=>"00000000-0000-4000-8000-"+String(n).padStart(12,"0"))));
});
