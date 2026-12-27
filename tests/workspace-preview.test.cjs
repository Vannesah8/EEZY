const {test}=require("node:test"),assert=require("node:assert/strict"),crypto=require("node:crypto"),fs=require("node:fs"),ts=require("typescript"),path=require("node:path"),{createRequire}=require("node:module");
const source=path.join(__dirname,"../lib/workspace-preview.ts"),mod={exports:{}};
new Function("module","exports","require",ts.transpileModule(fs.readFileSync(source,"utf8"),{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS}}).outputText)(mod,mod.exports,createRequire(source));
const {previewAllowed,sampleWorkspace,sampleHref}=mod.exports;
test("temporary sample view expires and accepts only the designated owner digest",()=>{
 const digest=crypto.createHash("sha256").update("test-owner").digest("hex");
 assert.equal(previewAllowed("test-owner",99,digest,100),true);
 assert.equal(previewAllowed("another-owner",99,digest,100),false);
 assert.equal(previewAllowed("test-owner",100,digest,100),false);
 assert.equal(previewAllowed("test-owner",NaN,digest,100),false);
 assert.equal(previewAllowed("11111111-1111-4111-8111-111111111111"),false);
});
test("sample workspace has self-consistent fictional records and never enables navigation writes",()=>{
 const sample=sampleWorkspace("2026-12-27");
 assert.equal(sample.appointments.length,6);assert.equal(sample.details.length,6);
 assert.ok(sample.clients.every(c=>c.phone===""));
 assert.ok(sample.appointments.every(a=>a.id.startsWith("sample-")&&a.starts_at.includes("2026-12-27")));
 assert.equal(sample.totals.income,3700);assert.equal(sample.totals.expenses,1150);
 assert.equal(sampleHref("/start/workspace?section=clients",true),"/start/workspace?section=clients&preview=sample");
 assert.equal(sampleHref("/start/workspace",false),"/start/workspace");
 assert.equal(sampleHref("/start/schedule",true),"/start/schedule");
});
