import {NextRequest,NextResponse} from "next/server";
import {api} from "../../../../lib/supabase-api";
import {recoveryOrigin} from "../../../../lib/recovery";
import {googleEnabled,googleVerifier,googleReturn,googleRemember,oauthCookieOptions} from "../../../../lib/google-auth";
import {safeNext,intentDestination} from "../../../../lib/auth-intent";
import {accessSeconds,businessCookie,businessCookieOptions,refreshCookie,rememberSeconds,validRefresh,type AuthSession} from "../../../../lib/session";
export const dynamic="force-dynamic";
export async function GET(req:NextRequest){
 let origin:string;
 try{origin=await recoveryOrigin()}catch{return new NextResponse("Sign-in address not configured",{status:400})}
 const next=safeNext(req.cookies.get(googleReturn)?.value??"");
 const response=(path:string)=>{
  const res=NextResponse.redirect(origin+path,303);
  for(const name of [googleVerifier,googleReturn,googleRemember])res.cookies.set(name,"",{...oauthCookieOptions,maxAge:0});
  res.headers.set("Cache-Control","private, no-store");res.headers.set("Referrer-Policy","no-referrer");
  return res;
 };
 const failed=()=>response("/login?message=google_failed"+(next?"&next="+encodeURIComponent(next):""));
 const verifier=req.cookies.get(googleVerifier)?.value,code=req.nextUrl.searchParams.get("code");
 if(!googleEnabled()||!code||code.length>256||!verifier||!/^[A-Za-z0-9_-]{43}$/.test(verifier)||req.nextUrl.searchParams.has("error"))return failed();
 try{
  const session=await api<AuthSession>("/auth/v1/token?grant_type=pkce",undefined,{method:"POST",body:JSON.stringify({auth_code:code,code_verifier:verifier})});
  const seconds=accessSeconds(session);
  const user=await api<{id:string;email_confirmed_at?:string;user_metadata?:{eezy_onboarding?:unknown}}>("/auth/v1/user",session.access_token);
  if(!user.id||!user.email_confirmed_at)throw Error();
  const members=await api<{user_id:string}[]>("/rest/v1/eezy_owners?select=user_id&limit=1",session.access_token);
  if(members.some(m=>m.user_id===user.id)){
   // Preserve a deliberate separate password-only platform administrator sign-in.
   await api("/auth/v1/logout?scope=local",session.access_token,{method:"POST"}).catch(()=>undefined);
   return response("/owner");
  }
  const res=response(next||intentDestination(user.user_metadata?.eezy_onboarding)||"/start");
  res.cookies.set(businessCookie,session.access_token,{...businessCookieOptions,maxAge:seconds});
  if(req.cookies.get(googleRemember)?.value==="1"&&validRefresh(session.refresh_token))res.cookies.set(refreshCookie,session.refresh_token,{...businessCookieOptions,maxAge:rememberSeconds});
  else res.cookies.set(refreshCookie,"",{...businessCookieOptions,maxAge:0});
  return res;
 }catch{return failed()}
}
