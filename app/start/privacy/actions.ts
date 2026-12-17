"use server";
import {redirect} from "next/navigation";
import {customerSession,uuid,rpc} from "../../../lib/booking-api";
export async function requestPrivacy(f:FormData){
 let result="failed";try{const s=await customerSession(),k=String(f.get("kind")??"");if(!s||!["access","correction","deletion"].includes(k)||f.get("confirm")!=="on")throw Error();
 await rpc<string>("eezy_request_privacy",{k},s.token);result="saved"}catch{}redirect("/start/privacy?message="+result)
}
export async function withdrawPrivacy(f:FormData){
 let result="failed";try{const s=await customerSession(),i=f.get("id");if(!s||!uuid(i)||!await rpc<boolean>("eezy_withdraw_privacy",{i},s.token))throw Error();result="withdrawn"}catch{}redirect("/start/privacy?message="+result)
}
