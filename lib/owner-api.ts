import { cookies } from "next/headers";

export const OWNER_COOKIE = "eezy_owner_session";

import {api} from "./supabase-api";
export {api,ApiError,configured,storageRequest} from "./supabase-api";
export async function ownerToken(){
  const token=(await cookies()).get(OWNER_COOKIE)?.value;
  if(!token)throw new Error("sign_in_required");
  const membership=await api<{user_id:string}[]>("/rest/v1/eezy_owners?select=user_id&limit=1",token);
  if(membership.length!==1)throw new Error("access_denied");
  return token;
}
export type BusinessRow={id:string;name:string;slug:string;created_at:string;plan:"standard"|"graduate"|null;status:"trial"|"active"|"past_due"|"cancelled"|null;monthly_kes:number|null;current_period_end:string|null};
export type OwnerSnapshot={businesses:number;active:number;trials:number;overdue:number;cancelled:number;mrr:number;received:number;appointments:number;rows:BusinessRow[];payments:{id:string;name:string;amount_kes:number;reference:string;received_on:string}[]};
export async function snapshot(token:string,search:string){
 return api<OwnerSnapshot>("/rest/v1/rpc/eezy_owner_snapshot",token,{method:"POST",body:JSON.stringify({search_name:search.slice(0,120)})});
}

