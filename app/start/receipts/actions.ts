"use server";
import {redirect} from "next/navigation";
import {workspaceSession} from "../../../lib/workspace-api";
import {customerSession,rpc,uuid} from "../../../lib/booking-api";
import {api} from "../../../lib/owner-api";
const value=(f:FormData,k:string)=>String(f.get(k)??"").trim();
function amount(f:FormData){const a=Number(value(f,"amount"));if(!Number.isInteger(a)||a<1||a>1000000)throw Error();return a}
export async function submitReceipt(f:FormData){const back=value(f,"back")==="team"?"/start/team":"/start/receipts";let ok=false;try{const s=await customerSession(),appointment=value(f,"appointment");if(!s||!uuid(appointment))throw Error();ok=uuid(await rpc<string>("eezy_submit_receipt",{appointment,method:value(f,"method"),reference:value(f,"reference"),amount:amount(f)},s.token))}catch{}redirect(back+"?message="+(ok?"receipt_submitted":"receipt_failed"))}
export async function decideReceipt(f:FormData){let ok=false;try{const s=await workspaceSession(),receipt=value(f,"receipt");if(!uuid(receipt))throw Error();ok=await rpc<boolean>("eezy_decide_receipt",{receipt,approve:value(f,"decision")==="approve"},s.token)}catch{}redirect("/start/receipts?message="+(ok?"saved":"receipt_failed"))}
export async function recordRefund(f:FormData){let ok=false;try{const s=await workspaceSession(),receipt=value(f,"receipt");if(!uuid(receipt)||f.get("confirmed")!=="on")throw Error();ok=uuid(await rpc<string>("eezy_record_refund",{receipt,reference:value(f,"reference"),amount:amount(f)},s.token))}catch{}redirect("/start/receipts?message="+(ok?"saved":"receipt_failed"))}
export async function saveCommission(f:FormData){let ok=false;try{const s=await workspaceSession(),worker=value(f,"worker"),bps=Math.round(Number(value(f,"rate"))*100);if(!s.canOperate||!uuid(worker)||!value(f,"rate")||!Number.isInteger(bps)||bps<0||bps>10000)throw Error();await api("/rest/v1/eezy_commission_rates?on_conflict=business_id,worker_id",s.token,{method:"POST",headers:{Prefer:"resolution=merge-duplicates"},body:JSON.stringify({business_id:s.business.id,worker_id:worker,basis_points:bps})});ok=true}catch{}redirect("/start/receipts?message="+(ok?"saved":"receipt_failed"))}
