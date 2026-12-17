import { cookies } from "next/headers";

export const OWNER_COOKIE = "eezy_owner_session";

// Public project URL and publishable key are safe to distribute; neither bypasses RLS.
// Keep this fallback tied to EEZY so preview deployments cannot accidentally target another database.
const projectUrl="https://hbzmrnwiokuzcddcspsi.supabase.co";
const publicFallback="sb_publishable_sNs2bXlyEsSwFHWASNosGQ_nG4RtBBC";
function config(){
  const url=process.env.EEZY_SUPABASE_URL?.trim().replace(/\/$/,"") || projectUrl;
  const envKey=process.env.EEZY_SUPABASE_PUBLISHABLE_KEY?.trim();
  if(url!==projectUrl)throw new Error("invalid_config");
  const key=envKey && /^sb_publishable_[A-Za-z0-9_-]+$/.test(envKey) ? envKey : publicFallback;
  return {url,key};
}
export class ApiError extends Error{
  constructor(public status:number,public code:string){super("API request failed");this.name="ApiError";}
}
export async function storageRequest(path:string, token?:string, init:RequestInit={}){
 const {url,key}=config(),headers=new Headers(init.headers);
 headers.set("apikey",key);
 if(token)headers.set("Authorization","Bearer "+token);
 return fetch(url+"/storage/v1/"+path,{...init,headers,cache:"no-store",redirect:"error",signal:init.signal??AbortSignal.timeout(20000)});
}
export function configured(){try{config();return true}catch{return false}}
export async function api<T>(path:string, token?:string, init:RequestInit={}):Promise<T>{
  const {url,key}=config();
  const headers=new Headers(init.headers);
  headers.set("apikey",key);
  headers.set("Content-Type","application/json");
  if(token) headers.set("Authorization","Bearer "+token);
  let response:Response;try{response=await fetch(url+path,{...init,headers,cache:"no-store",redirect:"error",signal:init.signal??AbortSignal.timeout(15000)})}catch{throw new ApiError(503,"network_unavailable")}
  if(!response.ok){let code="";try{const error=await response.json();code=String(error.error_code??error.code??"").slice(0,80)}catch{}throw new ApiError(response.status,code)}
  const body=await response.text();
  return body ? JSON.parse(body) as T : undefined as T;
}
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
