"use server";
import {randomBytes,createHash} from "node:crypto";
import {cookies} from "next/headers";
import {redirect} from "next/navigation";
import {refreshCookie,businessCookieOptions} from "../../lib/session";
import {api,OWNER_COOKIE} from "../../lib/owner-api";
import {recoveryOrigin,verifierCookie,resetCookie,pendingCookie,cookieOptions,emailValid,codeValid,verifierValid,otpValid} from "../../lib/recovery";
type Jar=Awaited<ReturnType<typeof cookies>>;
type RecoverySession={access_token:string;expires_in:number};
function clear(jar:Jar,name:string){jar.set(name,"",{...cookieOptions,maxAge:0})}
function establish(jar:Jar,session:RecoverySession){
 if(!session?.access_token||!Number.isFinite(session.expires_in)||session.expires_in<=0)throw Error("Invalid recovery session");
 jar.set(resetCookie,session.access_token,{...cookieOptions,maxAge:Math.min(600,session.expires_in)});
 clear(jar,verifierCookie);clear(jar,pendingCookie);
}
function statusOf(e:unknown){return typeof e==="object"&&e!==null&&"status" in e?Number(e.status):0}
export async function restartRecovery(){
 const jar=await cookies();clear(jar,resetCookie);clear(jar,verifierCookie);clear(jar,pendingCookie);redirect("/recover");
}
export async function sendRecovery(f:FormData){
 const email=String(f.get("email")??"").trim().toLowerCase();
 let target="/recover?sent=1";
 try{
  const origin=await recoveryOrigin(),jar=await cookies();
  if(!emailValid(email))throw Error();
  const verifier=randomBytes(32).toString("base64url"),challenge=createHash("sha256").update(verifier).digest("base64url");
  // A throttled resend must not overwrite the verifier for the most recent working email.
  try{
   await api("/auth/v1/recover?redirect_to="+encodeURIComponent(origin+"/recover/callback"),undefined,{method:"POST",body:JSON.stringify({email,code_challenge:challenge,code_challenge_method:"s256"})});
   clear(jar,resetCookie);clear(jar,pendingCookie);
   jar.set(verifierCookie,verifier,{...cookieOptions,maxAge:3600});
  }catch(e){const status=statusOf(e);if(status===429)target="/recover?sent=1&error=rate";else if(status>=500||!status)target="/recover?error=unavailable";}
 }catch{target="/recover?error=unavailable"}
 redirect(target);
}
export async function confirmRecoveryLink(){
 const jar=await cookies(),code=jar.get(pendingCookie)?.value,verifier=jar.get(verifierCookie)?.value;
 if(jar.get(resetCookie)?.value)redirect("/recover?ready=1");
 if(!codeValid(code)||!verifierValid(verifier))redirect("/recover?error=browser");
 let target="/recover?error=expired";
 try{
  const session=await api<RecoverySession>("/auth/v1/token?grant_type=pkce",undefined,{method:"POST",body:JSON.stringify({auth_code:code,code_verifier:verifier})});
  establish(jar,session);target="/recover?ready=1";
 }catch(e){if(statusOf(e)>=500)target="/recover?continue=1&error=unavailable";else clear(jar,pendingCookie)}
 redirect(target);
}
export async function verifyRecoveryCode(f:FormData){
 const email=String(f.get("email")??"").trim().toLowerCase(),token=String(f.get("code")??"").trim();
 let target="/recover?step=code&error=code";
 try{
  await recoveryOrigin();
  if(!emailValid(email)||!otpValid(token))throw Error();
  const jar=await cookies();
  if(jar.get(resetCookie)?.value)target="/recover?ready=1";
  else{
   // Only the recovery OTP is accepted. Do not accept a client-supplied auth type or session.
   const session=await api<RecoverySession>("/auth/v1/verify",undefined,{method:"POST",body:JSON.stringify({email,token,type:"recovery"})});
   establish(jar,session);target="/recover?ready=1";
  }
 }catch(e){if(statusOf(e)===429)target="/recover?step=code&error=rate";else if(statusOf(e)>=500)target="/recover?step=code&error=unavailable"}
 redirect(target);
}
export async function resetPassword(f:FormData){
 let target="/recover?ready=1&error=reset";
 const jar=await cookies(),token=jar.get(resetCookie)?.value;
 const password=String(f.get("password")??"");
 if(!token)redirect("/recover?error=expired");
 if(password.length>=10&&password.length<=128&&password===f.get("confirm")){
  try{
   await api("/auth/v1/user",token,{method:"PUT",body:JSON.stringify({password})});
   try{await api("/auth/v1/logout?scope=global",token,{method:"POST"})}catch{}
   clear(jar,resetCookie);clear(jar,verifierCookie);clear(jar,pendingCookie);
   jar.set(OWNER_COOKIE,"",{...cookieOptions,path:"/owner",maxAge:0});
   jar.set("eezy_technician_session","",{...cookieOptions,path:"/start",maxAge:0});
   jar.set(refreshCookie,"",{...businessCookieOptions,maxAge:0});
   target="/login?message=password_reset";
  }catch(e){if([401,403].includes(statusOf(e))){clear(jar,resetCookie);target="/recover?error=expired"}}
 }
 redirect(target);
}
