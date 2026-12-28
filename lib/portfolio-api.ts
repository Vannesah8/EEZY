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

// Feed only contains explicitly published, consented looks from the current
// directory's verified storefronts. One bounded query, never per-salon calls.
export async function discoveryLooks(stores:{business_id:string;slug:string;published:boolean;categories:string[]}[],category:string):Promise<Look[]>{
 const eligible=stores.filter(s=>s.published===true&&validId(s.business_id)&&(!category||s.categories.includes(category))).slice(0,24);
 if(!eligible.length)return [];
 const p=new URLSearchParams({select:columns+",consent",business_id:"in.("+eligible.map(s=>s.business_id).join(",")+")",published:"eq.true",consent:"eq.true",order:"created_at.desc,id.desc",limit:"48"});
 if(categories.some(c=>c===category))p.set("category","eq."+category);
 const rows=await api<(Look&{consent:boolean})[]>("/rest/v1/eezy_portfolio?"+p);
 return rows.filter(l=>l.published===true&&l.consent===true&&validId(l.id)&&eligible.some(s=>s.business_id===l.business_id&&s.slug===l.studio_slug)&&(!category||l.category===category)).slice(0,12);
}
