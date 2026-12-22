import {api,ApiError} from "./supabase-api";
export const businessCookie="eezy_technician_session",refreshCookie="eezy_technician_refresh";
export const businessCookieOptions={httpOnly:true,secure:process.env.NODE_ENV==="production",sameSite:"lax" as const,path:"/start"};
export const rememberSeconds=30*24*60*60;
export type AuthSession={access_token:string;expires_in:number;refresh_token?:string};
export function accessSeconds(session:AuthSession){
 if(typeof session.access_token!=="string"||!session.access_token||session.access_token.length>4096||!Number.isFinite(session.expires_in)||session.expires_in<=0)throw Error("Invalid auth session");
 // Expire locally before the provider JWT does, preventing a request from racing its expiry.
 return Math.max(1,Math.min(3600,Math.floor(session.expires_in)-30));
}
export function validRefresh(token:unknown):token is string{return typeof token==="string"&&/^[A-Za-z0-9_-]{1,512}$/.test(token)}
export type RefreshResult={kind:"renewed";session:AuthSession}|{kind:"invalid"}|{kind:"unavailable"};
export async function refreshBusinessSession(token:string):Promise<RefreshResult>{
 if(!validRefresh(token))return {kind:"invalid"};
 try{
  const session=await api<AuthSession>("/auth/v1/token?grant_type=refresh_token",undefined,{method:"POST",body:JSON.stringify({refresh_token:token})});
  accessSeconds(session);
  if(!validRefresh(session.refresh_token))return {kind:"invalid"};
  const user=await api<{id:string;email_confirmed_at?:string}>("/auth/v1/user",session.access_token);
  if(!user.id||!user.email_confirmed_at)return {kind:"invalid"};
  const members=await api<{user_id:string}[]>("/rest/v1/eezy_owners?select=user_id&limit=1",session.access_token);
  // Only ordinary accounts are eligible; administrators must authenticate again.
  if(members.some(m=>m.user_id===user.id))return {kind:"invalid"};
  return {kind:"renewed",session};
 }catch(e){
  // Keep the refresh credential on temporary failures. Do not revoke sessions on outages.
  if(e instanceof ApiError&&(e.status===401||["refresh_token_not_found","refresh_token_already_used","session_not_found","invalid_grant","user_banned"].includes(e.code)))return {kind:"invalid"};
  return {kind:"unavailable"};
 }
}
