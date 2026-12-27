"use server";
import {redirect} from "next/navigation";
import {workspaceSession} from "../../../lib/workspace-api";
import {api} from "../../../lib/owner-api";
import {customerSession,rpc,uuid,dateValid} from "../../../lib/booking-api";
const v=(f:FormData,k:string)=>String(f.get(k)??"").trim();
const returnCalendar=(f:FormData,worker:string,ok:boolean)=>"/start/schedule?"+new URLSearchParams({worker,message:ok?"saved":"failed",...(dateValid(v(f,"day"))?{day:v(f,"day")}:{ }),...(v(f,"view")==="week"?{view:"week"}:{})});
const time=(x:string)=>/^([01]\d|2[0-3]):[0-5]\d$/.test(x);
export async function saveTechHours(f:FormData){
 let ok=false;const worker=v(f,"worker");
 try{const s=await workspaceSession(),w=Number(v(f,"weekday")),opens=v(f,"opens"),closes=v(f,"closes");
 if(!s.canOperate||!uuid(worker)||!Number.isInteger(w)||w<0||w>6)throw Error();
 const path="/rest/v1/eezy_tech_hours?business_id=eq."+s.business.id+"&worker_id=eq."+worker+"&weekday=eq."+w;
 if(v(f,"mode")==="inherit"){await api(path,s.token,{method:"DELETE"});ok=true}else{
 if(!time(opens)||!time(closes)||opens>=closes)throw Error();const body={is_open:v(f,"mode")==="open",opens_at:opens,closes_at:closes};
 const rows=await api<unknown[]>(path+"&select=weekday",s.token);
 if(rows.length){const saved=await api<unknown[]>(path,s.token,{method:"PATCH",headers:{Prefer:"return=representation"},body:JSON.stringify(body)});ok=saved.length===1}else{await api("/rest/v1/eezy_tech_hours",s.token,{method:"POST",body:JSON.stringify({...body,business_id:s.business.id,worker_id:worker,weekday:w})});ok=true}
 }}catch{}
 redirect(returnCalendar(f,worker,ok));
}
export async function changeDayOff(f:FormData){let ok=false;const worker=v(f,"worker");try{const s=await workspaceSession(),date=v(f,"date");if(!s.canOperate||!uuid(worker)||!dateValid(date))throw Error();if(v(f,"mode")==="remove"){await api("/rest/v1/eezy_tech_days_off?business_id=eq."+s.business.id+"&worker_id=eq."+worker+"&blocked_date=eq."+date,s.token,{method:"DELETE"})}else{await api("/rest/v1/eezy_tech_days_off",s.token,{method:"POST",body:JSON.stringify({business_id:s.business.id,worker_id:worker,blocked_date:date})})}ok=true}catch{}redirect(returnCalendar(f,worker,ok))}
export async function reschedule(f:FormData){let ok=false;const back=v(f,"back")==="workspace"?"/start/workspace?section=appointments&":"/start/customer?";try{const s=await customerSession(),id=v(f,"id"),day=v(f,"day"),at=v(f,"time");if(!s||!uuid(id)||!dateValid(day)||!time(at))throw Error();ok=await rpc<boolean>("eezy_reschedule_reservation",{appointment:id,starts:day+"T"+at+":00+03:00"},s.token)}catch{}redirect(back+"message="+(ok?"rescheduled":"reschedule_failed"))}

// Calendar-specific actions keep the selected period and reject bookings beyond the paid/trial window.
export async function bookCalendarGap(f:FormData){
 const worker=v(f,"worker"),day=v(f,"date"),at=v(f,"time"),client=v(f,"client"),service=v(f,"service");
 let saved=false;
 try{
  const s=await workspaceSession();
  if(!s.canOperate||!s.subscription?.current_period_end||!dateValid(day)||(s.subscription.status==="trial"&&day>s.subscription.current_period_end)||!time(at)||!uuid(worker)||!uuid(client)||!uuid(service))throw Error();
  const {calendarWorkers,calendarData,quickBookingOptions}=await import("./calendar-data");
  const {buildCalendarDay,shiftDay}=await import("../../../lib/provider-calendar");
  if(!(await calendarWorkers(s)).some(w=>w.user_id===worker))throw Error();
  const [data,[clients,services]]=await Promise.all([calendarData(s,worker,day,shiftDay(day,1)),quickBookingOptions(s)]);
  const selected=services.find(x=>x.id===service);
  if(!selected||!clients.some(x=>x.id===client))throw Error();
  const minutes=Number(at.slice(0,2))*60+Number(at.slice(3)),now=Date.now(),calendar=buildCalendarDay({day,businessHours:data.businessHours,workerHours:data.workerHours,blocked:data.blocked.length>0||data.daysOff.length>0,appointments:data.appointments,now,canOperate:s.canOperate,periodEnd:s.subscription.status==="trial"?s.subscription.current_period_end:null});
  if(!calendar.blocks.some(b=>b.kind==="free"&&b.start<=minutes&&minutes+selected.minutes<=b.end))throw Error();
  await rpc<string>("eezy_create_team_appointment",{b:s.business.id,c:client,s:service,starts:day+"T"+at+":00+03:00",worker},s.token);saved=true;
 }catch{}
 redirect(returnCalendar(f,worker,saved));
}
export async function rescheduleCalendar(f:FormData){
 const worker=v(f,"worker"),id=v(f,"id"),day=v(f,"new_day"),at=v(f,"time");
 let saved=false;
 try{
  const s=await workspaceSession();
  if(!s.canOperate||!s.subscription?.current_period_end||!dateValid(day)||(s.subscription.status==="trial"&&day>s.subscription.current_period_end)||!time(at)||!uuid(worker)||!uuid(id))throw Error();
  const matches=await api<{id:string}[]>("/rest/v1/eezy_appointments?"+new URLSearchParams({select:"id",id:"eq."+id,business_id:"eq."+s.business.id,assigned_to:"eq."+worker,limit:"1"}),s.token);
  if(matches.length!==1)throw Error();
  saved=await rpc<boolean>("eezy_reschedule_reservation",{appointment:id,starts:day+"T"+at+":00+03:00"},s.token);
 }catch{}
 redirect(returnCalendar(f,worker,saved));
}
