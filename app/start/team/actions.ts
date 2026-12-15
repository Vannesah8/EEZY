"use server";
import {redirect} from "next/navigation";
import {api} from "../../../lib/owner-api";
import {teamSession,ownBusiness} from "../../../lib/team-api";
const uuid=(v:string)=>{if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v))throw Error();return v};
const val=(f:FormData,k:string)=>String(f.get(k)??"").trim();
async function run(fn:(s:Awaited<ReturnType<typeof teamSession>>)=>Promise<unknown>){let message="failed";try{await fn(await teamSession());message="saved"}catch{}redirect("/start/team?message="+message)}
export async function invite(f:FormData){await run(async s=>{const b=await ownBusiness(s),name=val(f,"name");if(!b||!name||name.length>100)throw Error();return api("/rest/v1/eezy_team_members",s.token,{method:"POST",body:JSON.stringify({business_id:b.id,employer_id:s.user.id,user_id:uuid(val(f,"user")),display_name:name})})})}
export async function accept(f:FormData){await run(async s=>{const rows=await api<unknown[]>("/rest/v1/eezy_team_members?business_id=eq."+uuid(val(f,"business"))+"&user_id=eq."+s.user.id+"&status=eq.invited",s.token,{method:"PATCH",headers:{Prefer:"return=representation"},body:JSON.stringify({status:"active"})});if(rows.length!==1)throw Error()})}
export async function remove(f:FormData){await run(async s=>{const b=await ownBusiness(s);if(!b)throw Error();const rows=await api<unknown[]>("/rest/v1/eezy_team_members?business_id=eq."+b.id+"&user_id=eq."+uuid(val(f,"user")),s.token,{method:"PATCH",headers:{Prefer:"return=representation"},body:JSON.stringify({status:"removed"})});if(rows.length!==1)throw Error()})}
export async function complete(f:FormData){await run(async s=>{const rows=await api<unknown[]>("/rest/v1/eezy_appointments?id=eq."+uuid(val(f,"id"))+"&assigned_to=eq."+s.user.id+"&status=eq.confirmed",s.token,{method:"PATCH",headers:{Prefer:"return=representation"},body:JSON.stringify({status:"completed"})});if(rows.length!==1)throw Error()})}
