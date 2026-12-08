import {conflict,defaultHours,type Store,type Service,type Booking} from "./demo-store";
const minutes=(t:string)=>Number(t.slice(0,2))*60+Number(t.slice(3));
const clock=(n:number)=>String(Math.floor(n/60)).padStart(2,"0")+":"+String(n%60).padStart(2,"0");
export function slots(store:Store,date:string,service:Service,excludeId=""):string[]{
 if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||!Number.isInteger(service.minutes)||service.minutes<5)return [];
 const parsed=new Date(date+"T12:00:00Z");
 if(!Number.isFinite(parsed.getTime())||parsed.toISOString().slice(0,10)!==date)return [];
 if((store.blockedDates??[]).includes(date))return [];
 const h=(store.hours??defaultHours).find(h=>h.weekday===parsed.getUTCDay());
 if(!h?.open)return [];
 const start=minutes(h.start),end=minutes(h.end);
 const now=new Date(),parts=new Intl.DateTimeFormat("en-GB",{timeZone:"Africa/Nairobi",year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit",hourCycle:"h23"}).formatToParts(now);
 const p=(k:string)=>parts.find(x=>x.type===k)?.value??"";
 const currentDate=p("year")+"-"+p("month")+"-"+p("day"),currentMinute=Number(p("hour"))*60+Number(p("minute"));
 if(date<currentDate||!Number.isFinite(start)||!Number.isFinite(end)||start<0||end>1440)return [];
 const result:string[]=[];
 for(let n=start;n+service.minutes<=end;n+=15){
 if(date===currentDate&&n<=currentMinute)continue;
 const candidate:Booking={id:excludeId,clientId:"",serviceId:service.id,serviceName:service.name,minutes:service.minutes,price:service.price,date,time:clock(n),status:"Requested",deposit:0};
 if(!conflict(store.bookings,candidate))result.push(candidate.time);
 }
 return result;
}
