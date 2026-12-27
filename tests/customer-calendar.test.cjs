const assert=require("node:assert/strict"),{test}=require("node:test"),fs=require("node:fs"),path=require("node:path"),ts=require("typescript");
const source=fs.readFileSync(path.join(__dirname,"../lib/customer-calendar.ts"),"utf8");
const {outputText}=ts.transpileModule(source,{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS}});
const mod={exports:{}};new Function("module","exports","require",outputText)(mod,mod.exports,()=>{throw Error("Unexpected import")});
const {bookingWeek,selectedBookingDay,confirmedSlots,validSelectedSlot,groupSlots,slotLabel}=mod.exports;
test("calendar date navigation stays inside the 30-day server booking window across month/year boundaries",()=>{
 const today="2026-12-27";
 assert.equal(selectedBookingDay("2027-01-26",today),"2027-01-26");
 for(const bad of ["2027-01-27","2026-12-26","2027-02-30",["2026-12-29"],undefined])assert.equal(selectedBookingDay(bad,today),today);
 assert.deepEqual(bookingWeek(today,today).days,["2026-12-27","2026-12-28","2026-12-29","2026-12-30","2026-12-31","2027-01-01","2027-01-02"]);
 assert.equal(bookingWeek(today,today).previous,null);assert.equal(bookingWeek(today,today).next,"2027-01-03");
 const final=bookingWeek("2027-01-26",today);assert.deepEqual(final.days,["2027-01-24","2027-01-25","2027-01-26"]);assert.equal(final.next,null);assert.equal(final.previous,"2027-01-17");
});
test("only server-returned slots are offered and only open slots can be selected",()=>{
 const day="2026-12-28",a={starts:"2026-12-28T06:00:00+00:00",state:"open"},b={starts:"2026-12-28T10:00:00+00:00",state:"hair"},c={starts:"2026-12-28T14:00:00Z",state:"beauty"};
 const slots=confirmedSlots([c,a,b],day);
 assert.deepEqual(slots,[a,b,c]);assert.deepEqual(confirmedSlots([],day),[]);
 assert.equal(validSelectedSlot(slots,a.starts),a.starts);assert.equal(validSelectedSlot(slots,b.starts),"");assert.equal(validSelectedSlot(slots,"2026-12-28T06:15:00Z"),"");
 assert.deepEqual(groupSlots(slots).map(g=>g.label),["Morning","Afternoon","Evening"]);
 assert.equal(slotLabel("hair"),"Hair booked");assert.equal(slotLabel("beauty"),"Beauty booked");
});
test("malformed, duplicate, off-date and unknown slot states fail closed",()=>{
 const day="2026-12-28",a={starts:"2026-12-28T06:00:00+00:00",state:"open"};
 for(const data of [null,undefined,{},[a,{...a,starts:"2026-12-28T06:00:00Z"}],[{...a,state:"unknown"}],[{...a,starts:"2026-12-28T06:00:00"}],[{...a,starts:"2026-12-27T20:00:00Z"}],[{...a,starts:"2026-12-28T21:00:00Z"}]])assert.throws(()=>confirmedSlots(data,day));
});
