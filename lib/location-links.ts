import type {Storefront} from "./marketplace-api";
type Location = Pick<Storefront,"published"|"mode"|"address"|"latitude"|"longitude"|"area"|"city"|"display_name">;
const clean=(v:unknown)=>typeof v==="string"?v.trim():"";
export function publicLocation(p:Location){
 if(p.published!==true||p.mode!=="studio")return null;
 const address=clean(p.address),name=clean(p.display_name);
 const lat=p.latitude,lng=p.longitude;
 const pinned=typeof lat==="number"&&Number.isFinite(lat)&&Math.abs(lat)<=90&&typeof lng==="number"&&Number.isFinite(lng)&&Math.abs(lng)<=180;
 // A city/area alone isn't the studio's address.
 if(!address&&!pinned)return null;
 const addressText=[address,clean(p.area),clean(p.city),"Kenya"].filter(Boolean).join(", ");
 const coordinates=pinned?lat+","+lng:"";
 const destination=[name,address?addressText:"",coordinates].filter(Boolean).join(", ");
 const maps="https://www.google.com/maps/dir/?"+new URLSearchParams({api:"1",destination:coordinates||addressText});
 // Official Uber universal link format takes a URL-encoded drop[0] JSON object.
 // Without a pin, open Uber normally and allow the rider to paste the address.
 const uber=pinned?"https://m.uber.com/looking?"+new URLSearchParams({"drop[0]":JSON.stringify({latitude:lat,longitude:lng,addressLine1:name||coordinates,addressLine2:address?addressText:coordinates})}):"https://m.uber.com/";
 return {destination,maps,uber,uberPrefilled:pinned,bolt:"https://m.bolt.eu/"};
}
