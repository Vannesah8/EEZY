import {serviceConfigured,serviceRpc} from "../../../../lib/service-api";
import {equalSecret,signatureValid} from "../../../../lib/whatsapp-dispatch";
export const runtime="nodejs";
export const dynamic="force-dynamic";
const reply=(body:string,status=200)=>new Response(body,{status,headers:{"Cache-Control":"no-store","Content-Type":"text/plain; charset=utf-8"}});
export async function GET(req:Request){
 const q=new URL(req.url).searchParams,token=process.env.EEZY_WHATSAPP_WEBHOOK_VERIFY_TOKEN?.trim(),challenge=q.get("hub.challenge")??"";
 if(!token||token.length<32||q.get("hub.mode")!=="subscribe"||!equalSecret(q.get("hub.verify_token")??"",token)||!/^\d{1,40}$/.test(challenge))return reply("Forbidden",403);
 return reply(challenge);
}
export async function POST(req:Request){
 const secret=process.env.EEZY_WHATSAPP_APP_SECRET?.trim(),number=process.env.EEZY_WHATSAPP_PHONE_NUMBER_ID?.trim();
 if(!secret||!number||!serviceConfigured())return reply("Unavailable",503);
 const length=Number(req.headers.get("content-length")??0);if(length>262144)return reply("Too large",413);
 const raw=await req.text();if(Buffer.byteLength(raw)>262144)return reply("Too large",413);
 if(!signatureValid(raw,req.headers.get("x-hub-signature-256"),secret))return reply("Forbidden",403);
 try{
  const payload=JSON.parse(raw) as {object?:string;entry?:{changes?:{field?:string;value?:{metadata?:{phone_number_id?:string};statuses?:{id?:string;status?:string}[]}}[]}[]};
  if(payload.object!=="whatsapp_business_account")return reply("OK");
  const events:{id:string;status:string}[]=[];
  for(const entry of payload.entry??[])for(const change of entry.changes??[]){
   if(change.field!=="messages"||change.value?.metadata?.phone_number_id!==number)continue;
   for(const s of change.value.statuses??[])if(typeof s.id==="string"&&s.id.length>0&&s.id.length<=512&&typeof s.status==="string"&&["sent","delivered","read","failed"].includes(s.status))events.push({id:s.id,status:s.status});
  }
  if(events.length>100)return reply("Too many events",413);
  for(const e of events)await serviceRpc("eezy_record_whatsapp_status",{message_id:e.id,outcome:e.status});
  return reply("OK");
 }catch{return reply("Retry",503)}
}
