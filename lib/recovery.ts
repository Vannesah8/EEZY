import "server-only";
import {headers} from "next/headers";
export const verifierCookie="eezy_recovery_verifier",resetCookie="eezy_recovery_session";
export const cookieOptions={httpOnly:true,secure:true,sameSite:"lax" as const,path:"/recover"};
export async function recoveryOrigin(){
 const h=await headers(),host=h.get("host")?.toLowerCase();
 const allowed=["eezy.venntech.co.ke","eezy-venntech.vercel.app",process.env.VERCEL_URL,process.env.VERCEL_BRANCH_URL,process.env.VERCEL_PROJECT_PRODUCTION_URL].filter(Boolean);
 if(process.env.EEZY_AUTH_SITE_URL){const u=new URL(process.env.EEZY_AUTH_SITE_URL);if(u.protocol==="https:"&&u.pathname==="/"&&!u.search&&!u.hash&&!u.username&&!u.password)allowed.push(u.host)}
 if(!host||!allowed.includes(host))throw Error("Recovery origin not configured");
 return "https://"+host;
}
