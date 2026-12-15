"use server";
import {redirect} from "next/navigation";
import {workspaceSession} from "../../../lib/workspace-api";
import {api} from "../../../lib/owner-api";
import {uuid} from "../../../lib/booking-api";
export async function saveRoster(f:FormData){let ok=false;try{const s=await workspaceSession(),id=f.get("id"),worker=f.get("worker"),service=f.get("service"),name=String(f.get("name")??"").trim();if(uuid(id)){const enabled=f.get("enabled")==="true";if(enabled&&!s.canOperate)throw Error();const rows=await api<unknown[]>("/rest/v1/eezy_online_roster?business_id=eq."+s.business.id+"&id=eq."+id,s.token,{method:"PATCH",headers:{Prefer:"return=representation"},body:JSON.stringify({enabled})});ok=rows.length===1}else{if(!s.canOperate||!uuid(worker)||!uuid(service)||!name||name.length>80||f.get("consent")!=="on")throw Error();await api("/rest/v1/eezy_online_roster",s.token,{method:"POST",body:JSON.stringify({business_id:s.business.id,worker_id:worker,service_id:service,public_name:name})});ok=true}}catch{}redirect("/start/online-booking?message="+(ok?"saved":"failed"))}
