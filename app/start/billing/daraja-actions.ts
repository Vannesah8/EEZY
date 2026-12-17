"use server";
import {redirect} from "next/navigation";
import {workspaceSession} from "../../../lib/workspace-api";
import {api} from "../../../lib/owner-api";
import {initializeDaraja,queryDaraja,isDarajaTester} from "../../../lib/daraja-test";
import {durableDarajaConfigured,reserveDaraja,bindDaraja,finishDaraja,loadDaraja} from "../../../lib/daraja-ledger";
async function tester(){if(!durableDarajaConfigured())throw Error("Sandbox unavailable");const s=await workspaceSession();const u=await api<{id:string;email?:string}>("/auth/v1/user",s.token);if(u.id!==s.userId||!isDarajaTester(u.email))throw Error("Not authorized for sandbox");return s}
export async function startDaraja(){
 let result="error";
 try{
  const s=await tester();
  if(!s.subscription||s.subscription.status==="cancelled")throw Error();
  const old=await loadDaraja(s);
  if(old&&["pending","review"].includes(old.state)){result=old.state}
  else {
   const id=await reserveDaraja(s,s.subscription.monthly_kes);
   let checkout="",merchant="";
   try{
    const i=await initializeDaraja(s.business.id,s.userId,s.subscription.monthly_kes);
    checkout=i.checkoutId;merchant=i.merchantId;
    if(!await bindDaraja(s,id,checkout,merchant))throw Error("Unable to bind sandbox request");
    result="pending";
   }catch{
    // A transport failure can occur after STK initiation. Do not silently initiate another request.
    await finishDaraja(s,id,checkout,merchant,"review").catch(()=>false);
    result="review";
   }
  }
 }catch{}
 redirect("/start/billing?mpesa="+result);
}
export async function verifyDaraja(){
 let result="error";
 try{
  const s=await tester(),i=await loadDaraja(s);
  if(!i)throw Error();
  if(i.state!=="pending"){result=i.state}
  else if(i.merchantId&&!i.checkoutId.startsWith("reserved:")){
   const state=await queryDaraja({business:s.business.id,user:s.userId,checkoutId:i.checkoutId,merchantId:i.merchantId,amount:i.amount,expires:i.expires,state:"pending"});
   if(state!=="pending"&&!await finishDaraja(s,i.id,i.checkoutId,i.merchantId,state))throw Error("Verification could not be recorded");
   result=state;
  }else result="review";
 }catch{}
 redirect("/start/billing?mpesa="+result);
}
