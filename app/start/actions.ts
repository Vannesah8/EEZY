"use server";
import {cookies} from "next/headers";
import {redirect} from "next/navigation";
import {api,ApiError,OWNER_COOKIE} from "../../lib/owner-api";
import {safeNext,signupIntent,intentDestination} from "../../lib/auth-intent";
import {accessSeconds,businessCookie as COOKIE,businessCookieOptions,refreshCookie,rememberSeconds,validRefresh,type AuthSession} from "../../lib/session";
const go=(message:string)=>redirect("/start?message="+encodeURIComponent(message));
const value=(f:FormData,k:string)=>String(f.get(k)??"").trim();
const validEmail=(email:string)=>email.length<=254&&/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
export async function register(form:FormData){
 let result="register_failed";
 try{
  const email=value(form,"email").toLowerCase(),password=String(form.get("password")??"");
  if(!validEmail(email)||password.length<10||password.length>128)throw Error();
  const intent=signupIntent(value(form,"next"));
  await api("/auth/v1/signup",undefined,{method:"POST",body:JSON.stringify({email,password,...(intent?{data:{eezy_onboarding:intent}}:{})})});
  result="registered";
 }catch(err){if(err instanceof ApiError){if(err.status===429)result="rate_limit";else if(err.code==="signup_disabled")result="signup_disabled";else if(err.code==="weak_password")result="weak_password";else if(err.status>=500||err.code==="invalid_api_key"||err.status===401)result="auth_unavailable"}else if(err instanceof TypeError)result="auth_unavailable"}
 const back=safeNext(value(form,"next"));redirect((result==="registered"?"/login?message=registered":"/signup?message="+result)+(back?"&next="+encodeURIComponent(back):""));
}
export async function resendVerification(form:FormData){
 const email=value(form,"email").toLowerCase(),back=safeNext(value(form,"next"));
 // Do not disclose whether an address belongs to an existing or confirmed account.
 if(validEmail(email)){
  try{await api("/auth/v1/resend",undefined,{method:"POST",body:JSON.stringify({type:"signup",email})})}catch{}
 }
 redirect("/login?message=verification_requested"+(back?"&next="+encodeURIComponent(back):""));
}
export async function login(form:FormData){
 let next="/login?message=login_failed";
 try{
  const email=value(form,"email").toLowerCase(),password=String(form.get("password")??"");
  if(!validEmail(email)||!password||password.length>1024)throw Error();
  const session=await api<AuthSession>("/auth/v1/token?grant_type=password",undefined,{method:"POST",body:JSON.stringify({email,password})});
  if(!session.access_token||!(session.expires_in>0))throw Error();
  const user=await api<{id:string;email_confirmed_at?:string;user_metadata?:{eezy_onboarding?:unknown}}>("/auth/v1/user",session.access_token);
  if(!user.email_confirmed_at){next="/login?message=email_unconfirmed"}else{
   const members=await api<{user_id:string}[]>("/rest/v1/eezy_owners?select=user_id&limit=1",session.access_token);
   const owner=members.some(m=>m.user_id===user.id);
   const jar=await cookies();
   if(owner){jar.set(OWNER_COOKIE,session.access_token,{...businessCookieOptions,path:"/owner",maxAge:Math.min(3600,session.expires_in)});}
   else{
    jar.set(COOKIE,session.access_token,{...businessCookieOptions,maxAge:accessSeconds(session)});
    if(form.get("remember")==="on"&&validRefresh(session.refresh_token))jar.set(refreshCookie,session.refresh_token,{...businessCookieOptions,maxAge:rememberSeconds});
    else jar.set(refreshCookie,"",{...businessCookieOptions,maxAge:0});
   }
   next=owner?"/owner":safeNext(value(form,"next"))||intentDestination(user.user_metadata?.eezy_onboarding)||"/start";
  }
 }catch(err){if(err instanceof ApiError){if(err.code==="email_not_confirmed")next="/login?message=email_unconfirmed";else if(err.status===429)next="/login?message=rate_limit";else if(err.status>=500||err.code==="invalid_api_key")next="/login?message=auth_unavailable"}else if(err instanceof TypeError)next="/login?message=auth_unavailable"}
 const back=safeNext(value(form,"next"));redirect(next.startsWith("/login?")&&back?next+"&next="+encodeURIComponent(back):next);
}
export async function setup(form:FormData){
 let ok=false;
 try{
  const token=(await cookies()).get(COOKIE)?.value,name=value(form,"name"),slug=value(form,"slug").toLowerCase();
  if(!token||!name||name.length>120||slug.length>64||!(/^[a-z0-9]+(-[a-z0-9]+)*$/).test(slug))throw Error();
  await api("/rest/v1/rpc/eezy_register_business",token,{method:"POST",body:JSON.stringify({business_name:name,business_slug:slug})});
  ok=true;
 }catch{}
 if(ok)redirect("/start/onboarding?created=1");
 go("setup_failed");
}
export async function logout(){
 const jar=await cookies(),token=jar.get(COOKIE)?.value;
 if(token){try{await api("/auth/v1/logout?scope=local",token,{method:"POST"})}catch{}}
 jar.set(COOKIE,"",{...businessCookieOptions,maxAge:0});
 jar.set(refreshCookie,"",{...businessCookieOptions,maxAge:0});
 redirect("/login?message=signed_out");
}

