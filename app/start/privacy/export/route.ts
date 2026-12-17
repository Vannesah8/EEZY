import {customerSession,rpc,type Reservation} from "../../../../lib/booking-api";
import {api} from "../../../../lib/owner-api";
export const dynamic="force-dynamic";
const headers={"Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff"};
export async function GET(){const s=await customerSession();if(!s)return new Response("Sign in first.",{status:401,headers});
 try{const [user,reservations,favourites,requests]=await Promise.all([api<{id:string;email?:string;created_at?:string}>("/auth/v1/user",s.token),rpc<Reservation[]>("eezy_my_reservations",{},s.token),api<{business_id:string;created_at:string}[]>("/rest/v1/eezy_favourites?select=business_id,created_at&order=created_at.desc&limit=100",s.token),rpc<unknown[]>("eezy_my_privacy_requests",{},s.token)]);
 return new Response(JSON.stringify({scope:"Own account activity; not a complete data-subject access response. Reservations and favourites may be limited by the application.",exportedAt:new Date().toISOString(),profile:{id:user.id,email:user.email,createdAt:user.created_at},reservations,favourites,requests},null,2),{headers:{...headers,"Content-Type":"application/json; charset=utf-8","Content-Disposition":'attachment; filename="eezy-account-data.json"'}})
 }catch{return new Response("Account export temporarily unavailable.",{status:503,headers})}
}
