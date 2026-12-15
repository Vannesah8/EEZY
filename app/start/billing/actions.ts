"use server";
import {cookies} from "next/headers";
import {redirect} from "next/navigation";
import {workspaceSession} from "../../../lib/workspace-api";
import {api} from "../../../lib/owner-api";
import {checkoutCookie,initializeTest,decodeIntent,encodeIntent,verifyTest,testConfigured} from "../../../lib/paystack-test";
export async function beginTest(){
 let target="/start/billing?message=failed";
 try{
 const s=await workspaceSession();if(!testConfigured()||!s.subscription)throw Error();
 const jar=await cookies(),old=decodeIntent(jar.get(checkoutCookie)?.value);
 if(old&&!old.verified&&old.business===s.business.id&&old.user===s.userId)throw Error("Check existing transaction first");
 const u=await api<{email?:string;id:string}>("/auth/v1/user",s.token);if(u.id!==s.userId||!u.email)throw Error();
 const result=await initializeTest(s.business.id,s.userId,u.email,s.subscription.monthly_kes);
 jar.set(checkoutCookie,result.intent,{httpOnly:true,secure:true,sameSite:"lax",path:"/start/billing",maxAge:3600});
 target=result.url;
 }catch{}
 redirect(target);
}
export async function verifyCheckout(){
 let result="failed";
 try{const s=await workspaceSession(),jar=await cookies(),i=decodeIntent(jar.get(checkoutCookie)?.value);if(!i||i.business!==s.business.id||i.user!==s.userId)throw Error();result=await verifyTest(i)?"verified":"pending";if(result==="verified")jar.set(checkoutCookie,encodeIntent({...i,verified:true}),{httpOnly:true,secure:true,sameSite:"lax",path:"/start/billing",maxAge:Math.max(1,Math.floor((i.expires-Date.now())/1000))})}catch{}
 redirect("/start/billing?message="+result);
}
