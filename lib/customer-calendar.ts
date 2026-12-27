import type {Slot} from "./booking-api";

const dayMilliseconds=86_400_000;
export const bookingWindowDays=30;
export const isBookingDay=(day:unknown):day is string=>typeof day==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(day)&&Number.isFinite(Date.parse(day+"T00:00:00Z"))&&new Date(day+"T00:00:00Z").toISOString().slice(0,10)===day;
export const shiftDay=(day:string,amount:number)=>new Date(Date.parse(day+"T00:00:00Z")+amount*dayMilliseconds).toISOString().slice(0,10);
export function selectedBookingDay(day:unknown,today:string){
 return isBookingDay(day)&&day>=today&&day<=shiftDay(today,bookingWindowDays)?day:today;
}
export function bookingWeek(day:string,today:string){
 const selected=selectedBookingDay(day,today),offset=Math.floor((Date.parse(selected+"T00:00:00Z")-Date.parse(today+"T00:00:00Z"))/dayMilliseconds);
 const max=shiftDay(today,bookingWindowDays),start=shiftDay(today,offset-offset%7),end=shiftDay(start,6);
 const days=Array.from({length:7},(_,i)=>shiftDay(start,i)).filter(d=>d<=max);
 return {days,start,end:end>max?max:end,previous:start===today?null:shiftDay(start,-7),next:end>=max?null:shiftDay(start,7),max};
}
export const dateLabel=(day:string,options:Intl.DateTimeFormatOptions)=>new Intl.DateTimeFormat("en-KE",{...options,timeZone:"UTC"}).format(new Date(day+"T12:00:00Z"));
const nairobiDayOf=(value:string)=>new Date(Date.parse(value)+3*60*60*1000).toISOString().slice(0,10);
const states=new Set(["open","hair","beauty","unavailable"]);
// Don't invent times or infer openness from absent/invalid data. A malformed response
// is an availability read failure, not an empty calendar.
export function confirmedSlots(raw:unknown,day:string):Slot[]{
 if(!Array.isArray(raw)||raw.length>96)throw Error("Invalid availability");
 const seen=new Set<number>();
 const slots=raw.map(s=>{
  if(!s||typeof s!=="object"||typeof s.starts!=="string"||!/(?:Z|[+-]\d{2}:\d{2})$/.test(s.starts)||!Number.isFinite(Date.parse(s.starts))||!states.has(s.state)||nairobiDayOf(s.starts)!==day)throw Error("Invalid availability");
  const instant=Date.parse(s.starts);
  if(seen.has(instant))throw Error("Duplicate availability");
  seen.add(instant);
  return {starts:s.starts,state:s.state} as Slot;
 });
 return slots.sort((a,b)=>Date.parse(a.starts)-Date.parse(b.starts));
}
export const slotLabel=(state:Slot["state"])=>({open:"Available",hair:"Hair booked",beauty:"Beauty booked",unavailable:"Unavailable"})[state];
export const groupSlots=(slots:Slot[])=>{
 const groups=[{label:"Morning",slots:[] as Slot[]},{label:"Afternoon",slots:[] as Slot[]},{label:"Evening",slots:[] as Slot[]}];
 for(const slot of slots){
  const hour=new Date(Date.parse(slot.starts)+3*60*60*1000).getUTCHours();
  groups[hour<12?0:hour<17?1:2].slots.push(slot);
 }
 return groups.filter(group=>group.slots.length);
};
export function validSelectedSlot(slots:Slot[],starts:unknown){
 return typeof starts==="string"&&slots.some(s=>s.starts===starts&&s.state==="open")?starts:"";
}
