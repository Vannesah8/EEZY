import {api} from "../../../lib/owner-api";
import type {workspaceSession,Service,Client} from "../../../lib/workspace-api";
import type {Hours,CalendarAppointment} from "../../../lib/provider-calendar";
import {readAll} from "../../../lib/provider-calendar";
type Session=Awaited<ReturnType<typeof workspaceSession>>;
type Worker={user_id:string;display_name:string;status:string};
type Off={blocked_date:string};
type Details={appointment_id:string;client_id:string;service_name:string};
function get<T>(s:Session,table:string,params:Record<string,string>){return api<T[]>("/rest/v1/"+table+"?"+new URLSearchParams({business_id:"eq."+s.business.id,...params}),s.token)}
function all<T>(s:Session,table:string,fields:string,key:keyof T,filter:Record<string,string>={}){
 const name=String(key);
 return readAll<T>(after=>get<T>(s,table,{...filter,select:fields,order:name+".asc",limit:"100",...(after?{[name]:"gt."+after}:{})}),r=>String(r[key]??""));
}
export async function calendarWorkers(s:Session){
 return [{user_id:s.userId,display_name:"You (owner)",status:"active"},...(await all<Worker>(s,"eezy_team_members","user_id,display_name,status","user_id",{status:"eq.active"})).filter(w=>w.user_id!==s.userId)];
}
export async function calendarData(s:Session,worker:string,from:string,to:string){
 const bounds={and:"(blocked_date.gte."+from+",blocked_date.lt."+to+")"};
 // Appointment range uses overlap, not a capped recent list, so long appointments remain visible.
 const [businessHours,workerHours,blocked,daysOff,appointments,upcomingOff]=await Promise.all([
 all<Hours>(s,"eezy_working_hours","weekday,is_open,opens_at,closes_at","weekday"),
 all<Hours>(s,"eezy_tech_hours","weekday,is_open,opens_at,closes_at","weekday",{worker_id:"eq."+worker}),
 all<Off>(s,"eezy_blocked_dates","blocked_date","blocked_date",bounds),
 all<Off>(s,"eezy_tech_days_off","blocked_date","blocked_date",{worker_id:"eq."+worker,...bounds}),
 all<CalendarAppointment>(s,"eezy_appointments","id,assigned_to,starts_at,ends_at,status","id",{assigned_to:"eq."+worker,starts_at:"lt."+to+"T00:00:00+03:00",ends_at:"gt."+from+"T00:00:00+03:00"}),
 get<Off>(s,"eezy_tech_days_off",{select:"blocked_date",worker_id:"eq."+worker,blocked_date:"gte."+new Intl.DateTimeFormat("en-CA",{timeZone:"Africa/Nairobi",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date()),order:"blocked_date.asc",limit:"365"})
 ]);
 // Any failed availability read must hide free times, rather than assume an empty schedule.
 if([businessHours,workerHours,blocked,daysOff,appointments,upcomingOff].some(x=>!Array.isArray(x)))throw Error("Calendar data unavailable");
 const details:Details[]=[];
 for(let i=0;i<appointments.length;i+=50){
  const ids=appointments.slice(i,i+50).map(a=>a.id);
  details.push(...await get<Details>(s,"eezy_booking_details",{select:"appointment_id,client_id,service_name",appointment_id:"in.("+ids.join(",")+")",limit:"50"}));
 }
 const clients:{id:string;name:string}[]=[],ids=[...new Set(details.map(d=>d.client_id))];
 for(let i=0;i<ids.length;i+=50)clients.push(...await get<{id:string;name:string}>(s,"eezy_clients",{select:"id,name",id:"in.("+ids.slice(i,i+50).join(",")+")",limit:"50"}));
 return {businessHours,workerHours,blocked,daysOff,appointments,upcomingOff,details,clients};
}
export async function quickBookingOptions(s:Session){
 return Promise.all([
 all<Pick<Client,"id"|"name">>(s,"eezy_clients","id,name","id"),
 all<Pick<Service,"id"|"name"|"minutes"|"price_kes">>(s,"eezy_services","id,name,minutes,price_kes","id",{active:"eq.true"})
 ]);
}
