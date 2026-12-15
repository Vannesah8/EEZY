"use server";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { api, ApiError, OWNER_COOKIE, ownerToken } from "../../lib/owner-api";

const field=(form:FormData,key:string)=>String(form.get(key)??"").trim();
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const day=/^\d{4}-\d{2}-\d{2}$/;
const go=(message:string)=>redirect("/owner?message="+encodeURIComponent(message));
export async function signIn(form:FormData){
  let result="sign_in_failed";
  try{
    const email=field(form,"email").toLowerCase(), password=String(form.get("password")??"");
    if(!email || email.length>254 || !password || password.length>1024)throw Error();
    const session=await api<{access_token:string;expires_in:number}>("/auth/v1/token?grant_type=password",undefined,{method:"POST",body:JSON.stringify({email,password})});
    if(!session.access_token || !(session.expires_in>0))throw Error();
    const user=await api<{id:string;email_confirmed_at?:string}>("/auth/v1/user",session.access_token);
    const members=await api<{user_id:string}[]>("/rest/v1/eezy_owners?select=user_id&limit=1",session.access_token);
    if(!user.email_confirmed_at)result="email_unconfirmed";
    else if(!members.some(m=>m.user_id===user.id))result="not_owner";
    else{
      (await cookies()).set(OWNER_COOKIE,session.access_token,{httpOnly:true,secure:process.env.NODE_ENV==="production",sameSite:"lax",path:"/owner",maxAge:Math.min(session.expires_in,3600)});
      result="signed_in";
    }
  }catch(err){if(err instanceof ApiError){if(err.code==="email_not_confirmed")result="email_unconfirmed";else if(err.status===429)result="rate_limit";else if(err.status>=500||err.code==="invalid_api_key")result="auth_unavailable"}else if(err instanceof TypeError)result="auth_unavailable"}
  go(result);
}
export async function signOut(){
 const jar=await cookies(),token=jar.get(OWNER_COOKIE)?.value;
 if(token){try{await api("/auth/v1/logout?scope=local",token,{method:"POST"})}catch{}}
 jar.set(OWNER_COOKIE,"",{httpOnly:true,secure:process.env.NODE_ENV==="production",sameSite:"lax",path:"/owner",maxAge:0});
 go("signed_out");
}
export async function changeSubscription(form:FormData){
 let ok=false;
 try{
  const token=await ownerToken(), business=field(form,"business"), plan=field(form,"plan"),status=field(form,"status"),end=field(form,"period_end");
  if(!uuid.test(business)||!["standard","graduate"].includes(plan)||!["trial","active","past_due","cancelled"].includes(status)||(end&&!day.test(end))||(status==="active"&&!end))throw Error();
  const rows=await api<{business_id:string}[]>("/rest/v1/eezy_subscriptions?business_id=eq."+business,token,{method:"PATCH",headers:{Prefer:"return=representation"},body:JSON.stringify({plan,status,current_period_end:end||null,updated_at:new Date().toISOString()})});
  if(rows.length!==1)throw Error();
  ok=true;
 }catch{}
 go(ok?"subscription_saved":"save_failed");
}
export async function recordPayment(form:FormData){
 let ok=false;
 try{
  const token=await ownerToken(),business=field(form,"business"),reference=field(form,"reference").toUpperCase(),received_on=field(form,"received_on"),amount_kes=Number(field(form,"amount"));
  if(!uuid.test(business)||!Number.isSafeInteger(amount_kes)||amount_kes<=0||amount_kes>1000000||reference.length<3||reference.length>100||!day.test(received_on))throw Error();
  await api("/rest/v1/eezy_subscription_payments",token,{method:"POST",headers:{Prefer:"return=minimal"},body:JSON.stringify({business_id:business,reference,received_on,amount_kes})});
  ok=true;
 }catch{}
 go(ok?"payment_saved":"payment_failed");
}

export async function reconcilePayment(form:FormData){
 let ok=false;
 try{
 const token=await ownerToken(),business=field(form,"business"),reference=field(form,"reference").toUpperCase(),received=field(form,"received_on"),amount=Number(field(form,"amount"));
 if(!uuid.test(business)||![200,500].includes(amount)||!day.test(received)||!(/^[A-Z0-9][A-Z0-9_-]{2,79}$/).test(reference)||form.get("verified")!=="on")throw Error();
 await api("/rest/v1/rpc/eezy_reconcile_subscription",token,{method:"POST",body:JSON.stringify({b:business,amount,receipt_ref:reference,received})});ok=true;
 }catch{}
 go(ok?"renewal_saved":"renewal_failed");
}
