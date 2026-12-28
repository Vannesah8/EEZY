import {api} from "./owner-api";
import {cleanSearch,directoryParameters,validBusinessId,type DirectoryEntry,type DirectoryServiceMatch} from "./discovery-search";
export const categories=["hair","nails","lashes","makeup","other"] as const;
export type Storefront={business_id:string;slug:string;display_name:string;description:string;city:string;area:string;mode:"studio"|"mobile";categories:string[];address:string;latitude:number|null;longitude:number|null;whatsapp:string;cover_id:string|null;published:boolean};
export type PublicService={id:string;name:string;minutes:number;price_kes:number};
const columns="business_id,slug,display_name,description,city,area,mode,categories,address,latitude,longitude,whatsapp,cover_id,published";
export async function ownStorefront(token:string,business:string){return (await api<Storefront[]>("/rest/v1/eezy_storefronts?select="+columns+"&business_id=eq."+business,token))[0]}
export async function storefront(slug:string){if(!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug)||slug.length>64)return undefined;return (await api<Storefront[]>("/rest/v1/eezy_storefronts?select="+columns+"&slug=eq."+slug+"&published=eq.true&limit=1"))[0]}
export async function directory(query:string,location:string,category:string,page:number):Promise<DirectoryEntry[]>{
 const q=cleanSearch(query);
 // Public active menu rows are permitted by storefront_service_read RLS.
 const matched=q?await api<DirectoryServiceMatch[]>("/rest/v1/eezy_services?"+new URLSearchParams({select:"business_id,name",active:"eq.true",name:"ilike.*"+q+"*",order:"business_id.asc,id.asc",limit:"401"})):[] as DirectoryServiceMatch[];
 if(matched.length>400)throw new Error("search_too_broad");
 const p=directoryParameters(columns,q,location,category,page,matched.map(s=>s.business_id));
 const rows=await api<Storefront[]>("/rest/v1/eezy_storefronts?"+p.toString());
 return rows.map(r=>({...r,matchedServices:[...new Set(matched.filter(s=>validBusinessId(s.business_id)&&s.business_id===r.business_id).map(s=>s.name))].slice(0,3)}));
}
export async function publicServices(b:string){return api<PublicService[]>("/rest/v1/eezy_services?select=id,name,minutes,price_kes&business_id=eq."+b+"&active=eq.true&order=name.asc&limit=100")}
export function directions(p:Storefront){if(p.mode!=="studio")return null;const dest=p.latitude!==null&&p.longitude!==null?p.latitude+","+p.longitude:[p.address,p.area,p.city,"Kenya"].filter(Boolean).join(", ");return "https://www.google.com/maps/dir/?api=1&destination="+encodeURIComponent(dest)}
export function contact(p:Storefront,message:string){return p.whatsapp?"https://wa.me/"+p.whatsapp.slice(1)+"?text="+encodeURIComponent(message):null}
