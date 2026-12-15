"use server";
import {redirect} from "next/navigation";
import {api,storageRequest} from "../../../lib/owner-api";
import {workspaceSession} from "../../../lib/workspace-api";
import {validId,categories,imagePath,ownerLooks} from "../../../lib/portfolio-api";
const path="/start/portfolio";
const value=(f:FormData,k:string)=>String(f.get(k)??"").trim();
export async function uploadLook(f:FormData){
 let message="upload_failed";
 try{
  const s=await workspaceSession(),title=value(f,"title"),caption=value(f,"caption"),category=value(f,"category"),file=f.get("photo");
  if(!s.canOperate||!title||title.length>100||caption.length>300||!categories.some(c=>c===category)||value(f,"consent")!=="on"||!(file instanceof File)||file.type!=="image/jpeg"||file.size>750000||file.size<4)throw Error();
  const bytes=new Uint8Array(await file.arrayBuffer());if(bytes[0]!==255||bytes[1]!==216||bytes[2]!==255)throw Error();
  const id=crypto.randomUUID(),b=s.business.id;
  await api("/rest/v1/eezy_portfolio",s.token,{method:"POST",body:JSON.stringify({id,business_id:b,title,caption,category,consent:true})});
  const res=await storageRequest("object/eezy-portfolio/"+imagePath(b,id),s.token,{method:"POST",headers:{"Content-Type":"image/jpeg","x-upsert":"false","Cache-Control":"no-store"},body:bytes});
  if(!res.ok){await api("/rest/v1/eezy_portfolio?id=eq."+id,s.token,{method:"DELETE"}).catch(()=>{});throw Error()}
  message="uploaded";
 }catch{}
 redirect(path+"?message="+message);
}
export async function changeLook(f:FormData){
 let message="save_failed";
 try{
  const s=await workspaceSession(),id=value(f,"id"),action=value(f,"action");if(!validId(id))throw Error();
  const row=(await ownerLooks(s.token,s.business.id)).find(x=>x.id===id);if(!row)throw Error();
  if(action==="publish"&&!s.canOperate)throw Error();
  const target="/rest/v1/eezy_portfolio?id=eq."+id+"&business_id=eq."+s.business.id;
  if(action==="publish"){const image=await storageRequest("object/authenticated/eezy-portfolio/"+imagePath(row.business_id,id),s.token);if(!image.ok)throw Error()}
  if(action==="publish"||action==="hide"||action==="delete"){
   const rows=await api<unknown[]>(target,s.token,{method:"PATCH",headers:{Prefer:"return=representation"},body:JSON.stringify({published:action==="publish"})});if(rows.length!==1)throw Error();
   if(action==="delete"){const res=await storageRequest("object/eezy-portfolio",s.token,{method:"DELETE",headers:{"Content-Type":"application/json"},body:JSON.stringify({prefixes:[imagePath(row.business_id,id)]})});if(!res.ok)throw Error();const deleted=await api<unknown[]>(target,s.token,{method:"DELETE",headers:{Prefer:"return=representation"}});if(deleted.length!==1)throw Error()}
   message="saved";
  }
 }catch{}
 redirect(path+"?message="+message);
}
