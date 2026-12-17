import "server-only";
import {createHmac,timingSafeEqual} from "node:crypto";
export function equalSecret(a:string,b:string){const x=Buffer.from(a),y=Buffer.from(b);return x.length===y.length&&timingSafeEqual(x,y)}
export function signatureValid(raw:string,signature:string|null,secret:string){if(!signature||!/^sha256=[0-9a-f]{64}$/.test(signature)||!secret)return false;return equalSecret(signature,"sha256="+createHmac("sha256",secret).update(raw).digest("hex"))}
export type Destination={phone:string;business:string;startsAt:string;kind:"booking_confirmed"|"appointment_reminder"};
export function whatsappConfig(){
 const version=process.env.EEZY_WHATSAPP_API_VERSION?.trim(),number=process.env.EEZY_WHATSAPP_PHONE_NUMBER_ID?.trim(),token=process.env.EEZY_WHATSAPP_ACCESS_TOKEN?.trim(),language=process.env.EEZY_WHATSAPP_TEMPLATE_LANGUAGE?.trim(),confirm=process.env.EEZY_WHATSAPP_CONFIRM_TEMPLATE?.trim(),reminder=process.env.EEZY_WHATSAPP_REMINDER_TEMPLATE?.trim();
 if(process.env.EEZY_WHATSAPP_ENABLED!=="true"||!version||!/^v[0-9]+\.[0-9]+$/.test(version)||!number||!/^\d{5,30}$/.test(number)||!token||!language||!/^[a-z]{2,3}(?:_[A-Z]{2})?$/.test(language)||!confirm||!reminder||![confirm,reminder].every(n=>/^[a-z0-9_]{1,128}$/.test(n)))throw Error("WhatsApp delivery disabled");
 return {version,number,token,language,confirm,reminder};
}
export async function sendTemplate(d:Destination){
 const c=whatsappConfig();
 if(!/^\+[1-9]\d{7,14}$/.test(d.phone)||!["booking_confirmed","appointment_reminder"].includes(d.kind)||!Number.isFinite(Date.parse(d.startsAt)))throw Error("Invalid destination");
 const business=d.business.replace(/\s+/g," ").trim().slice(0,120),starts=new Intl.DateTimeFormat("en-KE",{timeZone:"Africa/Nairobi",dateStyle:"medium",timeStyle:"short"}).format(new Date(d.startsAt));
 if(!business)throw Error("Invalid business");
 const r=await fetch("https://graph.facebook.com/"+c.version+"/"+c.number+"/messages",{method:"POST",headers:{Authorization:"Bearer "+c.token,"Content-Type":"application/json"},body:JSON.stringify({messaging_product:"whatsapp",to:d.phone.slice(1),type:"template",template:{name:d.kind==="booking_confirmed"?c.confirm:c.reminder,language:{code:c.language},components:[{type:"body",parameters:[{type:"text",text:business},{type:"text",text:starts+" EAT"}]}]}}),cache:"no-store",redirect:"error",signal:AbortSignal.timeout(15000)});
 const j=await r.json() as {messages?:{id?:string}[]};
 const id=j.messages?.[0]?.id;
 if(!r.ok||typeof id!=="string"||id.length<1||id.length>512)throw Error("Provider result requires review");
 return id;
}
