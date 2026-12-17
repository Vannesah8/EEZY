import {serviceConfigured,serviceRpc} from "../../../../../lib/service-api";
import {equalSecret,sendTemplate,whatsappConfig,type Destination} from "../../../../../lib/whatsapp-dispatch";
export const dynamic="force-dynamic";
export const runtime="nodejs";
export const maxDuration=60;
const json=(body:object,status=200)=>Response.json(body,{status,headers:{"Cache-Control":"no-store"}});
type Claim={id:number;token:string};
export async function POST(req:Request){
 const secret=process.env.EEZY_WHATSAPP_DISPATCH_SECRET?.trim();
 if(!secret||secret.length<32||!equalSecret(req.headers.get("authorization")??"","Bearer "+secret))return json({error:"unauthorized"},401);
 try{whatsappConfig();if(!serviceConfigured())throw Error()}catch{return json({error:"dispatch_disabled"},503)}
 try{
 const claims=await serviceRpc<Claim[]>("eezy_claim_whatsapp");
 const outcomes=await Promise.all(claims.map(async c=>{
  try{
   const d=await serviceRpc<Destination|null>("eezy_whatsapp_destination",{i:c.id,t:c.token});
   if(!d){await serviceRpc("eezy_finish_whatsapp",{i:c.id,t:c.token,outcome:"cancelled"});return "cancelled"}
   const id=await sendTemplate(d);
   if(!await serviceRpc<boolean>("eezy_finish_whatsapp",{i:c.id,t:c.token,outcome:"sent",message_id:id}))throw Error();
   return "accepted";
  }catch{
   // Never automatically resend an ambiguous provider response or lost acknowledgement.
   await serviceRpc("eezy_finish_whatsapp",{i:c.id,t:c.token,outcome:"review"}).catch(()=>null);return "review";
  }
 }));
 return json({claimed:claims.length,accepted:outcomes.filter(x=>x==="accepted").length,cancelled:outcomes.filter(x=>x==="cancelled").length,review:outcomes.filter(x=>x==="review").length});
 }catch{return json({error:"dispatch_unavailable"},503)}
}
