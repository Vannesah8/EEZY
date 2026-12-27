import "server-only";
import {headers} from "next/headers";
export const verifierCookie="eezy_recovery_verifier",resetCookie="eezy_recovery_session",pendingCookie="eezy_recovery_pending";
export const cookieOptions={httpOnly:true,secure:true,sameSite:"lax" as const,path:"/recover"};
export async function recoveryOrigin(){
 const h=await headers(),host=h.get("host")?.toLowerCase();
 const allowed=["eezy.venntech.co.ke","eezy-venntech.vercel.app",process.env.VERCEL_URL,process.env.VERCEL_BRANCH_URL,process.env.VERCEL_PROJECT_PRODUCTION_URL].filter(Boolean);
 if(process.env.EEZY_AUTH_SITE_URL){const u=new URL(process.env.EEZY_AUTH_SITE_URL);if(u.protocol==="https:"&&u.pathname==="/"&&!u.search&&!u.hash&&!u.username&&!u.password)allowed.push(u.host)}
 if(!host||!allowed.includes(host))throw Error("Recovery origin not configured");
 return "https://"+host;
}

export const emailValid=(email:string)=>email.length<=254&&/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
export const codeValid=(code:unknown):code is string=>typeof code==="string"&&/^[A-Za-z0-9_-]{1,256}$/.test(code);
export const verifierValid=(v:unknown):v is string=>typeof v==="string"&&/^[A-Za-z0-9_-]{43}$/.test(v);
export const otpValid=(v:string)=>/^[0-9]{6,10}$/.test(v);
