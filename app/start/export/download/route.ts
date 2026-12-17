import {workspaceSession} from "../../../../lib/workspace-api";
import {api} from "../../../../lib/owner-api";
import {csv,exportRange,nextDay} from "../../../../lib/csv";
export const dynamic="force-dynamic";
const headers={"Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff"};
const fail=(message:string,status:number)=>new Response(message,{status,headers:{...headers,"Content-Type":"text/plain; charset=utf-8"}});
const limit=5000,batch=500;
type Cash={id:string;entry_date:string;kind:string;description:string;amount_kes:number};
type Booking={id:string;starts_at:string;ends_at:string;status:string};
type Detail={appointment_id:string;service_name:string;price_kes:number;required_deposit_kes:number;deposit_kes:number};
export async function GET(req:Request){
 const s=await workspaceSession().catch(()=>null);if(!s)return fail("Sign in as the business owner to export records.",401);
 const q=new URL(req.url).searchParams,kind=q.get("kind"),from=q.get("from")??"",to=q.get("to")??"";
 if(!["cash","appointments"].includes(kind??"")||!exportRange(from,to))return fail("Select a valid date range of up to one year.",400);
 try{
 const rows:(string|number|null|undefined)[][]=kind==="cash"?[["Date (Nairobi)","Type","Description","Amount (KES)"]]:[["Appointment ID","Start (ISO 8601)","End (ISO 8601)","Status","Service","Service price (KES)","Required deposit (KES)","Recorded deposit note (KES)"]];
 for(let offset=0;offset<=limit;offset+=batch){
  const p=new URLSearchParams({business_id:"eq."+s.business.id,order:"id.asc",limit:String(batch),offset:String(offset)});
  if(kind==="cash"){p.set("select","id,entry_date,kind,description,amount_kes");p.append("entry_date","gte."+from);p.append("entry_date","lte."+to);
   const found=await api<Cash[]>("/rest/v1/eezy_cash_entries?"+p,s.token);if(offset===limit&&found.length)return fail("Too many records. Choose a shorter range.",413);
   for(const r of found)rows.push([r.entry_date,r.kind,r.description,r.amount_kes]);if(found.length<batch)break;
  }else{
   p.set("select","id,starts_at,ends_at,status");p.append("starts_at","gte."+from+"T00:00:00+03:00");p.append("starts_at","lt."+nextDay(to)+"T00:00:00+03:00"); 
   // Details are fetched in chunks to avoid oversized URLs.
   const found=await api<Booking[]>("/rest/v1/eezy_appointments?"+p,s.token);if(offset===limit&&found.length)return fail("Too many records. Choose a shorter range.",413);
   const details=new Map<string,Detail>();
   for(let j=0;j<found.length;j+=100){const ids=found.slice(j,j+100).map(r=>r.id);const d=new URLSearchParams({business_id:"eq."+s.business.id,appointment_id:"in.("+ids.join(",")+")",select:"appointment_id,service_name,price_kes,required_deposit_kes,deposit_kes",limit:"100"});for(const r of await api<Detail[]>("/rest/v1/eezy_booking_details?"+d,s.token))details.set(r.appointment_id,r)}
   for(const r of found){const d=details.get(r.id);rows.push([r.id,r.starts_at,r.ends_at,r.status,d?.service_name,d?.price_kes,d?.required_deposit_kes,d?.deposit_kes])}if(found.length<batch)break;
  }
 }
 return new Response(csv(rows),{headers:{...headers,"Content-Type":"text/csv; charset=utf-8","Content-Disposition":'attachment; filename="eezy-'+kind+'-'+from+'-to-'+to+'.csv"'}});
 }catch{return fail("Export unavailable. Try again or select a shorter range.",503)}
}
