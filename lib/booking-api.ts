import {api} from "./owner-api";
import {cookies} from "next/headers";
export type Roster={id:string;service_id:string;name:string;service:string;minutes:number;price:number;deposit:number};
export type Slot={starts:string;state:"open"|"hair"|"beauty"|"unavailable"};
export type Reservation={id:string;starts_at:string;ends_at:string;status:string;business:string;slug:string;service_name:string;price_kes:number;look_title:string|null;approved_paid:number;required_deposit_kes:number;reviewed:boolean};
export const uuid=(v:unknown):v is string=>typeof v==="string"&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
export const slugValid=(v:string)=>/^[a-z0-9]+(-[a-z0-9]+)*$/.test(v)&&v.length<=64;
export const dateValid=(v:string)=>/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v+"T00:00:00Z"))&&new Date(v+"T00:00:00Z").toISOString().slice(0,10)===v;
export const rpc=<T,>(name:string,args:object,token?:string)=>api<T>("/rest/v1/rpc/"+name,token,{method:"POST",body:JSON.stringify(args)});
export const roster=(studio:string)=>rpc<Roster[]>("eezy_public_booking_roster",{studio});
export const availability=(studio:string,worker:string,day:string)=>rpc<Slot[]>("eezy_booking_slots",{studio,roster:worker,day});
export async function customerSession(){const token=(await cookies()).get("eezy_technician_session")?.value;if(!token)return null;try{const u=await api<{id:string;email_confirmed_at?:string}>("/auth/v1/user",token);return u.email_confirmed_at?{token,user:u}:null}catch{return null}}
export const nairobiDay=()=>new Intl.DateTimeFormat("en-CA",{timeZone:"Africa/Nairobi",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date());
export const stamp=(s:string)=>new Intl.DateTimeFormat("en-KE",{timeZone:"Africa/Nairobi",dateStyle:"medium",timeStyle:"short"}).format(new Date(s));
export const clock=(s:string)=>new Intl.DateTimeFormat("en-GB",{timeZone:"Africa/Nairobi",hour:"numeric",minute:"2-digit",hour12:true}).format(new Date(s));
