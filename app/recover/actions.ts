"use server";
import {randomBytes,createHash} from "node:crypto";
import {cookies} from "next/headers";
import {redirect} from "next/navigation";
import {refreshCookie,businessCookieOptions} from "../../lib/session";
import {api,OWNER_COOKIE} from "../../lib/owner-api";
import {recoveryOrigin,verifierCookie,resetCookie,cookieOptions} from "../../lib/recovery";
export async function sendRecovery(f:FormData){
 const email=String(f.get("email")??"").trim().toLowerCase();
 let unavailable=false;
 try{
 const origin=await recoveryOrigin(),jar=await cookies();
 if(email.length>254||!(/^[^\s@]+@[^\s@]+\.[^\s@]+$/).test(email))throw Error();
 const verifier=randomBytes(32).toString("base64url"),challenge=createHash("sha256").update(verifier).digest("base64url");
 jar.set(resetCookie,"",{...cookieOptions,maxAge:0});
 jar.set(verifierCookie,verifier,{...cookieOptions,maxAge:3600});
 try{await api("/auth/v1/recover?redirect_to="+encodeURIComponent(origin+"/recover/callback"),undefined,{method:"POST",body:JSON.stringify({email,code_challenge:challenge,code_challenge_method:"s256"})})}catch{}
 }catch{unavailable=true}
 redirect(unavailable?"/recover?error=unavailable":"/recover?sent=1");
}
export async function resetPassword(f:FormData){
 let ok=false,invalid=false;
 const jar=await cookies(),token=jar.get(resetCookie)?.value;
 const password=String(f.get("password")??"");
 if(!token)redirect("/recover?error=expired");
 if(password.length<10||password.length>128||password!==f.get("confirm"))invalid=true;
 if(!invalid){
 try{
 await api("/auth/v1/user",token,{method:"PUT",body:JSON.stringify({password})});
 try{await api("/auth/v1/logout?scope=global",token,{method:"POST"})}catch{}
 jar.set(resetCookie,"",{...cookieOptions,maxAge:0});
 jar.set(verifierCookie,"",{...cookieOptions,maxAge:0});
 jar.set(OWNER_COOKIE,"",{...cookieOptions,path:"/owner",maxAge:0});
 jar.set("eezy_technician_session","",{...cookieOptions,path:"/start",maxAge:0});
 jar.set(refreshCookie,"",{...businessCookieOptions,maxAge:0});
 ok=true;
 }catch{}
 }
 redirect(ok?"/login?message=password_reset":"/recover?ready=1&error=reset");
}

