import {createHash} from "node:crypto";
import type {Appointment,Client,Detail,Entry,Service,workspaceData} from "./workspace-api";
// Temporary presentation-only preview. No email, user UUID, production data,
// or database write is included. The digest restricts it to the authorised test owner.
const previewOwnerDigest="02da4aae72c6fa6f44c10d8bd8b42faba75e3ea23bf55f781c40b85fdfe5a255";
export const previewEnds=Date.parse("2026-12-28T15:00:00Z");
export function previewAllowed(userId:string,now=Date.now(),ownerDigest=previewOwnerDigest,ends=previewEnds){
 return Number.isFinite(now)&&now<ends&&typeof userId==="string"&&createHash("sha256").update(userId).digest("hex")===ownerDigest;
}
type Data=Awaited<ReturnType<typeof workspaceData>>;
export const sampleOwner="sample-owner";
export const sampleBusiness={id:"sample-business",name:"Sample Beauty Studio",slug:"sample-preview"};
export function sampleHref(href:string,preview:boolean){if(!preview)return href;const [base,fragment]=href.split("#");if(base!=="/start/workspace"&&!base.startsWith("/start/workspace?"))return href;return base+(base.includes("?")?"&":"?")+"preview=sample"+(fragment?"#"+fragment:"")}
export function sampleWorkspace(day:string):Data{
 const services:Service[]=[
  {id:"sample-service-1",name:"Gel manicure",minutes:45,price_kes:1200,required_deposit_kes:0,active:true},
  {id:"sample-service-2",name:"Knotless braids",minutes:120,price_kes:2500,required_deposit_kes:0,active:true},
  {id:"sample-service-3",name:"Pedicure",minutes:60,price_kes:1500,required_deposit_kes:0,active:true},
  {id:"sample-service-4",name:"Lash extensions",minutes:60,price_kes:1800,required_deposit_kes:300,active:true},
  {id:"sample-service-5",name:"Hair silk press",minutes:60,price_kes:2000,required_deposit_kes:0,active:true}
 ];
 const clients:Client[]=["Amara M.","Nia K.","Zuri A.","Amani W.","Leila N.","Imani D."].map((name,i)=>({id:"sample-client-"+i,name,phone:"",notes:i===0?"Neutral tones":i===2?"Prefers afternoon appointments":""}));
 const team=[{user_id:"sample-staff-1",display_name:"Ruth (sample)",status:"active"},{user_id:"sample-staff-2",display_name:"Maya (sample)",status:"active"}];
 const specifications=[["09:00","09:45",0,"completed",sampleOwner],["10:00","12:00",1,"completed","sample-staff-1"],["11:30","12:30",2,"confirmed",sampleOwner],["14:00","15:00",3,"requested","sample-staff-2"],["16:00","17:00",4,"confirmed","sample-staff-1"],["18:30","19:15",0,"requested",sampleOwner]] as const;
 const appointments:Appointment[]=specifications.map(([start,end,_service,status,assigned],i)=>({id:"sample-appointment-"+i,assigned_to:assigned,starts_at:day+"T"+start+":00+03:00",ends_at:day+"T"+end+":00+03:00",status}));
 const details:Detail[]=specifications.map(([, ,index],i)=>({appointment_id:appointments[i].id,client_id:clients[i].id,service_name:services[index].name,price_kes:services[index].price_kes,required_deposit_kes:services[index].required_deposit_kes,deposit_kes:0,look_id:null,look_title:null}));
 const entries:Entry[]=[
  {id:"sample-ledger-1",entry_date:day,kind:"income",description:"Gel manicure",amount_kes:1200},
  {id:"sample-ledger-2",entry_date:day,kind:"income",description:"Knotless braids",amount_kes:2500},
  {id:"sample-ledger-3",entry_date:day,kind:"expense",description:"Nail supplies",amount_kes:650},
  {id:"sample-ledger-4",entry_date:day,kind:"expense",description:"Hair products",amount_kes:500}
 ];
 return {services,clients,appointments,details,entries,totals:{appointments:appointments.length,income:entries.filter(e=>e.kind==="income").reduce((n,e)=>n+e.amount_kes,0),expenses:entries.filter(e=>e.kind==="expense").reduce((n,e)=>n+e.amount_kes,0)},hours:[0,1,2,3,4,5,6].map(weekday=>({weekday,is_open:true,opens_at:"09:00",closes_at:"20:00"})),blocked:[],team}
}
