"use server";
import {redirect} from "next/navigation";
import {customerSession,rpc,uuid} from "../../../lib/booking-api";
import {api} from "../../../lib/owner-api";
export async function cancel(form:FormData){const s=await customerSession();if(!s)redirect("/login");let ok=false;try{const id=form.get("id");if(uuid(id))ok=await rpc<boolean>("eezy_cancel_reservation",{appointment:id},s.token)}catch{}redirect("/start/customer?message="+(ok?"cancelled":"failed"))}

export async function saveFavourite(f:FormData){const s=await customerSession();if(!s)redirect("/login?next=%2Fstart%2Fcustomer");let ok=false;try{const id=f.get("business");if(!uuid(id))throw Error();const path="/rest/v1/eezy_favourites";if(f.get("mode")==="remove"){await api(path+"?business_id=eq."+id,s.token,{method:"DELETE"});ok=true}else{await api(path,s.token,{method:"POST",body:JSON.stringify({business_id:id})});ok=true}}catch{}redirect("/start/customer?message="+(ok?"favourite_saved":"favourite_failed"))}
export async function saveReview(f:FormData){const s=await customerSession();if(!s)redirect("/login");let ok=false;try{const id=f.get("appointment");if(!uuid(id))throw Error();if(f.get("mode")==="remove")ok=await rpc<boolean>("eezy_remove_review",{appointment:id},s.token);else{const rating=Number(f.get("rating"));if(!Number.isInteger(rating)||rating<1||rating>5||f.get("consent")!=="on")throw Error();ok=uuid(await rpc<string>("eezy_write_review",{appointment:id,rating,comment:String(f.get("comment")??"").trim(),consent:true},s.token))}}catch{}redirect("/start/customer?message="+(ok?"review_saved":"review_failed"))}

export async function saveWhatsApp(f:FormData){
 const s=await customerSession();if(!s)redirect("/login");
 let ok=false;try{const id=f.get("appointment"),mode=f.get("mode");if(!uuid(id)||!(mode==="enable"||mode==="disable"))throw Error();const enabled=mode==="enable";if(enabled&&f.get("consent")!=="on")throw Error();ok=(await rpc<boolean>("eezy_set_whatsapp",{appointment:id,enabled},s.token))===enabled}catch{}
 redirect("/start/customer?message="+(ok?"whatsapp_saved":"whatsapp_failed"));
}
