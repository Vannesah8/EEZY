"use server";
import {redirect} from "next/navigation";
import {workspaceSession} from "../../../lib/workspace-api";
import {api} from "../../../lib/owner-api";
import {categories,ownStorefront} from "../../../lib/marketplace-api";
const val=(f:FormData,k:string)=>String(f.get(k)??"").trim();
export async function saveStorefront(f:FormData){
 let result="failed";
 try{
 const s=await workspaceSession(),current=await ownStorefront(s.token,s.business.id),published=f.get("published")==="on";
 if(!s.canOperate){if(!current||published)throw Error();await api("/rest/v1/eezy_storefronts?business_id=eq."+s.business.id,s.token,{method:"PATCH",body:JSON.stringify({published:false})});result="saved"}else{
 const city=val(f,"city"),area=val(f,"area"),description=val(f,"description"),mode=val(f,"mode"),whatsapp=val(f,"whatsapp"),selected=categories.filter(c=>f.getAll("categories").includes(c));
 const address=mode==="studio"?val(f,"address"):"",a=mode==="studio"?val(f,"latitude"):"",o=mode==="studio"?val(f,"longitude"):"",latitude=a?Number(a):null,longitude=o?Number(o):null;
 if(!city||city.length>80||!area||area.length>100||description.length>600||!["studio","mobile"].includes(mode)||!selected.length||address.length>240||(whatsapp&&!/^\+[1-9][0-9]{7,14}$/.test(whatsapp))||(latitude===null)!==(longitude===null)||(latitude!==null&&(!Number.isFinite(latitude)||Math.abs(latitude)>90))||(longitude!==null&&(!Number.isFinite(longitude)||Math.abs(longitude)>180))||(published&&(f.get("consent")!=="on"||(mode==="studio"&&!address&&latitude===null))))throw Error();
 const body={city,area,description,mode,whatsapp,categories:selected,address,latitude,longitude,published};
 await api("/rest/v1/eezy_storefronts"+(current?"?business_id=eq."+s.business.id:""),s.token,{method:current?"PATCH":"POST",body:JSON.stringify(current?body:{...body,business_id:s.business.id})});result="saved";
 }
 }catch{}
 redirect("/start/storefront?message="+result);
}
