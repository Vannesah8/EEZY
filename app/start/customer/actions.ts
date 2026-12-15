"use server";
import {redirect} from "next/navigation";
import {customerSession,rpc,uuid} from "../../../lib/booking-api";
export async function cancel(form:FormData){const s=await customerSession();if(!s)redirect("/login");let ok=false;try{const id=form.get("id");if(uuid(id))ok=await rpc<boolean>("eezy_cancel_reservation",{appointment:id},s.token)}catch{}redirect("/start/customer?message="+(ok?"cancelled":"failed"))}
