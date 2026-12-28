import type {Storefront} from "./marketplace-api";
export const cleanSearch=(value:string)=>value.replace(/[^\p{L}\p{N}\s-]/gu,"").trim().replace(/\s+/g," ").slice(0,80);
export const validBusinessId=(id:unknown):id is string=>typeof id==="string"&&/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(id);
export function directoryParameters(columns:string,query:string,location:string,category:string,page:number,serviceIds:string[]){
 const p=new URLSearchParams({select:columns,published:"eq.true",order:"display_name.asc,business_id.asc",limit:"25",offset:String(page*24)});
 const q=cleanSearch(query),l=cleanSearch(location),ids=[...new Set(serviceIds.filter(validBusinessId))];
 // Use a bounded list; never truncate matches while implying a complete search.
 if(ids.length>100)throw new Error("search_too_broad");
 if(q)p.set("or","(display_name.ilike.*"+q+"*,description.ilike.*"+q+"*"+(ids.length?",business_id.in.("+ids.join(",")+")":"")+")");
 if(l)p.set("and","(or(city.ilike.*"+l+"*,area.ilike.*"+l+"*))");
 if(["hair","nails","lashes","makeup","other"].includes(category))p.set("categories","cs.{"+category+"}");
 return p;
}
export type DirectoryServiceMatch={business_id:string;name:string};
export type DirectoryEntry=Storefront&{matchedServices:string[]};
