"use server";
import {redirect} from "next/navigation";
import {ownerToken,api} from "../../../lib/owner-api";
import {uuid} from "../../../lib/booking-api";
export async function reviewPrivacy(f:FormData){let result="failed";try{const t=await ownerToken(),i=f.get("id"),close=f.get("mode")==="close";if(!uuid(i)||(close&&f.get("verified")!=="on"))throw Error();const ok=await api<boolean>("/rest/v1/rpc/"+(close?"eezy_close_privacy":"eezy_review_privacy"),t,{method:"POST",body:JSON.stringify({i})});if(ok)result="saved"}catch{}redirect("/owner/privacy?message="+result)}
