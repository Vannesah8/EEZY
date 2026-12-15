"use server";
import {redirect} from "next/navigation";
import {workspaceSession} from "../../../lib/workspace-api";
import {api} from "../../../lib/owner-api";
import {customerSession,rpc,uuid,dateValid} from "../../../lib/booking-api";
const v=(f:FormData,k:string)=>String(f.get(k)??"").trim();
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
 redirect("/start/schedule?worker="+encodeURIComponent(worker)+"&message="+(ok?"saved":"failed"));
}
export async function changeDayOff(f:FormData){let ok=false;const worker=v(f,"worker");try{const s=await workspaceSession(),date=v(f,"date");if(!s.canOperate||!uuid(worker)||!dateValid(date))throw Error();if(v(f,"mode")==="remove"){await api("/rest/v1/eezy_tech_days_off?business_id=eq."+s.business.id+"&worker_id=eq."+worker+"&blocked_date=eq."+date,s.token,{method:"DELETE"})}else{await api("/rest/v1/eezy_tech_days_off",s.token,{method:"POST",body:JSON.stringify({business_id:s.business.id,worker_id:worker,blocked_date:date})})}ok=true}catch{}redirect("/start/schedule?worker="+encodeURIComponent(worker)+"&message="+(ok?"saved":"failed"))}
export async function reschedule(f:FormData){let ok=false;const back=v(f,"back")==="workspace"?"/start/workspace?section=appointments&":"/start/customer?";try{const s=await customerSession(),id=v(f,"id"),day=v(f,"day"),at=v(f,"time");if(!s||!uuid(id)||!dateValid(day)||!time(at))throw Error();ok=await rpc<boolean>("eezy_reschedule_reservation",{appointment:id,starts:day+"T"+at+":00+03:00"},s.token)}catch{}redirect(back+"message="+(ok?"rescheduled":"reschedule_failed"))}
