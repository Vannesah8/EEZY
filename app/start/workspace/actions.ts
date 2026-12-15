"use server";
import {redirect} from "next/navigation";
import {api} from "../../../lib/owner-api";
import {workspaceSession,nairobiDate} from "../../../lib/workspace-api";
const str=(f:FormData,k:string)=>String(f.get(k)??"").trim();
const uuid=(s:string)=>{if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s))throw Error();return s};
const txt=(f:FormData,k:string,max:number)=>{const s=str(f,k);if(!s||s.length>max)throw Error();return s};
const integer=(f:FormData,k:string,min:number,max:number)=>{const s=str(f,k),v=Number(s);if(!s||!Number.isSafeInteger(v)||v<min||v>max)throw Error();return v};
const validDate=(d:string)=>/^\d{4}-\d{2}-\d{2}$/.test(d)&&!Number.isNaN(Date.parse(d+"T00:00:00Z"))&&new Date(d+"T00:00:00Z").toISOString().slice(0,10)===d;
type Session=Awaited<ReturnType<typeof workspaceSession>>;
async function operate(section:string,run:(s:Session)=>Promise<unknown>){
 let result="failed";
 try{const session=await workspaceSession();if(!session.canOperate){result="restricted"}else{await run(session);result="saved"}}catch{}
 redirect("/start/workspace?section="+section+"&message="+result);
}
const post=(s:Session,table:string,body:object)=>api("/rest/v1/"+table,s.token,{method:"POST",headers:{Prefer:"return=minimal"},body:JSON.stringify(body)});
async function patch(s:Session,table:string,key:string,id:string,body:object){
 const r=await api<unknown[]>("/rest/v1/"+table+"?business_id=eq."+s.business.id+"&"+key+"=eq."+uuid(id),s.token,{method:"PATCH",headers:{Prefer:"return=representation"},body:JSON.stringify(body)});
 if(r.length!==1)throw Error();
}
export async function saveService(f:FormData){await operate("services",async s=>{
 const values={name:txt(f,"name",100),minutes:integer(f,"minutes",5,720),price_kes:integer(f,"price",0,1000000),required_deposit_kes:integer(f,"required_deposit",0,1000000),active:str(f,"active")!=="false"};
 if(values.required_deposit_kes>values.price_kes)throw Error();const id=str(f,"id");return id?patch(s,"eezy_services","id",id,values):post(s,"eezy_services",{...values,business_id:s.business.id});
})}
export async function saveClient(f:FormData){await operate("clients",async s=>{
 const phone=str(f,"phone"),notes=str(f,"notes");if((phone&&!/^\+[1-9][0-9]{7,14}$/.test(phone))||notes.length>500)throw Error();
 const values={name:txt(f,"name",100),phone,notes},id=str(f,"id");return id?patch(s,"eezy_clients","id",id,values):post(s,"eezy_clients",{...values,business_id:s.business.id});
})}
export async function addBooking(f:FormData){await operate("appointments",async s=>{
 const date=str(f,"date"),time=str(f,"time");if(!validDate(date)||!/^([01]\d|2[0-3]):[0-5]\d$/.test(time))throw Error();
 return post(s,"rpc/eezy_create_team_appointment",{b:s.business.id,c:uuid(str(f,"client")),s:uuid(str(f,"service")),starts:date+"T"+time+":00+03:00",worker:str(f,"worker")?uuid(str(f,"worker")):s.userId});
})}
export async function saveStatus(f:FormData){await operate("appointments",async s=>{
 const status=str(f,"status");if(!["requested","confirmed","completed","cancelled","no_show"].includes(status))throw Error();
 return patch(s,"eezy_appointments","id",str(f,"id"),{status});
})}
export async function saveDeposit(f:FormData){await operate("appointments",async s=>patch(s,"eezy_booking_details","appointment_id",str(f,"id"),{deposit_kes:integer(f,"deposit",0,1000000)}))}
export async function addCash(f:FormData){await operate("finances",async s=>{
 const entry_date=str(f,"date"),kind=str(f,"kind");if(!validDate(entry_date)||entry_date>nairobiDate()||!["income","expense"].includes(kind))throw Error();
 return post(s,"eezy_cash_entries",{business_id:s.business.id,entry_date,kind,amount_kes:integer(f,"amount",1,10000000),description:txt(f,"description",150)});
})}

export async function saveHours(f:FormData){await operate("settings",async s=>{
 const w=integer(f,"weekday",0,6),opening=str(f,"opening"),closing=str(f,"closing");
 const valid=(v:string)=>/^([01]\d|2[0-3]):[0-5]\d$/.test(v);
 if(!valid(opening)||!valid(closing)||opening>=closing)throw Error();
 return post(s,"rpc/eezy_save_hours",{b:s.business.id,w,o:str(f,"open")==="true",opening,closing});
})}
export async function blockDate(f:FormData){await operate("settings",async s=>{
 const blocked_date=str(f,"date");if(!validDate(blocked_date)||blocked_date<nairobiDate())throw Error();
 return post(s,"eezy_blocked_dates",{business_id:s.business.id,blocked_date});
})}
export async function unblockDate(f:FormData){await operate("settings",async s=>{
 const date=str(f,"date");if(!validDate(date))throw Error();
 const rows=await api<unknown[]>("/rest/v1/eezy_blocked_dates?business_id=eq."+s.business.id+"&blocked_date=eq."+date,s.token,{method:"DELETE",headers:{Prefer:"return=representation"}});
 if(rows.length!==1)throw Error();
})}
