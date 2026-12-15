import {api,storageRequest} from "./owner-api";
export type Look={id:string;business_id:string;studio_slug:string;studio_name:string;title:string;category:string;caption:string;published:boolean;created_at:string};
const columns="id,business_id,studio_slug,studio_name,title,category,caption,published,created_at";
export const validId=(v:string)=>/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
export const categories=["hair","nails","lashes","makeup","other"] as const;
export const imagePath=(b:string,id:string)=>b+"/"+id+".jpg";
export async function ownerLooks(token:string,business:string){return api<Look[]>("/rest/v1/eezy_portfolio?select="+columns+"&business_id=eq."+business+"&order=created_at.desc&limit=30",token)}
export async function publicLooks(slug:string){if(!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug)||slug.length>64)return [];return api<Look[]>("/rest/v1/eezy_portfolio?select="+columns+"&studio_slug=eq."+encodeURIComponent(slug)+"&published=eq.true&order=created_at.desc&limit=30")}
export async function lookImage(id:string,token?:string,business?:string){if(!validId(id))return new Response(null,{status:404});try{
 const rows=await api<Look[]>("/rest/v1/eezy_portfolio?select="+columns+"&id=eq."+id+(business?"&business_id=eq."+business:"&published=eq.true")+"&limit=1",token);
 const row=rows[0];if(!row)return new Response(null,{status:404});
 const res=await storageRequest("object/authenticated/eezy-portfolio/"+imagePath(row.business_id,row.id),token);
 if(!res.ok)return new Response(null,{status:404});
 const bytes=await res.arrayBuffer();if(bytes.byteLength>750000)return new Response(null,{status:404});
 return new Response(bytes,{headers:{"Content-Type":"image/jpeg","Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff","Content-Security-Policy":"default-src 'none'; sandbox"}});
 }catch{return new Response(null,{status:404})}}
