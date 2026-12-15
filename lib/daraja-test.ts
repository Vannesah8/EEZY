import "server-only";
import {createHmac,timingSafeEqual,randomBytes} from "node:crypto";
export const darajaCookie="eezy_daraja_test";
type Intent={business:string;user:string;checkoutId:string;merchantId:string;amount:number;expires:number;state:"pending"|"verified"|"failed"};
const base="https://sandbox.safaricom.co.ke";
function config(){
 const key=process.env.EEZY_DARAJA_SANDBOX_KEY?.trim(),secret=process.env.EEZY_DARAJA_SANDBOX_SECRET?.trim(),passkey=process.env.EEZY_DARAJA_SANDBOX_PASSKEY?.trim(),phone=process.env.EEZY_DARAJA_TEST_PHONE?.trim(),email=process.env.EEZY_DARAJA_TESTER_EMAIL?.trim().toLowerCase();
 const origin=new URL(process.env.EEZY_SITE_URL??"");
 if(!key||!secret||!passkey||!phone||!/^254[17][0-9]{8}$/.test(phone)||!email||origin.protocol!=="https:"||origin.username||origin.password||origin.pathname!=="/"||origin.search||origin.hash||!(origin.hostname==="eezy.venntech.co.ke"||origin.hostname==="eezy-venntech.vercel.app"||[process.env.VERCEL_URL,process.env.VERCEL_BRANCH_URL,process.env.VERCEL_PROJECT_PRODUCTION_URL].includes(origin.hostname)))throw Error("Daraja sandbox configuration required");
 return {key,secret,passkey,phone,email,origin:origin.origin,shortcode:"174379"};
}
export function darajaConfigured(){try{config();return true}catch{return false}}
export function isDarajaTester(email:string|undefined){try{return !!email&&email.toLowerCase()===config().email}catch{return false}}
function sign(s:string){return createHmac("sha256",config().secret).update("eezy-daraja-sandbox:"+s).digest("hex")}
export function encodeDaraja(i:Intent){const s=Buffer.from(JSON.stringify(i)).toString("base64url");return s+"."+sign(s)}
export function decodeDaraja(v:string|undefined):Intent|null{try{
 if(!v||v.length>2048)return null;const [s,h,extra]=v.split(".");
 if(extra||!s||!h||!(/^[a-f0-9]{64}$/).test(h)||!timingSafeEqual(Buffer.from(h,"hex"),Buffer.from(sign(s),"hex")))return null;
 const i=JSON.parse(Buffer.from(s,"base64url").toString()) as Intent;
 return i.expires>Date.now()&&[200,500].includes(i.amount)&&typeof i.checkoutId==="string"&&i.checkoutId.length>0&&i.checkoutId.length<=128&&["pending","verified","failed"].includes(i.state)?i:null;
 }catch{return null}}
async function token(){
 const c=config();const r=await fetch(base+"/oauth/v1/generate?grant_type=client_credentials",{headers:{Authorization:"Basic "+Buffer.from(c.key+":"+c.secret).toString("base64")},cache:"no-store",redirect:"error",signal:AbortSignal.timeout(12000)});
 const j=await r.json() as {access_token?:string};if(!r.ok||!j.access_token)throw Error("Daraja OAuth failed");return j.access_token;
}
function timestamp(){return new Date(Date.now()+3*3600000).toISOString().slice(0,19).replace(/[-T:]/g,"")}
function credentials(){const c=config(),t=timestamp();return {BusinessShortCode:c.shortcode,Password:Buffer.from(c.shortcode+c.passkey+t).toString("base64"),Timestamp:t}}
async function request(path:string,body:object){
 const access=await token();const r=await fetch(base+path,{method:"POST",headers:{Authorization:"Bearer "+access,"Content-Type":"application/json"},body:JSON.stringify(body),cache:"no-store",redirect:"error",signal:AbortSignal.timeout(15000)});
 const j=await r.json() as Record<string,unknown>;if(!r.ok)throw Error("Daraja request failed");return j;
}
export async function initializeDaraja(business:string,user:string,amount:number){
 if(![200,500].includes(amount))throw Error("Unsupported plan");
 const c=config(),reference="EZ"+randomBytes(5).toString("hex");
 // Shared sandbox PayBill only. The live Buy Goods shortcode and Till are NOT used here.
 const r=await request("/mpesa/stkpush/v1/processrequest",{...credentials(),TransactionType:"CustomerPayBillOnline",Amount:amount,PartyA:c.phone,PartyB:c.shortcode,PhoneNumber:c.phone,CallBackURL:c.origin+"/api/payments/daraja/test-callback",AccountReference:reference,TransactionDesc:"EEZY sandbox"});
 if(String(r.ResponseCode)!=="0"||typeof r.CheckoutRequestID!=="string"||!r.CheckoutRequestID||r.CheckoutRequestID.length>128||typeof r.MerchantRequestID!=="string")throw Error("STK request not accepted");
 return {business,user,checkoutId:r.CheckoutRequestID,merchantId:r.MerchantRequestID,amount,expires:Date.now()+3600000,state:"pending"} satisfies Intent;
}
export async function queryDaraja(i:Intent):Promise<Intent["state"]>{
 const r=await request("/mpesa/stkpushquery/v1/query",{...credentials(),CheckoutRequestID:i.checkoutId});
 if(String(r.ResponseCode)!=="0"||r.CheckoutRequestID!==i.checkoutId||r.MerchantRequestID!==i.merchantId)return "pending";
 if(r.ResultCode===undefined||r.ResultCode===null||String(r.ResultCode).trim()==="")return "pending";
 if(String(r.ResultCode)==="0")return "verified";
 // Only explicit terminal outcomes are classified as failed; unknown responses remain pending.
 return ["1032","1037","1","2001"].includes(String(r.ResultCode))?"failed":"pending";
}
