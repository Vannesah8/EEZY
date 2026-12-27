"use server";
import {redirect} from "next/navigation";
import {cookies} from "next/headers";
import {bookingReceiptCookie,bookingReceiptSeconds,encodeBookingReceipt} from "../../../../lib/booking-receipt";
import {customerSession,rpc,uuid,slugValid} from "../../../../lib/booking-api";
export async function requestBooking(form:FormData){
 const v=(k:string)=>String(form.get(k)??"").trim(),slug=v("slug"),r=v("roster"),day=v("day"),look=v("look"),start=v("starts");
 if(!slugValid(slug))redirect("/discover");
 const back="/start/book/"+slug+"?"+new URLSearchParams({roster:r,day,look}).toString();
 const session=await customerSession();if(!session)redirect("/login?next="+encodeURIComponent(back));
 let result="";
 try{
 if(!uuid(r)||(look&&!uuid(look))||!Number.isFinite(Date.parse(start))||v("consent")!=="on")throw Error();
 result=await rpc<string>("eezy_request_booking",{studio:slug,roster:r,starts:start,customer_name:v("name"),phone:v("phone"),look:look||null,consent:true},session.token);
 }catch{}
 if(!uuid(result))redirect(back+"&message=failed");
 try{const value=encodeBookingReceipt(result,session.user.id,v("name"));if(value)(await cookies()).set(bookingReceiptCookie,value,{httpOnly:true,secure:true,sameSite:"lax",path:"/start/customer",maxAge:bookingReceiptSeconds});}catch{}
 redirect("/start/customer?message=requested");
}
