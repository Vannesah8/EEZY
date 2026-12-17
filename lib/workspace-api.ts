import {cookies} from "next/headers";
import {api} from "./owner-api";
export type Business={id:string;name:string;slug:string};
export type Subscription={plan:string;status:string;monthly_kes:number;current_period_end:string|null};
export type Service={id:string;name:string;minutes:number;price_kes:number;required_deposit_kes:number;active:boolean};
export type Client={id:string;name:string;phone:string;notes:string};
export type Appointment={id:string;assigned_to:string;starts_at:string;ends_at:string;status:string};
export type Detail={appointment_id:string;client_id:string;service_name:string;price_kes:number;required_deposit_kes:number;deposit_kes:number;look_id:string|null;look_title:string|null};
export type Entry={id:string;entry_date:string;kind:string;description:string;amount_kes:number};
export const nairobiDate=()=>new Intl.DateTimeFormat("en-CA",{timeZone:"Africa/Nairobi",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date());
export const money=(v:number)=>"KES "+new Intl.NumberFormat("en-KE").format(v);
export async function workspaceSession(){
 const token=(await cookies()).get("eezy_technician_session")?.value;
 if(!token)throw Error("sign_in_required");
 const u=await api<{id:string;email_confirmed_at?:string}>("/auth/v1/user",token);
 if(!u.email_confirmed_at)throw Error("sign_in_required");
 const businesses=await api<Business[]>("/rest/v1/eezy_businesses?select=id,name,slug&technician_id=eq."+encodeURIComponent(u.id),token);
 const business=businesses[0];if(!business)throw Error("setup_required");
 const [subscription]=await api<Subscription[]>("/rest/v1/eezy_subscriptions?select=plan,status,monthly_kes,current_period_end&business_id=eq."+business.id,token);
 const canOperate=!!subscription&&["trial","active"].includes(subscription.status)&&!!subscription.current_period_end&&subscription.current_period_end>=nairobiDate();
 return {token,business,subscription,canOperate,userId:u.id};
}
export async function workspaceData(s:Awaited<ReturnType<typeof workspaceSession>>,overview=false){
 const get=<T,>(table:string,fields:string,order:string,limit:number)=>api<T[]>("/rest/v1/"+table+"?business_id=eq."+s.business.id+"&select="+fields+"&order="+order+"&limit="+limit,s.token);
 const today=nairobiDate(),tomorrow=new Date(Date.parse(today+"T00:00:00Z")+86400000).toISOString().slice(0,10);
 const p=new URLSearchParams({business_id:"eq."+s.business.id,select:"id,assigned_to,starts_at,ends_at,status",order:"starts_at.asc",limit:"100"});p.append("starts_at","gte."+today+"T00:00:00+03:00");p.append("starts_at","lt."+tomorrow+"T00:00:00+03:00");
 const appointmentsPromise=overview?api<Appointment[]>("/rest/v1/eezy_appointments?"+p,s.token):get<Appointment>("eezy_appointments","id,assigned_to,starts_at,ends_at,status","starts_at.desc",100);
 const detailsPromise=appointmentsPromise.then(rows=>rows.length?api<Detail[]>("/rest/v1/eezy_booking_details?"+new URLSearchParams({business_id:"eq."+s.business.id,select:"appointment_id,client_id,service_name,price_kes,required_deposit_kes,deposit_kes,look_id,look_title",appointment_id:"in.("+rows.map(a=>a.id).join(",")+")",limit:"100"}),s.token):[]);
 const [services,initialClients,appointments,details,entries,totals,hours,blocked,team]=await Promise.all([
 get<Service>("eezy_services","id,name,minutes,price_kes,required_deposit_kes,active","name.asc",200),
 get<Client>("eezy_clients","id,name,phone,notes","name.asc",200),
 appointmentsPromise,
 detailsPromise,
 get<Entry>("eezy_cash_entries","id,entry_date,kind,description,amount_kes","entry_date.desc",100),
 api<{income:number;expenses:number;appointments:number}>("/rest/v1/rpc/eezy_daily_totals",s.token,{method:"POST",body:JSON.stringify({b:s.business.id})}),
 get<{weekday:number;is_open:boolean;opens_at:string;closes_at:string}>("eezy_working_hours","weekday,is_open,opens_at,closes_at","weekday.asc",7),
 get<{blocked_date:string}>("eezy_blocked_dates","blocked_date","blocked_date.desc",365),
 get<{user_id:string;display_name:string;status:string}>("eezy_team_members","user_id,display_name,status","display_name.asc",200)
 ]);
 const known=new Set(initialClients.map(c=>c.id)),missing=[...new Set(details.map(d=>d.client_id).filter(id=>!known.has(id)))];
 const linked=missing.length?await api<Client[]>("/rest/v1/eezy_clients?"+new URLSearchParams({business_id:"eq."+s.business.id,select:"id,name,phone,notes",id:"in.("+missing.join(",")+")",limit:"100"}),s.token):[];
 const clients=[...initialClients,...linked];
 return {services,clients,appointments,details,entries,totals,hours,blocked,team};
}
