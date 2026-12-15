import "server-only";
import {createHmac,timingSafeEqual,randomUUID} from "node:crypto";
const name="eezy_test_checkout";
export const checkoutCookie=name;
type Intent={business:string;user:string;reference:string;amount:number;expires:number;verified?:boolean};
function key(){const k=process.env.EEZY_PAYSTACK_TEST_SECRET_KEY?.trim();if(!k||!/^sk_test_[A-Za-z0-9]+$/.test(k))throw Error("Test key required");return k}
function origin(){const u=new URL(process.env.EEZY_SITE_URL??"");if(u.protocol!=="https:"||u.username||u.password||u.pathname!=="/"||u.search||u.hash)throw Error("Set EEZY_SITE_URL to HTTPS origin");return u.origin}
export function testConfigured(){try{key();origin();return true}catch{return false}}
function sign(data:string){return createHmac("sha256",key()).update("eezy-sandbox-intent:"+data).digest("hex")}
export function encodeIntent(i:Intent){const data=Buffer.from(JSON.stringify(i)).toString("base64url");return data+"."+sign(data)}
export function decodeIntent(value:string|undefined):Intent|null{try{if(!value||value.length>2048)return null;const [data,sig,extra]=value.split(".");if(extra||!data||!sig||!(/^[a-f0-9]{64}$/).test(sig)||!timingSafeEqual(Buffer.from(sig,"hex"),Buffer.from(sign(data),"hex")))return null;const i=JSON.parse(Buffer.from(data,"base64url").toString()) as Intent;return i.expires>Date.now()&&Number.isSafeInteger(i.amount)&&i.amount>0&&/^eezy-test-[a-f0-9-]{36}$/.test(i.reference)?i:null}catch{return null}}
async function request<T>(path:string,body?:object):Promise<T>{
 const r=await fetch("https://api.paystack.co/"+path,{method:body?"POST":"GET",headers:{Authorization:"Bearer "+key(),"Content-Type":"application/json"},body:body?JSON.stringify(body):undefined,cache:"no-store",redirect:"error",signal:AbortSignal.timeout(15000)});
 const j=await r.json() as {status:boolean;data:T};if(!r.ok||j.status!==true||!j.data)throw Error("Sandbox request failed");return j.data;
}
export async function initializeTest(business:string,user:string,email:string,monthlyKes:number){
 if(![200,500].includes(monthlyKes)||!email)throw Error("Invalid subscription");
 const i:Intent={business,user,reference:"eezy-test-"+randomUUID(),amount:monthlyKes*100,expires:Date.now()+3600000};
 const r=await request<{authorization_url:string;reference:string}>("transaction/initialize",{email,amount:i.amount,currency:"KES",reference:i.reference,callback_url:origin()+"/start/billing?returned=1"});
 const url=new URL(r.authorization_url);if(r.reference!==i.reference||url.protocol!=="https:"||url.hostname!=="checkout.paystack.com"||url.username||url.password)throw Error("Unexpected checkout response");
 return {url:url.toString(),intent:encodeIntent(i)};
}
export async function verifyTest(i:Intent){
 const r=await request<{domain:string;reference:string;amount:number;currency:string;status:string}>("transaction/verify/"+encodeURIComponent(i.reference));
 if(r.domain!=="test"||r.reference!==i.reference||r.amount!==i.amount||r.currency!=="KES")throw Error("Transaction mismatch");
 return r.status==="success";
}
