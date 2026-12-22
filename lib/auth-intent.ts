// A navigation preference only. It never grants a business or platform role.
export const businessSetup="/start?onboarding=business";
export const customerHome="/start/customer";
export type SignupIntent="customer"|"business";
export function safeNext(v:string):string{
 try{
  const u=new URL(v,"https://eezy.invalid");
  if(!v.startsWith("/")||u.origin!=="https://eezy.invalid"||u.hash)return "";
  if(u.pathname==="/start"&&u.search==="?onboarding=business")return businessSetup;
  if(u.pathname===customerHome||/^\/start\/book\/[a-z0-9]+(?:-[a-z0-9]+)*$/.test(u.pathname))return u.pathname+u.search;
  return "";
 }catch{return ""}
}
export function signupIntent(next:string):SignupIntent|undefined{
 const checked=safeNext(next);
 if(checked===businessSetup)return "business";
 if(checked)return "customer";
 return undefined;
}
export function intentDestination(intent:unknown):string{
 return intent==="business"?businessSetup:intent==="customer"?customerHome:"";
}
