import {NextRequest,NextResponse} from "next/server";
import {recoveryOrigin} from "../../../lib/recovery";
import {projectUrl,configured} from "../../../lib/supabase-api";
import {googleEnabled,googleVerifier,googleReturn,googleRemember,oauthCookieOptions,makeGoogleRequest} from "../../../lib/google-auth";
export const dynamic="force-dynamic";
export async function POST(req:NextRequest){
 let origin:string;
 try{origin=await recoveryOrigin()}catch{return new NextResponse("Sign-in address not configured",{status:400})}
 if(req.headers.get("origin")!==origin)return new NextResponse("Invalid origin",{status:403});
 if(!googleEnabled()||!configured())return NextResponse.redirect(origin+"/login?message=google_unavailable",303);
 try{
 const form=await req.formData();
 const {url,verifier,next}=makeGoogleRequest(projectUrl,origin,String(form.get("next")??""));
 const response=NextResponse.redirect(url,303);
 response.cookies.set(googleVerifier,verifier,oauthCookieOptions);
 response.cookies.set(googleReturn,next,oauthCookieOptions);
 response.cookies.set(googleRemember,form.get("remember")==="on"?"1":"0",oauthCookieOptions);
 response.headers.set("Cache-Control","no-store");
 response.headers.set("Referrer-Policy","no-referrer");
 return response;
 }catch{return NextResponse.redirect(origin+"/login?message=google_unavailable",303)}
}
