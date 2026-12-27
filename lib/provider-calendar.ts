// Calendar calculations are pure and match the server-side Nairobi working-hours rules.
// "Free" is unbooked working time in this business, not a guarantee of service availability.
export type Hours={weekday:number;is_open:boolean;opens_at:string;closes_at:string};
export type CalendarAppointment={id:string;assigned_to:string;starts_at:string;ends_at:string;status:string};
export type CalendarBlock={start:number;end:number;kind:"free"|"closed"|"elapsed"|"restricted"|"booked";appointment?:CalendarAppointment};
export type CalendarDay={day:string;blocks:CalendarBlock[];cancelled:CalendarAppointment[];freeMinutes:number;bookedMinutes:number;appointments:number;pending:number;closed:boolean};
const dayMs=86400000,minuteMs=60000;
export const validCalendarDate=(s:unknown):s is string=>typeof s==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s+"T00:00:00Z"))&&new Date(s+"T00:00:00Z").toISOString().slice(0,10)===s;
export function shiftDay(day:string,offset:number){if(!validCalendarDate(day))throw Error("Invalid date");return new Date(Date.parse(day+"T00:00:00Z")+offset*dayMs).toISOString().slice(0,10)}
export function monday(day:string){return shiftDay(day,-((new Date(day+"T00:00:00Z").getUTCDay()+6)%7))}
export const minutesLabel=(m:number)=>{const n=Math.max(0,Math.floor(m)),h=Math.floor(n/60),r=n%60;return h?(h+"h"+(r?" "+r+"m":"")):r+"m"};
export function clockLabel(m:number){if(m>=1440)return "12:00 am next day";const n=Math.max(0,Math.floor(m));return (Math.floor(n/60)%12||12)+":"+String(n%60).padStart(2,"0")+(n<720?" am":" pm")}
export function inputTime(m:number){const n=Math.ceil(m);return String(Math.floor(n/60)).padStart(2,"0")+":"+String(n%60).padStart(2,"0")}
export function dateLabel(day:string,opts:Intl.DateTimeFormatOptions={weekday:"long",month:"short",day:"numeric",year:"numeric"}){return new Intl.DateTimeFormat("en-KE",{timeZone:"UTC",...opts}).format(new Date(day+"T00:00:00Z"))}
function timeMinute(t:string){const match=/^([01]\d|2[0-3]):([0-5]\d)(?::([0-5]\d)(?:\.(\d+))?)?$/.exec(t);if(!match)throw Error("Invalid hours");return Number(match[1])*60+Number(match[2])+Number((match[3]??"0")+"."+(match[4]??"0"))/60}
export function buildCalendarDay(args:{day:string;businessHours:Hours[];workerHours:Hours[];blocked:boolean;appointments:CalendarAppointment[];now:number;canOperate:boolean;periodEnd:string|null}):CalendarDay{
 const {day,businessHours,workerHours,blocked,appointments,now,canOperate,periodEnd}=args;
 const weekday=new Date(day+"T00:00:00Z").getUTCDay(),base=Date.parse(day+"T00:00:00+03:00");
 if(!validCalendarDate(day)||!Number.isFinite(now))throw Error("Invalid calendar day");
 const bh=businessHours.find(h=>h.weekday===weekday)??{weekday,is_open:weekday!==0,opens_at:"09:00",closes_at:"18:00"},th=workerHours.find(h=>h.weekday===weekday)??bh;
 // Round working hours inward to avoid overstating sub-minute availability.
 const open=Math.ceil(Math.max(timeMinute(bh.opens_at),timeMinute(th.opens_at))),close=Math.floor(Math.min(timeMinute(bh.closes_at),timeMinute(th.closes_at)));
 const closed=blocked||!bh.is_open||!th.is_open||open>=close;
 const cancelled:CalendarAppointment[]=[];
 const busy:CalendarBlock[]=[];
 for(const a of appointments){
  const start=(Date.parse(a.starts_at)-base)/minuteMs,end=(Date.parse(a.ends_at)-base)/minuteMs;
  if(!Number.isFinite(start)||!Number.isFinite(end)||end<=start)throw Error("Invalid appointment");
  if(end<=0||start>=1440)continue;
  if(["cancelled","no_show"].includes(a.status)){cancelled.push(a);continue}
  // Unknown statuses are conservatively treated as busy.
  busy.push({start:Math.max(0,Math.floor(start)),end:Math.min(1440,Math.ceil(end)),kind:"booked",appointment:a});
 }
 busy.sort((a,b)=>a.start-b.start||a.end-b.end);
 const restricted=!canOperate||(periodEnd!==null&&day>periodEnd)||base>now+365*dayMs;
 const cutoff=Math.max(0,Math.min(1440,Math.ceil((now-base)/minuteMs)+1));
 const rangeStart=closed?(busy[0]?.start??0):Math.min(open,busy[0]?.start??open);
 const rangeEnd=closed?(busy.reduce((n,b)=>Math.max(n,b.end),0)||1440):Math.max(close,...busy.map(b=>b.end));
 const blocks:CalendarBlock[]=[];
 function fill(start:number,end:number){
  if(start>=end)return;
  const points=[start,...[open,close,cutoff].filter(x=>x>start&&x<end),end].sort((a,b)=>a-b);
  for(let i=0;i<points.length-1;i++){
   const a=points[i],b=points[i+1];if(b<=a)continue;
   const kind=closed||a<open||a>=close?"closed":a<cutoff?"elapsed":restricted?"restricted":"free";
   const prev=blocks[blocks.length-1];
   if(prev&&prev.kind===kind&&prev.end===a)prev.end=b;else blocks.push({start:a,end:b,kind});
  }
 }
 let cursor=rangeStart,bookedMinutes=0;
 for(const block of busy){fill(cursor,block.start);bookedMinutes+=Math.max(0,block.end-Math.max(cursor,block.start));blocks.push(block);cursor=Math.max(cursor,block.end)}
 fill(cursor,rangeEnd);
 return {day,blocks,cancelled,freeMinutes:blocks.filter(b=>b.kind==="free").reduce((n,b)=>n+b.end-b.start,0),bookedMinutes,appointments:busy.length,pending:busy.filter(b=>b.appointment?.status==="requested").length,closed};
}
/** Keyset pagination always requests the remaining tail, even when API row caps differ. */
export async function readAll<T>(fetchPage:(after:string|null)=>Promise<T[]>,key:(row:T)=>string,maxPages=100):Promise<T[]>{
 const rows:T[]=[];let after:string|null=null;
 for(let i=0;i<maxPages;i++){
  const page=await fetchPage(after);
  if(!Array.isArray(page))throw Error("Incomplete calendar data");
  if(!page.length)return rows;
  for(const row of page){const value=key(row);if(typeof value!=="string"||!value||(after!==null&&value<=after))throw Error("Incomplete calendar data");after=value;rows.push(row)}
 }
 throw Error("Calendar data exceeds safe read limit");
}
