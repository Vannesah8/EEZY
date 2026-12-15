"use server";
import {cookies} from "next/headers";
import {redirect} from "next/navigation";
import {workspaceSession} from "../../../lib/workspace-api";
import {api} from "../../../lib/owner-api";
import {darajaCookie,decodeDaraja,encodeDaraja,initializeDaraja,queryDaraja,isDarajaTester} from "../../../lib/daraja-test";
const options={httpOnly:true,secure:true,sameSite:"lax" as const,path:"/start/billing"};
async function tester(){const s=await workspaceSession();const u=await api<{id:string;email?:string}>("/auth/v1/user",s.token);if(u.id!==s.userId||!isDarajaTester(u.email))throw Error("Not authorized for sandbox");return s}
export async function startDaraja(){
 let result="error";
 try{
 const s=await tester(),jar=await cookies(),old=decodeDaraja(jar.get(darajaCookie)?.value);
 if(!s.subscription)throw Error();
 if(old&&old.business===s.business.id&&old.user===s.userId&&old.state==="pending"){result="pending"}else{
 const i=await initializeDaraja(s.business.id,s.userId,s.subscription.monthly_kes);
 jar.set(darajaCookie,encodeDaraja(i),{...options,maxAge:3600});result="pending";
 }
 }catch{}
 redirect("/start/billing?mpesa="+result);
}
export async function verifyDaraja(){
 let result="error";
 try{
 const s=await tester(),jar=await cookies(),i=decodeDaraja(jar.get(darajaCookie)?.value);
 if(!i||i.business!==s.business.id||i.user!==s.userId)throw Error();
 const state=i.state==="pending"?await queryDaraja(i):i.state;
 jar.set(darajaCookie,encodeDaraja({...i,state}),{...options,maxAge:Math.max(1,Math.floor((i.expires-Date.now())/1000))});result=state;
 }catch{}
 redirect("/start/billing?mpesa="+result);
}
