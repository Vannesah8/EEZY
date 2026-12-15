"use server";
import {cookies} from "next/headers";
import {redirect} from "next/navigation";
import {api} from "../../lib/owner-api";
const COOKIE="eezy_technician_session";
const go=(message:string)=>redirect("/start?message="+encodeURIComponent(message));
const value=(f:FormData,k:string)=>String(f.get(k)??"").trim();
export async function register(form:FormData){
 let ok=false;
 try{
  const email=value(form,"email"),password=String(form.get("password")??"");
  if(!email||email.length>254||password.length<10||password.length>1024)throw Error();
  await api("/auth/v1/signup",undefined,{method:"POST",body:JSON.stringify({email,password})});
  ok=true;
 }catch{}
 redirect(ok?"/login?message=registered":"/signup?message=register_failed");
}
export async function login(form:FormData){
 let ok=false;
 try{
  const email=value(form,"email"),password=String(form.get("password")??"");
  if(!email||email.length>254||!password||password.length>1024)throw Error();
  const s=await api<{access_token:string;expires_in:number}>("/auth/v1/token?grant_type=password",undefined,{method:"POST",body:JSON.stringify({email,password})});
  const user=await api<{email_confirmed_at?:string}>("/auth/v1/user",s.access_token);
  if(!user.email_confirmed_at||!s.access_token||!(s.expires_in>0))throw Error();
  (await cookies()).set(COOKIE,s.access_token,{httpOnly:true,secure:process.env.NODE_ENV==="production",sameSite:"lax",path:"/start",maxAge:Math.min(3600,s.expires_in)});
  ok=true;
 }catch{}
 redirect(ok?"/start":"/login?message=login_failed");
}
export async function setup(form:FormData){
 let ok=false;
 try{
  const token=(await cookies()).get(COOKIE)?.value,name=value(form,"name"),slug=value(form,"slug").toLowerCase();
  if(!token||!name||name.length>120||slug.length>64||!(/^[a-z0-9]+(-[a-z0-9]+)*$/).test(slug))throw Error();
  await api("/rest/v1/rpc/eezy_register_business",token,{method:"POST",body:JSON.stringify({business_name:name,business_slug:slug})});
  ok=true;
 }catch{}
 go(ok?"setup_done":"setup_failed");
}
export async function logout(){
 const jar=await cookies(),token=jar.get(COOKIE)?.value;
 if(token){try{await api("/auth/v1/logout?scope=local",token,{method:"POST"})}catch{}}
 jar.set(COOKIE,"",{httpOnly:true,secure:process.env.NODE_ENV==="production",sameSite:"lax",path:"/start",maxAge:0});
 redirect("/login?message=signed_out");
}
