import "server-only";
// The dedicated EEZY project's modern secret key is only used on the server.
// Supabase authenticates it on the apikey header; never include it in Authorization or expose to clients.
const base="https://hbzmrnwiokuzcddcspsi.supabase.co";
function key(){const k=process.env.EEZY_SERVER_SECRET_KEY?.trim();if(!k||!/^sb_secret_[A-Za-z0-9_-]{15,}$/.test(k))throw Error("Server integration unavailable");return k}
export function serviceConfigured(){try{key();return true}catch{return false}}
const allowed=new Set(["eezy_reserve_daraja_sandbox","eezy_bind_daraja_sandbox","eezy_finish_daraja_sandbox","eezy_get_daraja_sandbox","eezy_claim_whatsapp","eezy_whatsapp_destination","eezy_finish_whatsapp","eezy_record_whatsapp_status"]);
export async function serviceRpc<T>(name:string,args:object={}):Promise<T>{
 if(!allowed.has(name))throw Error("Unknown integration");
 const response=await fetch(base+"/rest/v1/rpc/"+name,{method:"POST",headers:{apikey:key(),"Content-Type":"application/json"},body:JSON.stringify(args),cache:"no-store",redirect:"error",signal:AbortSignal.timeout(12000)});
 if(!response.ok)throw Error("Integration request failed");
 return await response.json() as T;
}
