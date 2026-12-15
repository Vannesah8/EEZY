"use server";
import {redirect} from "next/navigation";
import {api} from "../../lib/owner-api";
const emailFrom=(f:FormData)=>String(f.get("email")??"").trim().toLowerCase();
export async function sendRecovery(f:FormData){
 const email=emailFrom(f);
 try{if(email.length<=254&&/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))await api("/auth/v1/recover",undefined,{method:"POST",body:JSON.stringify({email})})}catch{}
 redirect("/recover?sent=1");
}
export async function resetPassword(f:FormData){
 let ok=false;try{
 const email=emailFrom(f),token=String(f.get("code")??"").trim(),password=String(f.get("password")??"");
 if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||email.length>254||!/^\d{6}$/.test(token)||password.length<10||password.length>128||password!==f.get("confirm"))throw Error();
 const session=await api<{access_token:string}>("/auth/v1/verify",undefined,{method:"POST",body:JSON.stringify({email,token,type:"recovery"})});
 if(!session.access_token)throw Error();
 await api("/auth/v1/user",session.access_token,{method:"PUT",body:JSON.stringify({password})});
 try{await api("/auth/v1/logout?scope=global",session.access_token,{method:"POST"})}catch{}
 ok=true;
 }catch{}
 redirect(ok?"/login?message=password_reset":"/recover?sent=1&error=1");
}
