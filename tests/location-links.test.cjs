const {test}=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path"),ts=require("typescript");
const source=fs.readFileSync(path.resolve(__dirname,"../lib/location-links.ts"),"utf8");
const {outputText}=ts.transpileModule(source,{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS}});
const mod={exports:{}};new Function("module","exports","require",outputText)(mod,mod.exports,()=>{throw Error("Unexpected import")});
const {publicLocation}=mod.exports;
const studio={published:true,mode:"studio",display_name:"Beauty & Co",address:"First floor, Test Building",area:"Westlands",city:"Nairobi",latitude:-1.26,longitude:36.81};
test("published studio links use exact coordinates and escaped names without a pickup parameter",()=>{
 const l=publicLocation(studio),maps=new URL(l.maps),uber=new URL(l.uber);
 assert.equal(maps.origin,"https://www.google.com");assert.equal(maps.searchParams.get("destination"),"-1.26,36.81");assert.equal(maps.searchParams.get("api"),"1");assert.equal(maps.searchParams.has("origin"),false);
 assert.equal(uber.origin,"https://m.uber.com");assert.equal(uber.pathname,"/looking");assert.equal(uber.searchParams.has("pickup"),false);
 const dest=JSON.parse(uber.searchParams.get("drop[0]"));assert.equal(dest.latitude,-1.26);assert.equal(dest.longitude,36.81);assert.equal(dest.addressLine1,"Beauty & Co");
 assert.equal(l.uberPrefilled,true);assert.equal(l.bolt,"https://m.bolt.eu/");assert.match(l.destination,/First floor/);
});
test("address-only uses Maps and honest Uber/Bolt manual input fallback",()=>{
 const l=publicLocation({...studio,latitude:null,longitude:null});
 assert.equal(new URL(l.maps).searchParams.get("destination"),"First floor, Test Building, Westlands, Nairobi, Kenya");
 assert.equal(l.uber,"https://m.uber.com/");assert.equal(l.uberPrefilled,false);
});
test("unpublished, mobile service or locationless studios expose no destination even with private address",()=>{
 assert.equal(publicLocation({...studio,published:false}),null);assert.equal(publicLocation({...studio,mode:"mobile"}),null);
 assert.equal(publicLocation({...studio,address:"  ",latitude:null,longitude:null}),null);
 assert.equal(publicLocation({...studio,address:"",latitude:91,longitude:36}),null);
 assert.equal(publicLocation({...studio,address:"",latitude:-1,longitude:Infinity}),null);
 assert.equal(publicLocation({...studio,address:"",latitude:null,longitude:36}),null);
});
