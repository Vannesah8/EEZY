"use server";
import {redirect} from "next/navigation";
import {workspaceSession} from "../../../lib/workspace-api";
import {customerSession,rpc,uuid} from "../../../lib/booking-api";
import {api} from "../../../lib/owner-api";
const v=(f:FormData,k:string)=>String(f.get(k)??"").trim();
function id(f:FormData,k:string){const x=v(f,k);if(!uuid(x))throw Error();return x}
function number(f:FormData,k:string){const x=v(f,k),n=Number(x);if(!x||!Number.isFinite(n))throw Error();return n}
async function run(f:FormData,fn:()=>Promise<unknown>){let ok=false;try{await fn();ok=true}catch{}redirect((v(f,"back")==="team"?"/start/team":v(f,"back")==="portfolio"?"/start/portfolio":"/start/operations")+"?message="+(ok?"ops_saved":"ops_failed"))}
export async function attendance(f:FormData){await run(f,async()=>{const s=await customerSession();if(!s||!await rpc<boolean>("eezy_attend",{b:id(f,"business"),clock_in:v(f,"mode")==="in"},s.token))throw Error()})}
export async function addItem(f:FormData){await run(f,async()=>{const s=await workspaceSession();if(!s.canOperate)throw Error();await api("/rest/v1/eezy_inventory",s.token,{method:"POST",body:JSON.stringify({business_id:s.business.id,name:v(f,"name"),unit:v(f,"unit"),reorder_level:number(f,"level")})})})}
export async function moveStock(f:FormData){await run(f,async()=>{const s=await workspaceSession();if(!s.canOperate)throw Error();const appointment=v(f,"appointment");if(appointment&&!uuid(appointment))throw Error();await rpc("eezy_move_stock",{item:id(f,"item"),delta:number(f,"quantity")*(v(f,"mode")==="out"?-1:1),note:v(f,"reason"),appointment:appointment||null},s.token)})}
export async function requestDiscount(f:FormData){await run(f,async()=>{const s=await customerSession();if(!s)throw Error();const amount=number(f,"amount");if(!Number.isInteger(amount)||amount<=0)throw Error();await rpc("eezy_request_discount",{appointment:id(f,"appointment"),amount,note:v(f,"reason")},s.token)})}
export async function decideDiscount(f:FormData){await run(f,async()=>{const s=await workspaceSession();if(!await rpc<boolean>("eezy_decide_discount",{discount:id(f,"discount"),approve:v(f,"decision")==="approve"},s.token))throw Error()})}
export async function chooseCover(f:FormData){await run(f,async()=>{const s=await workspaceSession();if(!s.canOperate)throw Error();const cover=v(f,"cover");if(cover&&!uuid(cover))throw Error();const rows=await api<unknown[]>("/rest/v1/eezy_storefronts?business_id=eq."+s.business.id,s.token,{method:"PATCH",headers:{Prefer:"return=representation"},body:JSON.stringify({cover_id:cover||null})});if(rows.length!==1)throw Error()})}
