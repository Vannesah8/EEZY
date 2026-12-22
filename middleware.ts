import {NextRequest,NextResponse} from "next/server";
import {accessSeconds,businessCookie,businessCookieOptions,refreshBusinessSession,refreshCookie,rememberSeconds} from "./lib/session";
export async function middleware(request:NextRequest){
 if(request.cookies.get(businessCookie)?.value)return NextResponse.next();
 const refresh=request.cookies.get(refreshCookie)?.value;
 if(!refresh)return NextResponse.next();
 // The prefetch must not rotate a single-use refresh credential.
 if(request.headers.has("next-router-prefetch")||request.headers.get("purpose")==="prefetch")return NextResponse.next();
 const result=await refreshBusinessSession(refresh);
 if(result.kind==="unavailable")return new NextResponse("EEZY could not restore your session. Please refresh this page in a moment.",{status:503,headers:{"Cache-Control":"no-store","Retry-After":"15"}});
 if(result.kind==="invalid"){
  request.cookies.delete(refreshCookie);
  const response=NextResponse.next({request:{headers:request.headers}});
  response.cookies.set(refreshCookie,"",{...businessCookieOptions,maxAge:0});
  response.headers.set("Cache-Control","no-store");
  return response;
 }
 const {session}=result;
 // Set the cookie on the forwarded request as well as the browser response.
 // Existing role checks on every protected page/action remain unchanged.
 request.cookies.set(businessCookie,session.access_token);
 request.cookies.set(refreshCookie,session.refresh_token!);
 const response=NextResponse.next({request:{headers:request.headers}});
 response.cookies.set(businessCookie,session.access_token,{...businessCookieOptions,maxAge:accessSeconds(session)});
 response.cookies.set(refreshCookie,session.refresh_token!,{...businessCookieOptions,maxAge:rememberSeconds});
 response.headers.set("Cache-Control","private, no-store");
 return response;
}
export const config={matcher:["/start/:path*"]};
