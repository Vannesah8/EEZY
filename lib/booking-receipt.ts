import type {Reservation} from "./booking-api";
export const bookingReceiptCookie="eezy_booking_receipt";
export const bookingReceiptSeconds=180;
const uuid=(v:unknown):v is string=>typeof v==="string"&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
const tidyName=(v:unknown)=>typeof v==="string"?v.replace(/[\u0000-\u001F\u007F]/g," ").replace(/\s+/g," ").trim().slice(0,100):"";
export function encodeBookingReceipt(appointmentId:string,customerId:string,name:string,now=Date.now()){
 if(!uuid(appointmentId)||!uuid(customerId)||!tidyName(name))return "";
 return Buffer.from(JSON.stringify({appointmentId,customerId,name:tidyName(name),expires:now+bookingReceiptSeconds*1000}),"utf8").toString("base64url")
}
export function readBookingReceipt(cookie:unknown,customerId:string,rows:Reservation[],now=Date.now()){
 if(typeof cookie!=="string"||cookie.length>2048||!uuid(customerId))return null;
 try{
  const parsed=JSON.parse(Buffer.from(cookie,"base64url").toString("utf8")),name=tidyName(parsed.name);
  if(!name||parsed.customerId!==customerId||!uuid(parsed.appointmentId)||typeof parsed.expires!=="number"||!Number.isFinite(parsed.expires)||parsed.expires<=now||parsed.expires>now+bookingReceiptSeconds*1000)return null;
  // The cookie is only a short-lived display hint. Authorisation and all booking
  // details must come from the currently signed-in customer's reservation RPC.
  const reservation=rows.find(row=>row.id===parsed.appointmentId);
  if(!reservation||!["requested","confirmed"].includes(reservation.status))return null;
  return {name,id:reservation.id,reservation}
 }catch{return null}
}
