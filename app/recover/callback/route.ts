import {NextRequest,NextResponse} from "next/server";
import {api} from "../../../lib/owner-api";
import {recoveryOrigin,verifierCookie,resetCookie,cookieOptions} from "../../../lib/recovery";
export const dynamic="force-dynamic";
export async function GET(req:NextRequest){
 let origin:string;try{origin=await recoveryOrigin()}catch{return new NextResponse("Recovery address not configured",{status:400,headers:{"Cache-Control":"no-store"}})}
 const result=(path:string)=>{const r=NextResponse.redirect(origin+path,303);r.headers.set("Cache-Control","no-store");r.headers.set("Referrer-Policy","no-referrer");r.cookies.set(verifierCookie,"",{...cookieOptions,maxAge:0});return r};
 const code=req.nextUrl.searchParams.get("code"),verifier=req.cookies.get(verifierCookie)?.value;
 if(!code||code.length>256||!verifier||!(/^[A-Za-z0-9_-]{43}$/).test(verifier)||req.nextUrl.searchParams.has("error"))return result("/recover?error=expired");
 try{
 const session=await api<{access_token:string;expires_in:number}>("/auth/v1/token?grant_type=pkce",undefined,{method:"POST",body:JSON.stringify({auth_code:code,code_verifier:verifier})});
 if(!session.access_token||!Number.isFinite(session.expires_in)||session.expires_in<=0)throw Error();
 const r=result("/recover?ready=1");r.cookies.set(resetCookie,session.access_token,{...cookieOptions,maxAge:Math.min(600,session.expires_in)});return r;
 }catch{return result("/recover?error=expired")}
}
