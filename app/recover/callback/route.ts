import {NextRequest,NextResponse} from "next/server";
import {recoveryOrigin,verifierCookie,resetCookie,pendingCookie,cookieOptions,codeValid,verifierValid} from "../../../lib/recovery";
export const dynamic="force-dynamic";
export async function GET(req:NextRequest){
 let origin:string;try{origin=await recoveryOrigin()}catch{return new NextResponse("Recovery address not configured",{status:400,headers:{"Cache-Control":"no-store"}})}
 const result=(path:string)=>{const r=NextResponse.redirect(origin+path,303);r.headers.set("Cache-Control","no-store");r.headers.set("Referrer-Policy","no-referrer");return r};
 // A duplicate email tap must not lose an already obtained reset session.
 if(req.cookies.get(resetCookie)?.value)return result("/recover?ready=1");
 const code=req.nextUrl.searchParams.get("code"),verifier=req.cookies.get(verifierCookie)?.value;
 if(req.nextUrl.searchParams.has("error")||!codeValid(code))return result("/recover?error=expired");
 if(!verifierValid(verifier))return result("/recover?error=browser");
 // GET must never redeem a single-use code. Explicit button press exchanges it.
 const r=result("/recover?continue=1");
 r.cookies.set(pendingCookie,code,{...cookieOptions,maxAge:600});
 return r;
}
