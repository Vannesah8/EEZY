import {createHash,randomBytes} from "node:crypto";
import {safeNext} from "./auth-intent";
export const googleEnabled=()=>process.env.EEZY_GOOGLE_AUTH_ENABLED==="true";
export const googleVerifier="eezy_google_verifier",googleReturn="eezy_google_return",googleRemember="eezy_google_remember";
export const oauthCookieOptions={httpOnly:true,secure:true,sameSite:"lax" as const,path:"/auth/google",maxAge:600};
export function makeGoogleRequest(project:string,origin:string,next:string){
 const verifier=randomBytes(32).toString("base64url");
 const challenge=createHash("sha256").update(verifier).digest("base64url");
 const url=new URL("/auth/v1/authorize",project);
 url.search=new URLSearchParams({provider:"google",redirect_to:origin+"/auth/google/callback",code_challenge:challenge,code_challenge_method:"s256"}).toString();
 return {url,verifier,next:safeNext(next)};
}
