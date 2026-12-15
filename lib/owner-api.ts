import { cookies } from "next/headers";

export const OWNER_COOKIE = "eezy_owner_session";

function config(){
  const url=process.env.EEZY_SUPABASE_URL?.replace(/\/$/,"");
  const key=process.env.EEZY_SUPABASE_PUBLISHABLE_KEY;
  if(!url || !key) throw new Error("not_configured");
  const parsed=new URL(url);
  if(parsed.protocol!=="https:" || !parsed.hostname.endsWith(".supabase.co") || parsed.pathname!=="/" || parsed.search || parsed.hash) throw new Error("invalid_config");
  if(!key.startsWith("sb_publishable_")) throw new Error("invalid_config");
  return {url,key};
}
export function configured(){try{config();return true}catch{return false}}
export async function api<T>(path:string, token?:string, init:RequestInit={}):Promise<T>{
  const {url,key}=config();
  const headers=new Headers(init.headers);
  headers.set("apikey",key);
  headers.set("Content-Type","application/json");
  if(token) headers.set("Authorization","Bearer "+token);
  const response=await fetch(url+path,{...init,headers,cache:"no-store"});
  if(!response.ok) throw new Error("request_failed");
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
