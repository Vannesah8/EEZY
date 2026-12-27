const assert=require("node:assert/strict"),{test}=require("node:test"),fs=require("node:fs"),path=require("node:path"),ts=require("typescript");
const compiled=ts.transpileModule(fs.readFileSync(path.join(__dirname,"../lib/provider-calendar.ts"),"utf8"),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}});
const mod={exports:{}};new Function("module","exports",compiled.outputText)(mod,mod.exports);
const {buildCalendarDay,readAll,shiftDay,monday,clockLabel}=mod.exports;
const day="2027-01-04",now=Date.parse(day+"T09:02:03+03:00");
const defaults={day,businessHours:[],workerHours:[],blocked:false,appointments:[],now,canOperate:true,periodEnd:"2027-01-31"};
const ap=(id,start,end,status="confirmed")=>({id,assigned_to:"worker",starts_at:day+"T"+start+"+03:00",ends_at:day+"T"+end+"+03:00",status});
const hours=(weekday,opens_at,closes_at,is_open=true)=>({weekday,opens_at,closes_at,is_open});
const compact=d=>d.blocks.map(b=>[b.kind,b.start,b.end]);
test("day timeline honors Nairobi time, elapsed time and exact appointment gaps",()=>{
 const a=buildCalendarDay({...defaults,appointments:[ap("1","10:00:00","11:30:00"),ap("2","14:15:00","15:00:00","requested"),ap("3","16:00:00","17:00:00","cancelled")]});
 assert.deepEqual(compact(a),[["elapsed",540,544],["free",544,600],["booked",600,690],["free",690,855],["booked",855,900],["free",900,1080]]);
 assert.equal(a.appointments,2);assert.equal(a.pending,1);assert.equal(a.bookedMinutes,135);assert.equal(a.freeMinutes,401);assert.equal(a.cancelled.length,1);
});
test("effective hours intersect business and provider; closed and blocked days retain real appointments",()=>{
 const a=buildCalendarDay({...defaults,businessHours:[hours(1,"08:00:00","17:00:00")],workerHours:[hours(1,"10:00:00","19:00:00")],appointments:[ap("1","09:00:00","09:30:00")]});
 assert.deepEqual(compact(a),[["booked",540,570],["closed",570,600],["free",600,1020]]);
 const b=buildCalendarDay({...defaults,blocked:true,appointments:[ap("1","10:00:00","11:00:00")]});assert.equal(b.freeMinutes,0);assert.equal(b.appointments,1);
 const sun=buildCalendarDay({...defaults,day:"2027-01-03",now:Date.parse("2027-01-02T09:00:00+03:00")});assert.equal(sun.closed,true);assert.equal(sun.freeMinutes,0);
});
test("subscription expiry, inactive access and past days do not advertise free time",()=>{
 for(const override of [{periodEnd:"2027-01-03"},{canOperate:false},{now:Date.parse("2027-01-05T09:00:00+03:00")}]){
  const a=buildCalendarDay({...defaults,...override,appointments:[ap("1","10:00:00","11:00:00")]});
  assert.equal(a.freeMinutes,0);assert.equal(a.appointments,1);
 }
});
test("paid active accounts retain future availability beyond renewal",()=>assert.ok(buildCalendarDay({...defaults,periodEnd:null}).freeMinutes>0));
test("overlapping and sub-minute appointments are conservatively occupied; invalid data fails closed",()=>{
 const a=buildCalendarDay({...defaults,appointments:[ap("1","10:00:01","10:15:01"),ap("2","10:10:00","11:00:00","unknown")]});
 assert.equal(a.bookedMinutes,60);assert.equal(a.blocks.some(b=>b.kind==="free"&&b.start<660&&b.end>600),false);
 assert.throws(()=>buildCalendarDay({...defaults,appointments:[ap("bad","99:00:00","10:00:00")]}));
});
test("week navigation crosses month/year boundaries",()=>{assert.equal(monday("2027-01-01"),"2026-12-28");assert.equal(shiftDay("2026-12-31",1),"2027-01-01");assert.equal(clockLabel(720),"12:00 pm")});
test("pagination exhausts even unexpectedly small pages; rejects duplicate, failed or capped reads",async()=>{
 const rows=[{id:"1"},{id:"2"},{id:"3"}],result=await readAll(async after=>rows.filter(r=>!after||r.id>after).slice(0,1),r=>r.id);
 assert.deepEqual(result,rows);
 await assert.rejects(readAll(async()=>[{id:"1"}],r=>r.id),/Incomplete/);
 await assert.rejects(readAll(async after=>after?Promise.reject(Error("network")):[{id:"1"}],r=>r.id),/network/);
 await assert.rejects(readAll(async()=>[{id:"1"}],r=>r.id,1),/safe read limit/);
});
